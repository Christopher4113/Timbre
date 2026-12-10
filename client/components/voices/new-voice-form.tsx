"use client";

import { useActionState, useState } from "react";
import { createVoiceAction, type VoiceFormState } from "@/app/(app)/voices/actions";
import { btnPrimary, card, errorText, field } from "@/lib/ui";

type StarterCard = { id: string; name: string; tagline: string; questions: string[] };

/** Starter gallery plus a name: picking a starter fills the name until the user types their own. */
export function NewVoiceForm({ starters, disabled }: { starters: StarterCard[]; disabled: boolean }) {
  const [state, action, pending] = useActionState<VoiceFormState, FormData>(createVoiceAction, {});
  const [picked, setPicked] = useState(starters[1]?.id ?? starters[0].id);
  const [name, setName] = useState("");
  const starter = starters.find((s) => s.id === picked)!;

  return (
    <form action={action} aria-labelledby="new-h" className={`${card} space-y-6 p-5 sm:p-7`}>
      <div className="space-y-1">
        <h2 id="new-h" className="text-[22px] font-semibold tracking-[-0.01em] text-ink">New voice</h2>
        <p className="text-[15px] text-muted">Pick a starter. It decides the interview questions and what the build pays attention to.</p>
      </div>

      <fieldset>
        <legend className="sr-only">Starter</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {starters.map((s) => (
            <label key={s.id} className="cursor-pointer">
              <input type="radio" name="starter" value={s.id} checked={picked === s.id} onChange={() => setPicked(s.id)} className="peer sr-only" />
              <span className="flex h-full flex-col gap-1 rounded-[20px] border border-line bg-surface px-4 py-3.5 transition-colors hover:border-faint peer-checked:border-ember-500 peer-checked:bg-ember-50 peer-focus-visible:outline-2 peer-focus-visible:outline-ember-700">
                <span className="font-semibold text-ink">{s.name}</span>
                <span className="text-sm leading-snug text-muted">{s.tagline}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-[20px] bg-tray px-5 py-4">
        <p className="text-sm font-semibold text-ink">The interview will ask about</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {starter.questions.map((q) => (
            <li key={q} className="rounded-full bg-surface px-3 py-1 text-sm text-muted">{q}</li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="voice-name" className="mb-2 block text-sm font-semibold text-ink">Name</label>
          <input id="voice-name" name="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder={starter.name} className={field} />
        </div>
        <button type="submit" disabled={pending || disabled} className={btnPrimary}>{pending ? "Creating…" : "Create voice"}</button>
      </div>
      {disabled && <p className={errorText}>You&rsquo;ve reached the voice limit. Delete one to make another.</p>}
      {state.error && <p role="alert" className={errorText}>{state.error}</p>}
    </form>
  );
}
