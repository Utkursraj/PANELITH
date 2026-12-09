import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useUserData } from '../context/UserDataContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';
import type { LibraryStatus } from '../types/manhwa';

const CATEGORIES: Array<{ id: 'all' | LibraryStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'completed', label: 'Completed' },
  { id: 'plan_to_read', label: 'Plan to Read' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
];

export function LibraryPage() {
  const { library, upsertLibraryEntry, removeLibraryEntry } = useUserData();
  const { catalog } = useCatalog();

  const [category, setCategory] = useState<'all' | LibraryStatus>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'chapter' | 'rating'>('title');
  const [quickAddId, setQuickAddId] = useState('');

  const filtered = useMemo(() => {
    return library
      .filter((entry) => (category === 'all' ? true : entry.status === category))
      .filter((entry) =>
        search.trim() ? entry.manhwaTitle.toLowerCase().includes(search.trim().toLowerCase()) : true
      )
      .sort((a, b) => {
        if (sortBy === 'chapter') return (b.currentChapter || 0) - (a.currentChapter || 0);
        if (sortBy === 'rating') return (b.personalRating || 0) - (a.personalRating || 0);
        return a.manhwaTitle.localeCompare(b.manhwaTitle);
      });
  }, [library, category, search, sortBy]);

  const handleQuickAdd = async () => {
    const item = catalog.find((c) => c.id === quickAddId);
    if (!item) return;
    await upsertLibraryEntry(item, { status: 'plan_to_read', currentChapter: 0 });
    setQuickAddId('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Reader Archive · {library.length} Cataloged
          </p>
          <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)] mt-1">
            Personal Library
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Maintain chapter progress, reading statuses, scores, and private margin notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={quickAddId}
            onChange={(e) => setQuickAddId(e.target.value)}
            className="px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] max-w-[230px]"
          >
            <option value="">Quick add from catalog...</option>
            {catalog
              .filter((c) => !library.some((l) => l.manhwaId === c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
          </select>
          <button
            type="button"
            disabled={!quickAddId}
            onClick={handleQuickAdd}
            className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Category Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {CATEGORIES.map((c) => {
            const count = c.id === 'all' ? library.length : library.filter((l) => l.status === c.id).length;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`pb-1 text-xs transition-colors ${
                  active
                    ? 'text-[var(--text-primary)] font-medium border-b border-[#C6A358]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {c.label} <span className="font-mono-tabular text-[var(--text-muted)]">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter library..."
            className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
          >
            <option value="title">Title (A–Z)</option>
            <option value="chapter">Chapters Read</option>
            <option value="rating">Personal Rating</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center space-y-3">
          <h2 className="font-display text-2xl font-semibold">No entries in this shelf</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Explore the catalog in Discover or use the Quick Add selector above.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
          {filtered.map((entry) => {
            const catalogItem = catalog.find((c) => c.id === entry.manhwaId);
            const manhwa = catalogItem || {
              id: entry.manhwaId,
              title: entry.manhwaTitle,
              coverImage: entry.coverImage || '',
              genres: [],
              themes: [],
              protagonistTypes: [],
              protagonistGender: 'unknown' as const,
              romanceLevel: 'unknown' as const,
              publicationStatus: 'unknown' as const,
              chapterCount: entry.totalChapters,
              releaseYear: null,
              externalScore: null,
              popularity: null,
              artStyle: 'Webtoon',
              readingMoods: [],
              contentWarnings: [],
              alternativeTitles: [],
              synopsis: '',
              author: 'Unknown',
              artist: 'Unknown',
              bannerImage: '',
              officialLinks: [],
              sourceName: 'manual' as const,
              sourceId: entry.manhwaId,
              sourceUrl: '',
              lastVerifiedAt: '',
              verificationStatus: 'verified' as const,
              isPublished: true,
            };

            const totalCh = catalogItem?.chapterCount ?? entry.totalChapters ?? null;
            const progressPct =
              totalCh && totalCh > 0 ? Math.min(100, Math.round(((entry.currentChapter || 0) / totalCh) * 100)) : null;

            return (
              <div
                key={entry.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center gap-4"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <Link
                    to={`/manhwa/${entry.manhwaId}`}
                    className="w-12 shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  >
                    <ManhwaCover src={entry.coverImage} alt={entry.manhwaTitle} title={entry.manhwaTitle} />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline gap-3">
                      <Link
                        to={`/manhwa/${entry.manhwaId}`}
                        className="font-display text-xl font-semibold text-[var(--text-primary)] hover:text-[#C6A358] truncate transition-colors"
                      >
                        {entry.manhwaTitle}
                      </Link>
                      {totalCh && (
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] shrink-0">
                          {entry.currentChapter || 0} / {totalCh} ch
                        </span>
                      )}
                    </div>
                    {progressPct !== null && (
                      <div className="w-full max-w-md h-[2px] bg-[var(--border-hairline)] overflow-hidden">
                        <div
                          className="h-full bg-[#C6A358]"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      defaultValue={entry.notes || ''}
                      placeholder="Add reading margin note..."
                      onBlur={(e) => {
                        if (e.target.value !== (entry.notes || '')) {
                          upsertLibraryEntry(manhwa, { notes: e.target.value });
                        }
                      }}
                      className="w-full max-w-md px-0 py-0.5 text-xs bg-transparent border-b border-transparent focus:border-[var(--border-hairline)] text-[var(--text-secondary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
                  <select
                    aria-label={`Reading status for ${entry.manhwaTitle}`}
                    value={entry.status}
                    onChange={(e) => upsertLibraryEntry(manhwa, { status: e.target.value as LibraryStatus })}
                    className="px-2.5 py-1.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                  >
                    <option value="reading">Reading</option>
                    <option value="completed">Completed</option>
                    <option value="plan_to_read">Plan to Read</option>
                    <option value="on_hold">On Hold</option>
                    <option value="dropped">Dropped</option>
                  </select>

                  <div className="flex items-center border border-[var(--border-hairline)] rounded-[2px] bg-[var(--bg-surface)]">
                    <button
                      type="button"
                      onClick={() =>
                        upsertLibraryEntry(manhwa, { currentChapter: Math.max(0, (entry.currentChapter || 0) - 1) })
                      }
                      aria-label={`Decrement chapter for ${entry.manhwaTitle}`}
                      className="px-2 py-1.5 font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={20000}
                      value={entry.currentChapter}
                      onChange={(e) =>
                        upsertLibraryEntry(manhwa, { currentChapter: Number(e.target.value) || 0 })
                      }
                      className="w-14 px-1 py-1.5 text-center bg-transparent font-mono-tabular focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        upsertLibraryEntry(manhwa, { currentChapter: (entry.currentChapter || 0) + 1 })
                      }
                      aria-label={`Increment chapter for ${entry.manhwaTitle}`}
                      className="px-2.5 py-1.5 font-mono-tabular text-[#C6A358] hover:bg-[var(--bg-elevated)] border-l border-[var(--border-hairline)]"
                    >
                      +1
                    </button>
                  </div>

                  <select
                    aria-label={`Personal rating for ${entry.manhwaTitle}`}
                    value={entry.personalRating ?? ''}
                    onChange={(e) =>
                      upsertLibraryEntry(manhwa, {
                        personalRating: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tabular"
                  >
                    <option value="">Rate</option>
                    {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n}/10</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => removeLibraryEntry(entry.manhwaId)}
                    aria-label={`Remove ${entry.manhwaTitle}`}
                    className="p-1.5 text-[var(--text-muted)] hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
