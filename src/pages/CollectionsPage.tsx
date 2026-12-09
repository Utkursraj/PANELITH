import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Globe, Lock, Plus, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { usePageMeta } from '../lib/usePageMeta';
import type { ManhwaItem, UserCollection } from '../types/manhwa';

export function CollectionsPage() {
  const { id: collectionId } = useParams<{ id?: string }>();
  const { user, profile } = useAuth();
  const { catalog, getTitleById } = useCatalog();
  const navigate = useNavigate();

  const [lists, setLists] = useState<UserCollection[]>([]);
  const [selectedList, setSelectedList] = useState<UserCollection | null>(null);
  const [selectedTitles, setSelectedTitles] = useState<ManhwaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);

  const [pickerManhwaId, setPickerManhwaId] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  usePageMeta({
    title: selectedList ? `${selectedList.title} — PANELITH Collection` : 'Custom Collections — PANELITH',
    description: selectedList?.description || 'Curate and share custom manhwa reading lists on PANELITH.',
    canonicalPath: collectionId ? `/collections/${collectionId}` : '/collections',
  });

  const loadSingleCollection = useCallback(
    async (id: string) => {
      setLoading(true);
      setError(null);
      try {
        const snap = await getDoc(doc(db, 'user_collections', id));
        if (!snap.exists()) {
          setError('Collection not found or access restricted.');
          setSelectedList(null);
          return;
        }
        const data = { id: snap.id, ...(snap.data() as Omit<UserCollection, 'id'>) };
        setSelectedList(data);
        const resolved = await Promise.all((data.manhwaIds || []).map((mid) => getTitleById(mid)));
        setSelectedTitles(resolved.filter((m): m is ManhwaItem => Boolean(m)));
      } catch (err) {
        setError('This collection is private or unavailable.');
        setSelectedList(null);
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [getTitleById]
  );

  const loadUserCollections = useCallback(async () => {
    if (!user) {
      setLists([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(
        query(collection(db, 'user_collections'), where('userId', '==', user.uid), limit(50))
      );
      setLists(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserCollection, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'user_collections');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (collectionId) {
      loadSingleCollection(collectionId);
    } else {
      setSelectedList(null);
      setSelectedTitles([]);
      loadUserCollections();
    }
  }, [collectionId, loadSingleCollection, loadUserCollections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !title.trim()) return;
    setCreating(true);
    setError(null);
    const id = `col_${user.uid.slice(0, 8)}_${Date.now()}`;
    try {
      await setDoc(doc(db, 'user_collections', id), {
        id,
        userId: user.uid,
        ownerUsername: profile.username,
        ownerDisplayName: profile.displayName,
        title: title.trim().slice(0, 100),
        description: description.trim().slice(0, 500),
        manhwaIds: [],
        isPublic,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setDescription('');
      await loadUserCollections();
      navigate(`/collections/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create collection.');
    } finally {
      setCreating(false);
    }
  };

  const handleAddTitle = async () => {
    if (!selectedList || !user || selectedList.userId !== user.uid || !pickerManhwaId) return;
    if (selectedList.manhwaIds.includes(pickerManhwaId)) return;
    const nextIds = [...selectedList.manhwaIds, pickerManhwaId].slice(0, 50);
    await updateDoc(doc(db, 'user_collections', selectedList.id), {
      manhwaIds: nextIds,
      updatedAt: serverTimestamp(),
    });
    setPickerManhwaId('');
    await loadSingleCollection(selectedList.id);
  };

  const handleRemoveTitle = async (mid: string) => {
    if (!selectedList || !user || selectedList.userId !== user.uid) return;
    const nextIds = selectedList.manhwaIds.filter((x) => x !== mid);
    await updateDoc(doc(db, 'user_collections', selectedList.id), {
      manhwaIds: nextIds,
      updatedAt: serverTimestamp(),
    });
    await loadSingleCollection(selectedList.id);
  };

  const handleTogglePublic = async (col: UserCollection) => {
    if (!user || col.userId !== user.uid) return;
    await updateDoc(doc(db, 'user_collections', col.id), {
      isPublic: !col.isPublic,
      updatedAt: serverTimestamp(),
    });
    if (collectionId) {
      await loadSingleCollection(col.id);
    } else {
      await loadUserCollections();
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    if (!user) return;
    await deleteDoc(doc(db, 'user_collections', colId));
    if (collectionId === colId) {
      navigate('/collections');
    } else {
      await loadUserCollections();
    }
  };

  const copyShareUrl = (colId: string) => {
    const url = `${window.location.origin}/collections/${colId}`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedId(colId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (collectionId) {
    const isOwner = Boolean(user && selectedList && selectedList.userId === user.uid);
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <Link to={user ? '/collections' : '/discover'} className="hover:text-[var(--text-primary)]">
            ← {user ? 'Back to Collections' : 'Explore Catalog'}
          </Link>
        </div>

        {loading ? (
          <div className="h-48 bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
        ) : error || !selectedList ? (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center space-y-3">
            <h1 className="font-display text-2xl font-semibold">{error || 'Collection unavailable'}</h1>
            <Link to="/discover" className="inline-block text-xs text-[#C6A358] underline underline-offset-4">
              Return to catalog
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-[var(--border-hairline)] pb-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-mono-tabular text-[#C6A358]">
                    {selectedList.isPublic ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    <span>{selectedList.isPublic ? 'Public Reading List' : 'Private Reading List'}</span>
                    <span>·</span>
                    <Link to={`/u/${selectedList.ownerUsername}`} className="hover:underline">
                      @{selectedList.ownerUsername}
                    </Link>
                  </div>
                  <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
                    {selectedList.title}
                  </h1>
                  {selectedList.description && (
                    <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">{selectedList.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedList.isPublic && (
                    <button
                      type="button"
                      onClick={() => copyShareUrl(selectedList.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                    >
                      {copiedId === selectedList.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === selectedList.id ? 'Link Copied' : 'Share Link'}
                    </button>
                  )}
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleTogglePublic(selectedList)}
                        className="px-3.5 py-2 rounded-[2px] border border-[var(--border-hairline)]"
                      >
                        {selectedList.isPublic ? 'Make Private' : 'Make Public'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCollection(selectedList.id)}
                        className="px-3.5 py-2 rounded-[2px] border border-rose-500/30 text-rose-400"
                      >
                        Delete List
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isOwner && (
                <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap gap-2">
                  <select
                    value={pickerManhwaId}
                    onChange={(e) => setPickerManhwaId(e.target.value)}
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                  >
                    <option value="">Select a catalog manhwa to add...</option>
                    {catalog
                      .filter((m) => !selectedList.manhwaIds.includes(m.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!pickerManhwaId}
                    onClick={handleAddTitle}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Title
                  </button>
                </div>
              )}
            </div>

            {selectedTitles.length === 0 ? (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center text-sm text-[var(--text-secondary)]">
                This collection does not contain any titles yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                {selectedTitles.map((item) => (
                  <div key={item.id} className="space-y-2">
                    <ManhwaCard manhwa={item} />
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTitle(item.id)}
                        className="w-full py-1 text-[11px] text-rose-400 border border-[var(--border-hairline)] rounded-[2px] hover:bg-[var(--bg-surface)]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-1.5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
          Curated Lists
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Custom Collections
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Build curated reading lists and optionally share public collection links.
        </p>
      </div>

      {error && (
        <div className="border-l-2 border-rose-500 bg-[var(--bg-surface)] px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-4 max-w-2xl"
      >
        <h2 className="font-display text-2xl font-semibold">Create New Collection</h2>
        <div className="space-y-3 text-xs">
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Collection Title (e.g., Top No-Romance Regression)"
            className="w-full px-3.5 py-2.5 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
          <textarea
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of what links these titles..."
            className="w-full px-3.5 py-2.5 rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
          />
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#C6A358]" />
              Make collection publicly shareable
            </label>
            <button
              type="submit"
              disabled={creating || !title.trim()}
              className="px-5 py-2 rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] font-medium disabled:opacity-40"
            >
              {creating ? 'Creating...' : 'Create Collection'}
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-28 bg-[var(--bg-surface)] border border-[var(--border-hairline)] animate-pulse" />
          ))}
        </div>
      ) : lists.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center text-sm text-[var(--text-secondary)]">
          You have not created any custom collections yet.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
          {lists.map((col) => (
            <div
              key={col.id}
              className="py-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {col.isPublic ? <Globe className="w-3 h-3 text-emerald-400" /> : <Lock className="w-3 h-3" />}
                  <span>{col.isPublic ? 'PUBLIC' : 'PRIVATE'}</span>
                  <span>·</span>
                  <span>{col.manhwaIds.length} titles</span>
                </div>
                <Link
                  to={`/collections/${col.id}`}
                  className="block font-display text-2xl font-semibold text-[var(--text-primary)] hover:text-[#C6A358] truncate transition-colors"
                >
                  {col.title}
                </Link>
                {col.description && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 max-w-2xl">{col.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {col.isPublic && (
                  <button
                    type="button"
                    onClick={() => copyShareUrl(col.id)}
                    aria-label="Copy share link"
                    className="p-2 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copiedId === col.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteCollection(col.id)}
                  aria-label="Delete collection"
                  className="p-2 rounded-[2px] border border-[var(--border-hairline)] text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
