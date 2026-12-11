"use client";

import { useActionState } from "react";
import { approveSuggestionAction, dismissSuggestionAction, type DecideState } from "@/app/(app)/suggestions/actions";
import { btnPrimary, btnQuiet, errorText } from "@/lib/ui";

/** Approve / Dismiss for one suggestion. The list re-renders without it once decided. */
export function Decide({ id }: { id: string }) {
  const [approved, approve, approving] = useActionState<DecideState, FormData>(approveSuggestionAction, {});
  const [, dismiss, dismissing] = useActionState<DecideState, FormData>(dismissSuggestionAction, {});
  const busy = approving || dismissing;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <form action={approve}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={busy} className={btnPrimary}>{approving ? "Applying…" : "Approve"}</button>
        </form>
        <form action={dismiss}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={busy} className={btnQuiet}>{dismissing ? "Dismissing…" : "Dismiss"}</button>
        </form>
      </div>
      {approved.error && <p role="alert" className={errorText}>{approved.error}</p>}
    </div>
  );
}
