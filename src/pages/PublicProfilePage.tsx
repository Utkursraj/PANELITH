import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { User as UserIcon } from 'lucide-react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { sanitizeMediaUrl } from '../lib/urlSafety';
import { usePageMeta } from '../lib/usePageMeta';
import type { ReviewItem, UserCollection, UserProfile } from '../types/manhwa';

export function PublicProfilePage() {
  const { username = '' } = useParams<{ username: string }>();
  const cleanKey = username.trim().toLowerCase();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  usePageMeta({
    title: profile ? `${profile.displayName} (@${profile.username}) — PANELITH` : `@${cleanKey} — PANELITH`,
    description: profile?.bio || `Public reader profile for @${cleanKey} on PANELITH.`,
    canonicalPath: `/u/${cleanKey}`,
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setStatusMessage(null);
      try {
        const claimSnap = await getDoc(doc(db, 'usernames', cleanKey));
        if (!claimSnap.exists()) {
          if (active) {
            setStatusMessage('No reader found with that username.');
            setProfile(null);
          }
          return;
        }
        const uid = String(claimSnap.data().uid || '');
        const profSnap = await getDoc(doc(db, 'user_profiles', uid));
        if (!profSnap.exists()) {
          if (active) {
            setStatusMessage('This profile is unavailable.');
            setProfile(null);
          }
          return;
        }
        const profData = profSnap.data() as UserProfile;
        if (!profData.isPublic) {
          if (active) {
            setStatusMessage('This reader has set their profile to private.');
            setProfile(null);
          }
          return;
        }

        const [colSnap, revSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'user_collections'),
              where('userId', '==', uid),
              where('isPublic', '==', true),
              limit(20)
            )
          ).catch(() => null),
          getDocs(
            query(
              collection(db, 'reviews'),
              where('userId', '==', uid),
              where('status', '==', 'published'),
              limit(20)
            )
          ).catch(() => null),
        ]);

        if (active) {
          setProfile({
            ...profData,
            photoURL: sanitizeMediaUrl(profData.photoURL || ''),
          });
          setCollections(
            colSnap ? colSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserCollection, 'id'>) })) : []
          );
          setReviews(
            revSnap ? revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewItem, 'id'>) })) : []
          );
        }
      } catch {
        if (active) {
          setStatusMessage('This reader profile is set to private.');
          setProfile(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    if (cleanKey) load();
    return () => {
      active = false;
    };
  }, [cleanKey]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-14">
        <div className="h-44 bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center space-y-3">
          <h1 className="font-display text-3xl font-semibold">{statusMessage || 'Profile not found'}</h1>
          <Link to="/discover" className="inline-block text-xs text-[#C6A358] underline underline-offset-4">
            Explore PANELITH catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="border-b border-[var(--border-hairline)] pb-8 flex flex-col sm:flex-row items-start sm:items-center gap-6">
        {profile.photoURL ? (
          <img
            src={profile.photoURL}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-[2px] object-cover border border-[var(--border-hairline)]"
          />
        ) : (
          <div className="w-20 h-20 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center">
            <UserIcon className="w-8 h-8 text-[#C6A358]" />
          </div>
        )}
        <div className="space-y-1.5">
          <p className="text-xs font-mono-tabular text-[#C6A358]">@{profile.username}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)]">
            {profile.displayName}
          </h1>
          {profile.bio && (
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">{profile.bio}</p>
          )}
          {profile.favoriteGenres && profile.favoriteGenres.length > 0 && (
            <p className="text-xs text-[var(--text-muted)] pt-1">
              Favorite Genres: {profile.favoriteGenres.join(' · ')}
            </p>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold border-b border-[var(--border-hairline)] pb-3">
          Public Collections ({collections.length})
        </h2>
        {collections.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No public collections shared yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {collections.map((c) => (
              <Link
                key={c.id}
                to={`/collections/${c.id}`}
                className="block py-4 hover:bg-[var(--bg-surface)] px-2 -mx-2 transition-colors space-y-1"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-display font-semibold text-xl">{c.title}</p>
                  <p className="text-xs text-[var(--text-muted)] font-mono-tabular">{c.manhwaIds.length} titles</p>
                </div>
                {c.description && <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{c.description}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold border-b border-[var(--border-hairline)] pb-3">
          Published Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No published reviews yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {reviews.map((r) => (
              <Link
                key={r.id}
                to={`/manhwa/${r.manhwaId}`}
                className="block py-4 hover:bg-[var(--bg-surface)] px-2 -mx-2 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular uppercase tracking-wider text-[#C6A358]">{r.manhwaTitle}</span>
                  <span className="font-mono-tabular text-[var(--text-muted)]">{r.rating} / 10</span>
                </div>
                <p className="font-display text-xl font-semibold">{r.title}</p>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                  {r.hasSpoilers ? 'Contains spoilers — open dossier to read.' : r.body}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
