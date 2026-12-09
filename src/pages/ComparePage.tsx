import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';
import { usePageMeta } from '../lib/usePageMeta';
import type { ManhwaItem } from '../types/manhwa';

export function ComparePage() {
  usePageMeta({
    title: 'Compare Manhwa',
    description: 'Compare up to four manhwa side-by-side across genres, themes, protagonists, romance levels, and chapters.',
    canonicalPath: '/compare',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const { catalog, getTitleById } = useCatalog();

  const initialIds = useMemo(
    () =>
      (searchParams.get('ids') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4),
    [searchParams]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(initialIds);
  const [extraItems, setExtraItems] = useState<Record<string, ManhwaItem>>({});
  const [pickerId, setPickerId] = useState('');

  useEffect(() => {
    if (catalog.length === 0) return;
    setSelectedIds((prev) => {
      if (prev.length >= 2) return prev;
      if (prev.length === 1) {
        const second = catalog.find((c) => c.id !== prev[0])?.id;
        return second ? [prev[0], second] : prev;
      }
      if (initialIds.length === 1) {
        const second = catalog.find((c) => c.id !== initialIds[0])?.id;
        return second ? [initialIds[0], second] : initialIds;
      }
      if (initialIds.length >= 2) return initialIds;
      return catalog.slice(0, 2).map((c) => c.id);
    });
  }, [catalog, initialIds]);

  useEffect(() => {
    const missing = selectedIds.filter(
      (id) => !catalog.some((c) => c.id === id) && !extraItems[id]
    );
    if (missing.length === 0) return;
    let active = true;
    Promise.all(missing.map((id) => getTitleById(id))).then((resolved) => {
      if (!active) return;
      const patch: Record<string, ManhwaItem> = {};
      for (const item of resolved) {
        if (item) patch[item.id] = item;
      }
      if (Object.keys(patch).length > 0) {
        setExtraItems((prev) => ({ ...prev, ...patch }));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedIds, catalog, extraItems, getTitleById]);

  const comparedItems = useMemo(
    () =>
      selectedIds
        .map((id) => catalog.find((c) => c.id === id) || extraItems[id])
        .filter((x): x is ManhwaItem => Boolean(x)),
    [catalog, extraItems, selectedIds]
  );

  const addTitle = (id: string) => {
    if (!id || selectedIds.includes(id) || selectedIds.length >= 4) return;
    const next = [...selectedIds, id];
    setSelectedIds(next);
    setSearchParams({ ids: next.join(',') }, { replace: true });
    setPickerId('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Editorial Comparison Matrix
          </p>
          <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
            Compare Titles
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Evaluate up to 4 works side-by-side across taxonomy, protagonists, romance, and verified metrics.
          </p>
        </div>

        <div className="flex gap-2">
          <select
            value={pickerId}
            onChange={(e) => addTitle(e.target.value)}
            disabled={selectedIds.length >= 4}
            className="px-3.5 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] max-w-xs"
          >
            <option value="">
              {selectedIds.length >= 4 ? 'Maximum 4 titles selected' : 'Add title to compare...'}
            </option>
            {catalog
              .filter((c) => !selectedIds.includes(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
          </select>
        </div>
      </div>

      {comparedItems.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center text-sm text-[var(--text-secondary)]">
          Select at least two titles above to begin comparing.
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-b border-[var(--border-hairline)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)]">
                <th className="p-4 w-44 text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium align-top">
                  Attribute
                </th>
                {comparedItems.map((item) => (
                  <th key={item.id} className="p-4 min-w-[210px] align-top">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/manhwa/${item.id}`} className="font-display text-xl font-semibold text-[var(--text-primary)] hover:text-[#C6A358] transition-colors">
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSelectedIds(selectedIds.filter((id) => id !== item.id))}
                          aria-label={`Remove ${item.title}`}
                          className="text-[var(--text-muted)] hover:text-rose-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="w-28 border border-[var(--border-hairline)]">
                        <ManhwaCover src={item.coverImage} alt={item.title} title={item.title} />
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Genres</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 text-[var(--text-secondary)]">{item.genres.join(', ') || '—'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Themes</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 text-[var(--text-secondary)]">{item.themes.join(', ') || '—'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Protagonist</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 text-[var(--text-secondary)]">{item.protagonistTypes.join(', ') || 'Unspecified'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Romance Level</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 capitalize text-[var(--text-secondary)]">{item.romanceLevel}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Publication Status</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 capitalize text-[var(--text-secondary)]">{item.publicationStatus}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Provider Rating</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 font-mono-tabular text-[#C6A358] font-medium">
                    {item.externalScore ? `${item.externalScore.toFixed(1)} / 10` : 'Unrated'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Chapter Count</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 font-mono-tabular text-[var(--text-secondary)]">
                    {item.chapterCount ?? 'Unknown'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Release Year</td>
                {comparedItems.map((item) => (
                  <td key={item.id} className="p-4 font-mono-tabular text-[var(--text-secondary)]">
                    {item.releaseYear ?? 'Unknown'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
