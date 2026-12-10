"use server";

import { revalidatePath } from "next/cache";
import { buildReadiness, startBuild, syncPendingInterviews } from "@/lib/build-profile";
import { deleteVoiceInterviews } from "@/lib/db/queries";
import { deleteConversations } from "@/lib/elevenlabs";
import { displayName, requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

/** Redo: throw away every session of the current interview, including ElevenLabs' copies. */
export async function resetInterviewAction() {
  const user = await requireConsentedUser();
  await deleteConversations(await deleteVoiceInterviews(await activeVoice(user.id)));
  revalidatePath("/", "layout");
}

/** Build (or rebuild) the profile once the interview's transcripts have all arrived. Samples are optional. */
export async function rebuildWithInterviewAction(): Promise<{ jobId?: string; error?: "processing" | "nothing" | "rate_limited" | "unavailable" }> {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  // Webhook may have been missed; fetch any finished transcripts directly first.
  if ((await syncPendingInterviews(voice)) > 0) return { error: "processing" };
  if (!(await buildReadiness(voice)).ready) return { error: "nothing" };
  const res = await startBuild(voice, displayName(user));
  return "error" in res ? { error: res.error } : { jobId: res.jobId };
}
