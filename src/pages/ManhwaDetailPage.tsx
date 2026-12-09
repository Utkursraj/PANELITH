import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Compass,
  ExternalLink,
  Flag,
  Heart,
  Library,
  Scale,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { sanitizeHttpUrl } from '../lib/urlSafety';
import { usePageMeta } from '../lib/usePageMeta';
import { useCatalog } from '../context/CatalogContext';
import { useAuth } from '../context/AuthContext';
import { useUserData } from '../context/UserDataContext';
import { ManhwaCover } from '../components/ManhwaCover';
import type { LibraryStatus, ManhwaItem, ReviewItem } from '../types/manhwa';

export function ManhwaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getTitleById } = useCatalog();
  const { user, profile, isAdmin } = useAuth();
  const {
    library,
    favorites,
    bookmarks,
    followed,
    upsertLibraryEntry,
    toggleFavorite,
    saveBookmark,
    removeBookmark,
    toggleFollow,
    recordHistory,
  } = useUserData();

  const [manhwa, setManhwa] = useState<ManhwaItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewLikeIds, setReviewLikeIds] = useState<Set<string>>(new Set());
  const [reviewLikeCounts, setReviewLikeCounts] = useState<Record<string, number>>({});
  const [communityAvg, setCommunityAvg] = useState<number | null>(null);
  const [communityCount, setCommunityCount] = useState(0);
  const [userRating, setUserRating] = useState<number | null>(null);

  const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewRating, setReviewRating] = useState(8);
  const [reviewSpoilers, setReviewSpoilers] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [showBookmarkForm, setShowBookmarkForm] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'review' | 'manhwa'; targetId: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const jsonLd = useMemo(() => {
    if (!manhwa) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'CreativeWorkSeries',
      name: manhwa.title,
      author: { '@type': 'Person', name: manhwa.author },
      genre: manhwa.genres,
      description: manhwa.synopsis.slice(0, 300),
      aggregateRating: communityAvg
        ? {
            '@type': 'AggregateRating',
            ratingValue: communityAvg,
            bestRating: 10,
            worstRating: 1,
            ratingCount: communityCount,
          }
        : undefined,
    };
  }, [manhwa, communityAvg, communityCount]);

  usePageMeta({
    title: manhwa ? manhwa.title : 'Manhwa Details',
    description: manhwa
      ? `${manhwa.title} (${manhwa.genres.slice(0, 3).join(', ')}) — ${manhwa.synopsis.slice(0, 145)}`
      : 'Explore verified manhwa metadata, official reading links, and community reviews on PANELITH.',
    canonicalPath: id ? `/manhwa/${encodeURIComponent(id)}` : undefined,
    jsonLd,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      const item = await getTitleById(id);
      if (!active) return;
      setManhwa(item);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [id, getTitleById]);

  useEffect(() => {
    if (manhwa && user) {
      recordHistory(manhwa, 'viewed', null).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manhwa?.id, user?.uid]);

  const loadCommunityData = async (manhwaId: string) => {
    try {
      const [revSnap, ratSnap] = await Promise.all([
        getDocs(query(collection(db, 'reviews'), where('manhwaId', '==', manhwaId), where('status', '==', 'published'), limit(40))),
        getDocs(query(collection(db, 'ratings'), where('manhwaId', '==', manhwaId), limit(100))),
      ]);

      const loadedReviews = revSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReviewItem, 'id'>),
      }));
      setReviews(loadedReviews);

      const scores = ratSnap.docs.map((d) => Number(d.data().score)).filter((n) => Number.isFinite(n));
      setCommunityCount(scores.length);
      setCommunityAvg(scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null);

      if (user) {
        const myRat = ratSnap.docs.find((d) => d.data().userId === user.uid);
        setUserRating(myRat ? Number(myRat.data().score) : null);
      }

      const likeCounts: Record<string, number> = {};
      const myLikes = new Set<string>();
      const targetIds = loadedReviews.slice(0, 20).map((r) => r.id);
      if (targetIds.length > 0) {
        const chunks: string[][] = [];
        for (let i = 0; i < targetIds.length; i += 10) {
          chunks.push(targetIds.slice(i, i + 10));
        }
        const likeSnaps = await Promise.all(
          chunks.map((chunk) =>
            getDocs(query(collection(db, 'review_likes'), where('reviewId', 'in', chunk), limit(200)))
          )
        );
        for (const snap of likeSnaps) {
          for (const d of snap.docs) {
            const data = d.data() as { reviewId?: string; userId?: string };
            if (!data.reviewId) continue;
            likeCounts[data.reviewId] = (likeCounts[data.reviewId] || 0) + 1;
            if (user && data.userId === user.uid) {
              myLikes.add(data.reviewId);
            }
          }
        }
      }
      setReviewLikeCounts(likeCounts);
      setReviewLikeIds(myLikes);
    } catch (error) {
      setFeedbackMsg(error instanceof Error ? error.message : 'Unable to load community reviews right now.');
    }
  };

  useEffect(() => {
    if (!id) return;
    loadCommunityData(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.uid]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="h-72 bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
      </div>
    );
  }

  if (!manhwa) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold">Title not found</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          This manhwa could not be resolved in our verified catalog or external providers.
        </p>
        <Link
          to="/discover"
          className="inline-block px-5 py-2 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] rounded-[2px]"
        >
          Return to Discover
        </Link>
      </div>
    );
  }

  const libEntry = library.find((l) => l.manhwaId === manhwa.id);
  const isFav = favorites.some((f) => f.manhwaId === manhwa.id);
  const bmEntry = bookmarks.find((b) => b.manhwaId === manhwa.id);
  const isFollowing = followed.some((f) => f.manhwaId === manhwa.id);

  const requireAuthAction = async (cb: () => Promise<void> | void) => {
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/manhwa/${manhwa.id}` } } });
      return;
    }
    try {
      await cb();
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Action could not be saved. Please try again.');
    }
  };

  const safeOfficialUrl = sanitizeHttpUrl(manhwa.officialLinks[0]?.url || manhwa.officialUrl);
  const safeSourceUrl = sanitizeHttpUrl(manhwa.sourceUrl);

  const handleRate = async (score: number) => {
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/manhwa/${manhwa.id}` } } });
      return;
    }
    const docId = `${user.uid}_${manhwa.id}`;
    try {
      if (userRating !== null) {
        await updateDoc(doc(db, 'ratings', docId), {
          score,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'ratings', docId), {
          userId: user.uid,
          manhwaId: manhwa.id,
          score,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setUserRating(score);
      await loadCommunityData(manhwa.id);
      setFeedbackMsg(`Saved your rating of ${score}/10.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `ratings/${docId}`);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (reviewBody.trim().length < 10) {
      setFeedbackMsg('Review body must be at least 10 characters.');
      return;
    }
    setSubmittingReview(true);
    try {
      if (editingReviewId) {
        await updateDoc(doc(db, 'reviews', editingReviewId), {
          rating: reviewRating,
          title: reviewTitle.trim().slice(0, 140),
          body: reviewBody.trim().slice(0, 3000),
          hasSpoilers: reviewSpoilers,
          authorName: profile.displayName.slice(0, 60),
          authorPhoto: (profile.photoURL || '').slice(0, 500),
          updatedAt: serverTimestamp(),
        });
        setEditingReviewId(null);
      } else {
        await addDoc(collection(db, 'reviews'), {
          userId: user.uid,
          authorName: profile.displayName.slice(0, 60),
          authorPhoto: (profile.photoURL || '').slice(0, 500),
          manhwaId: manhwa.id,
          manhwaTitle: manhwa.title.slice(0, 200),
          rating: reviewRating,
          title: reviewTitle.trim().slice(0, 140),
          body: reviewBody.trim().slice(0, 3000),
          hasSpoilers: reviewSpoilers,
          status: 'published',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setReviewTitle('');
      setReviewBody('');
      setReviewSpoilers(false);
      await loadCommunityData(manhwa.id);
      setFeedbackMsg('Review published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'reviews');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (revId: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', revId));
      await loadCommunityData(manhwa.id);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${revId}`);
    }
  };

  const handleToggleLike = async (revId: string) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const likeId = `${user.uid}_${revId}`;
    try {
      if (reviewLikeIds.has(revId)) {
        await deleteDoc(doc(db, 'review_likes', likeId));
      } else {
        await setDoc(doc(db, 'review_likes', likeId), {
          userId: user.uid,
          reviewId: revId,
          createdAt: serverTimestamp(),
        });
      }
      await loadCommunityData(manhwa.id);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `review_likes/${likeId}`);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reportTarget || reportReason.trim().length < 3) return;
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: user.uid,
        targetType: reportTarget.type,
        targetId: reportTarget.targetId,
        manhwaId: manhwa.id,
        reason: reportReason.trim().slice(0, 120),
        details: '',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReportTarget(null);
      setReportReason('');
      setFeedbackMsg('Report submitted for editorial review.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reports');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {feedbackMsg && (
        <div className="border-l-2 border-[#C6A358] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-primary)] flex items-center justify-between">
          <span>{feedbackMsg}</span>
          <button type="button" onClick={() => setFeedbackMsg(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            Dismiss
          </button>
        </div>
      )}

      {/* Magazine Dossier Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left Plate & Actions */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 rounded-[2px]">
            <ManhwaCover src={manhwa.coverImage} alt={manhwa.title} title={manhwa.title} />
          </div>

          <div className="space-y-2.5">
            {safeOfficialUrl ? (
              <a
                href={safeOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium tracking-wide rounded-[2px] bg-[#C6A358] text-[#0B0B0D] hover:opacity-90 transition-opacity"
              >
                Read Officially ({manhwa.officialLinks[0]?.platform || manhwa.officialPlatform || 'Official Edition'})
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <div className="px-3.5 py-2.5 text-[11px] text-[var(--text-muted)] rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center">
                No official English edition URL verified in provider record
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => requireAuthAction(() => toggleFavorite(manhwa).then(() => undefined))}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs rounded-[2px] border transition-colors ${
                  isFav
                    ? 'border-[#C6A358] text-[#C6A358] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                Favorite
              </button>
              <button
                type="button"
                onClick={() =>
                  requireAuthAction(() => {
                    setBookmarkNote(bmEntry?.note || '');
                    setShowBookmarkForm((v) => !v);
                  })
                }
                className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs rounded-[2px] border transition-colors ${
                  bmEntry
                    ? 'border-[#7D6BA3] text-[#7D6BA3] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${bmEntry ? 'fill-current' : ''}`} />
                Save
              </button>
              <button
                type="button"
                onClick={() => requireAuthAction(() => toggleFollow(manhwa).then(() => undefined))}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs rounded-[2px] border transition-colors ${
                  isFollowing
                    ? 'border-emerald-500/60 text-emerald-400 bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>

            {showBookmarkForm && user && (
              <div className="p-3 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                <input
                  type="text"
                  value={bookmarkNote}
                  onChange={(e) => setBookmarkNote(e.target.value)}
                  placeholder="Optional margin note..."
                  className="w-full px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await saveBookmark(manhwa, bookmarkNote);
                      setShowBookmarkForm(false);
                      setFeedbackMsg('Bookmark saved.');
                    }}
                    className="flex-1 py-1.5 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                  >
                    Save Bookmark
                  </button>
                  {bmEntry && (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeBookmark(manhwa.id);
                        setShowBookmarkForm(false);
                      }}
                      className="px-3 py-1.5 text-xs text-rose-400 rounded-[2px] border border-rose-500/30"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <Link
                to={`/compare?ids=${encodeURIComponent(manhwa.id)}`}
                className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Scale className="w-3.5 h-3.5" /> Compare
              </Link>
              <Link
                to={`/similar?id=${encodeURIComponent(manhwa.id)}`}
                className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Compass className="w-3.5 h-3.5" /> Similar
              </Link>
            </div>
          </div>
        </div>

        {/* Right Editorial Column */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
                {manhwa.publicationStatus} · {manhwa.sourceName} Verified Dossier
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => setReportTarget({ type: 'manhwa', targetId: manhwa.id })}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-rose-400"
                >
                  <Flag className="w-3.5 h-3.5" /> Flag Metadata
                </button>
              )}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)] leading-[1.06] [text-wrap:balance]">
              {manhwa.title}
            </h1>
            {manhwa.alternativeTitles.length > 0 && (
              <p className="font-serif-italic text-base text-[var(--text-muted)]">
                {manhwa.alternativeTitles.slice(0, 4).join(' · ')}
              </p>
            )}
          </div>

          {/* Hairline Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-y border-[var(--border-hairline)] py-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {manhwa.sourceName} Score
              </p>
              <p className="font-mono-tabular text-2xl font-medium text-[#C6A358] mt-1">
                {manhwa.externalScore ? `${manhwa.externalScore.toFixed(1)}` : '—'}
                {manhwa.externalScore && <span className="text-xs text-[var(--text-muted)]"> / 10</span>}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Reader Rating
              </p>
              <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)] mt-1">
                {communityAvg ? `${communityAvg.toFixed(1)}` : '—'}
                {communityCount > 0 && <span className="text-xs text-[var(--text-muted)]"> ({communityCount})</span>}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Chapters</p>
              <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)] mt-1">
                {manhwa.chapterCount ?? 'Unknown'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Debut Year</p>
              <p className="font-mono-tabular text-2xl font-medium text-[var(--text-primary)] mt-1">
                {manhwa.releaseYear ?? 'Unknown'}
              </p>
            </div>
          </div>

          {/* Personal Reading Ledger Bar */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 rounded-[2px] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Library className="w-4 h-4 text-[#C6A358]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {libEntry ? 'Cataloged in Personal Library' : 'Add to Reading Archive'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={libEntry?.status || ''}
                onChange={(e) => {
                  const val = e.target.value as LibraryStatus;
                  if (!val) return;
                  requireAuthAction(() => upsertLibraryEntry(manhwa, { status: val }));
                }}
                className="px-3 py-1.5 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              >
                <option value="">Set reading status...</option>
                <option value="reading">Reading</option>
                <option value="plan_to_read">Plan to Read</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
                <option value="dropped">Dropped</option>
              </select>
              {libEntry && (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-[var(--text-muted)]">Ch.</span>
                  <input
                    type="number"
                    min={0}
                    max={20000}
                    defaultValue={libEntry.currentChapter}
                    onBlur={(e) =>
                      upsertLibraryEntry(manhwa, { currentChapter: Number(e.target.value) || 0 })
                    }
                    className="w-20 px-2 py-1 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
                  />
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs">
                <Star className="w-3.5 h-3.5 text-[#C6A358]" />
                <select
                  value={userRating ?? ''}
                  onChange={(e) => e.target.value && handleRate(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
                >
                  <option value="">Score 1–10</option>
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 10</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Editorial Synopsis */}
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">Synopsis</h2>
            <p className="text-[15px] text-[var(--text-secondary)] leading-[1.75] max-w-[68ch] whitespace-pre-line">
              {manhwa.synopsis}
            </p>
          </div>

          {/* Hairline Catalog Specification Ledger */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[var(--border-hairline)] text-xs">
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pr-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Author</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.author}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pl-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Artist</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.artist}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pr-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Genres</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.genres.join(', ') || 'Unspecified'}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pl-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Themes</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.themes.join(', ') || 'Unspecified'}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pr-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Protagonist</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.protagonistTypes.join(', ') || 'Unspecified'}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pl-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Romance Level</dt>
              <dd className="text-[var(--text-primary)] text-right capitalize">{manhwa.romanceLevel}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pr-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Content Notes</dt>
              <dd className="text-[var(--text-primary)] text-right">{manhwa.contentWarnings.join(', ') || 'None flagged'}</dd>
            </div>
            <div className="py-3 border-b border-[var(--border-hairline)] sm:pl-6 flex justify-between gap-4">
              <dt className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">Provenance</dt>
              <dd className="text-right">
                {safeSourceUrl ? (
                  <a href={safeSourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#C6A358] hover:underline">
                    {manhwa.sourceName} #{manhwa.sourceId}
                  </a>
                ) : (
                  <span>{manhwa.sourceName} #{manhwa.sourceId}</span>
                )}{' '}
                <span className="text-[var(--text-muted)] font-mono-tabular">
                  ({new Date(manhwa.lastVerifiedAt).toLocaleDateString()})
                </span>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-4 border-l-2 border-[#7D6BA3] bg-[var(--bg-surface)] px-5 py-3.5 text-xs">
            <span className="text-[var(--text-secondary)]">
              Looking for a spoiler-free breakdown of pacing, themes, or tone?
            </span>
            <Link
              to={`/ai-finder?tab=assistant&manhwa=${encodeURIComponent(manhwa.id)}`}
              className="font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[#C6A358] whitespace-nowrap"
            >
              Query Catalog Assistant →
            </Link>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <h3 className="font-display text-2xl font-semibold">Submit Moderation Report</h3>
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue (e.g., unmarked spoiler, incorrect status)..."
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-[2px] bg-rose-600 text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Community Reviews */}
      <section className="border-t border-[var(--border-hairline)] pt-12 space-y-8">
        <div className="flex items-baseline justify-between border-b border-[var(--border-hairline)] pb-4">
          <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)]">
            Reader Reviews
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {reviews.length} published
          </span>
        </div>

        {user ? (
          <form
            onSubmit={handleReviewSubmit}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h3 className="font-display text-xl font-semibold">
                {editingReviewId ? 'Edit Your Review' : 'Contribute a Review'}
              </h3>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-[var(--text-muted)]">Score</span>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="px-2.5 py-1 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tabular"
                  >
                    {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n}/10</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={reviewSpoilers}
                    onChange={(e) => setReviewSpoilers(e.target.checked)}
                    className="accent-[#C6A358]"
                  />
                  Contains spoilers
                </label>
              </div>
            </div>
            <input
              type="text"
              required
              maxLength={140}
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Headline for your review..."
              className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
            <textarea
              required
              minLength={10}
              maxLength={3000}
              rows={4}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="Share observations on pacing, art direction, protagonist development, and world-building..."
              className="w-full px-3.5 py-2 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
            />
            <div className="flex justify-end gap-2">
              {editingReviewId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingReviewId(null);
                    setReviewTitle('');
                    setReviewBody('');
                  }}
                  className="px-4 py-2 text-xs rounded-[2px] border border-[var(--border-hairline)]"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
              >
                {submittingReview ? 'Publishing...' : editingReviewId ? 'Update Review' : 'Publish Review'}
              </button>
            </div>
          </form>
        ) : (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-5 flex items-center justify-between">
            <span className="text-sm text-[var(--text-secondary)]">Sign in to score or contribute a reader review.</span>
            <Link
              to="/login"
              className="px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)]"
            >
              Sign In
            </Link>
          </div>
        )}

        <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
          {reviews.map((rev) => {
            const isMine = user?.uid === rev.userId;
            const spoilerHidden = rev.hasSpoilers && !revealedSpoilers.has(rev.id);
            const liked = reviewLikeIds.has(rev.id);

            return (
              <article key={rev.id} className="py-6 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                      {rev.title}
                    </h4>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      By {rev.authorName} · <span className="font-mono-tabular text-[#C6A358]">{rev.rating}/10</span>
                      {rev.hasSpoilers && ' · Spoiler Notice'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(rev.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border ${
                        liked ? 'border-[#C6A358] text-[#C6A358]' : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span className="font-mono-tabular">{reviewLikeCounts[rev.id] || 0}</span>
                    </button>
                    {isMine && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReviewId(rev.id);
                            setReviewTitle(rev.title);
                            setReviewBody(rev.body);
                            setReviewRating(rev.rating);
                            setReviewSpoilers(rev.hasSpoilers);
                          }}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          aria-label="Delete review"
                          className="text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {!isMine && user && (
                      <button
                        type="button"
                        onClick={() => setReportTarget({ type: 'review', targetId: rev.id })}
                        aria-label="Report review"
                        className="text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isAdmin && !isMine && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        className="text-rose-400"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {spoilerHidden ? (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      This review contains plot spoilers.
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealedSpoilers((prev) => new Set(prev).add(rev.id))}
                      className="text-xs font-medium text-[#C6A358] hover:underline"
                    >
                      Reveal Review
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.7] max-w-[70ch] whitespace-pre-line">
                    {rev.body}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
