import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { SampleEditor } from "@/components/samples/sample-editor";
import { buildReadiness } from "@/lib/build-profile";
import { listSamples } from "@/lib/db/queries";
import { requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";
import { btnPrimary, btnQuiet, card, CONTEXT_TONE, tray } from "@/lib/ui";
import { MAX_SAMPLES, MIN_SAMPLES } from "@/lib/samples";
import { CONTEXT_LABELS } from "@/lib/schema";
import { deleteSampleAction, startBuildAction } from "./actions";

const ERRORS: Record<string, string> = {
  too_few: `Add at least ${MIN_SAMPLES} samples, or answer an interview question, first.`,
  rate_limited: "You've built several profiles today. Try again tomorrow.",
  unavailable: "The build service isn't reachable right now. Try again in a minute.",
};

export default async function SamplesPage({ searchParams }: PageProps<"/samples">) {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  const [samples, readiness] = await Promise.all([listSamples(voice), buildReadiness(voice)]);
  const { error } = await searchParams;
  const ready = readiness.ready; // 3+ samples, or at least one answered interview question

  return (
    <div className="space-y-10">
      <PageHeader tag={`${voice.name} · step 2 of 5`} title="Writing samples">
        Paste {MIN_SAMPLES} to {MAX_SAMPLES} things you wrote yourself: texts, emails, posts, notes, anything. A mix works best. Remove anything private first. Samples are sent to our AI model provider to build your profile.
      </PageHeader>

      {typeof error === "string" && ERRORS[error] && (
        <p role="alert" className="rounded-card border border-ember-500/30 bg-ember-50 px-5 py-4 text-sm font-medium text-ember-800">{ERRORS[error]}</p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
        <SampleEditor disabled={samples.length >= MAX_SAMPLES} />

        <section aria-labelledby="your-samples" className={tray}>
          <div className="flex items-baseline justify-between px-3 pb-3 pt-2">
            <h2 id="your-samples" className="text-lg font-semibold text-ink">Your samples</h2>
            <span className="font-mono text-[13px] text-muted">{samples.length} / {MAX_SAMPLES}</span>
          </div>
          {samples.length === 0 ? (
            <p className="rounded-card border border-dashed border-line bg-surface/60 px-5 py-8 text-center text-muted">
              Nothing yet. Your first sample shows up here.
            </p>
          ) : (
            <ul className="space-y-3">
              {samples.map((s) => (
                <li key={s.id} className={`${card} p-5`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className={`rounded-full px-3 py-1 text-[13px] font-medium ${(CONTEXT_TONE[s.context] ?? CONTEXT_TONE.other).chip}`}>{s.context === "other" ? "Other" : CONTEXT_LABELS[s.context]}</span>
                    <form action={deleteSampleAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" className={btnQuiet}>Delete</button>
                    </form>
                  </div>
                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">{s.text}</p>
                  {s.aiDraft && (
                    <details className="group mt-3">
                      <summary className="cursor-pointer list-none text-sm font-medium text-muted hover:text-ink">
                        <span className="group-open:hidden">Compare with the AI draft</span>
                        <span className="hidden group-open:inline">Hide the AI draft</span>
                      </summary>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-2xl bg-tray p-4">
                          <p className="text-[13px] font-medium text-faint">AI draft</p>
                          <p className="mt-1 line-clamp-6 whitespace-pre-line text-sm text-muted">{s.aiDraft}</p>
                        </div>
                        <div className="rounded-2xl bg-ember-50 p-4">
                          <p className="text-[13px] font-medium text-ember-800">What you sent</p>
                          <p className="mt-1 line-clamp-6 whitespace-pre-line text-sm text-ink">{s.text}</p>
                        </div>
                      </div>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <form action={startBuildAction} className={`${card} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}>
        <div className="space-y-2">
          <p className="font-semibold text-ink">{ready
            ? samples.length < MIN_SAMPLES
              ? "Ready to build from your interview answers. Adding samples makes it fuller."
              : "Ready to build. It takes about a minute."
            : `Add ${MIN_SAMPLES - samples.length} more to continue, or answer a question in the voice interview.`}</p>
          <div aria-hidden className="flex gap-1.5">
            {Array.from({ length: MAX_SAMPLES }, (_, i) => (
              <span key={i} className={`h-2 w-6 -skew-x-12 rounded-full ${i < samples.length ? "bg-ember-gradient" : i < MIN_SAMPLES ? "bg-ember-500/20" : "bg-line"}`} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/onboarding" className="text-sm font-medium text-muted underline underline-offset-4 hover:text-ink">Back to steps</Link>
          <button type="submit" disabled={!ready} className={btnPrimary}>Build my profile</button>
        </div>
      </form>
    </div>
  );
}
