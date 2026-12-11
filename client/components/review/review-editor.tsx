"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { saveProfileAction } from "@/app/(app)/review/actions";
import { CharCount } from "@/components/char-count";
import { type Context, CONTEXT_LABELS, type Rule, type VoiceProfile } from "@/lib/schema";
import { btnPrimary, btnSecondary, card, chip, field, tray } from "@/lib/ui";

const GROUPS = Object.entries(CONTEXT_LABELS) as [Context, string][];

export function ReviewEditor({ initial, version }: { initial: VoiceProfile; version: number }) {
  const [saved, setSaved] = useState({ profile: initial, version });
  const [summary, setSummary] = useState(initial.summary);
  const [rules, setRules] = useState(initial.rules);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty = useMemo(
    () => summary !== saved.profile.summary || JSON.stringify(rules) !== JSON.stringify(saved.profile.rules),
    [summary, rules, saved],
  );

  const update = (id: string, patch: Partial<Rule>) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const kept = rules.filter((r) => r.status !== "inferred").length;
  const high = rules.filter((r) => r.confidence === "high").length;

  function save() {
    const next: VoiceProfile = { ...saved.profile, summary: summary.trim(), rules };
    startTransition(async () => {
      const res = await saveProfileAction(next);
      if (res.error) return setMessage({ kind: "error", text: res.error });
      setSaved({ profile: next, version: res.version! });
      setMessage({ kind: "ok", text: `Saved as version ${res.version}.` });
    });
  }

  function discard() {
    setSummary(saved.profile.summary);
    setRules(saved.profile.rules);
    setEditing(null);
    setMessage(null);
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="summary-h" className="ring-ember rounded-card bg-surface p-6 shadow-soft sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="summary-h" className="text-[22px] font-semibold tracking-[-0.01em] text-ink">Your voice in brief</h2>
          <p className="font-mono text-[13px] text-muted">
            {rules.length} rules · {kept} kept · {high} high confidence
          </p>
        </div>
        <textarea
          aria-label="Profile summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={4}
          maxLength={1200}
          className={`${field} mt-4 text-[17px] leading-relaxed`}
        />
        <CharCount value={summary} max={1200} />
      </section>

      {GROUPS.map(([ctx, title]) => {
        const group = rules.filter((r) => r.context === ctx);
        if (!group.length) return null;
        return (
          <section key={ctx} aria-labelledby={`g-${ctx}`} className={tray}>
            <h2 id={`g-${ctx}`} className="flex items-center gap-3 px-3 pb-3 pt-2">
              <span className="text-lg font-semibold text-ink">{title}</span>
              <span className={chip}>{group.length}</span>
            </h2>
            <ul className="space-y-3">
              {group.map((r) => (
                <RuleCard
                  key={r.id}
                  rule={r}
                  editing={editing === r.id}
                  onEdit={() => setEditing(r.id)}
                  onDone={(text) => {
                    const t = text.trim();
                    if (t.length >= 5 && t !== r.rule) update(r.id, { rule: t, status: "edited" });
                    setEditing(null);
                  }}
                  onKeep={() => update(r.id, { status: r.status === "inferred" ? "approved" : r.status === "approved" ? "inferred" : r.status })}
                  onDelete={() => setRules((rs) => rs.filter((x) => x.id !== r.id))}
                />
              ))}
            </ul>
          </section>
        );
      })}

      {rules.length === 0 && <p className="text-muted">You deleted every rule. Save to keep it that way, or discard to get them back.</p>}

      <div className="fixed inset-x-0 bottom-4 z-20 px-3 sm:bottom-6">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-full border border-line bg-surface py-2 pl-6 pr-2 shadow-lift">
          <p role="status" className={`text-sm font-medium ${message?.kind === "error" ? "text-ember-800" : "text-muted"}`}>
            {message?.text ?? (dirty ? "Unsaved changes" : `Version ${saved.version}`)}
          </p>
          <div className="flex gap-2">
            {dirty ? (
              <>
                <button type="button" onClick={discard} className={btnSecondary} disabled={pending}>Discard</button>
                <button type="button" onClick={save} className={btnPrimary} disabled={pending}>
                  {pending ? "Saving…" : `Save as version ${saved.version + 1}`}
                </button>
              </>
            ) : (
              <Link href="/export" className={btnPrimary}>Export</Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RuleCard(props: {
  rule: Rule;
  editing: boolean;
  onEdit: () => void;
  onDone: (text: string) => void;
  onKeep: () => void;
  onDelete: () => void;
}) {
  const { rule: r, editing } = props;
  const [draft, setDraft] = useState(r.rule);
  const isKept = r.status === "approved";

  return (
    <li className={`${card} p-5 sm:p-6`}>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <SourceBadge source={r.source} />
            <ConfidenceBadge level={r.confidence} />
            <span className="text-muted">{r.category.replace(/_/g, " ")}</span>
            {r.status === "edited" && <span className="font-medium text-moss">Edited</span>}
          </div>

          {editing ? (
            <div className="mt-3 space-y-2">
              <label htmlFor={`edit-${r.id}`} className="sr-only">Edit rule</label>
              <textarea id={`edit-${r.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={400} autoFocus className={field} />
              <CharCount value={draft} max={400} />
              <button type="button" onClick={() => props.onDone(draft)} className={btnSecondary}>Done</button>
            </div>
          ) : (
            <h3 className="mt-3 text-[20px] font-semibold leading-snug tracking-[-0.01em] text-ink sm:text-[22px]">{r.rule}</h3>
          )}
        </div>

        {!editing && (
          <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
            <IconButton label={isKept ? "Kept" : "Keep"} pressed={isKept} onClick={props.onKeep} tone={isKept ? "bg-moss/10 text-moss" : ""}>
              <path d="M4.5 10.5l3.5 3.5 7.5-8" />
            </IconButton>
            <IconButton label="Edit" onClick={() => { setDraft(r.rule); props.onEdit(); }}>
              <path d="M13.5 3.5l3 3L7 16H4v-3z" />
            </IconButton>
            <IconButton label="Delete" onClick={props.onDelete}>
              <path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" />
            </IconButton>
          </div>
        )}
      </div>

      <details open className="group mt-4">
        <summary className="cursor-pointer list-none text-[13px] font-medium text-muted hover:text-ink">
          {r.evidence.length} {r.evidence.length === 1 ? "quote" : "quotes"} from your own words
          <span className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
        </summary>
        <ul aria-label="Evidence from your own words" className="mt-2 space-y-1.5 rounded-2xl bg-ember-50 p-4">
          {r.evidence.map((q) => (
            <li key={q} className="font-mono text-[13px] leading-relaxed text-muted">&ldquo;{q}&rdquo;</li>
          ))}
        </ul>
      </details>
    </li>
  );
}

function IconButton({ label, onClick, pressed, tone = "", children }: { label: string; onClick: () => void; pressed?: boolean; tone?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={`grid size-10 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-chip hover:text-ink ${tone}`}
    >
      <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

export function SourceBadge({ source }: { source: Rule["source"] }) {
  if (source === "speech") return <span className="rounded-full bg-dusk-50 px-2.5 py-0.5 font-medium text-dusk-500">from your interview</span>;
  if (source === "chat") return <span className="rounded-full bg-chip px-2.5 py-0.5 font-medium text-muted">from a chat</span>;
  if (source === "writing") return <span className="rounded-full bg-ember-50 px-2.5 py-0.5 font-medium text-ember-800">from your writing</span>;
  return <span className="rounded-full bg-[linear-gradient(90deg,var(--color-dusk-50)_50%,var(--color-ember-50)_50%)] px-2.5 py-0.5 font-medium text-ink">from both</span>;
}

const FILL: Record<Rule["confidence"], number> = { low: 2, medium: 4, high: 6 };

export function ConfidenceBadge({ level }: { level: Rule["confidence"] }) {
  const tone = level === "high" ? "bg-ember-50 text-ember-800" : level === "medium" ? "bg-dusk-50 text-dusk-500" : "border border-faint/50 text-muted";
  const pill = level === "high" ? "bg-ember-gradient" : level === "medium" ? "bg-dusk-500" : "bg-faint";
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium ${tone}`}>
      {level} confidence
      <span aria-hidden className="flex gap-0.5">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`h-2 w-1.5 -skew-x-12 rounded-full ${i < FILL[level] ? pill : "bg-current opacity-15"}`} />
        ))}
      </span>
    </span>
  );
}
