import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useUserData } from '../context/UserDataContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';

export function FavoritesPage() {
  const { favorites, toggleFavorite } = useUserData();
  const { catalog } = useCatalog();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-1.5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Curated Canon · {favorites.length} Titles
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Favorite Manhwa
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Favorites are synced across devices and calibrate your personalized recommendations.
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center space-y-3">
          <h2 className="font-display text-2xl font-semibold">No favorites saved yet</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Mark titles as favorites on their dossier pages or hover actions.
          </p>
          <Link to="/discover" className="inline-block px-5 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)]">
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
          {favorites.map((fav) => {
            const live = catalog.find((c) => c.id === fav.manhwaId);
            return (
              <div key={fav.id} className="group space-y-2.5">
                <Link
                  to={`/manhwa/${fav.manhwaId}`}
                  className="block rounded-[2px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <ManhwaCover src={fav.coverImage} alt={fav.manhwaTitle} title={fav.manhwaTitle} />
                </Link>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/manhwa/${fav.manhwaId}`}
                    className="font-display text-lg font-semibold leading-snug group-hover:text-[#C6A358] line-clamp-2 transition-colors"
                  >
                    {fav.manhwaTitle}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${fav.manhwaTitle} from favorites`}
                    onClick={() =>
                      toggleFavorite(
                        live || {
                          id: fav.manhwaId,
                          title: fav.manhwaTitle,
                          coverImage: fav.coverImage || '',
                          genres: fav.genres || [],
                          themes: [],
                          protagonistTypes: [],
                          protagonistGender: 'unknown',
                          romanceLevel: 'unknown',
                          publicationStatus: 'unknown',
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
                          sourceName: 'manual',
                          sourceId: fav.manhwaId,
                          sourceUrl: '',
                          lastVerifiedAt: '',
                          verificationStatus: 'verified',
                          isPublished: true,
                        }
                      )
                    }
                    className="text-[var(--text-muted)] hover:text-rose-400 shrink-0 pt-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
