"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { rebuildWithInterviewAction } from "@/app/(app)/interview/actions";
import type { PublishState } from "@/lib/build-profile";
import { changeCount, REBUILD_ERRORS } from "@/lib/changes";
import { btnPrimary, btnQuiet, errorText } from "@/lib/ui";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Samples and interviews don't touch the exports until the user publishes, so a profile build
 * (the LLM call) runs once per batch of changes. Lights up when there's something to publish.
 */
export function PublishButton({ state, size = "sm", label = "Publish" }: { state: PublishState; size?: "sm" | "lg"; label?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const count = changeCount(state.changes);
  const pill = size === "sm" ? "min-h-10 px-4 text-sm" : "min-h-12 px-6 text-base";

  if (state.jobId) {
    return (
      <Link href={`/building?job=${state.jobId}`} className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-chip font-medium text-ink ${pill}`}>
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-ember-500" />
        Publishing…
      </Link>
    );
  }

  if (count === 0) {
    return (
      <span title="Your exports include every sample and interview" className={`inline-flex shrink-0 cursor-default items-center gap-1.5 rounded-full bg-chip font-medium text-faint ${pill}`}>
        <span aria-hidden className="text-moss">✓</span>
        {/* In the header on phones the check alone is enough; the nav needs the room. */}
        <span className={size === "sm" ? "max-sm:sr-only" : ""}>Published</span>
      </span>
    );
  }

  function publish() {
    setError(null);
    start(async () => {
      const res = await rebuildWithInterviewAction();
      if (res.jobId) router.push(`/building?job=${res.jobId}`);
      else if (res.error) setError(REBUILD_ERRORS[res.error]);
    });
  }

  const { samplesAdded, samplesRemoved, interviewsAdded, interviewsRemoved } = state.changes;
  const rows = [
    samplesAdded && ["+", `${plural(samplesAdded, "writing sample")} added`],
    samplesRemoved && ["−", `${plural(samplesRemoved, "writing sample")} removed`],
    interviewsAdded && ["+", `${plural(interviewsAdded, "interview session")} added`],
    interviewsRemoved && ["−", `${plural(interviewsRemoved, "interview session")} removed`],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full bg-ember-deep font-bold text-white transition-[box-shadow,transform] duration-200 hover:shadow-glow-ember active:scale-[0.98] ${pill}`}
      >
        {label}
        <span className="grid min-w-5 place-items-center rounded-full bg-white/25 px-1.5 text-xs tabular-nums" aria-label={`${count} unpublished changes`}>{count}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="publish-h"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <div className="space-y-5 p-6 sm:p-7">
          <div className="space-y-1.5">
            <h2 id="publish-h" className="text-[22px] font-semibold tracking-[-0.01em]">Publish changes</h2>
            <p className="text-[15px] text-muted">
              Rebuilds your voice profile{state.version ? ` (currently version ${state.version})` : ""} and updates your Claude skill and ChatGPT instructions. Takes about a minute.
            </p>
          </div>

          <ul className="divide-y divide-line rounded-[20px] bg-tray">
            {rows.map(([sign, text]) => (
              <li key={text} className="flex items-center gap-3 px-4 py-3 text-[15px]">
                <span aria-hidden className={`grid size-6 place-items-center rounded-full font-mono text-sm ${sign === "+" ? "bg-moss/15 text-moss" : "bg-ember-50 text-ember-800"}`}>{sign}</span>
                {text}
              </li>
            ))}
          </ul>

          {state.editsSinceBuild > 0 && (
            <p className="rounded-[20px] bg-ember-50 px-4 py-3 text-sm text-ember-800">
              You edited your rules {plural(state.editsSinceBuild, "time")} since the last build. Publishing writes fresh rules, so check them on the Review page afterwards.
            </p>
          )}
          {!state.ready && <p className={errorText}>{REBUILD_ERRORS.nothing}</p>}
          {error && <p role="alert" className={errorText}>{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={() => dialog.current?.close()} className={btnQuiet}>Cancel</button>
            <button type="button" onClick={publish} disabled={pending || !state.ready} autoFocus className={btnPrimary}>
              {pending ? "Starting…" : "Publish"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
