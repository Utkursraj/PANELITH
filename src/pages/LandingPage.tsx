import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GENRES } from '../lib/constants';
import { useCatalog } from '../context/CatalogContext';
import { useAuth } from '../context/AuthContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { ManhwaCover } from '../components/ManhwaCover';
import { usePageMeta } from '../lib/usePageMeta';

export function LandingPage() {
  usePageMeta({
    title: 'PANELITH — Discover Beyond the Panels',
    description:
      'An independent digital manhwa magazine and discovery catalog. Find stories worth getting lost in.',
    canonicalPath: '/',
  });

  const { catalog, loading } = useCatalog();
  const { user } = useAuth();
  const [heroIndex, setHeroIndex] = useState(0);

  const featuredPool = useMemo(() => {
    const withArt = catalog.filter((m) => Boolean(m.coverImage));
    const sorted = [...(withArt.length > 0 ? withArt : catalog)].sort(
      (a, b) => (b.externalScore || 0) * 1000 + (b.popularity || 0) * 0.01 - ((a.externalScore || 0) * 1000 + (a.popularity || 0) * 0.01)
    );
    return sorted.slice(0, 5);
  }, [catalog]);

  const activeIndex = featuredPool.length > 0 ? heroIndex % featuredPool.length : 0;
  const featured = featuredPool[activeIndex] || null;

  const editorsPicks = useMemo(() => {
    const featuredIds = new Set(featured ? [featured.id] : []);
    return [...catalog]
      .filter((m) => !featuredIds.has(m.id) && (m.externalScore || 0) >= 7.5)
      .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0))
      .slice(0, 4);
  }, [catalog, featured]);

  const trendingNow = useMemo(() => {
    return [...catalog]
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 5);
  }, [catalog]);

  const genreCounts = useMemo(() => {
    return GENRES.map((genre) => ({
      genre,
      count: catalog.filter((m) => m.genres.some((g) => g.toLowerCase() === genre.toLowerCase())).length,
    }));
  }, [catalog]);

  const hiddenGems = useMemo(() => {
    const strict = catalog
      .filter((m) => (m.externalScore || 0) >= 7.5 && (m.popularity || 0) > 0 && (m.popularity || 0) < 60000)
      .sort((a, b) => (b.externalScore || 0) - (a.externalScore || 0));
    if (strict.length >= 2) return strict.slice(0, 3);
    return [...catalog]
      .filter((m) => (m.externalScore || 0) >= 7.2)
      .sort((a, b) => (a.popularity || 0) - (b.popularity || 0))
      .slice(0, 3);
  }, [catalog]);

  const recentlyUpdated = useMemo(() => {
    return [...catalog]
      .filter((m) => m.publicationStatus === 'ongoing' || m.releaseYear !== null)
      .sort((a, b) => {
        const yDiff = (b.releaseYear || 0) - (a.releaseYear || 0);
        if (yDiff !== 0) return yDiff;
        return (b.chapterCount || 0) - (a.chapterCount || 0);
      })
      .slice(0, 8);
  }, [catalog]);

  const leadPick = editorsPicks[0] || null;
  const secondaryPicks = editorsPicks.slice(1, 4);

  const prevFeatured = () => {
    if (featuredPool.length <= 1) return;
    setHeroIndex((i) => (i - 1 + featuredPool.length) % featuredPool.length);
  };

  const nextFeatured = () => {
    if (featuredPool.length <= 1) return;
    setHeroIndex((i) => (i + 1) % featuredPool.length);
  };

  return (
    <div className="pb-16">
      {/* 1. Featured Manhwa Editorial Spread */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          {/* Broadsheet Masthead Strap */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[var(--border-hairline)] text-xs">
            <div className="flex items-center gap-3">
              <span className="uppercase tracking-[0.18em] text-[#C6A358] font-medium">
                Discover Beyond the Panels
              </span>
              <span className="hidden sm:inline text-[var(--text-muted)]" aria-hidden="true">·</span>
              <span className="hidden sm:inline font-serif-italic text-sm text-[var(--text-secondary)]">
                Find stories worth getting lost in.
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {catalog.length > 0 ? `${catalog.length} CATALOG RECORDS INDEXED` : 'LOADING ARCHIVE'}
            </span>
          </div>

          {loading && !featured ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center py-8">
              <div className="lg:col-span-7 space-y-5">
                <div className="h-4 w-40 bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-14 w-4/5 bg-[var(--bg-surface)] animate-pulse" />
                <div className="h-24 w-full bg-[var(--bg-surface)] animate-pulse" />
              </div>
              <div className="lg:col-span-5 aspect-[3/4] max-h-[480px] bg-[var(--bg-surface)] animate-pulse" />
            </div>
          ) : featured ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)] font-mono-tabular">
                      Featured Selection · {String(activeIndex + 1).padStart(2, '0')} /{' '}
                      {String(featuredPool.length).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={prevFeatured}
                        aria-label="Previous featured title"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-primary)] rounded-[2px] transition-colors"
                      >
                        <ArrowLeft className="w-3 h-3" /> Prev
                      </button>
                      <button
                        type="button"
                        onClick={nextFeatured}
                        aria-label="Next featured title"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-primary)] rounded-[2px] transition-colors"
                      >
                        Next <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-semibold text-[var(--text-primary)] leading-[1.04] [text-wrap:balance]">
                    {featured.title}
                  </h1>

                  <p className="text-xs font-mono-tabular text-[var(--text-muted)] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {featured.author && featured.author !== 'Unknown' && <span>{featured.author}</span>}
                    {featured.author && featured.author !== 'Unknown' && <span aria-hidden="true">·</span>}
                    <span className="uppercase">{featured.publicationStatus}</span>
                    {featured.chapterCount && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{featured.chapterCount} chapters</span>
                      </>
                    )}
                    {featured.externalScore && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C6A358] font-medium">
                          Score {featured.externalScore.toFixed(1)}
                        </span>
                      </>
                    )}
                  </p>

                  <p className="text-[15px] text-[var(--text-secondary)] leading-[1.75] max-w-[60ch] line-clamp-4">
                    {featured.synopsis}
                  </p>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] uppercase tracking-[0.14em] text-[#7D6BA3]">
                    {featured.genres.slice(0, 4).map((g) => (
                      <Link
                        key={g}
                        to={`/discover?genre=${encodeURIComponent(g)}`}
                        className="hover:text-[var(--text-primary)] transition-colors"
                      >
                        {g}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4 border-t border-[var(--border-hairline)] pt-6">
                  <Link
                    to={`/manhwa/${featured.id}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wide bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 rounded-[2px] transition-opacity"
                  >
                    Read Editorial Dossier
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/discover"
                    className="inline-flex items-center px-5 py-2.5 text-xs font-medium tracking-wide border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--text-primary)] rounded-[2px] transition-colors"
                  >
                    Browse Full Catalog
                  </Link>
                  <Link
                    to={user ? '/ai-finder' : '/login'}
                    className="text-xs text-[var(--text-secondary)] hover:text-[#C6A358] underline underline-offset-4 transition-colors"
                  >
                    {user ? 'Open AI Story Finder' : 'Sign in for Personal Library'}
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <Link
                  to={`/manhwa/${featured.id}`}
                  className="group block border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 rounded-[2px]"
                >
                  <ManhwaCover
                    src={featured.coverImage}
                    alt={`${featured.title} cover`}
                    title={featured.title}
                    className="max-h-[460px]"
                  />
                  <div className="pt-3 flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    <span className="uppercase">{featured.sourceName} Record</span>
                    <span>{featured.releaseYear || 'Verified Edition'}</span>
                  </div>
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* 2. Editor's Picks — Asymmetric Editorial Spread */}
      {leadPick && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 space-y-8">
          <div className="flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
                Section 01
              </p>
              <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
                Editor&apos;s Picks
              </h2>
            </div>
            <Link
              to="/rankings"
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
            >
              All Top Rated →
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Lead Feature */}
            <article className="lg:col-span-6 group">
              <Link to={`/manhwa/${leadPick.id}`} className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 rounded-[2px]">
                  <ManhwaCover
                    src={leadPick.coverImage}
                    alt={`${leadPick.title} cover`}
                    title={leadPick.title}
                  />
                </div>
                <div className="sm:col-span-7 space-y-3">
                  <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    <span className="text-[#C6A358]">SCORE {leadPick.externalScore?.toFixed(1) || '—'}</span>
                    <span>·</span>
                    <span className="uppercase">{leadPick.publicationStatus}</span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] leading-tight group-hover:text-[#C6A358] transition-colors">
                    {leadPick.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {leadPick.genres.slice(0, 3).join(' · ')}
                    {leadPick.chapterCount ? ` · ${leadPick.chapterCount} ch` : ''}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-5">
                    {leadPick.synopsis}
                  </p>
                  <span className="inline-block pt-1 text-xs font-medium text-[var(--text-primary)] underline underline-offset-4">
                    Read Feature →
                  </span>
                </div>
              </Link>
            </article>

            {/* Stacked Editorial Notes */}
            <div className="lg:col-span-6 divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
              {secondaryPicks.map((item, idx) => (
                <article key={item.id} className="py-5 first:pt-4 last:pb-4">
                  <Link to={`/manhwa/${item.id}`} className="group flex items-start gap-5">
                    <div className="w-16 shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <ManhwaCover
                        src={item.coverImage}
                        alt={`${item.title} cover`}
                        title={item.title}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                        <span>0{idx + 2} · {item.genres.slice(0, 2).join(' / ')}</span>
                        <span className="text-[#C6A358]">
                          {item.externalScore ? item.externalScore.toFixed(1) : '—'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-snug group-hover:text-[#C6A358] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                        {item.synopsis}
                      </p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Trending Now — Horizontal Editorial Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 space-y-8">
        <div className="flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
              Section 02
            </p>
            <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
              Trending Now
            </h2>
          </div>
          <Link
            to="/rankings"
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
          >
            View Full Rankings →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[3/4] bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
                <div className="h-4 w-3/4 bg-[var(--bg-surface)] animate-pulse" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
            {trendingNow.map((item, index) => (
              <div key={item.id} className="min-w-[180px] sm:min-w-[200px] lg:min-w-0 snap-start">
                <ManhwaCard manhwa={item} rankNumber={index + 1} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Discover by Genre — Typographic Broadsheet Index */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 space-y-8">
        <div className="flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
              Section 03
            </p>
            <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
              Discover by Genre
            </h2>
          </div>
          <Link
            to="/discover"
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
          >
            Advanced Filter Desk →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 border-t border-[var(--border-hairline)]">
          {genreCounts.map(({ genre, count }) => (
            <Link
              key={genre}
              to={`/discover?genre=${encodeURIComponent(genre)}`}
              className="group flex items-baseline justify-between py-3.5 border-b border-[var(--border-hairline)] hover:border-[#C6A358] transition-colors"
            >
              <span className="font-display text-xl font-medium text-[var(--text-primary)] group-hover:text-[#C6A358] transition-colors">
                {genre}
              </span>
              <span className="font-mono-tabular text-xs text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors">
                {count} {count === 1 ? 'title' : 'titles'} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Hidden Gems — Dedicated Spotlight */}
      {hiddenGems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10 space-y-8 rounded-[2px]">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#7D6BA3] font-mono-tabular">
                  Section 04 · Under-Read &amp; Critically Acclaimed
                </p>
                <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
                  Hidden Gems
                </h2>
              </div>
              <Link
                to="/hidden-gems"
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
              >
                Explore All Hidden Gems →
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
              {hiddenGems.map((gem, idx) => (
                <article
                  key={gem.id}
                  className={`${idx > 0 ? 'pt-6 lg:pt-0 lg:pl-8' : ''} group`}
                >
                  <Link to={`/manhwa/${gem.id}`} className="flex gap-4 items-start">
                    <div className="w-24 shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <ManhwaCover
                        src={gem.coverImage}
                        alt={`${gem.title} cover`}
                        title={gem.title}
                      />
                    </div>
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                        <span className="text-[#C6A358] font-medium">
                          {gem.externalScore?.toFixed(1) || '—'}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)] truncate">
                          {gem.genres.slice(0, 2).join(', ')}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] leading-snug group-hover:text-[#C6A358] transition-colors">
                        {gem.title}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                        {gem.synopsis}
                      </p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Recently Updated & Verified — Broadsheet Ledger */}
      {recentlyUpdated.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 space-y-6">
          <div className="flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
                Section 05
              </p>
              <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] mt-1">
                Recently Updated &amp; Serializing
              </h2>
            </div>
            <Link
              to="/discover?status=ongoing"
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
            >
              View Ongoing Catalog →
            </Link>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {recentlyUpdated.map((item) => (
              <Link
                key={item.id}
                to={`/manhwa/${item.id}`}
                className="group py-3.5 grid grid-cols-12 gap-4 items-center hover:bg-[var(--bg-surface)] px-2 -mx-2 transition-colors"
              >
                <div className="col-span-8 sm:col-span-5 flex items-center gap-3.5 min-w-0">
                  <div className="w-10 shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <ManhwaCover
                      src={item.coverImage}
                      alt={`${item.title} cover`}
                      title={item.title}
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate group-hover:text-[#C6A358] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.author && item.author !== 'Unknown' ? item.author : item.genres.slice(0, 2).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block sm:col-span-3 text-xs text-[var(--text-secondary)] truncate">
                  {item.genres.slice(0, 2).join(' · ')}
                </div>
                <div className="col-span-2 text-right font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {item.chapterCount ? `${item.chapterCount} ch` : item.releaseYear || '—'}
                </div>
                <div className="col-span-2 text-right font-mono-tabular text-[11px] uppercase text-[var(--text-muted)]">
                  {item.publicationStatus}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
