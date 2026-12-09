import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search as SearchIcon, Shuffle, SlidersHorizontal, X } from 'lucide-react';
import { ART_STYLES, GENRES, PROTAGONIST_TYPES, READING_MOODS, THEMES } from '../lib/constants';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { usePageMeta } from '../lib/usePageMeta';
import type { DiscoverFilters, ProtagonistGender, PublicationStatus, RomanceLevel } from '../types/manhwa';

const INITIAL_FILTERS: DiscoverFilters = {
  query: '',
  genres: [],
  excludeGenres: [],
  themes: [],
  excludeThemes: [],
  protagonistTypes: [],
  protagonistGender: '',
  romanceLevel: '',
  excludeRomance: false,
  publicationStatus: '',
  minChapters: null,
  maxChapters: null,
  releaseYearMin: null,
  releaseYearMax: null,
  minRating: null,
  artStyle: '',
  readingMood: '',
  sortBy: 'popularity',
};

const PAGE_SIZE = 20;

function parseParamsToFilters(sp: URLSearchParams): DiscoverFilters {
  const num = (k: string) => {
    const v = sp.get(k);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const list = (k: string) => {
    const v = sp.get(k);
    return v ? v.split(',').map((s) => s.trim()).filter(Boolean) : [];
  };
  return {
    ...INITIAL_FILTERS,
    query: sp.get('q') || '',
    genres: list('genre'),
    excludeGenres: list('exGenre'),
    themes: list('theme'),
    excludeThemes: list('exTheme'),
    protagonistTypes: list('mc'),
    protagonistGender: (sp.get('gender') as ProtagonistGender | null) || '',
    romanceLevel: (sp.get('romance') as RomanceLevel | null) || '',
    excludeRomance: sp.get('noRomance') === '1',
    publicationStatus: (sp.get('status') as PublicationStatus | null) || '',
    minChapters: num('minCh'),
    maxChapters: num('maxCh'),
    releaseYearMin: num('yearFrom'),
    releaseYearMax: num('yearTo'),
    minRating: num('minRating'),
    artStyle: sp.get('art') || '',
    readingMood: sp.get('mood') || '',
    sortBy: (sp.get('sort') as DiscoverFilters['sortBy'] | null) || 'popularity',
  };
}

function filtersToParams(f: DiscoverFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query.trim()) p.set('q', f.query.trim());
  if (f.genres.length) p.set('genre', f.genres.join(','));
  if (f.excludeGenres.length) p.set('exGenre', f.excludeGenres.join(','));
  if (f.themes.length) p.set('theme', f.themes.join(','));
  if (f.excludeThemes.length) p.set('exTheme', f.excludeThemes.join(','));
  if (f.protagonistTypes.length) p.set('mc', f.protagonistTypes.join(','));
  if (f.protagonistGender) p.set('gender', f.protagonistGender);
  if (f.romanceLevel) p.set('romance', f.romanceLevel);
  if (f.excludeRomance) p.set('noRomance', '1');
  if (f.publicationStatus) p.set('status', f.publicationStatus);
  if (f.minChapters !== null) p.set('minCh', String(f.minChapters));
  if (f.maxChapters !== null) p.set('maxCh', String(f.maxChapters));
  if (f.releaseYearMin !== null) p.set('yearFrom', String(f.releaseYearMin));
  if (f.releaseYearMax !== null) p.set('yearTo', String(f.releaseYearMax));
  if (f.minRating !== null) p.set('minRating', String(f.minRating));
  if (f.artStyle) p.set('art', f.artStyle);
  if (f.readingMood) p.set('mood', f.readingMood);
  if (f.sortBy !== 'popularity') p.set('sort', f.sortBy);
  return p;
}

