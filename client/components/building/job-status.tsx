"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Waveform } from "@/components/waveform";
import { btnPrimary } from "@/lib/ui";

type Job = { status: "running" | "done" | "failed"; error?: string | null };

// Stage labels advance on elapsed time; the job API reports only running, done or failed.
const STAGES = [
  { label: "Listening to how you speak", until: 20 },
  { label: "Reading how you write", until: 40 },
  { label: "Writing your voice profile", until: Infinity },
];

export function JobStatus({ jobId }: { jobId: string }) {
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

  const active = job.status === "done" ? STAGES.length : STAGES.findIndex((s) => seconds < s.until);

  return (
    <div role="status" aria-live="polite" className="mt-8 space-y-6">
      <Waveform bars={36} className="mx-auto h-16 w-64" />
      <ol className="mx-auto w-fit space-y-2.5 text-left">
        {STAGES.map((s, i) => (
          <li key={s.label} className={`flex items-center gap-3 text-[15px] ${i < active ? "text-muted" : i === active ? "font-semibold text-ink" : "text-faint"}`}>
            <span
              aria-hidden
              className={`grid size-5 place-items-center rounded-full text-[11px] text-white ${i < active ? "bg-moss" : i === active ? "bg-ember-gradient" : "border border-line bg-surface"}`}
            >
              {i < active ? "✓" : ""}
            </span>
            {s.label}
            <span className="sr-only">{i < active ? "done" : i === active ? "in progress" : "waiting"}</span>
          </li>
        ))}
      </ol>
      <p className="font-mono text-[13px] tabular-nums text-muted">
        {job.status === "done" ? "Done. Opening your profile…" : `${seconds}s`}
      </p>
    </div>
  );
}
