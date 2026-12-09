import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUserData } from '../context/UserDataContext';
import { sanitizeMediaUrl } from '../lib/urlSafety';
import { usePageMeta } from '../lib/usePageMeta';

export function ProfilePage() {
  usePageMeta({
    title: 'Profile',
    description: 'Manage your PANELITH reader profile, avatar, bio, and reading statistics.',
    canonicalPath: '/profile',
  });

  const { user, account, profile, preferences, updateUserProfileData, logout } = useAuth();
  const { library, favorites, bookmarks } = useUserData();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [isPublic, setIsPublic] = useState(profile?.isPublic ?? true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setUsername(profile.username || '');
    setPhotoURL(profile.photoURL || '');
    setBio(profile.bio || '');
    setIsPublic(profile.isPublic ?? true);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      if (photoURL.trim() && !sanitizeMediaUrl(photoURL)) {
        throw new Error('Profile photo URL must be a valid https:// or http:// image address.');
      }
      await updateUserProfileData({ displayName, username, photoURL, bio, isPublic });
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const safeAvatar = sanitizeMediaUrl(profile?.photoURL);
  const totalChapters = library.reduce((sum, l) => sum + (l.currentChapter || 0), 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-[var(--border-hairline)] pb-8">
        <div className="flex items-center gap-5">
          {safeAvatar ? (
            <img
              src={safeAvatar}
              alt={profile?.displayName || 'Reader'}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-[2px] object-cover border border-[var(--border-hairline)]"
            />
          ) : (
            <div className="w-20 h-20 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center">
              <UserIcon className="w-8 h-8 text-[#C6A358]" />
            </div>
          )}
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)]">
              {profile?.displayName || 'Reader'}
            </h1>
            <p className="text-xs font-mono-tabular text-[var(--text-muted)]">
              @{profile?.username || 'member'} · {user?.email} · {account?.provider || 'account'}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span>{profile?.isPublic ? 'Public Profile' : 'Private Profile'}</span>
              {profile?.username && profile?.isPublic && (
                <Link
                  to={`/u/${encodeURIComponent(profile.username)}`}
                  className="inline-flex items-center gap-1 text-[#C6A358] hover:underline"
                >
                  View Public Page <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/collections"
            className="px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)] hover:border-[var(--text-primary)]"
          >
            Collections
          </Link>
          <Link
            to="/settings"
            className="px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)] hover:border-[var(--text-primary)]"
          >
            Settings
          </Link>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 text-xs rounded-[2px] border border-rose-500/30 text-rose-400"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Reading Ledger Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[var(--border-hairline)] pb-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Library Titles</p>
          <p className="font-mono-tabular text-2xl font-medium mt-1">{library.length}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Chapters Read</p>
          <p className="font-mono-tabular text-2xl font-medium text-[#C6A358] mt-1">{totalChapters}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Favorites</p>
          <p className="font-mono-tabular text-2xl font-medium mt-1">{favorites.length}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Bookmarks</p>
          <p className="font-mono-tabular text-2xl font-medium mt-1">{bookmarks.length}</p>
        </div>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 sm:p-8 space-y-5"
      >
        <h2 className="font-display text-2xl font-semibold">Edit Reader Profile</h2>

        {message && (
          <div className="border-l-2 border-emerald-500 bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="border-l-2 border-rose-500 bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Display Name</label>
            <input
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Unique Username</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={30}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Profile Photo URL</label>
          <input
            type="url"
            maxLength={500}
            value={photoURL}
            onChange={(e) => setPhotoURL(e.target.value)}
            placeholder="https://..."
            className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Bio</label>
          <textarea
            rows={3}
            maxLength={400}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your favorite manhwa genres and narrative tastes..."
            className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="accent-[#C6A358]"
          />
          Make my profile visible to other PANELITH members
        </label>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border-hairline)]">
          <p className="text-xs text-[var(--text-muted)]">
            Favourite genres: {(preferences?.favoriteGenres || []).join(', ') || 'Not set yet'}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
