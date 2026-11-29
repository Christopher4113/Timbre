"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Waveform } from "@/components/waveform";
import { JOB_STAGES, type JobStage } from "@/lib/samples";
import { btnPrimary } from "@/lib/ui";

type Job = { status: "running" | "done" | "failed"; stage?: JobStage | null; error?: string | null };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One row per pipeline stage; the job reports which stage it's on. */
function stages(samples: number, answers: number): { stage: JobStage; label: string; detail: string }[] {
  const what = [samples && plural(samples, "writing sample"), answers && plural(answers, "interview answer")].filter(Boolean).join(" and ");
  return [
    { stage: "loading", label: "Gathering what you gave us", detail: `Collecting ${what}.` },
    {
      stage: "analyzing",
      label: samples && answers ? "Reading how you write and speak" : samples ? "Reading how you write" : "Listening to how you speak",
      detail: "The model looks for habits you repeat: length, openers, punctuation, word choice, how you explain and persuade. Each candidate rule has to quote your own words.",
    },
    {
      stage: "synthesizing",
      label: "Writing your voice profile",
      detail: "Candidate rules are merged, duplicates dropped, and any rule whose quotes don't appear in your samples or answers is thrown out.",
    },
    { stage: "saving", label: "Saving a new version", detail: "Your earlier versions stay in your history." },
  ];
}

export function JobStatus({ jobId, samples, answers }: { jobId: string; samples: number; answers: number }) {
  const router = useRouter();
  const [job, setJob] = useState<Job>({ status: "running" });
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    let stopped = false;
    const started = Date.now();
    async function poll() {
      while (!stopped) {
        const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" }).catch(() => null);
        if (res?.ok) {
          const next: Job = await res.json();
          setJob(next);
          if (next.status === "done") {
            router.push("/review");
            return router.refresh(); // so the header's Publish button sees the new build
          }
          if (next.status === "failed") return;
        } else if (res?.status === 404) {
          return setJob({ status: "failed", error: "We couldn't find that build." });
        }
        setSeconds(Math.round((Date.now() - started) / 1000));
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    poll();
    return () => {
      stopped = true;
    };
  }, [jobId, router]);

  if (job.status === "failed") {
    return (
      <div role="alert" className="mt-8 space-y-5">
        <p className="font-medium text-ink">{job.error ?? "Something went wrong."}</p>
        <Link href="/samples" className={btnPrimary}>Back to samples</Link>
      </div>
    );
  }

  const rows = stages(samples, answers);
  const active = job.status === "done" ? rows.length : Math.max(0, JOB_STAGES.indexOf(job.stage ?? "loading"));

  return (
    <div role="status" aria-live="polite" className="mt-8 space-y-6">
      <Waveform bars={36} className="mx-auto h-16 w-64" />
      <ol className="mx-auto w-fit space-y-2.5 text-left">
        {rows.map((s, i) => (
          <li key={s.stage} className={`flex gap-3 text-[15px] ${i < active ? "text-muted" : i === active ? "text-ink" : "text-faint"}`}>
            <span
              aria-hidden
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] text-white ${i < active ? "bg-moss" : i === active ? "bg-ember-gradient" : "border border-line bg-surface"}`}
            >
              {i < active ? "✓" : ""}
            </span>
            <div>
              <p className={i === active ? "font-semibold" : ""}>{s.label}</p>
              {i === active && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{s.detail}</p>}
              <span className="sr-only">{i < active ? "done" : i === active ? "in progress" : "waiting"}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="font-mono text-[13px] tabular-nums text-muted">
        {job.status === "done" ? "Done. Opening your profile…" : `${seconds}s`}
      </p>
    </div>
  );
}
