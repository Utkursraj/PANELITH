import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search as SearchIcon, Trash2 } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useUserData } from '../context/UserDataContext';
import { useAuth } from '../context/AuthContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { usePageMeta } from '../lib/usePageMeta';
import type { ManhwaItem } from '../types/manhwa';

function fuzzyScore(needle: string, haystack: string): number {
  const n = needle.toLowerCase().trim();
  const h = haystack.toLowerCase();
  if (!n || !h) return 0;
  if (h === n) return 100;
  if (h.startsWith(n)) return 85;
  if (h.includes(n)) return 70;

  if (n.length >= 4) {
    let matches = 0;
    let hi = 0;
    for (let ni = 0; ni < n.length; ni++) {
      const idx = h.indexOf(n[ni], hi);
      if (idx !== -1) {
        matches++;
        hi = idx + 1;
      }
    }
    const ratio = matches / n.length;
    if (ratio >= 0.78) return Math.round(ratio * 45);
  }
  return 0;
}

export function SearchPage() {
  usePageMeta({
    title: 'Global Catalog Search — PANELITH',
    description: 'Search Korean manhwa across titles, Korean/romaji aliases, authors, artists, and story themes.',
    canonicalPath: '/search',
  });

  const { catalog } = useCatalog();
  const { user } = useAuth();
  const { savedSearches, recordSearchQuery, clearSearchHistory } = useUserData();

  const [queryText, setQueryText] = useState('');
  const [liveResults, setLiveResults] = useState<ManhwaItem[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'popularity'>('relevance');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const combinedPool = useMemo(() => {
    const map = new Map<string, ManhwaItem>();
    for (const item of [...catalog, ...liveResults]) {
      map.set(item.id, item);
    }
    return Array.from(map.values());
  }, [catalog, liveResults]);

  const autocompleteSuggestions = useMemo(() => {
    const q = queryText.trim();
    if (q.length < 2) return [];
    return combinedPool
      .map((item) => ({
        item,
        score: Math.max(
          fuzzyScore(q, item.title),
          ...item.alternativeTitles.map((a) => fuzzyScore(q, a))
        ),
      }))
      .filter((s) => s.score >= 50)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [combinedPool, queryText]);

  const rankedResults = useMemo(() => {
    const q = queryText.trim();
    if (!q) return combinedPool;

    const scored = combinedPool
      .map((item) => {
        const sTitle = fuzzyScore(q, item.title);
        const sAlt = Math.max(0, ...item.alternativeTitles.map((a) => fuzzyScore(q, a)));
        const sAuthor = Math.max(fuzzyScore(q, item.author), fuzzyScore(q, item.artist)) * 0.8;
        const sTaxonomy = Math.max(
          0,
          ...item.genres.map((g) => fuzzyScore(q, g) * 0.75),
          ...item.themes.map((t) => fuzzyScore(q, t) * 0.75)
        );
        const relevance = Math.max(sTitle, sAlt, sAuthor, sTaxonomy);
        return { item, relevance };
      })
      .filter((x) => x.relevance >= 32);

    return scored
      .sort((a, b) => {
        if (sortBy === 'rating') return (b.item.externalScore || 0) - (a.item.externalScore || 0);
        if (sortBy === 'popularity') return (b.item.popularity || 0) - (a.item.popularity || 0);
        return b.relevance - a.relevance;
      })
      .map((x) => x.item);
  }, [combinedPool, queryText, sortBy]);

  const totalPages = Math.max(1, Math.ceil(rankedResults.length / PAGE_SIZE));
  const pagedResults = rankedResults.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const runSearch = async (text: string) => {
    const clean = text.trim();
    setQueryText(clean);
    setPage(1);
    if (!clean) return;
    setSearchingRemote(true);
    try {
      const res = await fetch(`/api/catalog?search=${encodeURIComponent(clean)}`);
      if (res.ok) {
        const json = (await res.json()) as { items?: ManhwaItem[] };
        setLiveResults(json.items || []);
      }
      if (user) {
        await recordSearchQuery(clean);
      }
    } finally {
      setSearchingRemote(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(queryText);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Archive Lookup
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Search Archive
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Query across canonical titles, Korean/romaji aliases, authors, artists, genres, and themes.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="relative max-w-3xl">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                setPage(1);
              }}
              placeholder="Search titles, aliases, authors, or themes..."
              className="w-full pl-10 pr-4 py-3 text-sm rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>
          <button
            type="submit"
            disabled={searchingRemote}
            className="px-6 py-3 text-xs font-medium tracking-wide rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {searchingRemote ? 'Searching...' : 'Search'}
          </button>
        </div>

        {autocompleteSuggestions.length > 0 && queryText.trim().length >= 2 && (
          <div className="mt-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
            {autocompleteSuggestions.map(({ item }) => (
              <Link
                key={item.id}
                to={`/manhwa/${item.id}`}
                className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <span className="font-display text-base font-medium text-[var(--text-primary)]">{item.title}</span>
                <span className="text-[var(--text-muted)]">
                  {item.author} · {item.genres.slice(0, 2).join(' / ')}
                </span>
              </Link>
            ))}
          </div>
        )}
      </form>

      {user && savedSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Recent:</span>
          {savedSearches.slice(0, 8).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => runSearch(s.query)}
              className="text-[var(--text-secondary)] hover:text-[#C6A358] underline underline-offset-4"
            >
              {s.query}
            </button>
          ))}
          <button
            type="button"
            onClick={clearSearchHistory}
            className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-rose-400 ml-2"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-5">
        <p className="text-xs font-mono-tabular text-[var(--text-muted)]">
          {rankedResults.length} results {queryText.trim() ? `for "${queryText.trim()}"` : 'in index'}
        </p>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'relevance' | 'rating' | 'popularity')}
          className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
        >
          <option value="relevance">Sort: Relevance</option>
          <option value="rating">Sort: Highest Rated</option>
          <option value="popularity">Sort: Popularity</option>
        </select>
      </div>

      {pagedResults.length === 0 ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[2px] p-12 text-center space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            No archive matches found
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Try searching with an alternative title, author name, or click Search to query AniList and MangaDex directly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-6 gap-y-10">
          {pagedResults.map((item) => (
            <ManhwaCard key={item.id} manhwa={item} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-6 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-4 py-1.5 text-xs rounded-[2px] border border-[var(--border-hairline)] disabled:opacity-40"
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
            className="px-4 py-1.5 text-xs rounded-[2px] border border-[var(--border-hairline)] disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
