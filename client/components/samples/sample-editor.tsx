"use client";

import { useActionState, useState } from "react";
import { addSampleAction, type ActionState } from "@/app/(app)/samples/actions";
import { CharCount } from "@/components/char-count";
import { CONTEXT_LABELS, SAMPLE_KINDS } from "@/lib/schema";
import { btnPrimary, btnQuiet, card, CONTEXT_TONE, errorText, field } from "@/lib/ui";

const CONTEXTS = [...SAMPLE_KINDS.map((k) => [k, CONTEXT_LABELS[k]] as const), ["other", "Other"] as const];
const MAX_CHARS = 8000;

export function SampleEditor({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addSampleAction, {});
  // Remount the form after each successful add to clear it.
  return <SampleForm key={state.ok ?? 0} action={action} pending={pending} disabled={disabled} error={state.error} />;
}

function SampleForm(props: { action: (f: FormData) => void; pending: boolean; disabled: boolean; error?: string }) {
  const { action, pending, disabled } = props;
  const [withDraft, setWithDraft] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState("");

  return (
    <form action={action} className={`${card} space-y-5 p-5 sm:p-7`}>
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-ink">What kind of writing is this?</legend>
        <div className="flex flex-wrap gap-2">
          {CONTEXTS.map(([value, label], i) => (
            <label key={value} className="cursor-pointer">
              <input type="radio" name="context" value={value} defaultChecked={i === 0} className="peer sr-only" />
              <span
                className={`inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-medium text-muted transition-colors hover:border-faint peer-focus-visible:outline-2 peer-focus-visible:outline-ember-700 ${CONTEXT_TONE[value].checked}`}
              >
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {withDraft && (
        <div>
          <label htmlFor="aiDraft" className="mb-2 block text-sm font-semibold text-ink">AI draft</label>
          <textarea id="aiDraft" name="aiDraft" rows={4} maxLength={MAX_CHARS} value={draft} onChange={(e) => setDraft(e.target.value)} className={`${field} bg-tray`} placeholder="What ChatGPT or Claude gave you" />
          <CharCount value={draft} max={MAX_CHARS} />
        </div>
      )}

      <div>
        <label htmlFor="text" className="mb-2 block text-sm font-semibold text-ink">
          {withDraft ? "What you actually sent" : "Something you wrote"}
        </label>
        <textarea id="text" name="text" rows={9} required minLength={20} maxLength={MAX_CHARS} value={text} onChange={(e) => setText(e.target.value)} className={`${field} leading-relaxed`} placeholder="Paste a text, email, post, story or anything else you wrote yourself." />
        <CharCount value={text} max={MAX_CHARS} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={btnQuiet} onClick={() => setWithDraft((v) => !v)} aria-expanded={withDraft}>
          {withDraft ? "Remove AI draft" : "I also have the AI draft I rewrote"}
        </button>
        <button type="submit" disabled={pending || disabled} className={btnPrimary}>
          {pending ? "Saving…" : "Add sample"}
        </button>
      </div>
      {props.error && <p role="alert" className={errorText}>{props.error}</p>}
    </form>
  );
}
