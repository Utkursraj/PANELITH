import { useState } from 'react';

interface ManhwaCoverProps {
  src?: string;
  alt: string;
  title: string;
  className?: string;
  aspect?: '3/4' | '16/9' | '1/1';
}

export function ManhwaCover({
  src,
  alt,
  title,
  className = '',
  aspect = '3/4',
}: ManhwaCoverProps) {
  const [failed, setFailed] = useState(false);
  const aspectClass =
    aspect === '16/9' ? 'aspect-video' : aspect === '1/1' ? 'aspect-square' : 'aspect-[3/4]';

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 flex flex-col justify-between select-none ${className}`}
      >
        <div className="h-full w-full border border-[var(--border-hairline)] p-3 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2">
            Panelith Plate
          </span>
          <span className="font-display text-base font-medium text-[var(--text-secondary)] line-clamp-4 leading-snug">
            {title}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-[var(--bg-surface)] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
