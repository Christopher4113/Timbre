"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * The interview's centerpiece. Breathes when idle; with `volume` the orb and its rings
 * follow live audio level (0..1). Dusk while the agent talks, ember while the user does.
 */
export function VoiceOrb({ tone, volume, className = "size-64 sm:size-80" }: { tone: "ember" | "dusk"; volume?: () => number; className?: string }) {
  const orb = useRef<HTMLDivElement>(null);
  const rings = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!volume || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      smooth += (Math.min(1, volume() * 1.6) - smooth) * 0.25;
      if (orb.current) orb.current.style.transform = `scale(${1 + smooth * 0.12})`;
      rings.current.forEach((r, i) => {
        if (!r) return;
        r.style.transform = `scale(${1 + smooth * 0.18 * (i + 1)})`;
        r.style.opacity = String(0.15 + smooth * 0.6);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [volume]);

  const ring = tone === "dusk" ? "border-dusk-500/40" : "border-ember-500/40";

  return (
    <div aria-hidden className={`relative grid place-items-center ${className}`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          ref={(el) => {
            rings.current[i] = el;
          }}
          className={`absolute rounded-full border transition-colors duration-500 ${ring}`}
          style={{ inset: `${22 - i * 7}%`, opacity: 0.15 }}
        />
      ))}
      {volume && (
        <span
          className="absolute inset-[12%] animate-spin rounded-full opacity-60 [animation-duration:9s] [mask:radial-gradient(farthest-side,transparent_calc(100%-2px),#000_calc(100%-1px))]"
          style={{ background: tone === "dusk" ? "conic-gradient(#6d4aff, #22d3ee, transparent 60%)" : "conic-gradient(#ff5a36, #ff2e7e, transparent 60%)" }}
        />
      )}
      <div className="relative size-[64%] animate-breathe">
        <div ref={orb} className="absolute inset-0 transition-transform duration-75">
          <Image src="/assets/voice-orb-ember.webp" alt="" fill sizes="320px" priority className={`object-contain transition-opacity duration-500 ${tone === "ember" ? "opacity-100" : "opacity-0"}`} />
          <Image src="/assets/voice-orb-dusk.webp" alt="" fill sizes="320px" priority className={`object-contain transition-opacity duration-500 ${tone === "dusk" ? "opacity-100" : "opacity-0"}`} />
        </div>
      </div>
    </div>
  );
}
