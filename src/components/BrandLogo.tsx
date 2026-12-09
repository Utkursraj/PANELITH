export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="3" width="28" height="26" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.4" />
        <line x1="12" y1="3" x2="12" y2="29" stroke="#C6A358" strokeWidth="1.6" />
        <line x1="12" y1="15" x2="30" y2="15" stroke="#7D6BA3" strokeWidth="1.4" />
      </svg>
      <span className="font-display text-[22px] font-semibold tracking-[0.14em] uppercase text-[var(--text-primary)] whitespace-nowrap leading-none">
        PANELITH
      </span>
    </span>
  );
}
