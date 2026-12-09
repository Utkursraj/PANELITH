import { Link } from 'react-router-dom';
import { CheckCheck, Trash2 } from 'lucide-react';
import { useUserData } from '../context/UserDataContext';

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, deleteNotification } = useUserData();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Dispatches
          </p>
          <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
            Notification Center
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Updates from followed titles, recommendation alerts, and account notices.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)] hover:border-[var(--text-primary)]"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
          </button>
          <Link to="/settings" className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4">
            Preferences
          </Link>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-12 text-center space-y-2">
          <h2 className="font-display text-2xl font-semibold">You are all caught up</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Follow titles on their dossier pages to receive verified update dispatches here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`py-5 flex items-start justify-between gap-4 ${n.isRead ? 'opacity-65' : ''}`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5 text-[11px] font-mono-tabular">
                  <span className="text-[#C6A358] uppercase tracking-wider">
                    {n.type.replace('_', ' ')}
                  </span>
                  {!n.isRead && <span className="text-[#7D6BA3] uppercase">· Unread</span>}
                </div>
                <p className="font-display text-xl font-semibold text-[var(--text-primary)]">{n.title}</p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{n.message}</p>
                {n.manhwaId && (
                  <Link to={`/manhwa/${n.manhwaId}`} className="inline-block text-xs text-[#C6A358] underline underline-offset-4 pt-1">
                    Open Dossier →
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-2.5 py-1 text-xs rounded-[2px] border border-[var(--border-hairline)] hover:border-[var(--text-primary)]"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteNotification(n.id)}
                  aria-label="Delete notification"
                  className="p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
