import { Link } from 'react-router-dom';
import { usePageMeta } from '../lib/usePageMeta';

export function NotFoundPage() {
  usePageMeta({
    title: 'Page Not Found — PANELITH',
    description: 'The requested PANELITH page could not be found.',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
      <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 sm:p-14 text-center space-y-5">
        <p className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#C6A358]">
          404 · Index Entry Missing
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)]">
          Lost Beyond the Panels
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
          The page you opened does not exist or may have been relocated. Return to the main publication below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4 text-xs font-semibold uppercase tracking-[0.12em]">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-[2px] bg-[#F2EFE9] text-[#0B0B0D] hover:bg-white transition-colors"
          >
            Front Page
          </Link>
          <Link
            to="/discover"
            className="px-5 py-2.5 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[#C6A358]/60 transition-colors"
          >
            Discover
          </Link>
          <Link
            to="/search"
            className="px-5 py-2.5 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[#C6A358]/60 transition-colors"
          >
            Search
          </Link>
        </div>
      </div>
    </div>
  );
}
