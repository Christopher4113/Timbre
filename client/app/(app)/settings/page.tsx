import { PageHeader } from "@/components/page-header";
import { ConfirmButton } from "@/components/settings/confirm-button";
import Link from "next/link";
import { getDataCounts, listConnectedApps, listConsents } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { btnSecondary, card, tray } from "@/lib/ui";
import { deleteAccountAction, deleteProfilesAction, deleteSamplesAction, deleteTranscriptsAction, disconnectAppAction } from "./actions";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function SettingsPage() {
  const user = await requireConsentedUser();
  const [counts, consents, apps] = await Promise.all([getDataCounts(user.id), listConsents(user.id), listConnectedApps(user.id)]);

  const rows = [
    {
      title: "Interview transcripts",
      count: counts.interviews,
      detail: `${plural(counts.interviews, "transcript")}. Also deletes ElevenLabs' copy. Your profile is not changed until you rebuild it.`,
      action: deleteTranscriptsAction,
    },
    {
      title: "Writing samples",
      count: counts.samples,
      detail: `${plural(counts.samples, "sample")}. Your profile is not changed until you rebuild it.`,
      action: deleteSamplesAction,
    },
    {
      title: "Voice profiles",
      count: counts.profiles,
      detail: `${plural(counts.profiles, "version")} and ${plural(counts.comparisons, "playground comparison")} made with them.`,
      action: deleteProfilesAction,
    },
  ];

  return (
    <div className="space-y-12">
      <PageHeader tag="settings" title="Your data, your call">
        Signed in as <span className="font-medium text-ink">{user.email}</span>. Transcripts and samples are sent to our AI model provider (Anthropic) only to build your profile and write playground drafts. Audio is never stored. Every delete here also removes the matching AI request logs (traces). Deleting is permanent.
      </PageHeader>

      <section aria-labelledby="data-h" className={tray}>
        <h2 id="data-h" className="px-3 pb-3 pt-2 text-lg font-semibold text-ink">What Timbre keeps</h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {rows.map((r) => (
            <li key={r.title} className={`${card} flex flex-col gap-4 p-6`}>
              <span className="font-display text-5xl font-bold tracking-[-0.03em] text-ink">{r.count}</span>
              <div className="flex-1">
                <p className="font-semibold text-ink">{r.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{r.detail}</p>
              </div>
              {r.count === 0 ? <span className="text-sm text-faint">Nothing to delete</span> : <ConfirmButton action={r.action} label="Delete" confirm="Delete permanently" />}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="apps-h" className="space-y-3">
        <h2 id="apps-h" className="text-lg font-semibold text-ink">Connected AI apps</h2>
        {apps.length === 0 ? (
          <p className="text-sm text-muted">
            None. <Link href="/connect" className="font-medium text-ink underline underline-offset-4">Connect Claude or Codex</Link> to use your voices there.
          </p>
        ) : (
          <ul className={`${card} divide-y divide-line text-sm`}>
            {apps.map((a) => (
              <li key={a.clientId} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div>
                  <p className="font-medium text-ink">{a.name ?? "Unnamed app"}</p>
                  {a.connectedAt && <p className="font-mono text-[13px] text-muted">Connected {a.connectedAt.toLocaleDateString("en-US", { dateStyle: "medium" })}</p>}
                </div>
                <form action={disconnectAppAction}>
                  <input type="hidden" name="clientId" value={a.clientId} />
                  <button type="submit" className={btnSecondary}>Disconnect</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="consent-h" className="space-y-3">
        <h2 id="consent-h" className="text-lg font-semibold text-ink">Consent history</h2>
        <ul className={`${card} divide-y divide-line text-sm`}>
          {consents.map((c) => (
            <li key={c.id} className="flex justify-between gap-4 px-6 py-4">
              <span className="font-medium text-ink">Version {c.version}</span>
              <time dateTime={c.acceptedAt.toISOString()} className="font-mono text-[13px] text-muted">{c.acceptedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="account-h" className="flex flex-wrap items-center justify-between gap-5 rounded-card border border-ember-500/25 bg-ember-50 p-6 sm:p-8">
        <div className="max-w-xl">
          <h2 id="account-h" className="text-lg font-semibold text-ink">Delete account</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">Deletes your account and everything in it: transcripts, samples, profiles, playground history and consent records. This can&rsquo;t be undone.</p>
        </div>
        <ConfirmButton action={deleteAccountAction} label="Delete account" confirm="Yes, delete everything" />
      </section>
    </div>
  );
}
