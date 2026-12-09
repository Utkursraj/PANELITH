import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { sanitizeHttpUrl, sanitizeMediaUrl } from '../lib/urlSafety';
import type { ManhwaItem } from '../types/manhwa';

interface CatalogContextValue {
  catalog: ManhwaItem[];
  loading: boolean;
  error: string | null;
  refreshCatalog: () => Promise<void>;
  getTitleById: (id: string) => Promise<ManhwaItem | null>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

function normalizeFirestoreManhwa(id: string, data: Partial<ManhwaItem>): ManhwaItem {
  const safeOfficialUrl = sanitizeHttpUrl(data.officialUrl);
  return {
    id,
    title: data.title || 'Untitled',
    alternativeTitles: data.alternativeTitles || [],
    synopsis: data.synopsis || '',
    author: data.author || 'Unknown',
    artist: data.artist || 'Unknown',
    genres: data.genres || [],
    themes: data.themes || [],
    protagonistTypes: data.protagonistTypes || [],
    protagonistGender: data.protagonistGender || 'unknown',
    romanceLevel: data.romanceLevel || 'unknown',
    publicationStatus: data.publicationStatus || 'unknown',
    chapterCount: data.chapterCount ?? null,
    releaseYear: data.releaseYear ?? null,
    externalScore: data.externalScore ?? null,
    popularity: data.popularity ?? null,
    artStyle: data.artStyle || 'Webtoon',
    readingMoods: data.readingMoods || [],
    contentWarnings: data.contentWarnings || [],
    coverImage: sanitizeMediaUrl(data.coverImage),
    bannerImage: sanitizeMediaUrl(data.bannerImage),
    officialLinks: safeOfficialUrl
      ? [{ platform: data.officialPlatform || 'Official Site', url: safeOfficialUrl }]
      : [],
    officialUrl: safeOfficialUrl,
    officialPlatform: data.officialPlatform || '',
    sourceName: data.sourceName || 'manual',
    sourceId: data.sourceId || id,
    sourceUrl: sanitizeHttpUrl(data.sourceUrl),
    lastVerifiedAt: data.lastVerifiedAt || new Date().toISOString(),
    verificationStatus: data.verificationStatus || 'verified',
    isPublished: data.isPublished ?? true,
  };
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [catalog, setCatalog] = useState<ManhwaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apiRes, firestoreSnap] = await Promise.all([
        fetch('/api/catalog?page=1').then((r) => (r.ok ? r.json() : { items: [] })),
        getDocs(query(collection(db, 'manhwa'), where('isPublished', '==', true), limit(100))).catch(() => null),
      ]);

      const mergedMap = new Map<string, ManhwaItem>();
      const apiItems = (apiRes.items || []) as ManhwaItem[];
      for (const item of apiItems) {
        mergedMap.set(item.id, item);
      }
      if (firestoreSnap) {
        for (const d of firestoreSnap.docs) {
          const normalized = normalizeFirestoreManhwa(d.id, d.data() as Partial<ManhwaItem>);
          mergedMap.set(normalized.id, normalized);
        }
      }

      setCatalog(Array.from(mergedMap.values()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const getTitleById = useCallback(
    async (id: string): Promise<ManhwaItem | null> => {
      const existing = catalog.find((c) => c.id === id);
      if (existing) return existing;

      // Try Firestore first (covers manual records & admin-verified overrides)
      try {
        const fsSnap = await getDoc(doc(db, 'manhwa', id));
        if (fsSnap.exists()) {
          return normalizeFirestoreManhwa(fsSnap.id, fsSnap.data() as Partial<ManhwaItem>);
        }
      } catch {
        // Ignore permission/offline errors and try external adapter
      }

      try {
        const res = await fetch(`/api/catalog/${encodeURIComponent(id)}`);
        if (!res.ok) return null;
        const json = (await res.json()) as { item?: ManhwaItem };
        return json.item || null;
      } catch {
        return null;
      }
    },
    [catalog]
  );

  return (
    <CatalogContext.Provider value={{ catalog, loading, error, refreshCatalog: loadCatalog, getTitleById }}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
