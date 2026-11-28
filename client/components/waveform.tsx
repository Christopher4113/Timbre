"use client";

import { useEffect, useRef } from "react";

const TONE = { ember: "bg-ember-gradient", dusk: "bg-dusk-gradient", acid: "bg-acid-gradient" } as const;

/**
 * Bar waveform. With `read` it follows live frequency data (low bins in the middle,
 * mirrored outward like a voice). Without it, it loops idly in CSS.
 */
export function Waveform({
  read,
  bars = 40,
  tone = "ember",
  className = "h-16",
}: {
  read?: () => ArrayLike<number>;
  bars?: number;
  tone?: keyof typeof TONE;
  className?: string;
}) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!read || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const mid = (bars - 1) / 2;
    const tick = () => {
      const data = read();
      // Voice energy sits in the lower part of the spectrum.
      const step = Math.max(1, Math.floor((data.length * 0.5) / (mid + 1)));
      refs.current.forEach((el, i) => {
        if (!el) return;
        const v = data[Math.floor(Math.abs(i - mid)) * step] ?? 0;
        el.style.transform = `scaleY(${Math.max(0.08, v / 255)})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [read, bars]);

  return (
    <div aria-hidden className={`flex items-center justify-center gap-[3px] ${className}`}>
      {Array.from({ length: bars }, (_, i) => {
        // Deterministic shape so server and client render the same thing.
        const envelope = 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / bars);
        const jitter = 0.6 + 0.4 * Math.abs(Math.sin(i * 12.9898));
        return (
          <span
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`w-[3px] origin-center rounded-full transition-transform duration-75 ${TONE[tone]} ${read ? "" : "animate-wave"}`}
            style={{
              height: `${Math.round(envelope * jitter * 100)}%`,
              transform: read ? "scaleY(0.08)" : undefined,
              animationDelay: read ? undefined : `${(i % 9) * -0.16}s`,
            }}
          />
        );
      })}
    </div>
  );
}
