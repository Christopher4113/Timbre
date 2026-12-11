import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Decide } from "@/components/suggestions/decide";
import { getLatestProfile, listPendingSuggestions } from "@/lib/db/queries";
import { CONTEXT_LABELS, Context, VoiceProfile } from "@/lib/schema";
import { requireConsentedUser } from "@/lib/session";
import { btnSecondary, card, tray } from "@/lib/ui";

// Changes connected AI apps proposed. Links from a chat land on #s-<id>, which is highlighted.

const KIND = { add: "New rule", edit: "Change a rule", remove: "Remove a rule" } as const;

export default async function SuggestionsPage() {
  const user = await requireConsentedUser();
  const pending = await listPendingSuggestions(user.id);
  // Current rule text, to show edits and removals against what the voice says now.
  const voiceIds = [...new Set(pending.map((s) => s.voiceId))];
  const current = new Map(
    await Promise.all(
      voiceIds.map(async (id) => {
        const row = await getLatestProfile({ id, userId: user.id });
        return [id, row ? VoiceProfile.parse(row.data).rules : []] as const;
      }),
    ),
  );

  return (
    <div className="space-y-10">
      <PageHeader tag="suggestions" title="Changes waiting for you">
        Apps you connected, like Claude or Codex, can suggest changes to your voices when you tell them how you write. Nothing changes until you approve it. Approving saves a new version, so you can always go back.
      </PageHeader>

      {pending.length === 0 ? (
        <div className={`${card} flex flex-col items-start gap-4 p-8`}>
          <p className="text-[22px] font-semibold tracking-[-0.01em] text-ink">Nothing to review.</p>
          <p className="max-w-md text-muted">When you tell a connected app something like &ldquo;I never say circle back&rdquo;, it can suggest that here.</p>
          <Link href="/connect" className={btnSecondary}>Connect an app</Link>
        </div>
      ) : (
        <ul className={`${tray} space-y-3`}>
          {pending.map((s) => {
            const target = s.ruleId ? current.get(s.voiceId)?.find((r) => r.id === s.ruleId) : undefined;
            const ctx = Context.safeParse(s.context).data;
            return (
              <li key={s.id} id={`s-${s.id}`} className={`${card} scroll-mt-28 space-y-4 p-6 target:ring-2 target:ring-ember-500`}>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="rounded-full bg-ember-50 px-3 py-1 font-medium text-ember-800">{KIND[s.kind]}</span>
                  <span className="rounded-full bg-chip px-3 py-1 font-medium text-ink">{s.voiceName}</span>
                  {ctx && ctx !== "general" && <span className="rounded-full bg-chip px-3 py-1 text-muted">{CONTEXT_LABELS[ctx]}</span>}
                  <span className="text-muted">from {s.client ?? "a connected app"} · {s.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                </div>

                {s.kind !== "add" && (
                  <p className={`text-[15px] ${s.kind === "remove" ? "text-ink line-through decoration-ember-500" : "text-muted"}`}>
                    {target ? target.rule : <span className="italic">Rule {s.ruleId} is no longer in this voice.</span>}
                  </p>
                )}
                {s.rule && <p className="text-lg font-semibold leading-snug text-ink">{s.rule}</p>}

                {s.evidence.length > 0 && (
                  <div className="rounded-[20px] bg-tray px-4 py-3">
                    <p className="text-[13px] font-medium text-faint">What you said</p>
                    <ul className="mt-1 space-y-1">
                      {s.evidence.map((q) => <li key={q} className="text-[15px] text-ink">&ldquo;{q}&rdquo;</li>)}
                    </ul>
                  </div>
                )}
                {s.reason && <p className="text-sm text-muted">{s.reason}</p>}

                <Decide id={s.id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
