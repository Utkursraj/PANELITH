import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useUserData } from '../context/UserDataContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';

const TAGS = ['All', 'Read Later', 'Weekend Binge', 'High Priority', 'Hidden Gem'];

export function BookmarksPage() {
  const { bookmarks, saveBookmark, removeBookmark } = useUserData();
  const { catalog } = useCatalog();
  const [selectedTag, setSelectedTag] = useState('All');

  const visible = bookmarks.filter((b) =>
    selectedTag === 'All' ? true : (b.collectionTag || 'Read Later') === selectedTag
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-1.5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#7D6BA3] font-mono-tabular">
          Reading Queue · {bookmarks.length} Saved
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Read-Later Bookmarks
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Organize titles to read later with private margin notes and custom folders.
        </p>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[var(--border-hairline)] pb-3">
        {TAGS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSelectedTag(t)}
            className={`pb-1.5 text-xs transition-colors ${
              selectedTag === t
                ? 'text-[var(--text-primary)] font-medium border-b border-[#C6A358]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center space-y-2">
          <h2 className="font-display text-2xl font-semibold">No bookmarks in this folder</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Bookmark any manhwa from Discover or dossier pages to save it for later.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visible.map((bm) => {
            const live = catalog.find((c) => c.id === bm.manhwaId) || {
              id: bm.manhwaId,
              title: bm.manhwaTitle,
              coverImage: bm.coverImage || '',
              genres: [],
              themes: [],
              protagonistTypes: [],
              protagonistGender: 'unknown' as const,
              romanceLevel: 'unknown' as const,
              publicationStatus: 'unknown' as const,
              chapterCount: null,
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
              sourceId: bm.manhwaId,
              sourceUrl: '',
              lastVerifiedAt: '',
              verificationStatus: 'verified' as const,
              isPublished: true,
            };

            return (
              <div
                key={bm.id}
                className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex gap-4"
              >
                <Link to={`/manhwa/${bm.manhwaId}`} className="w-20 shrink-0 border border-[var(--border-hairline)]">
                  <ManhwaCover src={bm.coverImage} alt={bm.manhwaTitle} title={bm.manhwaTitle} />
                </Link>
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/manhwa/${bm.manhwaId}`}
                      className="font-display text-xl font-semibold hover:text-[#C6A358] truncate transition-colors"
                    >
                      {bm.manhwaTitle}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeBookmark(bm.manhwaId)}
                      aria-label={`Delete bookmark ${bm.manhwaTitle}`}
                      className="text-[var(--text-muted)] hover:text-rose-400 pt-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <select
                      value={bm.collectionTag || 'Read Later'}
                      onChange={(e) => saveBookmark(live, bm.note || '', e.target.value)}
                      className="px-2.5 py-1 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    >
                      {TAGS.filter((t) => t !== 'All').map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    defaultValue={bm.note || ''}
                    placeholder="Personal margin note..."
                    onBlur={(e) => {
                      if (e.target.value !== (bm.note || '')) {
                        saveBookmark(live, e.target.value, bm.collectionTag || 'Read Later');
                      }
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
