import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  fetchAniListManhwa,
  fetchMangaDexManhwa,
  getExternalSourcesHealth,
  getManhwaById,
  getUnifiedCatalog,
} from './server/catalogAdapters.ts';
import { runAiFinder, runPanelithAssistant } from './server/geminiService.ts';
import { rankSimilarTitles } from './src/lib/similarity.ts';
import type { ManhwaItem } from './src/types/manhwa.ts';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.VITE_FIREBASE_PROJECT_ID ||
  '';
if (!firebaseProjectId && fs.existsSync(firebaseConfigPath)) {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  if (cfg.projectId && cfg.projectId !== 'remixed-project-id') {
    firebaseProjectId = cfg.projectId;
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
  };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

// Simple sliding-window rate limiter per key
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const key = `${req.path}:${req.user?.uid || req.ip || 'anon'}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment before trying again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const ALLOWED_IMAGE_HOSTS = new Set([
  's4.anilist.co',
  'uploads.mangadex.org',
  'img.anili.st',
]);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  // SEO robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /settings\nDisallow: /profile\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const staticPaths = ['/', '/discover', '/search', '/rankings', '/hidden-gems', '/about', '/privacy', '/terms', '/contact'];
    let catalogPaths: string[] = [];
    try {
      const items = await getUnifiedCatalog({ page: 1 });
      catalogPaths = items.slice(0, 40).map((m) => `/manhwa/${encodeURIComponent(m.id)}`);
    } catch {
      catalogPaths = [];
    }
    const urls = [...staticPaths, ...catalogPaths]
      .map((p) => `<url><loc>${baseUrl}${p}</loc></url>`)
      .join('');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
  });

  // SSRF-hardened cover proxy for AniList & MangaDex cover art
  app.get('/api/media/cover', rateLimit(120, 60_000), async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid url');
      return;
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      res.status(403).send('Host not allowlisted');
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'PANELITH/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok || !upstream.body) {
        res.status(502).send('Upstream image unavailable');
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported media type');
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).send('Image proxy failed');
    }
  });

  // Public catalog endpoints
  app.get('/api/catalog', rateLimit(60, 60_000), async (req: Request, res: Response) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;
      const page = Math.max(1, Math.min(5, Number(req.query.page) || 1));
      const items = await getUnifiedCatalog({ search, page });
      res.json({ items, total: items.length, sources: ['anilist', 'mangadex'] });
    } catch (error) {
      console.error('GET /api/catalog error:', error);
      res.status(500).json({ error: 'Failed to load catalog.' });
    }
  });

  app.get('/api/catalog/:id', rateLimit(90, 60_000), async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!/^[a-zA-Z0-9_\-]+$/.test(id)) {
        res.status(400).json({ error: 'Invalid catalog ID.' });
        return;
      }
      const item = await getManhwaById(id);
      if (!item) {
        res.status(404).json({ error: 'Title not found in external catalog.' });
        return;
      }
      res.json({ item });
    } catch (error) {
      console.error('GET /api/catalog/:id error:', error);
      res.status(500).json({ error: 'Failed to load manhwa details.' });
    }
  });

  app.get('/api/catalog/:id/similar', rateLimit(60, 60_000), async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const catalog = await getUnifiedCatalog({ page: 1 });
      let base = catalog.find((c) => c.id === id) || null;
      if (!base) {
        base = await getManhwaById(id);
      }
      if (!base) {
        res.status(404).json({ error: 'Source title not found.' });
        return;
      }
      const matches = rankSimilarTitles(base, catalog, 12);
      res.json({ base, matches });
    } catch (error) {
      console.error('GET /api/catalog/:id/similar error:', error);
      res.status(500).json({ error: 'Failed to compute similar titles.' });
    }
  });

  app.get('/api/sources/health', rateLimit(30, 60_000), async (_req: Request, res: Response) => {
    res.json({ sources: getExternalSourcesHealth() });
  });

  // Protected Admin Source Sync helper (fetches real records from AniList or MangaDex)
  app.post('/api/sources/fetch', requireAuth, rateLimit(20, 60_000), async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.user?.emailVerified) {
        res.status(403).json({ error: 'Email verification is required before querying external sync providers.' });
        return;
      }
      const source = req.body?.source === 'mangadex' ? 'mangadex' : 'anilist';
      const queryStr = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 120) : '';
      const items =
        source === 'mangadex'
          ? await fetchMangaDexManhwa({ limit: 20, title: queryStr })
          : await fetchAniListManhwa({ page: 1, perPage: 25, search: queryStr || undefined });
      res.json({ items, source });
    } catch (error) {
      console.error('POST /api/sources/fetch error:', error);
      res.status(500).json({ error: 'Failed to query external provider.' });
    }
  });

  // Protected AI Finder route
  app.post('/api/ai/finder', requireAuth, rateLimit(15, 60_000), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!query || query.length < 3 || query.length > 1000) {
        res.status(400).json({ error: 'Please provide a search prompt between 3 and 1000 characters.' });
        return;
      }
      const extraCatalog = Array.isArray(req.body?.extraCatalog)
        ? (req.body.extraCatalog as ManhwaItem[]).slice(0, 50)
        : [];
      const userPreferences = req.body?.userPreferences && typeof req.body.userPreferences === 'object'
        ? req.body.userPreferences
        : undefined;

      const liveCatalog = await getUnifiedCatalog({ page: 1 });
      const mergedMap = new Map<string, ManhwaItem>();
      for (const item of [...extraCatalog, ...liveCatalog]) {
        if (item?.id && item?.title) mergedMap.set(item.id, item);
      }

      const result = await runAiFinder(query, Array.from(mergedMap.values()), userPreferences);
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'AI Finder request failed.';
      console.error('POST /api/ai/finder error:', error);
      res.status(500).json({ error: msg });
    }
  });

  // Protected PANELITH AI Assistant route
  app.post('/api/ai/assistant', requireAuth, rateLimit(20, 60_000), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!message || message.length > 1000) {
        res.status(400).json({ error: 'Message must be between 1 and 1000 characters.' });
        return;
      }
      const spoilerMode =
        req.body?.spoilerMode === 'light-spoilers' || req.body?.spoilerMode === 'full-spoilers'
          ? req.body.spoilerMode
          : 'spoiler-free';
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .filter((h: unknown): h is { role: 'user' | 'assistant'; text: string } => {
              return (
                typeof h === 'object' &&
                h !== null &&
                ((h as { role?: string }).role === 'user' || (h as { role?: string }).role === 'assistant') &&
                typeof (h as { text?: string }).text === 'string'
              );
            })
            .slice(-8)
        : [];

      const extraCatalog = Array.isArray(req.body?.extraCatalog)
        ? (req.body.extraCatalog as ManhwaItem[]).slice(0, 40)
        : [];
      const liveCatalog = await getUnifiedCatalog({ page: 1 });
      const mergedMap = new Map<string, ManhwaItem>();
      for (const item of [...extraCatalog, ...liveCatalog]) {
        if (item?.id && item?.title) mergedMap.set(item.id, item);
      }
      const mergedCatalog = Array.from(mergedMap.values());

      let focusedManhwa: ManhwaItem | null = null;
      if (typeof req.body?.manhwaId === 'string' && req.body.manhwaId.trim()) {
        const mid = req.body.manhwaId.trim();
        focusedManhwa = mergedCatalog.find((m) => m.id === mid) || (await getManhwaById(mid));
      }

      const result = await runPanelithAssistant({
        message,
        history,
        spoilerMode,
        focusedManhwa,
        catalogSample: mergedCatalog,
      });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'PANELITH AI request failed.';
      console.error('POST /api/ai/assistant error:', error);
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, service: 'panelith' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PANELITH server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PANELITH server:', err);
  process.exit(1);
});
