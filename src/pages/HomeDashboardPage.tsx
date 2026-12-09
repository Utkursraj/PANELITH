import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useUserData } from '../context/UserDataContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { ManhwaCover } from '../components/ManhwaCover';

export function HomeDashboardPage() {
  const { account, profile, preferences } = useAuth();
  const { catalog } = useCatalog();
  const { library, favorites, followed, history, notifications } = useUserData();

  const recommended = useMemo(() => {
    const favGenres = new Set(preferences?.favoriteGenres || []);
    const prefThemes = new Set(preferences?.preferredThemes || []);
    const prefTraits = new Set(preferences?.protagonistTypes || []);
    const favIds = new Set([...(preferences?.favoriteManhwaIds || []), ...favorites.map((f) => f.manhwaId)]);
    const libIds = new Set(library.map((l) => l.manhwaId));

    return [...catalog]
      .filter((m) => !libIds.has(m.id))
      .filter((m) => {
        if (preferences?.romancePreference === 'no_romance') {
          if (m.genres.includes('Romance') || m.romanceLevel === 'heavy' || m.romanceLevel === 'moderate') {
            return false;
          }
        }
        if (preferences?.publicationPreference === 'completed' && m.publicationStatus !== 'completed') {
          return false;
        }
        if (preferences?.publicationPreference === 'ongoing' && m.publicationStatus !== 'ongoing') {
          return false;
        }
        return true;
      })
      .map((m) => {
        let score = m.externalScore || 0;
        m.genres.forEach((g) => {
          if (favGenres.has(g)) score += 12;
        });
        m.themes.forEach((t) => {
          if (prefThemes.has(t)) score += 10;
        });
        m.protagonistTypes.forEach((p) => {
          if (prefTraits.has(p)) score += 8;
        });
        if (favIds.has(m.id)) score += 5;
        return { item: m, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.item);
  }, [catalog, preferences, favorites, library]);

  const continueReading = useMemo(() => {
    return library
      .filter((l) => l.status === 'reading')
      .map((entry) => ({
        entry,
        manhwa: catalog.find((c) => c.id === entry.manhwaId) || null,
      }))
      .slice(0, 5);
  }, [library, catalog]);

  const recentlyViewed = useMemo(() => {
    const seen = new Set<string>();
    const items: typeof catalog = [];
    for (const h of history) {
      if (seen.has(h.manhwaId)) continue;
      const found = catalog.find((c) => c.id === h.manhwaId);
      if (found) {
        seen.add(h.manhwaId);
        items.push(found);
      }
      if (items.length >= 5) break;
    }
    return items;
  }, [history, catalog]);

  const favCatalogItems = useMemo(() => {
    return favorites
      .map((f) => catalog.find((c) => c.id === f.manhwaId))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 5);
  }, [favorites, catalog]);

  const discoverNew = useMemo(() => {
    const known = new Set([...library.map((l) => l.manhwaId), ...favorites.map((f) => f.manhwaId)]);
    return catalog.filter((c) => !known.has(c.id)).slice(0, 5);
  }, [catalog, library, favorites]);

  const totalChaptersRead = library.reduce((sum, item) => sum + (item.currentChapter || 0), 0);
  const completedCount = library.filter((l) => l.status === 'completed').length;
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {/* Editorial Reading Desk Header */}
      <section className="space-y-6 border-b border-[var(--border-hairline)] pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
              Personal Reading Desk
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)] leading-none">
              Welcome back, {profile?.displayName || 'Reader'}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/ai-finder"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
            >
              AI Story Finder <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/discover"
              className="inline-flex items-center px-4 py-2 text-xs font-medium rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--text-primary)]"
            >
              Browse Catalog
            </Link>
          </div>
        </div>

        {/* Hairline Summary Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-[var(--border-hairline)] pt-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Library Titles</p>
            <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)] mt-1">{library.length}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Chapters Logged</p>
            <p className="font-mono-tabular text-2xl font-medium text-[#C6A358] mt-1">{totalChaptersRead}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Completed</p>
            <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)] mt-1">{completedCount}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Notifications</p>
            <Link to="/notifications" className="font-mono-tabular text-2xl font-medium text-[#7D6BA3] hover:underline mt-1 block">
              {unreadNotifs} unread
            </Link>
          </div>
        </div>
      </section>

      {/* Onboarding prompt if skipped or incomplete */}
      {account && !account.onboardingCompleted && (
        <div className="border-l-2 border-[#C6A358] bg-[var(--bg-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Calibrate your taste profile
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Set preferred genres, protagonist archetypes, and romance limits for better matching.
            </p>
          </div>
          <Link
            to="/onboarding"
            className="px-4 py-2 text-xs font-medium rounded-[2px] bg-[#C6A358] text-[#0B0B0D] whitespace-nowrap shrink-0"
          >
            Set Preferences
          </Link>
        </div>
      )}

      {/* Continue Reading */}
      {continueReading.length > 0 ? (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)]">Continue Reading</h2>
            <Link to="/library" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
              Manage Library →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {continueReading.map(({ entry, manhwa }) => (
              <Link
                key={entry.id}
                to={`/manhwa/${entry.manhwaId}`}
                className="group flex items-center gap-4 p-3 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#C6A358] transition-colors"
              >
                <div className="w-12 shrink-0 border border-[var(--border-hairline)]">
                  <ManhwaCover src={entry.coverImage} alt={entry.manhwaTitle} title={entry.manhwaTitle} />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-display text-lg font-semibold truncate group-hover:text-[#C6A358] transition-colors">
                    {entry.manhwaTitle}
                  </p>
                  <p className="text-xs font-mono-tabular text-[var(--text-muted)]">
                    Ch. {entry.currentChapter}
                    {manhwa?.chapterCount ? ` / ${manhwa.chapterCount}` : ''}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold">Your active queue is open</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Add titles from Discover or Rankings to log chapter progress across sessions.
            </p>
          </div>
          <Link to="/discover" className="px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] whitespace-nowrap">
            Explore Catalog
          </Link>
        </section>
      )}

      {/* Recommended For You */}
      <section className="space-y-6">
        <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)]">Recommended For You</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Matched against your saved genres, protagonist preferences, and romance tolerance.
            </p>
          </div>
          <Link to="/settings" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
            Tune Preferences →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
          {recommended.map((item) => (
            <ManhwaCard key={item.id} manhwa={item} />
          ))}
        </div>
      </section>

      {/* Favorites */}
      {favCatalogItems.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-display text-3xl font-semibold">Your Favorites</h2>
            <Link to="/favorites" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {favCatalogItems.map((item) => (
              <ManhwaCard key={item.id} manhwa={item} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-display text-3xl font-semibold">Recently Viewed</h2>
            <Link to="/history" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
              Full History →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {recentlyViewed.map((item) => (
              <ManhwaCard key={item.id} manhwa={item} />
            ))}
          </div>
        </section>
      )}

      {/* Followed Titles */}
      {followed.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-display text-3xl font-semibold">Followed Titles</h2>
            <Link to="/notifications" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
              Notification Center →
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {followed.map((f) => {
              const live = catalog.find((c) => c.id === f.manhwaId);
              return (
                <Link
                  key={f.id}
                  to={`/manhwa/${f.manhwaId}`}
                  className="py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-surface)] px-2 -mx-2 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-display text-lg font-semibold truncate">{f.manhwaTitle}</p>
                    <p className="text-xs font-mono-tabular text-[var(--text-muted)]">
                      {live?.chapterCount ? `Verified chapters: ${live.chapterCount}` : 'Monitoring official source updates'}
                    </p>
                  </div>
                  <span className="text-xs text-[#C6A358] shrink-0">Open →</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Discover Something New */}
      {discoverNew.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-display text-3xl font-semibold">Discover Something New</h2>
            <Link to="/hidden-gems" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
              Hidden Gems →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {discoverNew.map((item) => (
              <ManhwaCard key={item.id} manhwa={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
