import Link from "next/link";

/**
 * "timbre" with a speaking i: the i's dot sends out two arcs of sound.
 * Built from a dotless ı plus an SVG tittle so the letters stay live text in Bricolage.
 * Geometry matches public/brand/timbre-symbol.svg (cropped to the dot and arcs).
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Timbre home" className={`font-display text-[26px] font-bold leading-none tracking-[-0.045em] text-ink ${className}`}>
      <span aria-hidden className="inline-flex items-baseline">
        t
        <span className="relative">
          ı
          <svg viewBox="66 14 116 108" className="absolute left-[0.117em] top-[-0.172em] h-[0.344em] w-[0.37em] overflow-visible">
            <defs>
              <linearGradient id="wordmark-ember" x1="70" y1="120" x2="180" y2="20" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FF5A36" />
                <stop offset="1" stopColor="#FF2E7E" />
              </linearGradient>
            </defs>
            <circle cx="92" cy="96" r="22" fill="url(#wordmark-ember)" />
            <path
              d="M109.1 49.0A50 50 0 0 1 141.2 104.7 M128.6 27.1A78 78 0 0 1 170 98.7"
              fill="none"
              stroke="url(#wordmark-ember)"
              strokeWidth="16"
              strokeLinecap="round"
            />
          </svg>
        </span>
        mbre
      </span>
    </Link>
  );
}
