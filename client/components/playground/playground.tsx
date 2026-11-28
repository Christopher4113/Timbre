"use client";

import Link from "next/link";
import { useState } from "react";
import { btnPrimary, btnSecondary, card, errorText, field } from "@/lib/ui";

type Side = "left" | "right";
type Result = { id: string; left: string; right: string };

const ERRORS: Record<number, string> = {
  409: "Build a profile first.",
  429: "You've generated a lot in the last hour. Try again later.",
  502: "The model didn't respond. Try again.",
};

async function patch(id: string, body: object) {
  const res = await fetch(`/api/comparisons/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as { editDistance?: number; picked?: "baseline" | "profile" };
}

export function Playground() {
  const [task, setTask] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [picked, setPicked] = useState<Side | null>(null);
  const [pickedIs, setPickedIs] = useState<"baseline" | "profile" | null>(null);
  const [sendAsIs, setSendAsIs] = useState<boolean | null>(null);
  const [edit, setEdit] = useState("");
  const [saved, setSaved] = useState(false);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(ERRORS[res?.status ?? 502] ?? "Something went wrong. Try again.");
    setResult(await res.json());
  }

  async function pick(side: Side) {
    if (!result || picked) return;
    setPicked(side);
    setEdit(result[side]);
    await patch(result.id, { picked: side })
      .then((r) => setPickedIs(r.picked ?? null))
      .catch(() => setError("Couldn't save your pick. Try again."));
  }

  async function answer(value: boolean) {
    if (!result) return;
    setSendAsIs(value);
    await patch(result.id, { sendAsIs: value }).catch(() => setError("Couldn't save that. Try again."));
  }

  async function saveEdit() {
    if (!result) return;
    await patch(result.id, { editedText: edit })
      .then(() => setSaved(true))
      .catch(() => setError("Couldn't save your edit. Try again."));
  }

  function reset() {
    setResult(null);
    setPicked(null);
    setPickedIs(null);
    setSendAsIs(null);
    setEdit("");
    setSaved(false);
    setError(null);
    setTask("");
  }

  if (!result) {
    return (
      <form onSubmit={generate} className="rounded-[32px] border border-line bg-surface p-2 shadow-soft transition-shadow focus-within:border-ember-500 focus-within:ring-4 focus-within:ring-ember-500/15">
        <label htmlFor="task" className="sr-only">What do you need to write?</label>
        <textarea
          id="task"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          rows={4}
          required
          minLength={10}
          maxLength={4000}
          className="w-full resize-none rounded-[26px] bg-transparent px-5 py-4 text-[17px] leading-relaxed text-ink placeholder:text-faint focus:outline-none"
          placeholder="What do you need to write? For example: a LinkedIn message to a founder whose post about onboarding I liked, asking for a 15 minute chat."
        />
        <div className="flex flex-wrap items-center justify-between gap-3 pl-5">
          <span role="status" className="text-sm text-muted">{busy ? "Usually 10 to 20 seconds." : ""}</span>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Writing two drafts…" : "Write two drafts"}</button>
        </div>
        {error && (
          <p role="alert" className={`px-5 pb-3 pt-2 ${errorText}`}>
            {error} {error === ERRORS[409] && <Link href="/samples" className="underline underline-offset-2">Add samples</Link>}
          </p>
        )}
      </form>
    );
  }

  const done = picked && (sendAsIs === true || saved);
  // Reveal which draft used the profile only once the answers are in, so it can't sway them.
  const reveal = done && pickedIs;
  const profileSide: Side | null = reveal ? (pickedIs === "profile" ? picked : picked === "left" ? "right" : "left") : null;

  return (
    <div className="space-y-6">
      <p className="rounded-full bg-tray px-5 py-3 text-sm text-muted"><span className="font-semibold text-ink">Task:</span> {task}</p>

      <div className="grid gap-4 md:grid-cols-2">
        {(["left", "right"] as const).map((side, i) => {
          const isPicked = picked === side;
          const isProfile = profileSide === side;
          const tone = reveal
            ? isProfile ? "ring-ember shadow-glow-ember" : "grayscale opacity-60"
            : isPicked ? "border-ink" : picked ? "opacity-60" : "ring-ember-hover";
          return (
            <article
              key={side}
              aria-label={`Draft ${i ? "B" : "A"}`}
              className={`${card} flex flex-col p-6 transition-[opacity,filter,box-shadow] duration-500 ${tone}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-full bg-chip font-display text-lg font-bold text-ink">{i ? "B" : "A"}</span>
                <span className="flex gap-2 text-[13px] font-medium">
                  {isPicked && <span className="rounded-full bg-ink px-2.5 py-0.5 text-white">Your pick</span>}
                  {reveal && (isProfile ? <span className="rounded-full bg-ember-50 px-2.5 py-0.5 text-ember-800">Your voice</span> : <span className="rounded-full bg-chip px-2.5 py-0.5 text-muted">No profile</span>)}
                </span>
              </div>
              <p className="mt-4 flex-1 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{result[side]}</p>
              {!picked && (
                <button type="button" onClick={() => pick(side)} className={`${btnSecondary} mt-5`}>
                  This sounds more like me
                </button>
              )}
            </article>
          );
        })}
      </div>

      {picked && sendAsIs === null && (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}>
          <p className="font-semibold text-ink">Would you send your pick as it is?</p>
          <div role="group" aria-label="Would you send it as is" className="flex gap-1 rounded-full bg-tray p-1">
            <button type="button" onClick={() => answer(true)} className="min-h-10 cursor-pointer rounded-full px-4 text-sm font-medium text-ink hover:bg-surface hover:shadow-soft">Yes, as is</button>
            <button type="button" onClick={() => answer(false)} className="min-h-10 cursor-pointer rounded-full px-4 text-sm font-medium text-ink hover:bg-surface hover:shadow-soft">No, I&rsquo;d change it</button>
          </div>
        </div>
      )}

      {picked && sendAsIs === false && (
        <div className={`${card} space-y-3 p-5 sm:p-6`}>
          <label htmlFor="edit" className="block font-semibold text-ink">Edit it into what you&rsquo;d actually send</label>
          <textarea id="edit" value={edit} onChange={(e) => { setEdit(e.target.value); setSaved(false); }} rows={8} maxLength={8000} className={`${field} leading-relaxed`} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={saveEdit} className={btnPrimary} disabled={saved}>{saved ? "Saved" : "Save edit"}</button>
            <span className="text-sm text-muted">Your edits are logged to measure how close the drafts get. They don&rsquo;t change your profile.</span>
          </div>
        </div>
      )}

      {error && <p role="alert" className={errorText}>{error}</p>}

      {done && (
        <div className="flex flex-wrap items-center gap-4">
          <p role="status" className="text-ink">
            {pickedIs === "profile" ? "You picked the draft written with your profile." : pickedIs === "baseline" ? "You picked the draft written without your profile. That's useful to know." : "Thanks, that's logged."}
          </p>
          <button type="button" onClick={reset} className={btnPrimary}>Try another task</button>
        </div>
      )}
    </div>
  );
}
