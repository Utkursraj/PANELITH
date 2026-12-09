import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Heart, Plus, Check } from 'lucide-react';
import { ManhwaCover } from './ManhwaCover';
import { useAuth } from '../context/AuthContext';
import { useUserData } from '../context/UserDataContext';
import type { ManhwaItem } from '../types/manhwa';

interface ManhwaCardProps {
  manhwa: ManhwaItem;
  subtitleNote?: string;
  rankNumber?: number;
}

export function ManhwaCard({ manhwa, subtitleNote, rankNumber }: ManhwaCardProps) {
  const { user } = useAuth();
  const { library, favorites, bookmarks, upsertLibraryEntry, toggleFavorite, saveBookmark, removeBookmark } =
    useUserData();

  const inLibrary = library.some((l) => l.manhwaId === manhwa.id);
  const isFav = favorites.some((f) => f.manhwaId === manhwa.id);
  const isBookmarked = bookmarks.some((b) => b.manhwaId === manhwa.id);

  const primaryGenre = manhwa.genres[0] || 'Manhwa';
  const statusLabel =
    manhwa.publicationStatus === 'unknown'
      ? 'Unknown'
      : manhwa.publicationStatus.charAt(0).toUpperCase() + manhwa.publicationStatus.slice(1);
  const chapterLabel = manhwa.chapterCount ? `${manhwa.chapterCount} ch` : null;
  const ratingLabel = manhwa.externalScore ? `${manhwa.externalScore.toFixed(1)}` : null;

  const handleQuickLibrary = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    await upsertLibraryEntry(manhwa, { status: 'plan_to_read' });
  };

  const handleQuickFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    await toggleFavorite(manhwa);
  };

  const handleQuickBookmark = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    if (isBookmarked) {
      await removeBookmark(manhwa.id);
    } else {
      await saveBookmark(manhwa);
    }
  };

  return (
    <article className="group flex flex-col">
      <Link
        to={`/manhwa/${manhwa.id}`}
        className="relative block rounded-[2px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      >
        <ManhwaCover src={manhwa.coverImage} alt={`${manhwa.title} cover`} title={manhwa.title} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        {typeof rankNumber === 'number' && (
          <div className="absolute top-2.5 left-2.5 px-1.5 py-0.5 bg-[#0B0B0D]/90 border border-white/15 font-mono-tabular text-[11px] font-medium text-[#F2EFE9]">
            {String(rankNumber).padStart(2, '0')}
          </div>
        )}

        {ratingLabel && (
          <div className="absolute bottom-2.5 left-3 font-mono-tabular text-xs font-medium text-[#C6A358]">
            {ratingLabel}
          </div>
        )}

        {user && (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150">
            <button
              type="button"
              onClick={handleQuickFavorite}
              aria-label={isFav ? `Remove ${manhwa.title} from favorites` : `Favorite ${manhwa.title}`}
              className={`w-7 h-7 rounded-[2px] flex items-center justify-center border transition-colors ${
                isFav
                  ? 'bg-[#C6A35D] border-[#C6A35D] text-[#0B0B0D]'
                  : 'bg-[#0B0B0D]/90 border-white/15 text-[#F2EFE9] hover:border-white/40'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleQuickBookmark}
              aria-label={isBookmarked ? `Remove bookmark for ${manhwa.title}` : `Bookmark ${manhwa.title}`}
              className={`w-7 h-7 rounded-[2px] flex items-center justify-center border transition-colors ${
                isBookmarked
                  ? 'bg-[#7D6BA3] border-[#7D6BA3] text-[#F2EFE9]'
                  : 'bg-[#0B0B0D]/90 border-white/15 text-[#F2EFE9] hover:border-white/40'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleQuickLibrary}
              aria-label={inLibrary ? `${manhwa.title} in library` : `Add ${manhwa.title} to library`}
              className={`w-7 h-7 rounded-[2px] flex items-center justify-center border transition-colors ${
                inLibrary
                  ? 'bg-[#F2EFE9] border-[#F2EFE9] text-[#0B0B0D]'
                  : 'bg-[#0B0B0D]/90 border-white/15 text-[#F2EFE9] hover:border-white/40'
              }`}
            >
              {inLibrary ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </Link>

      <div className="pt-3 space-y-1">
        <Link
          to={`/manhwa/${manhwa.id}`}
          className="block font-display text-[19px] font-semibold text-[var(--text-primary)] leading-[1.2] line-clamp-2 group-hover:text-[#C6A358] transition-colors"
        >
          {manhwa.title}
        </Link>
        <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tracking-wide">
          <span>{primaryGenre}</span>
          <span aria-hidden="true">·</span>
          <span>{statusLabel}</span>
          {chapterLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{chapterLabel}</span>
            </>
          )}
        </p>
        {subtitleNote && (
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 pt-1 leading-relaxed">
            {subtitleNote}
          </p>
        )}
      </div>
    </article>
  );
}
