import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { loadMetricsData } from "@/lib/db/queries";
import { computeMetrics, TARGETS } from "@/lib/metrics";
import { adminEmails, isAdmin, requireConsentedUser } from "@/lib/session";
import { card, h2 } from "@/lib/ui";

export const dynamic = "force-dynamic";

const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const num = (x: number | null, unit = "") => (x == null ? "–" : `${Math.round(x)}${unit}`);

function Stat({ label, value, target, met }: { label: string; value: string; target?: string; met?: boolean | null }) {
  return (
    <div className={`${card} p-5`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-[32px] font-semibold tracking-[-0.02em] text-ink tabular-nums">{value}</p>
      {target && (
        <p className={`mt-1 text-[13px] ${met == null ? "text-muted" : met ? "text-moss font-medium" : "text-ember-800 font-medium"}`}>{target}</p>
      )}
    </div>
  );
}

/** Tester results for build step 8 (instructions.md sections 16-17). Admins only. */
export default async function MetricsPage() {
  const user = await requireConsentedUser();
  if (!isAdmin(user)) notFound();

  const { summary: s, testers } = computeMetrics(await loadMetricsData(), adminEmails());
  const targetText = (t: number | null, fmt: (x: number) => string) => (t == null ? "Target not set" : `Target ${fmt(t)}`);

  return (
    <div className="space-y-10">
      <PageHeader tag="admin" title="Tester metrics">
        External testers only: admin accounts and test addresses (.test, resend.dev) are left out. Done when {TARGETS.completedTesters}+ testers finish the full flow with {TARGETS.tasksPerTester}+ playground tasks each.
      </PageHeader>

      <section aria-labelledby="funnel-h" className="space-y-4">
        <h2 id="funnel-h" className={h2}>Funnel</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Completed full flow" value={`${s.completed}`} target={`Target ${TARGETS.completedTesters}`} met={s.completed >= TARGETS.completedTesters} />
          <Stat label="Testers signed up" value={`${s.testers}`} />
          <Stat label="Built a profile" value={`${s.withProfile}`} target={s.testers ? `${pct(s.withProfile / s.testers)} of testers` : undefined} />
          <Stat label="Exported a file" value={`${s.exported}`} target={s.testers ? `${pct(s.exported / s.testers)} of testers · ${s.reachedExport} reached the page` : undefined} />
          <Stat
            label="Median sign-up to export"
            value={num(s.medianMinutesToExport, " min")}
            target={`Target under ${TARGETS.minutesToExport} min · ${s.under20} of ${s.exported} made it`}
            met={s.medianMinutesToExport == null ? null : s.medianMinutesToExport < TARGETS.minutesToExport}
          />
        </div>
      </section>

      <section aria-labelledby="blind-h" className="space-y-4">
        <h2 id="blind-h" className={h2}>Blind comparisons</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Tasks decided" value={`${s.tasks}`} />
          <Stat label="Profile win rate" value={pct(s.winRate)} target={targetText(TARGETS.winRate, (t) => pct(t))} met={TARGETS.winRate == null || s.winRate == null ? null : s.winRate >= TARGETS.winRate} />
          <Stat label="Send as-is rate" value={pct(s.sendAsIsRate)} target={targetText(TARGETS.sendAsIsRate, (t) => pct(t))} met={TARGETS.sendAsIsRate == null || s.sendAsIsRate == null ? null : s.sendAsIsRate >= TARGETS.sendAsIsRate} />
          <Stat label="Median edit distance" value={num(s.medianEditDistance, " chars")} target="Characters changed on the winner" />
        </div>
      </section>

      <section aria-labelledby="testers-h" className="space-y-4">
        <h2 id="testers-h" className={h2}>Testers</h2>
        {testers.length === 0 ? (
          <p className="text-muted">No external testers yet.</p>
        ) : (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-line text-muted">
                <tr>
                  {["Tester", "Signed up", "Interview", "Samples", "Profiles", "Tasks", "Win", "As-is", "Edit", "To export", "Done"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {testers.map((t) => (
                  <tr key={t.id} className="tabular-nums text-ink">
                    <td className="px-4 py-3">{t.email}</td>
                    <td className="px-4 py-3 text-muted">{t.signedUpAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                    <td className="px-4 py-3">{t.interviews ? "Yes" : "–"}</td>
                    <td className="px-4 py-3">{t.samples}</td>
                    <td className="px-4 py-3">{t.profiles}</td>
                    <td className="px-4 py-3">{t.tasks}</td>
                    <td className="px-4 py-3">{pct(t.winRate)}</td>
                    <td className="px-4 py-3">{pct(t.sendAsIsRate)}</td>
                    <td className="px-4 py-3">{num(t.medianEditDistance)}</td>
                    <td className="px-4 py-3">{t.minutesToExport == null ? (t.reachedExport ? "Viewed" : "–") : `${t.minutesToExport} min`}</td>
                    <td className="px-4 py-3">{t.completed ? <span className="font-medium text-moss">Yes</span> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
