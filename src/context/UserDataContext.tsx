import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { useAuth } from './AuthContext';
import type {
  FollowedTitle,
  LibraryStatus,
  ManhwaItem,
  NotificationItem,
  ReadingHistoryEntry,
  UserBookmark,
  UserFavorite,
  UserLibraryEntry,
} from '../types/manhwa';

interface UserDataContextValue {
  library: UserLibraryEntry[];
  favorites: UserFavorite[];
  bookmarks: UserBookmark[];
  followed: FollowedTitle[];
  history: ReadingHistoryEntry[];
  notifications: NotificationItem[];
  savedSearches: Array<{ id: string; query: string; filtersSummary?: string }>;
  loading: boolean;
  upsertLibraryEntry: (
    manhwa: ManhwaItem,
    patch: {
      status?: LibraryStatus;
      currentChapter?: number;
      personalRating?: number | null;
      notes?: string;
    }
  ) => Promise<void>;
  removeLibraryEntry: (manhwaId: string) => Promise<void>;
  toggleFavorite: (manhwa: ManhwaItem) => Promise<boolean>;
  saveBookmark: (manhwa: ManhwaItem, note?: string, collectionTag?: string) => Promise<void>;
  removeBookmark: (manhwaId: string) => Promise<void>;
  toggleFollow: (manhwa: ManhwaItem) => Promise<boolean>;
  recordHistory: (
    manhwa: ManhwaItem,
    action: 'viewed' | 'chapter_updated' | 'status_changed',
    chapterNumber?: number | null
  ) => Promise<void>;
  recordSearchQuery: (q: string, filtersSummary?: string) => Promise<void>;
  clearSearchHistory: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  createNotification: (payload: {
    type: NotificationItem['type'];
    title: string;
    message: string;
    manhwaId?: string;
  }) => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const UserDataContext = createContext<UserDataContextValue | null>(null);

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: unknown }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function UserDataProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, preferences } = useAuth();
  const [library, setLibrary] = useState<UserLibraryEntry[]>([]);
  const [favorites, setFavorites] = useState<UserFavorite[]>([]);
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [followed, setFollowed] = useState<FollowedTitle[]>([]);
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [savedSearches, setSavedSearches] = useState<Array<{ id: string; query: string; filtersSummary?: string }>>([]);
  const [loading, setLoading] = useState(false);

  const viewedSessionRef = React.useRef<Set<string>>(new Set());
  const uid = user?.uid || null;

  const fetchAllUserCollections = useCallback(async () => {
    if (!uid) {
      setLibrary([]);
      setFavorites([]);
      setBookmarks([]);
      setFollowed([]);
      setHistory([]);
      setSavedSearches([]);
      return;
    }

    setLoading(true);
    try {
      const [libSnap, favSnap, bmSnap, folSnap, histSnap, searchSnap] = await Promise.all([
        getDocs(query(collection(db, 'user_library'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'user_favorites'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'user_bookmarks'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'followed_titles'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'reading_history'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(40))).catch(() =>
          getDocs(query(collection(db, 'reading_history'), where('userId', '==', uid), limit(40)))
        ),
        getDocs(query(collection(db, 'saved_searches'), where('userId', '==', uid), limit(25))),
      ]);

      setLibrary(libSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserLibraryEntry, 'id'>) })));
      setFavorites(favSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserFavorite, 'id'>) })));
      setBookmarks(bmSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserBookmark, 'id'>) })));
      setFollowed(folSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FollowedTitle, 'id'>) })));
      setHistory(
        histSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReadingHistoryEntry, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      );
      setSavedSearches(
        searchSnap.docs.map((d) => ({
          id: d.id,
          query: String(d.data().query || ''),
          filtersSummary: d.data().filtersSummary ? String(d.data().filtersSummary) : undefined,
        }))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'user_collections');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!authReady) return;
    viewedSessionRef.current.clear();
    fetchAllUserCollections();
  }, [authReady, fetchAllUserCollections]);

  // Live listener strictly for notifications, sorted newest first
  useEffect(() => {
    if (!authReady || !uid) {
      setNotifications([]);
      return;
    }
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotifications(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );
    return unsub;
  }, [authReady, uid]);

  const recordHistory = useCallback(
    async (
      manhwa: ManhwaItem,
      action: 'viewed' | 'chapter_updated' | 'status_changed',
      chapterNumber?: number | null
    ) => {
      if (!uid) return;
      if (action === 'viewed') {
        const sessionKey = `${uid}:${manhwa.id}`;
        if (viewedSessionRef.current.has(sessionKey)) return;
        viewedSessionRef.current.add(sessionKey);
      }
      try {
        const docRef = await addDoc(collection(db, 'reading_history'), {
          userId: uid,
          manhwaId: manhwa.id,
          manhwaTitle: manhwa.title.slice(0, 200),
          coverImage: (manhwa.coverImage || '').slice(0, 500),
          action,
          chapterNumber: chapterNumber ?? null,
          createdAt: serverTimestamp(),
        });
        const optimistic: ReadingHistoryEntry = {
          id: docRef.id,
          userId: uid,
          manhwaId: manhwa.id,
          manhwaTitle: manhwa.title.slice(0, 200),
          coverImage: (manhwa.coverImage || '').slice(0, 500),
          action,
          chapterNumber: chapterNumber ?? null,
          createdAt: new Date(),
        };
        setHistory((prev) => [optimistic, ...prev].slice(0, 40));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'reading_history');
      }
    },
    [uid]
  );

  const upsertLibraryEntry = useCallback(
    async (
      manhwa: ManhwaItem,
      patch: {
        status?: LibraryStatus;
        currentChapter?: number;
        personalRating?: number | null;
        notes?: string;
      }
    ) => {
      if (!uid) throw new Error('Sign in to manage your library.');
      const docId = `${uid}_${manhwa.id}`;
      const existing = library.find((e) => e.manhwaId === manhwa.id);
      const nextStatus = patch.status ?? existing?.status ?? 'reading';
      const nextChapter = Math.max(0, Math.min(20000, patch.currentChapter ?? existing?.currentChapter ?? 0));
      const completedAt =
        nextStatus === 'completed' ? existing?.completedAt || new Date().toISOString() : null;
      const nextRating = patch.personalRating !== undefined ? patch.personalRating : existing?.personalRating ?? null;
      const nextNotes = (patch.notes !== undefined ? patch.notes : existing?.notes || '').slice(0, 1000);

      try {
        if (existing) {
          await updateDoc(doc(db, 'user_library', docId), {
            status: nextStatus,
            currentChapter: nextChapter,
            totalChapters: manhwa.chapterCount ?? existing.totalChapters ?? null,
            personalRating: nextRating,
            notes: nextNotes,
            completedAt,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            updatedAt: serverTimestamp(),
          });
          setLibrary((prev) =>
            prev.map((item) =>
              item.manhwaId === manhwa.id
                ? {
                    ...item,
                    status: nextStatus,
                    currentChapter: nextChapter,
                    totalChapters: manhwa.chapterCount ?? item.totalChapters ?? null,
                    personalRating: nextRating,
                    notes: nextNotes,
                    completedAt,
                    manhwaTitle: manhwa.title.slice(0, 200),
                    coverImage: (manhwa.coverImage || '').slice(0, 500),
                    updatedAt: new Date(),
                  }
                : item
            )
          );
        } else {
          const isFav = favorites.some((f) => f.manhwaId === manhwa.id);
          await setDoc(doc(db, 'user_library', docId), {
            userId: uid,
            manhwaId: manhwa.id,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            status: nextStatus,
            currentChapter: nextChapter,
            totalChapters: manhwa.chapterCount ?? null,
            personalRating: nextRating,
            notes: nextNotes,
            isFavorite: isFav,
            addedAt: serverTimestamp(),
            completedAt,
            updatedAt: serverTimestamp(),
          });
          const createdEntry: UserLibraryEntry = {
            id: docId,
            userId: uid,
            manhwaId: manhwa.id,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            status: nextStatus,
            currentChapter: nextChapter,
            totalChapters: manhwa.chapterCount ?? null,
            personalRating: nextRating,
            notes: nextNotes,
            isFavorite: isFav,
            addedAt: new Date(),
            completedAt,
            updatedAt: new Date(),
          };
          setLibrary((prev) => [createdEntry, ...prev]);
        }

        if (patch.currentChapter !== undefined && patch.currentChapter !== existing?.currentChapter) {
          await recordHistory(manhwa, 'chapter_updated', nextChapter);
        } else if (patch.status !== undefined && patch.status !== existing?.status) {
          await recordHistory(manhwa, 'status_changed', nextChapter);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `user_library/${docId}`);
      }
    },
    [uid, library, favorites, recordHistory]
  );

  const removeLibraryEntry = useCallback(
    async (manhwaId: string) => {
      if (!uid) return;
      const docId = `${uid}_${manhwaId}`;
      try {
        await deleteDoc(doc(db, 'user_library', docId));
        setLibrary((prev) => prev.filter((item) => item.manhwaId !== manhwaId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `user_library/${docId}`);
      }
    },
    [uid]
  );

  const toggleFavorite = useCallback(
    async (manhwa: ManhwaItem): Promise<boolean> => {
      if (!uid) throw new Error('Sign in to save favorites.');
      const docId = `${uid}_${manhwa.id}`;
      const exists = favorites.some((f) => f.manhwaId === manhwa.id);
      try {
        if (exists) {
          await deleteDoc(doc(db, 'user_favorites', docId));
          setFavorites((prev) => prev.filter((f) => f.manhwaId !== manhwa.id));
          if (library.some((l) => l.manhwaId === manhwa.id)) {
            await updateDoc(doc(db, 'user_library', docId), {
              isFavorite: false,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
            setLibrary((prev) =>
              prev.map((l) => (l.manhwaId === manhwa.id ? { ...l, isFavorite: false } : l))
            );
          }
          return false;
        } else {
          await setDoc(doc(db, 'user_favorites', docId), {
            userId: uid,
            manhwaId: manhwa.id,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            genres: manhwa.genres.slice(0, 15),
            createdAt: serverTimestamp(),
          });
          setFavorites((prev) => [
            {
              id: docId,
              userId: uid,
              manhwaId: manhwa.id,
              manhwaTitle: manhwa.title.slice(0, 200),
              coverImage: (manhwa.coverImage || '').slice(0, 500),
              genres: manhwa.genres.slice(0, 15),
              createdAt: new Date(),
            },
            ...prev,
          ]);
          if (library.some((l) => l.manhwaId === manhwa.id)) {
            await updateDoc(doc(db, 'user_library', docId), {
              isFavorite: true,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
            setLibrary((prev) =>
              prev.map((l) => (l.manhwaId === manhwa.id ? { ...l, isFavorite: true } : l))
            );
          }
          return true;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `user_favorites/${docId}`);
      }
    },
    [uid, favorites, library]
  );

  const saveBookmark = useCallback(
    async (manhwa: ManhwaItem, note = '', collectionTag = 'Read Later') => {
      if (!uid) throw new Error('Sign in to bookmark titles.');
      const docId = `${uid}_${manhwa.id}`;
      const existing = bookmarks.find((b) => b.manhwaId === manhwa.id);
      const cleanNote = note.slice(0, 500);
      const cleanTag = collectionTag.slice(0, 40);
      try {
        if (existing) {
          await updateDoc(doc(db, 'user_bookmarks', docId), {
            note: cleanNote,
            collectionTag: cleanTag,
            updatedAt: serverTimestamp(),
          });
          setBookmarks((prev) =>
            prev.map((b) =>
              b.manhwaId === manhwa.id
                ? { ...b, note: cleanNote, collectionTag: cleanTag, updatedAt: new Date() }
                : b
            )
          );
        } else {
          await setDoc(doc(db, 'user_bookmarks', docId), {
            userId: uid,
            manhwaId: manhwa.id,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            note: cleanNote,
            collectionTag: cleanTag,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setBookmarks((prev) => [
            {
              id: docId,
              userId: uid,
              manhwaId: manhwa.id,
              manhwaTitle: manhwa.title.slice(0, 200),
              coverImage: (manhwa.coverImage || '').slice(0, 500),
              note: cleanNote,
              collectionTag: cleanTag,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            ...prev,
          ]);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `user_bookmarks/${docId}`);
      }
    },
    [uid, bookmarks]
  );

  const removeBookmark = useCallback(
    async (manhwaId: string) => {
      if (!uid) return;
      const docId = `${uid}_${manhwaId}`;
      try {
        await deleteDoc(doc(db, 'user_bookmarks', docId));
        setBookmarks((prev) => prev.filter((b) => b.manhwaId !== manhwaId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `user_bookmarks/${docId}`);
      }
    },
    [uid]
  );

  const createNotification = useCallback(
    async (payload: {
      type: NotificationItem['type'];
      title: string;
      message: string;
      manhwaId?: string;
    }) => {
      if (!uid) return;
      if (preferences && preferences.inAppNotifications === false) return;
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: uid,
          type: payload.type,
          title: payload.title.slice(0, 120),
          message: payload.message.slice(0, 500),
          manhwaId: (payload.manhwaId || '').slice(0, 128),
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'notifications');
      }
    },
    [uid, preferences]
  );

  const toggleFollow = useCallback(
    async (manhwa: ManhwaItem): Promise<boolean> => {
      if (!uid) throw new Error('Sign in to follow titles.');
      const docId = `${uid}_${manhwa.id}`;
      const exists = followed.some((f) => f.manhwaId === manhwa.id);
      try {
        if (exists) {
          await deleteDoc(doc(db, 'followed_titles', docId));
          setFollowed((prev) => prev.filter((f) => f.manhwaId !== manhwa.id));
          return false;
        } else {
          await setDoc(doc(db, 'followed_titles', docId), {
            userId: uid,
            manhwaId: manhwa.id,
            manhwaTitle: manhwa.title.slice(0, 200),
            coverImage: (manhwa.coverImage || '').slice(0, 500),
            lastKnownChapter: manhwa.chapterCount ?? null,
            createdAt: serverTimestamp(),
          });
          setFollowed((prev) => [
            {
              id: docId,
              userId: uid,
              manhwaId: manhwa.id,
              manhwaTitle: manhwa.title.slice(0, 200),
              coverImage: (manhwa.coverImage || '').slice(0, 500),
              lastKnownChapter: manhwa.chapterCount ?? null,
              createdAt: new Date(),
            },
            ...prev,
          ]);
          if (preferences?.followedUpdatesNotifications !== false) {
            await createNotification({
              type: 'followed_update',
              title: `Following ${manhwa.title}`,
              message: `You are now following ${manhwa.title}. Verified release updates will appear here when published by catalog sources.`,
              manhwaId: manhwa.id,
            });
          }
          return true;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `followed_titles/${docId}`);
      }
    },
    [uid, followed, preferences, createNotification]
  );

  const recordSearchQuery = useCallback(
    async (qText: string, filtersSummary?: string) => {
      if (!uid || !qText.trim()) return;
      const cleanQuery = qText.trim().slice(0, 200);
      const cleanFilters = (filtersSummary || '').slice(0, 300);
      try {
        const docRef = await addDoc(collection(db, 'saved_searches'), {
          userId: uid,
          query: cleanQuery,
          filtersSummary: cleanFilters,
          createdAt: serverTimestamp(),
        });
        setSavedSearches((prev) => [
          { id: docRef.id, query: cleanQuery, filtersSummary: cleanFilters || undefined },
          ...prev.filter((s) => s.query.toLowerCase() !== cleanQuery.toLowerCase()),
        ].slice(0, 25));
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'saved_searches');
      }
    },
    [uid]
  );

  const clearSearchHistory = useCallback(async () => {
    if (!uid) return;
    try {
      const snap = await getDocs(query(collection(db, 'saved_searches'), where('userId', '==', uid), limit(50)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      setSavedSearches([]);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'saved_searches');
    }
  }, [uid]);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { isRead: true }));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [notifications]);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `notifications/${id}`);
    }
  }, []);

  return (
    <UserDataContext.Provider
      value={{
        library,
        favorites,
        bookmarks,
        followed,
        history,
        notifications,
        savedSearches,
        loading,
        upsertLibraryEntry,
        removeLibraryEntry,
        toggleFavorite,
        saveBookmark,
        removeBookmark,
        toggleFollow,
        recordHistory,
        recordSearchQuery,
        clearSearchHistory,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        createNotification,
        refreshUserData: fetchAllUserCollections,
      }}
    >
      {children}
    </UserDataContext.Provider>
  );
}

export function useUserData(): UserDataContextValue {
  const ctx = useContext(UserDataContext);
  if (!ctx) throw new Error('useUserData must be used inside UserDataProvider');
  return ctx;
}
