"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { switchVoiceAction } from "@/app/(app)/voices/actions";

/** Header pill showing which voice every page is working on, with a menu to switch. */
export function VoiceSwitcher({ voices, activeId }: { voices: { id: string; name: string }[]; activeId: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const active = voices.find((v) => v.id === activeId);

  // <details> has no light dismiss; close on an outside click or Escape.
  useEffect(() => {
    const close = (e: Event) => {
      const el = menu.current;
      if (el?.open && (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node))) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} className="relative shrink-0">
      <summary className="flex min-h-10 max-w-44 cursor-pointer list-none items-center gap-2 rounded-full bg-chip px-4 text-sm font-medium text-ink hover:bg-line [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Voice: </span>
        <span className="truncate">{active?.name ?? "Voice"}</span>
        <span aria-hidden className="text-faint">▾</span>
      </summary>
      <div className="absolute right-0 top-12 z-40 w-64 rounded-card border border-line bg-surface p-2 shadow-lift">
        <p className="px-3 pb-1 pt-2 text-[13px] font-medium text-faint">Working on</p>
        <ul>
          {voices.map((v) => (
            <li key={v.id}>
              <form action={switchVoiceAction} onSubmit={() => menu.current && (menu.current.open = false)}>
                <input type="hidden" name="id" value={v.id} />
                <button
                  type="submit"
                  aria-current={v.id === activeId ? "true" : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left text-[15px] ${v.id === activeId ? "bg-ember-50 font-medium text-ember-800" : "text-ink hover:bg-chip"}`}
                >
                  <span className="truncate">{v.name}</span>
                  {v.id === activeId && <span aria-hidden>✓</span>}
                </button>
              </form>
            </li>
          ))}
        </ul>
        <Link href="/voices" onClick={() => menu.current && (menu.current.open = false)} className="mt-1 block rounded-2xl border-t border-line px-3 py-2.5 text-[15px] font-medium text-muted hover:bg-chip hover:text-ink">
          New or manage voices
        </Link>
      </div>
    </details>
  );
}
