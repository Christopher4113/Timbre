import "server-only";
import { type BuildInputs, diffInputs, inferInputs, type PendingChanges } from "@/lib/changes";
import { completeInterview, countSamples, createJob, finishJob, getActiveJob, getLatestBuild, getLatestProfile, hitRateLimit, listInterviews, listReadyInterviews, listSamples } from "@/lib/db/queries";
import { fetchConversationTranscript } from "@/lib/elevenlabs";
import type { PipelineInput } from "@/lib/extract/types";
import { answeredScenarios, toTurns } from "@/lib/interview";
import { MIN_SAMPLES } from "@/lib/samples";
import { inngest } from "@/inngest/client";

export async function loadPipelineInput(userId: string, name: string): Promise<PipelineInput & { inputs: BuildInputs }> {
  const [samples, interviews] = await Promise.all([listSamples(userId), listReadyInterviews(userId)]);
  return {
    name,
    inputs: { samples: samples.map((s) => s.id), interviews: interviews.map((i) => i.id) },
    turns: interviews.flatMap((i) => toTurns(i.transcript, i.scenarioSegments)),
    samples: samples.map((s) => ({ id: s.id, context: s.context, text: s.text, aiDraft: s.aiDraft ?? undefined })),
  };
}

/** A profile can be built from 3+ writing samples, or from at least one answered interview question. */
export function canBuild(sampleCount: number, answeredCount: number) {
  return sampleCount >= MIN_SAMPLES || answeredCount > 0;
}

export async function buildReadiness(userId: string) {
  const [sampleCount, sessions] = await Promise.all([countSamples(userId), listInterviews(userId)]);
  const answered = answeredScenarios(sessions.map((s) => s.scenarioSegments)).length;
  return { sampleCount, answered, ready: canBuild(sampleCount, answered) };
}

export type PublishState = {
  hasProfile: boolean;
  version: number | null;
  ready: boolean;
  jobId: string | null;
  changes: PendingChanges;
  /** Manual rule edits since the last build. A rebuild replaces them. */
  editsSinceBuild: number;
};

/** What the Publish button shows: changes to samples and interviews that the exports don't include yet. */
export async function publishState(userId: string): Promise<PublishState> {
  const [samples, sessions, build, latest, job] = await Promise.all([
    listSamples(userId),
    listInterviews(userId),
    getLatestBuild(userId),
    getLatestProfile(userId),
    getActiveJob(userId),
  ]);
  const ready = sessions.filter((s) => s.status === "ready");
  const now = { samples: samples.map((s) => s.id), interviews: ready.map((s) => s.id) };
  const built = build ? (build.inputs ?? inferInputs(build.createdAt, { samples, interviews: ready })) : now;
  return {
    hasProfile: !!latest,
    version: latest?.version ?? null,
    ready: canBuild(samples.length, answeredScenarios(sessions.map((s) => s.scenarioSegments)).length),
    jobId: job?.id ?? null,
    changes: diffInputs(built, now),
    editsSinceBuild: latest && build ? latest.version - build.version : 0,
  };
}

/**
 * Pulls transcripts for sessions whose webhook never arrived (tunnel down, delivery failed).
 * Returns how many sessions are still processing on ElevenLabs' side.
 */
export async function syncPendingInterviews(userId: string): Promise<number> {
  const pending = (await listInterviews(userId)).filter((s) => s.status !== "ready");
  const results = await Promise.all(
    pending.map(async (s) => {
      const transcript = await fetchConversationTranscript(s.conversationId).catch(() => null);
      if (!transcript) return false;
      await completeInterview(userId, s.id, transcript);
      return true;
    }),
  );
  return results.filter((done) => !done).length;
}

/**
 * Starts a profile build unless one is already running. Counts against the daily build limit.
 * Returns the job id, or why it didn't start.
 */
export async function startBuild(userId: string, name: string): Promise<{ jobId: string } | { error: "rate_limited" | "unavailable" }> {
  const active = await getActiveJob(userId);
  if (active) return { jobId: active.id };
  await syncPendingInterviews(userId); // so the build includes every finished interview session
  if (!(await hitRateLimit(userId, "profileBuild")).ok) return { error: "rate_limited" };
  const job = await createJob(userId);
  try {
    await inngest.send({ name: "profile.build", data: { userId, jobId: job.id, name } });
  } catch (e) {
    // Inngest unreachable (locally: dev server not running). Don't leave a job stuck in "running".
    console.error("inngest.send failed", e instanceof Error ? e.message : e);
    await finishJob(userId, job.id, { error: "The build service is unavailable." });
    return { error: "unavailable" };
  }
  return { jobId: job.id };
}