export function DiscoverPage() {
  usePageMeta({
    title: 'Discover Manhwa — PANELITH',
    description:
      'Filter verified Korean manhwa by genre, theme, protagonist archetype, chapter bounds, romance level, and hard exclusions.',
    canonicalPath: '/discover',
  });

  const { catalog, loading } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<DiscoverFilters>(() => parseParamsToFilters(searchParams));
  const [applied, setApplied] = useState<DiscoverFilters>(() => parseParamsToFilters(searchParams));
  const [refineOpen, setRefineOpen] = useState(false);
  const [page, setPage] = useState(1);

  const searchKey = searchParams.toString();
  useEffect(() => {
    const parsed = parseParamsToFilters(new URLSearchParams(searchKey));
    setDraft(parsed);
    setApplied(parsed);
    setPage(1);
  }, [searchKey]);

  useEffect(() => {
    if (location.hash === '#genres') {
      const el = document.getElementById('genres');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleApply = () => {
    setApplied(draft);
    setPage(1);
    setSearchParams(filtersToParams(draft), { replace: true });
    setRefineOpen(false);
  };

  const handleReset = () => {
    setDraft(INITIAL_FILTERS);
    setApplied(INITIAL_FILTERS);
    setPage(1);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const quickToggleGenre = (genre: string) => {
    const nextGenres = toggleArr(applied.genres, genre);
    const next = {
      ...applied,
      genres: nextGenres,
      excludeGenres: applied.excludeGenres.filter((x) => x !== genre),
    };
    setDraft(next);
    setApplied(next);
    setPage(1);
    setSearchParams(filtersToParams(next), { replace: true });
  };

  const activeConstraintCount = useMemo(() => {
    let n = 0;
    n += applied.excludeGenres.length;
    n += applied.themes.length;
    n += applied.excludeThemes.length;
    n += applied.protagonistTypes.length;
    if (applied.protagonistGender) n++;
    if (applied.romanceLevel) n++;
    if (applied.excludeRomance) n++;
    if (applied.minChapters !== null) n++;
    if (applied.maxChapters !== null) n++;
    if (applied.releaseYearMin !== null) n++;
    if (applied.releaseYearMax !== null) n++;
    if (applied.minRating !== null) n++;
    if (applied.artStyle) n++;
    if (applied.readingMood) n++;
    return n;
  }, [applied]);

  const results = useMemo(() => {
    const filtered = catalog.filter((item) => {
      if (applied.query.trim()) {
        const q = applied.query.trim().toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.alternativeTitles.some((a) => a.toLowerCase().includes(q)) ||
          item.synopsis.toLowerCase().includes(q);
        if (!hit) return false;
      }

      if (applied.excludeRomance) {
        if (
          item.genres.some((g) => g.toLowerCase() === 'romance') ||
          item.romanceLevel === 'moderate' ||
          item.romanceLevel === 'heavy'
        ) {
          return false;
        }
      }
      for (const exG of applied.excludeGenres) {
        if (item.genres.some((g) => g.toLowerCase() === exG.toLowerCase())) return false;
      }
      for (const exT of applied.excludeThemes) {
        if (item.themes.some((t) => t.toLowerCase() === exT.toLowerCase())) return false;
      }

      for (const g of applied.genres) {
        if (!item.genres.some((ig) => ig.toLowerCase() === g.toLowerCase())) return false;
      }
      for (const t of applied.themes) {
        if (!item.themes.some((it) => it.toLowerCase() === t.toLowerCase())) return false;
      }
      for (const p of applied.protagonistTypes) {
        if (!item.protagonistTypes.some((ip) => ip.toLowerCase() === p.toLowerCase())) return false;
      }

      if (applied.protagonistGender && item.protagonistGender !== applied.protagonistGender) {
        return false;
      }
      if (applied.romanceLevel && item.romanceLevel !== applied.romanceLevel) {
        return false;
      }
      if (applied.publicationStatus && item.publicationStatus !== applied.publicationStatus) {
        return false;
      }
      if (applied.minChapters !== null && (item.chapterCount === null || item.chapterCount < applied.minChapters)) {
        return false;
      }
      if (applied.maxChapters !== null && (item.chapterCount === null || item.chapterCount > applied.maxChapters)) {
        return false;
      }
      if (applied.releaseYearMin !== null && (item.releaseYear === null || item.releaseYear < applied.releaseYearMin)) {
        return false;
      }
      if (applied.releaseYearMax !== null && (item.releaseYear === null || item.releaseYear > applied.releaseYearMax)) {
        return false;
      }
      if (applied.minRating !== null && (item.externalScore === null || item.externalScore < applied.minRating)) {
        return false;
      }
      if (applied.artStyle && item.artStyle !== applied.artStyle) {
        return false;
      }
      if (applied.readingMood && !item.readingMoods.includes(applied.readingMood)) {
        return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      switch (applied.sortBy) {
        case 'rating':
          return (b.externalScore || 0) - (a.externalScore || 0);
        case 'newest':
          return (b.releaseYear || 0) - (a.releaseYear || 0);
        case 'chapters':
          return (b.chapterCount || 0) - (a.chapterCount || 0);
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return (b.popularity || 0) - (a.popularity || 0);
      }
    });
  }, [catalog, applied]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const pagedResults = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSurpriseMe = () => {
    const pool = results.length > 0 ? results : catalog;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    navigate(`/manhwa/${pick.id}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Catalog Archive · {catalog.length} Verified Works
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)] leading-none">
            Discover Manhwa
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSurpriseMe}
            disabled={catalog.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[#C6A358] disabled:opacity-40 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#C6A358]" /> Surprise Me
          </button>
          <button
            type="button"
            onClick={() => setRefineOpen((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-[2px] border transition-colors ${
              refineOpen || activeConstraintCount > 0
                ? 'border-[#C6A358] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Refine Filters
            {activeConstraintCount > 0 && (
              <span className="font-mono-tabular text-[#C6A358]">({activeConstraintCount})</span>
            )}
          </button>
          {(activeConstraintCount > 0 || applied.genres.length > 0 || applied.query || applied.publicationStatus) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Genre & Control Bar */}
      <div id="genres" className="space-y-5 scroll-mt-20">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--border-hairline)] pb-4">
          <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-mono-tabular">
            Genres
          </span>
          {GENRES.map((g) => {
            const active = applied.genres.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => quickToggleGenre(g)}
                className={`text-xs transition-colors pb-0.5 ${
                  active
                    ? 'text-[#C6A358] font-medium border-b border-[#C6A358]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleApply();
            }}
            className="relative flex-1 max-w-md"
          >
            <SearchIcon className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-0 top-1/2 -translate-y-1/2" />
            <input
              id="disc-q"
              type="text"
              value={draft.query}
              onChange={(e) => setDraft({ ...draft, query: e.target.value })}
              placeholder="Filter by title, alternative name, or synopsis..."
              className="w-full pl-6 pr-8 py-2 text-xs bg-transparent border-b border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
            {draft.query && (
              <button
                type="button"
                onClick={() => {
                  const next = { ...applied, query: '' };
                  setDraft(next);
                  setApplied(next);
                  setSearchParams(filtersToParams(next), { replace: true });
                }}
                aria-label="Clear filter query"
                className="absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-mono-tabular text-[var(--text-muted)]">
              {results.length} {results.length === 1 ? 'title' : 'titles'}
            </span>

            <select
              aria-label="Publication status"
              value={applied.publicationStatus}
              onChange={(e) => {
                const val = e.target.value as PublicationStatus | '';
                const next = { ...applied, publicationStatus: val };
                setDraft(next);
                setApplied(next);
                setPage(1);
                setSearchParams(filtersToParams(next), { replace: true });
              }}
              className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              <option value="">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="ongoing">Ongoing</option>
              <option value="hiatus">Hiatus</option>
            </select>

            <select
              id="disc-sort"
              aria-label="Sort catalog"
              value={applied.sortBy}
              onChange={(e) => {
                const val = e.target.value as DiscoverFilters['sortBy'];
                const next = { ...applied, sortBy: val };
                setDraft({ ...draft, sortBy: val });
                setApplied(next);
                setPage(1);
                setSearchParams(filtersToParams(next), { replace: true });
              }}
              className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="newest">Sort: Release Year</option>
              <option value="chapters">Sort: Chapter Count</option>
              <option value="title">Sort: Title (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Collapsible Advanced Constraint Panel */}
      {refineOpen && (
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 rounded-[2px] space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Precision Constraints &amp; Exclusions
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Hard exclusions strictly remove matching titles from catalog results.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRefineOpen(false)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Romance Level
              </label>
              <select
                value={draft.romanceLevel}
                onChange={(e) => setDraft({ ...draft, romanceLevel: e.target.value as RomanceLevel | '' })}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="">Any level</option>
                <option value="none">None</option>
                <option value="minimal">Minimal</option>
                <option value="moderate">Moderate</option>
                <option value="heavy">Heavy</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Protagonist Lead
              </label>
              <select
                value={draft.protagonistGender}
                onChange={(e) => setDraft({ ...draft, protagonistGender: e.target.value as ProtagonistGender | '' })}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="">Any lead</option>
                <option value="male">Male Protagonist</option>
                <option value="female">Female Protagonist</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Reading Mood
              </label>
              <select
                value={draft.readingMood}
                onChange={(e) => setDraft({ ...draft, readingMood: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="">Any mood</option>
                {READING_MOODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Art Format
              </label>
              <select
                value={draft.artStyle}
                onChange={(e) => setDraft({ ...draft, artStyle: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="">Any format</option>
                {ART_STYLES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Min Chapters
              </label>
              <input
                type="number"
                min={0}
                value={draft.minChapters ?? ''}
                onChange={(e) => setDraft({ ...draft, minChapters: e.target.value ? Number(e.target.value) : null })}
                placeholder="e.g. 50"
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Max Chapters
              </label>
              <input
                type="number"
                min={0}
                value={draft.maxChapters ?? ''}
                onChange={(e) => setDraft({ ...draft, maxChapters: e.target.value ? Number(e.target.value) : null })}
                placeholder="e.g. 250"
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Release Year Range
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1990}
                  max={2030}
                  value={draft.releaseYearMin ?? ''}
                  onChange={(e) => setDraft({ ...draft, releaseYearMin: e.target.value ? Number(e.target.value) : null })}
                  placeholder="From"
                  className="w-full px-2.5 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
                />
                <input
                  type="number"
                  min={1990}
                  max={2030}
                  value={draft.releaseYearMax ?? ''}
                  onChange={(e) => setDraft({ ...draft, releaseYearMax: e.target.value ? Number(e.target.value) : null })}
                  placeholder="To"
                  className="w-full px-2.5 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Minimum Score
              </label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={draft.minRating ?? ''}
                onChange={(e) => setDraft({ ...draft, minRating: e.target.value ? Number(e.target.value) : null })}
                placeholder="e.g. 7.5"
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 border-t border-[var(--border-hairline)] pt-5">
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Themes</p>
              <div className="flex flex-wrap gap-1.5">
                {THEMES.map((t) => {
                  const active = draft.themes.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDraft({ ...draft, themes: toggleArr(draft.themes, t) })}
                      className={`px-2.5 py-1 text-[11px] rounded-[2px] border transition-colors ${
                        active
                          ? 'bg-[#C6A358] border-[#C6A358] text-[#0B0B0D] font-medium'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Protagonist Traits</p>
              <div className="flex flex-wrap gap-1.5">
                {PROTAGONIST_TYPES.map((p) => {
                  const active = draft.protagonistTypes.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDraft({ ...draft, protagonistTypes: toggleArr(draft.protagonistTypes, p) })}
                      className={`px-2.5 py-1 text-[11px] rounded-[2px] border transition-colors ${
                        active
                          ? 'bg-[#7D6BA3] border-[#7D6BA3] text-[#F2EFE9]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Exclude Genres</p>
              <div className="flex flex-wrap gap-1.5">
                {GENRES.slice(0, 10).map((g) => {
                  const active = draft.excludeGenres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          excludeGenres: toggleArr(draft.excludeGenres, g),
                          genres: draft.genres.filter((x) => x !== g),
                        })
                      }
                      className={`px-2.5 py-1 text-[11px] rounded-[2px] border transition-colors ${
                        active
                          ? 'bg-rose-700/80 border-rose-500 text-white'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      −{g}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.excludeRomance}
                  onChange={(e) => setDraft({ ...draft, excludeRomance: e.target.checked })}
                  className="accent-[#7D6BA3]"
                />
                Strictly exclude Romance titles
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Reset All
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] rounded-[2px] hover:opacity-90"
            >
              Apply Constraints
            </button>
          </div>
        </section>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[3/4] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
              <div className="h-4 w-3/4 bg-[var(--bg-surface)] animate-pulse" />
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            No catalog works satisfy all active constraints
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Explicit exclusions and bounds are strictly enforced. Relax one criterion or reset filters to broaden your search.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-5 py-2 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] rounded-[2px]"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-6 gap-y-10">
            {pagedResults.map((item) => (
              <ManhwaCard key={item.id} manhwa={item} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-6 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-1.5 text-xs rounded-[2px] border border-[var(--border-hairline)] disabled:opacity-40 hover:border-[var(--text-primary)]"
              >
                Previous
              </button>
              <span className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-1.5 text-xs rounded-[2px] border border-[var(--border-hairline)] disabled:opacity-40 hover:border-[var(--text-primary)]"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
