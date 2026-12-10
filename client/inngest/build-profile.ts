import { z } from "zod";
import { finishJob, getVoice, insertProfileVersion, setJobStage } from "@/lib/db/queries";
import { loadPipelineInput } from "@/lib/build-profile";
import { PIPELINE_PROMPT_VERSION } from "@/lib/extract/pipeline";
import { extractSpeech } from "@/lib/extract/speech";
import { synthesize } from "@/lib/extract/synthesize";
import { PipelineInput } from "@/lib/extract/types";
import { extractWriting } from "@/lib/extract/writing";
import { traced } from "@/lib/langfuse";
import { modelFromEnv } from "@/lib/llm";
import { VoiceProfile } from "@/lib/schema";
import { inngest } from "./client";

const BuildEvent = z.object({ userId: z.string(), voiceId: z.uuid(), jobId: z.uuid(), name: z.string() });

export const buildProfileFn = inngest.createFunction(
  {
    id: "build-profile",
    triggers: [{ event: "profile.build" }],
    retries: 2,
    concurrency: { key: "event.data.userId", limit: 1 },
    onFailure: async ({ event, error }) => {
      const data = BuildEvent.safeParse(event.data.event.data);
      console.error("profile build failed", { error: error.message });
      if (data.success) await finishJob(data.data.userId, data.data.jobId, { error: "We couldn't build your profile this time. Try again in a minute." });
    },
  },
  async ({ event, step }) => {
    const { userId, voiceId, jobId, name } = BuildEvent.parse(event.data);
    const voice = await step.run("load-voice", () => getVoice(userId, voiceId));
    if (!voice) return { skipped: "voice deleted" }; // its job row went with it

    // Each step is retried on its own and its result is checkpointed, so a failed
    // synthesis doesn't re-run the extractors.
    const loaded = await step.run("load-input", async () => {
      await setJobStage(userId, jobId, "loading");
      const res = await loadPipelineInput(voice, name);
      await setJobStage(userId, jobId, "analyzing");
      return res;
    });
    const input = PipelineInput.parse(loaded);
    const [speech, writing] = await Promise.all([
      step.run("extract-speech", () => traced(userId, "build-profile", () => extractSpeech(input.turns))),
      step.run("extract-writing", () => traced(userId, "build-profile", () => extractWriting(input.samples))),
    ]);
    const profile = VoiceProfile.parse(await step.run("synthesize", async () => {
      await setJobStage(userId, jobId, "synthesizing");
      return traced(userId, "build-profile", () => synthesize(input, speech, writing));
    }));

    return step.run("save", async () => {
      await setJobStage(userId, jobId, "saving");
      const row = await insertProfileVersion(voice, { data: profile, source: "build", promptVersion: PIPELINE_PROMPT_VERSION, model: modelFromEnv("extract").id, inputs: loaded.inputs });
      await finishJob(userId, jobId, { profileId: row.id });
      return { profileId: row.id, version: row.version };
    });
  },
);
