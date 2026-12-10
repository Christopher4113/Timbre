"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteVoiceAction, duplicateVoiceAction, renameVoiceAction, switchVoiceAction, type VoiceFormState } from "@/app/(app)/voices/actions";
import { btnDanger, btnInk, btnQuiet, card, errorText, field } from "@/lib/ui";

type Props = {
  voice: { id: string; name: string; starter: string; version: number | null; samples: number };
  active: boolean;
  canDuplicate: boolean;
};

export function VoiceCard({ voice, active, canDuplicate }: Props) {
  const [mode, setMode] = useState<"view" | "rename" | "delete">("view");
  const [renameState, rename] = useActionState<VoiceFormState, FormData>(async (prev, form) => {
    const res = await renameVoiceAction(prev, form);
    if (!res.error) setMode("view");
    return res;
  }, {});

  return (
    <li className={`${card} flex flex-col gap-4 p-5 ${active ? "ring-2 ring-ember-500" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-ink">{voice.name}</p>
          <p className="text-sm text-muted">
            {voice.starter} · {voice.version ? `version ${voice.version}` : "not built yet"} · {voice.samples} {voice.samples === 1 ? "sample" : "samples"}
          </p>
        </div>
        {active ? (
          <span className="whitespace-nowrap rounded-full bg-ember-50 px-3 py-1 text-[13px] font-medium text-ember-800">Working on</span>
        ) : (
          <form action={switchVoiceAction}>
            <input type="hidden" name="id" value={voice.id} />
            <button type="submit" className={btnInk}>Use</button>
          </form>
        )}
      </div>

      {mode === "rename" ? (
        <form action={rename} className="space-y-2">
          <input type="hidden" name="id" value={voice.id} />
          <label htmlFor={`rename-${voice.id}`} className="sr-only">New name</label>
          <input id={`rename-${voice.id}`} name="name" defaultValue={voice.name} maxLength={40} required autoFocus onFocus={(e) => e.currentTarget.select()} className={field} />
          <div className="flex gap-2">
            <Submit text="Save" pendingText="Saving…" className={btnInk} />
            <button type="button" onClick={() => setMode("view")} className={btnQuiet}>Cancel</button>
          </div>
          {renameState.error && <p role="alert" className={errorText}>{renameState.error}</p>}
        </form>
      ) : mode === "delete" ? (
        <form action={deleteVoiceAction} className="space-y-3 rounded-[20px] bg-ember-50 p-4">
          <input type="hidden" name="id" value={voice.id} />
          <p className="text-sm text-ember-800">Deletes this voice&rsquo;s interview, samples and every version. This can&rsquo;t be undone.</p>
          <div className="flex flex-wrap gap-2">
            <Submit text="Delete permanently" pendingText="Deleting…" className={btnDanger} />
            <button type="button" onClick={() => setMode("view")} className={btnQuiet}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={() => setMode("rename")} className={btnQuiet}>Rename</button>
          {canDuplicate && (
            <form action={duplicateVoiceAction}>
              <input type="hidden" name="id" value={voice.id} />
              <button type="submit" className={btnQuiet}>Duplicate</button>
            </form>
          )}
          <button type="button" onClick={() => setMode("delete")} className={btnQuiet}>Delete</button>
          <span className="sr-only">Duplicate copies samples and rules, not the interview.</span>
        </div>
      )}
    </li>
  );
}

function Submit({ text, pendingText, className }: { text: string; pendingText: string; className: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={className}>{pending ? pendingText : text}</button>;
}
