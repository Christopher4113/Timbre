import "server-only";
import { type BuildInputs, diffInputs, inferInputs, type PendingChanges } from "@/lib/changes";
import { completeInterview, countSamples, createJob, finishJob, getActiveJob, getLatestBuild, getLatestProfile, hitRateLimit, listInterviews, listReadyInterviews, listSamples, type Voice } from "@/lib/db/queries";
import { fetchConversationTranscript } from "@/lib/elevenlabs";
import type { PipelineInput } from "@/lib/extract/types";
import { answeredScenarios, toTurns } from "@/lib/interview";
import { MIN_SAMPLES } from "@/lib/samples";
import { getStarter } from "@/lib/starters";
import { inngest } from "@/inngest/client";

/** What the build helpers need from a voice. */
type VoiceInfo = Pick<Voice, "id" | "userId" | "starter">;

export async function loadPipelineInput(voice: VoiceInfo, name: string): Promise<PipelineInput & { inputs: BuildInputs }> {
  const [samples, interviews] = await Promise.all([listSamples(voice), listReadyInterviews(voice)]);
  return {
    name,
    focus: getStarter(voice.starter).focus,
    inputs: { samples: samples.map((s) => s.id), interviews: interviews.map((i) => i.id) },
    turns: interviews.flatMap((i) => toTurns(i.transcript, i.scenarioSegments)),
    samples: samples.map((s) => ({ id: s.id, context: s.context, text: s.text, aiDraft: s.aiDraft ?? undefined })),
  };
}

/** A profile can be built from 3+ writing samples, or from at least one answered interview question. */
export function canBuild(sampleCount: number, answeredCount: number) {
  return sampleCount >= MIN_SAMPLES || answeredCount > 0;
}

/** Questions this voice has answered, across every interview session. */
export function answeredFor(voice: VoiceInfo, sessions: { scenarioSegments: unknown }[]) {
  return answeredScenarios(sessions.map((s) => s.scenarioSegments), getStarter(voice.starter).questions);
}

export async function buildReadiness(voice: VoiceInfo) {
  const [sampleCount, sessions] = await Promise.all([countSamples(voice), listInterviews(voice)]);
  const answered = answeredFor(voice, sessions).length;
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
export async function publishState(voice: VoiceInfo): Promise<PublishState> {
  const [samples, sessions, build, latest, job] = await Promise.all([
    listSamples(voice),
    listInterviews(voice),
    getLatestBuild(voice),
    getLatestProfile(voice),
    getActiveJob(voice),
  ]);
  const ready = sessions.filter((s) => s.status === "ready");
  const now = { samples: samples.map((s) => s.id), interviews: ready.map((s) => s.id) };
  const built = build ? (build.inputs ?? inferInputs(build.createdAt, { samples, interviews: ready })) : now;
  return {
    hasProfile: !!latest,
    version: latest?.version ?? null,
    ready: canBuild(samples.length, answeredFor(voice, sessions).length),
    jobId: job?.id ?? null,
    changes: diffInputs(built, now),
    editsSinceBuild: latest && build ? latest.version - build.version : 0,
  };
}

/**
 * Pulls transcripts for sessions whose webhook never arrived (tunnel down, delivery failed).
 * Returns how many sessions are still processing on ElevenLabs' side.
 */
export async function syncPendingInterviews(voice: VoiceInfo): Promise<number> {
  const pending = (await listInterviews(voice)).filter((s) => s.status !== "ready");
  const results = await Promise.all(
    pending.map(async (s) => {
      const transcript = await fetchConversationTranscript(s.conversationId).catch(() => null);
      if (!transcript) return false;
      await completeInterview(voice.userId, s.id, transcript);
      return true;
    }),
  );
  return results.filter((done) => !done).length;
}

/**
 * Starts a profile build unless one is already running. Counts against the daily build limit.
 * Returns the job id, or why it didn't start.
 */
export async function startBuild(voice: VoiceInfo, name: string): Promise<{ jobId: string } | { error: "rate_limited" | "unavailable" }> {
  const { userId } = voice;
  const active = await getActiveJob(voice);
  if (active) return { jobId: active.id };
  await syncPendingInterviews(voice); // so the build includes every finished interview session
  if (!(await hitRateLimit(userId, "profileBuild")).ok) return { error: "rate_limited" };
  const job = await createJob(voice);
  try {
    await inngest.send({ name: "profile.build", data: { userId, voiceId: voice.id, jobId: job.id, name } });
  } catch (e) {
    // Inngest unreachable (locally: dev server not running). Don't leave a job stuck in "running".
    console.error("inngest.send failed", e instanceof Error ? e.message : e);
    await finishJob(userId, job.id, { error: "The build service is unavailable." });
    return { error: "unavailable" };
  }
  return { jobId: job.id };
}
