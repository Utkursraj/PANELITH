import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import {
  GENRES,
  PROTAGONIST_TYPES,
  PUBLICATION_PREFERENCES,
  READING_MOODS,
  ROMANCE_PREFERENCES,
} from '../lib/constants';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import { useUserData } from '../context/UserDataContext';
import { usePageMeta } from '../lib/usePageMeta';
import type { UserPreferences } from '../types/manhwa';

export function SettingsPage() {
  usePageMeta({
    title: 'Settings',
    description: 'Configure your PANELITH taste profile, privacy controls, notifications, theme, and data retention.',
    canonicalPath: '/settings',
  });

  const {
    user,
    account,
    profile,
    preferences,
    updateUserPreferencesData,
    updateUserProfileData,
    changePassword,
    deleteAccountAndData,
  } = useAuth();
  const { library, favorites, bookmarks, followed, history, clearSearchHistory } = useUserData();
  const navigate = useNavigate();

  const [favGenres, setFavGenres] = useState<string[]>(preferences?.favoriteGenres || []);
  const [protagonists, setProtagonists] = useState<string[]>(preferences?.protagonistTypes || []);
  const [moods, setMoods] = useState<string[]>(preferences?.readingMoods || []);
  const [romancePref, setRomancePref] = useState<UserPreferences['romancePreference']>(
    preferences?.romancePreference || 'no_preference'
  );
  const [pubPref, setPubPref] = useState<UserPreferences['publicationPreference']>(
    preferences?.publicationPreference || 'both'
  );
  const [themeMode, setThemeMode] = useState<UserPreferences['themeMode']>(preferences?.themeMode || 'dark');
  const [inAppNotif, setInAppNotif] = useState(preferences?.inAppNotifications ?? true);
  const [emailNotif, setEmailNotif] = useState(preferences?.emailNotifications ?? false);
  const [followNotif, setFollowNotif] = useState(preferences?.followedUpdatesNotifications ?? true);
  const [showActivity, setShowActivity] = useState(preferences?.showReadingActivity ?? true);
  const [showReviews, setShowReviews] = useState(preferences?.showReviews ?? true);
  const [isPublic, setIsPublic] = useState(profile?.isPublic ?? true);

  const [newPass, setNewPass] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!preferences) return;
    setFavGenres(preferences.favoriteGenres || []);
    setProtagonists(preferences.protagonistTypes || []);
    setMoods(preferences.readingMoods || []);
    setRomancePref(preferences.romancePreference || 'no_preference');
    setPubPref(preferences.publicationPreference || 'both');
    setThemeMode(preferences.themeMode || 'dark');
    setInAppNotif(preferences.inAppNotifications ?? true);
    setEmailNotif(preferences.emailNotifications ?? false);
    setFollowNotif(preferences.followedUpdatesNotifications ?? true);
    setShowActivity(preferences.showReadingActivity ?? true);
    setShowReviews(preferences.showReviews ?? true);
  }, [preferences]);

  useEffect(() => {
    if (profile) {
      setIsPublic(profile.isPublic ?? true);
    }
  }, [profile]);

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleSaveSettings = async () => {
    setSaving(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      await updateUserPreferencesData({
        favoriteGenres: favGenres,
        protagonistTypes: protagonists,
        readingMoods: moods,
        romancePreference: romancePref,
        publicationPreference: pubPref,
        themeMode,
        inAppNotifications: inAppNotif,
        emailNotifications: emailNotif,
        followedUpdatesNotifications: followNotif,
        showReadingActivity: showActivity,
        showReviews,
      });
      if (profile && isPublic !== profile.isPublic) {
        await updateUserProfileData({ isPublic });
      }
      setStatusMsg('Settings saved and persisted.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    if (newPass.length < 8) {
      setErrMsg('New password must be at least 8 characters.');
      return;
    }
    try {
      await changePassword(newPass);
      setNewPass('');
      setStatusMsg('Password updated.');
    } catch (err) {
      setErrMsg(formatFirebaseAuthError(err));
    }
  };

  const handleExportData = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      account: { uid: user?.uid, email: user?.email, provider: account?.provider },
      profile,
      preferences,
      library,
      favorites,
      bookmarks,
      followed,
      history,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `panelith-export-${profile?.username || 'user'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (confirmDelete !== 'DELETE') return;
    setErrMsg(null);
    try {
      await deleteAccountAndData();
      navigate('/', { replace: true });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-1.5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Account Controls
        </p>
        <h1 className="font-display text-4xl font-semibold">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your security, recommendation calibration, privacy, notifications, and appearance.
        </p>
      </div>

      {statusMsg && (
        <div className="border-l-2 border-emerald-500 bg-[var(--bg-surface)] px-4 py-3 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="border-l-2 border-rose-500 bg-[var(--bg-surface)] px-4 py-3 text-xs text-rose-300">
          {errMsg}
        </div>
      )}

      {/* Account Info */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold">Connected Account</h2>
        <div className="text-xs text-[var(--text-secondary)] space-y-1 font-mono-tabular">
          <p>Email: <span className="text-[var(--text-primary)]">{user?.email}</span></p>
          <p>Auth Provider: <span className="text-[var(--text-primary)]">{account?.provider || 'firebase'}</span></p>
        </div>

        {account?.provider === 'password' && (
          <form onSubmit={handlePasswordChange} className="flex flex-wrap gap-2 pt-2">
            <input
              type="password"
              minLength={8}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="px-3.5 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
            <button type="submit" className="px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)]">
              Update Password
            </button>
          </form>
        )}
      </section>

      {/* Taste & Recommendation Preferences */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-6">
        <h2 className="font-display text-2xl font-semibold">Recommendation Preferences</h2>

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Favourite Genres</p>
          <div className="flex flex-wrap gap-1.5">
            {GENRES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setFavGenres(toggleArr(favGenres, g))}
                className={`px-3 py-1 text-xs rounded-[2px] border ${
                  favGenres.includes(g)
                    ? 'bg-[#7D6BA3] border-[#7D6BA3] text-white'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Preferred Protagonists</p>
          <div className="flex flex-wrap gap-1.5">
            {PROTAGONIST_TYPES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProtagonists(toggleArr(protagonists, p))}
                className={`px-3 py-1 text-xs rounded-[2px] border ${
                  protagonists.includes(p)
                    ? 'bg-[#C6A358] border-[#C6A358] text-[#0B0B0D] font-medium'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Romance Preference</label>
            <select
              value={romancePref}
              onChange={(e) => setRomancePref(e.target.value as UserPreferences['romancePreference'])}
              className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            >
              {ROMANCE_PREFERENCES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Publication Status Preference</label>
            <select
              value={pubPref}
              onChange={(e) => setPubPref(e.target.value as UserPreferences['publicationPreference'])}
              className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            >
              {PUBLICATION_PREFERENCES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Reading Mood</label>
          <div className="flex flex-wrap gap-1.5">
            {READING_MOODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMoods(toggleArr(moods, m))}
                className={`px-2.5 py-1 text-[11px] rounded-[2px] border ${
                  moods.includes(m)
                    ? 'bg-[#7D6BA3] border-[#7D6BA3] text-white'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy, Notifications, Appearance */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold">Privacy, Notifications &amp; Appearance</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#C6A358]" />
            Public profile visibility
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={showActivity} onChange={(e) => setShowActivity(e.target.checked)} className="accent-[#C6A358]" />
            Show reading activity
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={showReviews} onChange={(e) => setShowReviews(e.target.checked)} className="accent-[#C6A358]" />
            Show my reviews publicly
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={inAppNotif} onChange={(e) => setInAppNotif(e.target.checked)} className="accent-[#C6A358]" />
            In-app notifications
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={followNotif} onChange={(e) => setFollowNotif(e.target.checked)} className="accent-[#C6A358]" />
            Followed title updates
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={emailNotif} onChange={(e) => setEmailNotif(e.target.checked)} className="accent-[#C6A358]" />
            Email digest notifications
          </label>
        </div>

        <div className="space-y-2 pt-2">
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Appearance Mode</p>
          <div className="inline-flex gap-2">
            {(['dark', 'light', 'system'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setThemeMode(mode)}
                className={`px-4 py-1.5 text-xs font-medium rounded-[2px] border capitalize ${
                  themeMode === mode
                    ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSettings}
            className="px-6 py-2.5 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
          >
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>
      </section>

      {/* Data Export & Account Deletion */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold">Data &amp; Account Retention</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportData}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--text-primary)]"
          >
            <Download className="w-3.5 h-3.5" /> Export Personal Reading Data (JSON)
          </button>
          <button
            type="button"
            onClick={async () => {
              await clearSearchHistory();
              setStatusMsg('Search history cleared.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--text-primary)]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Search History
          </button>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-5 space-y-3">
          <p className="text-xs font-semibold text-rose-400">Delete Account &amp; Personal Data</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Type <span className="font-mono-tabular font-bold">DELETE</span> to permanently erase your account, library, favorites, bookmarks, and preferences.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder="Type DELETE"
              className="px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
            <button
              type="button"
              disabled={confirmDelete !== 'DELETE'}
              onClick={handleDeleteAccount}
              className="px-4 py-2 text-xs font-medium rounded-[2px] bg-rose-600 text-white disabled:opacity-40"
            >
              Permanently Delete Account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
