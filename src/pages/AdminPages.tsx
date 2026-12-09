import React, { useCallback, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Database,
  FileWarning,
  Mail,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { ART_STYLES, GENRES, PROTAGONIST_TYPES, THEMES } from '../lib/constants';
import { isValidHttpOrEmpty, sanitizeHttpUrl, sanitizeMediaUrl } from '../lib/urlSafety';
import { usePageMeta } from '../lib/usePageMeta';
import type {
  AdminActivityLog,
  ExternalSourceStatus,
  FeedbackMessage,
  ManhwaItem,
  ProtagonistGender,
  PublicationStatus,
  ReportItem,
  ReviewItem,
  RomanceLevel,
  UserAccount,
  VerificationStatus,
} from '../types/manhwa';

async function logAdminAction(
  adminUid: string | undefined,
  adminEmail: string | null | undefined,
  action: string,
  targetType: AdminActivityLog['targetType'],
  targetId: string,
  summary: string
) {
  if (!adminUid) return;
  const safeTargetId = (targetId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'unknown').slice(0, 128);
  await addDoc(collection(db, 'admin_activity_logs'), {
    adminUid: adminUid.slice(0, 128),
    adminEmail: (adminEmail || 'admin').slice(0, 254),
    action: action.slice(0, 80),
    targetType,
    targetId: safeTargetId,
    summary: summary.slice(0, 400),
    createdAt: serverTimestamp(),
  }).catch(() => undefined);
}

function AdminNav() {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3.5 py-2 text-[11px] font-mono-tabular uppercase tracking-[0.12em] rounded-[2px] border whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-[#C6A358] border-[#C6A358] text-[#0B0B0D] font-semibold'
        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="space-y-4 border-b border-[var(--border-hairline)] pb-6">
      <div className="flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">
        <Shield className="w-3.5 h-3.5" /> Panelith Curation Desk
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Admin sections">
        <NavLink to="/admin" end className={linkClass}>Overview</NavLink>
        <NavLink to="/admin/manhwa" className={linkClass}>Catalog Management</NavLink>
        <NavLink to="/admin/users" className={linkClass}>Users & Roles</NavLink>
        <NavLink to="/admin/reports" className={linkClass}>Reports & Inbox</NavLink>
        <NavLink to="/admin/data-sources" className={linkClass}>Data Sources</NavLink>
      </nav>
    </div>
  );
}

export function AdminOverviewPage() {
  usePageMeta({ title: 'Admin Overview — PANELITH', description: 'Platform metrics and audit log.', canonicalPath: '/admin' });
  const { catalog } = useCatalog();
  const [counts, setCounts] = useState({ users: 0, firestoreManhwa: 0, reviews: 0, openReports: 0, openFeedback: 0 });
  const [sources, setSources] = useState<ExternalSourceStatus[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'manhwa'), limit(100))),
      getDocs(query(collection(db, 'reviews'), limit(100))),
      getDocs(query(collection(db, 'reports'), limit(100))),
      getDocs(query(collection(db, 'feedback_messages'), limit(100))),
      getDocs(query(collection(db, 'admin_activity_logs'), orderBy('createdAt', 'desc'), limit(20))).catch(() => null),
      fetch('/api/sources/health').then((r) => (r.ok ? r.json() : { sources: [] })),
    ])
      .then(([u, m, rev, rep, fb, logSnap, src]) => {
        setCounts({
          users: u.size,
          firestoreManhwa: m.size,
          reviews: rev.size,
          openReports: rep.docs.filter((d) => d.data().status === 'open').length,
          openFeedback: fb.docs.filter((d) => d.data().status === 'new').length,
        });
        if (logSnap) {
          setLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminActivityLog, 'id'>) })));
        }
        setSources(src.sources || []);
      })
      .catch((err) => console.error('Admin metrics load error:', err));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <AdminNav />
      <h1 className="font-display text-3xl sm:text-4xl font-semibold">Platform Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)] rounded-[2px]">
        <div className="p-5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">Registered Users</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">{counts.users}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">Catalog (Live / DB)</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#C6A358] mt-1">
            {catalog.length} / {counts.firestoreManhwa}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">Reviews</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1">{counts.reviews}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">Open Reports</p>
          <p className="font-mono-tabular text-2xl font-semibold text-rose-400 mt-1">{counts.openReports}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">Unread Inbox</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#7D6BA3] mt-1">{counts.openFeedback}</p>
        </div>
      </div>

      <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">External Source Adapter Health</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sources.map((s) => (
            <div key={s.id} className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-primary)]">{s.name}</span>
                <span className={s.status === 'healthy' ? 'text-emerald-400' : 'text-amber-400'}>
                  {s.status.toUpperCase()}
                </span>
              </div>
              <p className="text-[var(--text-muted)]">{s.attribution}</p>
              <p className="font-mono-tabular text-[var(--text-muted)]">
                Latency: {s.latencyMs !== null ? `${s.latencyMs}ms` : 'Not queried yet'}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#C6A358]" /> Recent Admin Audit Log
        </h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No audit events recorded yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] text-xs">
            {logs.map((entry) => (
              <div key={entry.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono-tabular text-[#C6A358] font-semibold">{entry.action}</span>{' '}
                  <span className="text-[var(--text-primary)]">{entry.summary}</span>
                </div>
                <span className="text-[var(--text-muted)] font-mono-tabular">
                  {entry.adminEmail} · {entry.targetType}/{entry.targetId}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminManhwaPage() {
  usePageMeta({ title: 'Catalog Management — PANELITH Admin', description: 'Import and curate verified manhwa metadata.', canonicalPath: '/admin/manhwa' });
  const { user, getIdToken } = useAuth();
  const { catalog, refreshCatalog } = useCatalog();

  const [records, setRecords] = useState<ManhwaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [importQuery, setImportQuery] = useState('');
  const [importSource, setImportSource] = useState<'anilist' | 'mangadex'>('anilist');
  const [externalCandidates, setExternalCandidates] = useState<ManhwaItem[]>([]);
  const [externalError, setExternalError] = useState<string | null>(null);
  const [fetchingExternal, setFetchingExternal] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [altTitlesText, setAltTitlesText] = useState('');
  const [author, setAuthor] = useState('');
  const [artist, setArtist] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genres, setGenres] = useState<string[]>(['Action', 'Fantasy']);
  const [themes, setThemes] = useState<string[]>([]);
  const [protagonistTypes, setProtagonistTypes] = useState<string[]>([]);
  const [protagonistGender, setProtagonistGender] = useState<ProtagonistGender>('unknown');
  const [artStyle, setArtStyle] = useState('Full Color Webtoon');
  const [romanceLevel, setRomanceLevel] = useState<RomanceLevel>('none');
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('ongoing');
  const [chapterCount, setChapterCount] = useState<string>('');
  const [releaseYear, setReleaseYear] = useState<string>('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [officialPlatform, setOfficialPlatform] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');
  const [isPublished, setIsPublished] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAltTitlesText('');
    setAuthor('');
    setArtist('');
    setSynopsis('');
    setGenres(['Action', 'Fantasy']);
    setThemes([]);
    setProtagonistTypes([]);
    setProtagonistGender('unknown');
    setArtStyle('Full Color Webtoon');
    setRomanceLevel('none');
    setPublicationStatus('ongoing');
    setChapterCount('');
    setReleaseYear('');
    setOfficialUrl('');
    setOfficialPlatform('');
    setCoverImage('');
    setVerificationStatus('verified');
    setIsPublished(true);
    setFormError(null);
  };

  const loadPersistedRecords = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'manhwa'), limit(100)));
      setRecords(
        snap.docs.map((d) => ({
          ...(d.data() as ManhwaItem),
          id: d.id,
        }))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'manhwa');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPersistedRecords();
  }, [loadPersistedRecords]);

  const persistManhwaToFirestore = async (item: Partial<ManhwaItem> & { id: string; title: string }, isNew: boolean) => {
    const cleanId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
    const payload: Record<string, unknown> = {
      id: cleanId,
      title: item.title.slice(0, 200),
      alternativeTitles: (item.alternativeTitles || []).slice(0, 15),
      synopsis: (item.synopsis || '').slice(0, 4000),
      author: (item.author || 'Unknown').slice(0, 120),
      artist: (item.artist || 'Unknown').slice(0, 120),
      genres: (item.genres || []).slice(0, 15),
      themes: (item.themes || []).slice(0, 25),
      protagonistTypes: (item.protagonistTypes || []).slice(0, 10),
      protagonistGender: item.protagonistGender || 'unknown',
      romanceLevel: item.romanceLevel || 'unknown',
      publicationStatus: item.publicationStatus || 'unknown',
      chapterCount: item.chapterCount ?? null,
      releaseYear: item.releaseYear ?? null,
      externalScore: item.externalScore ?? null,
      popularity: item.popularity ?? null,
      artStyle: (item.artStyle || 'Full Color Webtoon').slice(0, 80),
      readingMoods: (item.readingMoods || []).slice(0, 10),
      contentWarnings: (item.contentWarnings || []).slice(0, 10),
      coverImage: sanitizeMediaUrl(item.coverImage || '').slice(0, 500),
      bannerImage: sanitizeMediaUrl(item.bannerImage || '').slice(0, 500),
      officialUrl: sanitizeHttpUrl(item.officialUrl || item.officialLinks?.[0]?.url || '').slice(0, 500),
      officialPlatform: (item.officialPlatform || item.officialLinks?.[0]?.platform || '').slice(0, 80),
      sourceName: item.sourceName || 'manual',
      sourceId: (item.sourceId || cleanId).slice(0, 128),
      sourceUrl: sanitizeHttpUrl(item.sourceUrl || '').slice(0, 500),
      lastVerifiedAt: new Date().toISOString(),
      verificationStatus: item.verificationStatus || 'verified',
      isPublished: item.isPublished ?? true,
      updatedAt: serverTimestamp(),
    };

    try {
      if (isNew) {
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'manhwa', cleanId), payload);
      } else {
        await updateDoc(doc(db, 'manhwa', cleanId), payload);
      }
      await logAdminAction(
        user?.uid,
        user?.email,
        isNew ? 'create_manhwa' : 'update_manhwa',
        'manhwa',
        cleanId,
        `${isNew ? 'Added' : 'Updated'} catalog record "${item.title}" (${item.sourceName || 'manual'})`
      );
      await loadPersistedRecords();
      await refreshCatalog();
      setFeedback(`Saved "${item.title}" to Firestore catalog.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `manhwa/${cleanId}`);
    }
  };

  const handleFetchExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFetchingExternal(true);
    setExternalError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/sources/fetch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ source: importSource, query: importQuery }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Provider query failed (${res.status})`);
      }
      setExternalCandidates(json.items || []);
    } catch (err) {
      setExternalError(err instanceof Error ? err.message : 'Unable to query external provider.');
    } finally {
      setFetchingExternal(false);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Canonical Title is required.');
      return;
    }
    if (!isValidHttpOrEmpty(officialUrl)) {
      setFormError('Official Reading URL must start with https:// or http://.');
      return;
    }
    if (coverImage.trim() && !sanitizeMediaUrl(coverImage)) {
      setFormError('Cover Image URL must be a valid https://, http://, or /api/media/cover URL.');
      return;
    }

    if (!editingId) {
      const lower = trimmedTitle.toLowerCase();
      const dup = [...records, ...catalog].find((r) => r.title.trim().toLowerCase() === lower);
      if (dup) {
        setFormError(`Duplicate check: "${dup.title}" already exists in the catalog (${dup.id}). Edit it instead.`);
        return;
      }
    }

    const id = editingId || `man_${Date.now()}`;
    const existing = records.find((r) => r.id === id);
    await persistManhwaToFirestore(
      {
        id,
        title: trimmedTitle,
        alternativeTitles: altTitlesText.split(',').map((s) => s.trim()).filter(Boolean),
        author: author.trim() || 'Unknown',
        artist: artist.trim() || 'Unknown',
        synopsis: synopsis.trim(),
        genres,
        themes,
        protagonistTypes,
        protagonistGender,
        artStyle,
        romanceLevel,
        publicationStatus,
        chapterCount: chapterCount ? Number(chapterCount) : null,
        releaseYear: releaseYear ? Number(releaseYear) : null,
        officialUrl: officialUrl.trim(),
        officialPlatform: officialPlatform.trim(),
        coverImage: coverImage.trim(),
        sourceName: existing?.sourceName || 'manual',
        sourceId: existing?.sourceId || id,
        sourceUrl: existing?.sourceUrl || '',
        verificationStatus,
        isPublished,
      },
      !existing
    );
    resetForm();
  };

  const loadIntoEditor = (item: ManhwaItem) => {
    setFormError(null);
    setEditingId(item.id);
    setTitle(item.title);
    setAltTitlesText((item.alternativeTitles || []).join(', '));
    setAuthor(item.author || '');
    setArtist(item.artist || '');
    setSynopsis(item.synopsis || '');
    setGenres(item.genres || []);
    setThemes(item.themes || []);
    setProtagonistTypes(item.protagonistTypes || []);
    setProtagonistGender(item.protagonistGender || 'unknown');
    setArtStyle(item.artStyle || 'Full Color Webtoon');
    setRomanceLevel(item.romanceLevel || 'unknown');
    setPublicationStatus(item.publicationStatus || 'unknown');
    setChapterCount(item.chapterCount ? String(item.chapterCount) : '');
    setReleaseYear(item.releaseYear ? String(item.releaseYear) : '');
    setOfficialUrl(item.officialUrl || item.officialLinks?.[0]?.url || '');
    setOfficialPlatform(item.officialPlatform || item.officialLinks?.[0]?.platform || '');
    setCoverImage(item.coverImage || '');
    setVerificationStatus(item.verificationStatus || 'verified');
    setIsPublished(item.isPublished ?? true);
  };

  const handleDelete = async (item: ManhwaItem) => {
    try {
      await deleteDoc(doc(db, 'manhwa', item.id));
      await logAdminAction(
        user?.uid,
        user?.email,
        'delete_manhwa',
        'manhwa',
        item.id,
        `Deleted catalog record "${item.title}"`
      );
      await loadPersistedRecords();
      await refreshCatalog();
      setFeedback(`Deleted "${item.title}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `manhwa/${item.id}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <AdminNav />

      {feedback && (
        <div className="rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">Dismiss</button>
        </div>
      )}

      <section className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">Import & Verify from External Providers</h2>
        <form onSubmit={handleFetchExternal} className="flex flex-wrap gap-3">
          <select
            value={importSource}
            onChange={(e) => setImportSource(e.target.value as 'anilist' | 'mangadex')}
            className="px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
          >
            <option value="anilist">AniList GraphQL</option>
            <option value="mangadex">MangaDex API</option>
          </select>
          <input
            type="text"
            value={importQuery}
            onChange={(e) => setImportQuery(e.target.value)}
            placeholder="Search external provider by title..."
            className="flex-1 min-w-[220px] px-3.5 py-2 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
          />
          <button
            type="submit"
            disabled={fetchingExternal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {fetchingExternal ? 'Fetching...' : 'Query Provider'}
          </button>
        </form>

        {externalError && (
          <div className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {externalError}
          </div>
        )}

        {externalCandidates.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {externalCandidates.slice(0, 8).map((c) => (
              <div
                key={c.id}
                className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">{c.title}</p>
                  <p className="text-[var(--text-muted)] font-mono-tabular">
                    {c.sourceName} #{c.sourceId} · {c.publicationStatus} · {c.chapterCount ?? '?'} ch
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => persistManhwaToFirestore(c, !records.some((r) => r.id === c.id))}
                  className="px-3 py-1.5 rounded-[2px] bg-[#C6A358] text-[#0B0B0D] font-semibold shrink-0"
                >
                  Import & Verify
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
        <h2 className="font-display text-xl font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#C6A358]" />
          {editingId ? `Editing Record: ${editingId}` : 'Add Verified Manhwa Record'}
        </h2>

        {formError && (
          <div className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {formError}
          </div>
        )}

        <form onSubmit={handleSaveManual} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Canonical Title *"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="text"
              value={altTitlesText}
              onChange={(e) => setAltTitlesText(e.target.value)}
              placeholder="Alternative Titles (comma-separated)"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Artist"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="number"
              value={chapterCount}
              onChange={(e) => setChapterCount(e.target.value)}
              placeholder="Chapter Count"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-tabular"
            />
            <input
              type="number"
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="Release Year"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-tabular"
            />
            <input
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="Verified Official Reading URL (https://...)"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="text"
              value={officialPlatform}
              onChange={(e) => setOfficialPlatform(e.target.value)}
              placeholder="Official Platform (e.g., WEBTOON, Tapas)"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <input
              type="text"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="Cover Image URL"
              className="px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={protagonistGender}
                onChange={(e) => setProtagonistGender(e.target.value as ProtagonistGender)}
                className="px-2.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
              >
                <option value="unknown">Gender: Unknown</option>
                <option value="male">Male Lead</option>
                <option value="female">Female Lead</option>
                <option value="ensemble">Ensemble</option>
              </select>
              <select
                value={artStyle}
                onChange={(e) => setArtStyle(e.target.value)}
                className="px-2.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
              >
                {ART_STYLES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <select
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                className="px-2.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
              >
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="hiatus">Hiatus</option>
              </select>
              <select
                value={romanceLevel}
                onChange={(e) => setRomanceLevel(e.target.value as RomanceLevel)}
                className="px-2.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
              >
                <option value="none">No Romance</option>
                <option value="minimal">Minimal</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                className="px-2.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
              >
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <textarea
            rows={3}
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="Synopsis..."
            className="w-full px-3.5 py-2 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
          />

          <div className="space-y-2">
            <p className="font-medium text-[var(--text-secondary)]">Genres</p>
            <div className="flex flex-wrap gap-1.5">
              {GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]))}
                  className={`px-2.5 py-1 rounded-[2px] border transition-colors ${
                    genres.includes(g) ? 'bg-[#7D6BA3] border-[#7D6BA3] text-[#F2EFE9]' : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[var(--text-secondary)]">Themes & Protagonist</p>
            <div className="flex flex-wrap gap-1.5">
              {THEMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setThemes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))}
                  className={`px-2.5 py-1 rounded-[2px] border transition-colors ${
                    themes.includes(t) ? 'bg-[#C6A358] border-[#C6A358] text-[#0B0B0D] font-medium' : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
              {PROTAGONIST_TYPES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() =>
                    setProtagonistTypes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]))
                  }
                  className={`px-2.5 py-1 rounded-[2px] border transition-colors ${
                    protagonistTypes.includes(p)
                      ? 'bg-[#F2EFE9] border-[#F2EFE9] text-[#0B0B0D] font-medium'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
              Publish record to public catalog
            </label>
            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-[2px] border border-[var(--border-hairline)]"
                >
                  Cancel Edit
                </button>
              )}
              <button type="submit" className="px-5 py-2 rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] font-semibold">
                {editingId ? 'Update Record' : 'Publish Catalog Record'}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">
          Persisted Firestore Catalog ({records.length})
        </h2>
        {loading ? (
          <p className="text-xs text-[var(--text-muted)]">Loading persisted records...</p>
        ) : records.length === 0 ? (
          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--text-secondary)]">
            No custom or imported manhwa persisted in Firestore yet. Import from AniList/MangaDex or add one above.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {records.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-0.5">
                  <p className="font-display text-base font-medium text-[var(--text-primary)]">{r.title}</p>
                  <p className="text-[var(--text-muted)] font-mono-tabular">
                    {r.id} · {r.sourceName} · {r.verificationStatus} · {r.isPublished ? 'Published' : 'Hidden'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadIntoEditor(r)}
                    className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] hover:border-[#C6A358]/60"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    aria-label={`Delete ${r.title}`}
                    className="p-1.5 text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminUsersPage() {
  usePageMeta({ title: 'Users & Roles — PANELITH Admin', description: 'Manage reader roles and account status.', canonicalPath: '/admin/users' });
  const { user } = useAuth();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [adminIds, setAdminIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const [uSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'admin_roles'), limit(100))),
      ]);
      setUsers(uSnap.docs.map((d) => d.data() as UserAccount));
      setAdminIds(new Set(aSnap.docs.map((d) => d.id)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleRole = async (target: UserAccount) => {
    if (!user) return;
    try {
      if (adminIds.has(target.uid)) {
        await deleteDoc(doc(db, 'admin_roles', target.uid));
        await logAdminAction(user.uid, user.email, 'revoke_admin', 'user', target.uid, `Revoked admin role from ${target.email}`);
      } else {
        await setDoc(doc(db, 'admin_roles', target.uid), {
          uid: target.uid,
          email: target.email,
          role: 'admin',
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        await logAdminAction(user.uid, user.email, 'grant_admin', 'user', target.uid, `Granted admin role to ${target.email}`);
      }
      await loadUsers();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admin_roles/${target.uid}`);
    }
  };

  const toggleStatus = async (target: UserAccount) => {
    if (!user || target.uid === user.uid) return;
    const nextStatus = target.accountStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        accountStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        user.uid,
        user.email,
        nextStatus === 'suspended' ? 'suspend_user' : 'activate_user',
        'user',
        target.uid,
        `Changed accountStatus for ${target.email} to ${nextStatus}`
      );
      await loadUsers();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${target.uid}`);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return u.email.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <AdminNav />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
          <Users className="w-5 h-5 text-[#C6A358]" /> Registered Users & Admin Roles ({filteredUsers.length})
        </h1>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by email or UID..."
          className="px-3.5 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-w-[240px]"
        />
      </div>

      <div className="overflow-x-auto rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]">
              <th className="p-4">UID</th>
              <th className="p-4">Email</th>
              <th className="p-4">Provider</th>
              <th className="p-4">Status</th>
              <th className="p-4">Role</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filteredUsers.map((u) => {
              const hasRole = adminIds.has(u.uid);
              return (
                <tr key={u.uid}>
                  <td className="p-4 font-mono-tabular text-[var(--text-muted)]">{u.uid.slice(0, 12)}...</td>
                  <td className="p-4">{u.email}</td>
                  <td className="p-4">{u.provider}</td>
                  <td className="p-4">
                    <span className={u.accountStatus === 'suspended' ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="p-4 font-semibold">{hasRole ? 'Admin' : 'Reader'}</td>
                  <td className="p-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleRole(u)}
                      className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]"
                    >
                      {hasRole ? 'Revoke Admin' : 'Grant Admin'}
                    </button>
                    {u.uid !== user?.uid && (
                      <button
                        type="button"
                        onClick={() => toggleStatus(u)}
                        className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)] text-rose-300"
                      >
                        {u.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  usePageMeta({ title: 'Reports & Inbox — PANELITH Admin', description: 'Moderate user reports, reviews, and feedback.', canonicalPath: '/admin/reports' });
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackMessage[]>([]);

  const loadModeration = useCallback(async () => {
    try {
      const [repSnap, revSnap, fbSnap] = await Promise.all([
        getDocs(query(collection(db, 'reports'), limit(100))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
        getDocs(query(collection(db, 'feedback_messages'), limit(100))).catch(() => null),
      ]);
      setReports(repSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportItem, 'id'>) })));
      setReviews(revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewItem, 'id'>) })));
      if (fbSnap) {
        setFeedbackItems(fbSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackMessage, 'id'>) })));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reports');
    }
  }, []);

  useEffect(() => {
    loadModeration();
  }, [loadModeration]);

  const updateReportStatus = async (repId: string, status: ReportItem['status']) => {
    try {
      await updateDoc(doc(db, 'reports', repId), { status, updatedAt: serverTimestamp() });
      await logAdminAction(user?.uid, user?.email, 'update_report', 'report', repId, `Marked report ${repId} as ${status}`);
      await loadModeration();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reports/${repId}`);
    }
  };

  const toggleReviewVisibility = async (rev: ReviewItem) => {
    const nextStatus = rev.status === 'published' ? 'hidden' : 'published';
    try {
      await updateDoc(doc(db, 'reviews', rev.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(user?.uid, user?.email, 'moderate_review', 'review', rev.id, `Set review "${rev.title}" to ${nextStatus}`);
      await loadModeration();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${rev.id}`);
    }
  };

  const updateFeedbackStatus = async (msgId: string, status: FeedbackMessage['status']) => {
    try {
      await updateDoc(doc(db, 'feedback_messages', msgId), { status });
      await logAdminAction(user?.uid, user?.email, 'update_feedback', 'feedback', msgId, `Marked feedback ${msgId} as ${status}`);
      await loadModeration();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `feedback_messages/${msgId}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <AdminNav />

      <section className="space-y-4">
        <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
          <FileWarning className="w-5 h-5 text-rose-400" /> User Reports ({reports.length})
        </h1>
        {reports.length === 0 ? (
          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--text-secondary)]">
            No user moderation reports in queue.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {reports.map((r) => (
              <div
                key={r.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {r.targetType.toUpperCase()} ({r.targetId}) · Status: {r.status}
                  </p>
                  <p className="text-[var(--text-secondary)]">Reason: {r.reason}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateReportStatus(r.id, 'resolved')}
                    className="px-3 py-1.5 rounded-[2px] bg-emerald-600 text-white"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(r.id, 'dismissed')}
                    className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
          <Mail className="w-5 h-5 text-[#C6A358]" /> Contact & Feedback Inbox ({feedbackItems.length})
        </h2>
        {feedbackItems.length === 0 ? (
          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--text-secondary)]">
            No feedback submissions yet.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {feedbackItems.map((fb) => (
              <div
                key={fb.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 max-w-2xl">
                  <p className="font-semibold">
                    [{fb.category}] {fb.name} ({fb.email}) · {fb.status}
                  </p>
                  <p className="text-[var(--text-secondary)]">{fb.message}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateFeedbackStatus(fb.id, 'reviewed')}
                    className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)]"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFeedbackStatus(fb.id, 'resolved')}
                    className="px-3 py-1.5 rounded-[2px] bg-emerald-600 text-white"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">Community Review Moderation ({reviews.length})</h2>
        <div className="divide-y divide-[var(--border-hairline)] rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1 max-w-2xl">
                <p className="font-semibold">
                  {rev.title} · {rev.manhwaTitle} ({rev.status})
                </p>
                <p className="text-[var(--text-secondary)] line-clamp-2">{rev.body}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleReviewVisibility(rev)}
                className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)]"
              >
                {rev.status === 'published' ? 'Hide Review' : 'Restore Review'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminDataSourcesPage() {
  usePageMeta({ title: 'Data Sources — PANELITH Admin', description: 'Monitor AniList and MangaDex adapters.', canonicalPath: '/admin/data-sources' });
  const [sources, setSources] = useState<ExternalSourceStatus[]>([]);
  const [checking, setChecking] = useState(false);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/sources/health');
      if (res.ok) {
        const json = await res.json();
        setSources(json.sources || []);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <AdminNav />
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
          <Database className="w-5 h-5 text-[#7D6BA3]" /> External Data Source Adapters
        </h1>
        <button
          type="button"
          onClick={checkHealth}
          disabled={checking}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sources.map((s) => (
          <div key={s.id} className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">{s.name}</h2>
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold font-mono-tabular uppercase tracking-[0.12em]">
                <CheckCircle2 className="w-4 h-4" /> {s.status}
              </span>
            </div>
            <p className="text-[var(--text-secondary)]">Endpoint: {s.baseUrl}</p>
            <p className="text-[var(--text-secondary)]">Attribution: {s.attribution}</p>
            <p className="text-[var(--text-muted)]">Rate Limiting: {s.rateLimitNote}</p>
            <p className="font-mono-tabular text-[var(--text-muted)]">
              Last Checked: {new Date(s.lastCheckedAt).toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
