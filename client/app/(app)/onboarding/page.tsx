import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { countComparisons, countSamples, getActiveJob, getLatestInterview, getLatestProfile, listInterviews } from "@/lib/db/queries";
import { MIN_SAMPLES } from "@/lib/samples";
import { canBuild } from "@/lib/build-profile";
import { answeredScenarios } from "@/lib/interview";
import { requireConsentedUser } from "@/lib/session";
import { tray } from "@/lib/ui";

type Step = { title: string; detail: string; state: "done" | "next" | "running" | "locked" | "soon"; href?: string };

const LABEL: Record<Step["state"], string> = { done: "Done", next: "Start", running: "In progress", locked: "Not yet", soon: "Soon" };
const BADGE: Record<Step["state"], string> = {
  done: "bg-moss/10 text-moss",
  next: "bg-ember-50 text-ember-800",
  running: "bg-dusk-50 text-dusk-500",
  locked: "text-faint",
  soon: "text-faint",
};

export default async function OnboardingPage() {
  const user = await requireConsentedUser();
  const [samples, profile, job, interview, comparisons, sessions] = await Promise.all([countSamples(user.id), getLatestProfile(user.id), getActiveJob(user.id), getLatestInterview(user.id), countComparisons(user.id), listInterviews(user.id)]);
  const hasSamples = samples >= MIN_SAMPLES;
  const buildable = canBuild(samples, answeredScenarios(sessions.map((s) => s.scenarioSegments)).length);

  const steps: Step[] = [
    interview?.status === "ready"
      ? { title: "Voice interview", detail: "Transcript saved", state: "done", href: "/interview" }
      : interview
        ? { title: "Voice interview", detail: "Processing your transcript", state: "running", href: "/interview" }
        : { title: "Voice interview", detail: "About 10 minutes", state: "next", href: "/interview" },
    { title: "Writing samples", detail: `${samples} added, ${MIN_SAMPLES} to 10 recommended`, state: hasSamples ? "done" : "next", href: "/samples" },
    job
      ? { title: "Review rules", detail: "Building your profile now", state: "running", href: `/building?job=${job.id}` }
      : profile
        ? { title: "Review rules", detail: "Keep, edit or delete", state: profile.version > 1 ? "done" : "next", href: "/review" }
        : { title: "Review rules", detail: buildable ? "Press Build my profile on the samples page first" : "Unlocks once you build your profile", state: "locked", href: buildable ? "/samples" : undefined },
    { title: "Playground", detail: `Blind side-by-side, ${comparisons.picked} of 3 tasks`, state: comparisons.picked >= 3 ? "done" : profile ? "next" : "locked", href: profile ? "/playground" : undefined },
    { title: "Export", detail: "SKILL.md and ChatGPT block", state: profile ? "next" : "locked", href: profile ? "/export" : undefined },
  ];

  const done = steps.filter((s) => s.state === "done").length;
  const current = steps.findIndex((s) => s.state === "next" || s.state === "running");

  return (
    <div className="space-y-12">
      <PageHeader tag="your voice profile" title="Five steps to your voice.">
        {done} of {steps.length} done. You can stop and come back any time.
      </PageHeader>

      <StepProgress states={steps.map((s) => s.state)} />

      <ol aria-label="Onboarding progress" className={`${tray} space-y-3`}>
        {steps.map((s, i) => {
          const body = (
            <>
              <span className={`w-8 font-display text-3xl font-bold ${s.state === "locked" ? "text-faint" : "text-ink"}`}>{i + 1}</span>
              <div className="flex-1">
                <p className="text-lg font-semibold text-ink">{s.title}</p>
                <p className="text-sm text-muted">{s.detail}</p>
              </div>
              <span className={`whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium ${BADGE[s.state]}`}>{LABEL[s.state]}</span>
            </>
          );
          const base = "flex items-center gap-5 rounded-card bg-surface px-6 py-5";
          return (
            <li key={s.title} className="animate-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
              {s.href ? (
                <Link
                  href={s.href}
                  aria-current={i === current ? "step" : undefined}
                  className={`${base} shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift ${i === current ? "ring-ember" : "ring-ember-hover"}`}
                >
                  {body}
                </Link>
              ) : (
                <div className={`${base} opacity-60`}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepProgress({ states }: { states: Step["state"][] }) {
  const lastDone = states.findLastIndex((s) => s === "done");
  const fill = lastDone <= 0 ? 0 : (lastDone / (states.length - 1)) * 100;
  return (
    <div aria-hidden className="relative mx-2">
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
      <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ember-gradient" style={{ width: `${fill}%` }} />
      <div className="relative flex justify-between">
        {states.map((s, i) => (
          <span
            key={i}
            className={`size-4 rounded-full border-2 ${s === "done" ? "border-transparent bg-ember-gradient" : s === "next" || s === "running" ? "border-ember-500 bg-surface" : "border-line bg-surface"}`}
          />
        ))}
      </div>
    </div>
  );
}
