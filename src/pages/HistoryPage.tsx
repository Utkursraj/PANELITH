import { Link } from 'react-router-dom';
import { useUserData } from '../context/UserDataContext';

export function HistoryPage() {
  const { history } = useUserData();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-1.5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Activity Log
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Reading History
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Recent titles inspected and chapter milestones logged in your library.
        </p>
      </div>

      {history.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center text-sm text-[var(--text-secondary)]">
          No reading history recorded yet. Visit any title or update a chapter in your library.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
          {history.map((item) => (
            <Link
              key={item.id}
              to={`/manhwa/${item.manhwaId}`}
              className="group flex items-center justify-between gap-4 py-4 px-2 -mx-2 hover:bg-[var(--bg-surface)] transition-colors"
            >
              <div className="min-w-0">
                <p className="font-display text-xl font-semibold text-[var(--text-primary)] truncate group-hover:text-[#C6A358] transition-colors">
                  {item.manhwaTitle}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {item.action === 'chapter_updated'
                    ? `Updated progress to Chapter ${item.chapterNumber ?? 0}`
                    : item.action === 'status_changed'
                      ? 'Updated library status'
                      : 'Inspected dossier'}
                </p>
              </div>
              <span className="text-xs text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] shrink-0">
                Open →
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
