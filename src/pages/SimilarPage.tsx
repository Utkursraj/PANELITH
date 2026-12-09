import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { rankSimilarTitles } from '../lib/similarity';
import { usePageMeta } from '../lib/usePageMeta';
import type { ManhwaItem } from '../types/manhwa';

export function SimilarPage() {
  usePageMeta({
    title: 'Similar Manhwa',
    description: 'Discover manhwa similar in plot themes, protagonist archetypes, atmosphere, and romance levels.',
    canonicalPath: '/similar',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const { catalog, getTitleById } = useCatalog();
  const urlId = searchParams.get('id') || '';
  const [selectedId, setSelectedId] = useState(urlId || catalog[0]?.id || '');
  const [baseTitle, setBaseTitle] = useState<ManhwaItem | null>(null);
  const [matches, setMatches] = useState<
    Array<{ manhwa: ManhwaItem; similarityScore: number; reasons: string[]; differences?: string[] }>
  >([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (urlId && urlId !== selectedId) {
      setSelectedId(urlId);
    } else if (!selectedId && catalog.length > 0) {
      setSelectedId(catalog[0].id);
    }
  }, [urlId, catalog, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoading(true);

    async function compute() {
      try {
        const res = await fetch(`/api/catalog/${encodeURIComponent(selectedId)}/similar`);
        if (res.ok) {
          const json = await res.json();
          if (!active) return;
          setBaseTitle(json.base || null);
          setMatches(json.matches || []);
          return;
        }
      } catch {
        // Fallback to local similarity computation
      }

      const resolvedBase = await getTitleById(selectedId);
      if (!active) return;
      setBaseTitle(resolvedBase);
      if (resolvedBase) {
        setMatches(rankSimilarTitles(resolvedBase, catalog, 12));
      } else {
        setMatches([]);
      }
    }

    compute().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedId, catalog, getTitleById]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Read-Alike Index
          </p>
          <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
            Similar Works
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Match plot themes, protagonist archetypes, atmosphere, and romance levels against any catalog title.
          </p>
        </div>
        <div className="w-full md:w-80">
          <label htmlFor="similar-select" className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Reference Title
          </label>
          <select
            id="similar-select"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setSearchParams({ id: e.target.value });
            }}
            className="w-full px-3.5 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
          >
            {catalog.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
        </div>
      </div>

      {baseTitle && (
        <div className="border-l-2 border-[#C6A358] bg-[var(--bg-surface)] p-5 space-y-1">
          <p className="text-[11px] uppercase tracking-wider font-mono-tabular text-[#C6A358]">Matching Against</p>
          <h2 className="font-display text-2xl font-semibold">{baseTitle.title}</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Genres: {baseTitle.genres.join(', ') || '—'} · Themes: {baseTitle.themes.join(', ') || '—'} · Protagonist: {baseTitle.protagonistTypes.join(', ') || 'Unspecified'}
          </p>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center text-sm text-[var(--text-secondary)]">
          No overlapping catalog matches found for this selection yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-8">
          {matches.map((m) => (
            <ManhwaCard
              key={m.manhwa.id}
              manhwa={m.manhwa}
              subtitleNote={[...m.reasons.slice(0, 2), ...(m.differences ? m.differences.slice(0, 1) : [])].join(' · ')}
            />
          ))}
        </div>
      )}
    </div>
  );
}
