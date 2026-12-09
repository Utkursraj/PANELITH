import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';
import { usePageMeta } from '../lib/usePageMeta';

type RankingTab =
  | 'top_rated'
  | 'trending'
  | 'popular'
  | 'completed'
  | 'recent'
  | 'hidden_gems'
  | 'action'
  | 'fantasy'
  | 'regression'
  | 'revenge'
  | 'op_mc';

const TABS: Array<{ id: RankingTab; label: string; methodology: string }> = [
  {
    id: 'top_rated',
    label: 'Top Rated',
    methodology: 'Sorted strictly by verified provider score (externalScore), excluding unrated records.',
  },
  {
    id: 'trending',
    label: 'Trending',
    methodology: 'Recent releases (2021+) weighted by current provider popularity and score.',
  },
  {
    id: 'popular',
    label: 'Most Popular',
    methodology: 'Sorted strictly by verified reader count / popularity index from source metadata.',
  },
  {
    id: 'completed',
    label: 'Best Completed',
    methodology: 'Filtered strictly to completed series, ranked by score and popularity.',
  },
  {
    id: 'recent',
    label: 'Ongoing & Active',
    methodology: 'Ongoing series ranked by release year and verified reader popularity.',
  },
  {
    id: 'hidden_gems',
    label: 'Hidden Gems',
    methodology: 'Titles scoring 7.5+ with lower mainstream popularity (< 60,000 readers) to spotlight overlooked works.',
  },
  {
    id: 'action',
    label: 'Best Action',
    methodology: 'Filtered to Action genre and ranked by verified rating.',
  },
  {
    id: 'fantasy',
    label: 'Best Fantasy',
    methodology: 'Filtered to Fantasy genre and ranked by verified rating.',
  },
  {
    id: 'regression',
    label: 'Best Regression',
    methodology: 'Filtered to Regression theme and ranked by verified rating.',
  },
  {
    id: 'revenge',
    label: 'Best Revenge',
    methodology: 'Filtered to Revenge theme and ranked by verified rating.',
  },
  {
    id: 'op_mc',
    label: 'Best OP MC',
    methodology: 'Filtered to Overpowered protagonist archetype and ranked by verified rating.',
  },
];

export function RankingsPage({ defaultTab = 'top_rated' }: { defaultTab?: RankingTab }) {
  const { catalog, loading } = useCatalog();
  const [activeTab, setActiveTab] = useState<RankingTab>(defaultTab);
  const [visibleCount, setVisibleCount] = useState(30);

  useEffect(() => {
    setActiveTab(defaultTab);
    setVisibleCount(30);
  }, [defaultTab]);

  usePageMeta({
    title: activeTab === 'hidden_gems' ? 'Hidden Gems — PANELITH' : 'Catalog Rankings — PANELITH',
    description:
      'Deterministic manhwa rankings computed strictly from verified provider scores, publication statuses, and popularity figures.',
    canonicalPath: activeTab === 'hidden_gems' ? '/hidden-gems' : '/rankings',
  });

  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];

  const ranked = useMemo(() => {
    const base = [...catalog];
    switch (activeTab) {
      case 'top_rated':
        return base
          .filter((m) => m.externalScore !== null)
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'trending':
        return base
          .filter((m) => (m.releaseYear || 0) >= 2021)
          .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      case 'popular':
        return base
          .filter((m) => m.popularity !== null)
          .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      case 'completed':
        return base
          .filter((m) => m.publicationStatus === 'completed')
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'recent':
        return base
          .filter((m) => m.publicationStatus === 'ongoing')
          .sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0) || (b.popularity || 0) - (a.popularity || 0));
      case 'hidden_gems':
        return base
          .filter((m) => (m.externalScore || 0) >= 7.5 && (m.popularity === null || m.popularity < 60000))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'action':
        return base
          .filter((m) => m.genres.includes('Action'))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'fantasy':
        return base
          .filter((m) => m.genres.includes('Fantasy'))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'regression':
        return base
          .filter((m) => m.themes.includes('Regression'))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'revenge':
        return base
          .filter((m) => m.themes.includes('Revenge'))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
      case 'op_mc':
        return base
          .filter((m) => m.protagonistTypes.includes('Overpowered'))
          .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
    }
  }, [catalog, activeTab]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Editorial Index
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)]">
          {activeTab === 'hidden_gems' ? 'Hidden Gems' : 'Catalog Rankings'}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
          Deterministic rankings computed strictly from verified provider scores, publication statuses, and reader counts.
        </p>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[var(--border-hairline)] pb-3">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setVisibleCount(30);
              }}
              className={`pb-1.5 text-xs whitespace-nowrap transition-colors ${
                active
                  ? 'text-[var(--text-primary)] font-medium border-b border-[#C6A358]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="border-l-2 border-[#C6A358] bg-[var(--bg-surface)] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">Methodology: </span>
          {currentTabMeta.methodology}
        </p>
        <span className="font-mono-tabular text-xs text-[var(--text-muted)] shrink-0">
          {ranked.length} titles
        </span>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
          ))}
        </div>
      ) : ranked.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center text-sm text-[var(--text-secondary)]">
          No catalog entries currently match this ranking criteria.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
            {ranked.slice(0, visibleCount).map((item, idx) => (
              <Link
                key={item.id}
                to={`/manhwa/${item.id}`}
                className="group flex items-center gap-4 sm:gap-6 py-4 px-2 -mx-2 hover:bg-[var(--bg-surface)] transition-colors"
              >
                <span className="w-9 text-left font-mono-tabular text-sm font-medium text-[#C6A358] shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="w-14 shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <ManhwaCover src={item.coverImage} alt={item.title} title={item.title} />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] truncate group-hover:text-[#C6A358] transition-colors">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {item.genres.slice(0, 3).join(' · ')}
                    {item.themes.length > 0 ? ` — ${item.themes.slice(0, 3).join(', ')}` : ''}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                    {item.synopsis}
                  </p>
                </div>
                <div className="hidden sm:flex flex-col items-end gap-1 shrink-0 text-right">
                  <span className="font-mono-tabular text-sm font-medium text-[#C6A358]">
                    {item.externalScore ? `${item.externalScore.toFixed(1)} / 10` : 'Unrated'}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] uppercase">
                    {item.chapterCount ? `${item.chapterCount} ch` : 'Ch. unknown'} · {item.publicationStatus}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          {visibleCount < ranked.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 30)}
                className="px-5 py-2 text-xs font-medium rounded-[2px] border border-[var(--border-hairline)] hover:border-[var(--text-primary)]"
              >
                Load More ({ranked.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
