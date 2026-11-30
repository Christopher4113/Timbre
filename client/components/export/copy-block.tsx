"use client";

import { useState } from "react";
import { btnSecondary } from "@/lib/ui";

/** Copy button with a short acid-on-ink toast. */
/** trackUrl: optional endpoint POSTed after a copy, for export metrics. Fire-and-forget. */
export function CopyButton({ text, label = "Copy", trackUrl }: { text: string; label?: string; trackUrl?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    if (trackUrl) fetch(trackUrl, { method: "POST", keepalive: true }).catch(() => {});
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <button type="button" onClick={copy} className={btnSecondary}>{copied ? "Copied" : label}</button>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
        {copied && (
          <p className="animate-fade-up flex items-center gap-2.5 rounded-full bg-ink-950 px-5 py-3 text-sm font-medium text-acid-400 shadow-lift">
            <span aria-hidden className="size-2 rounded-full bg-acid-400 shadow-glow-acid" />
            Copied to your clipboard
          </p>
        )}
      </div>
    </>
  );
}
