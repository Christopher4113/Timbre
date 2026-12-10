"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { buildReadiness, startBuild } from "@/lib/build-profile";
import { addSample, countSamples, deleteSample } from "@/lib/db/queries";
import { MAX_SAMPLES } from "@/lib/samples";
import { SAMPLE_KINDS } from "@/lib/schema";
import { displayName, requireConsentedUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

const SampleForm = z.object({
  context: z.enum([...SAMPLE_KINDS, "other"]),
  text: z.string().trim().min(20, "Paste at least a couple of sentences.").max(8000, "Keep each sample under 8,000 characters."),
  aiDraft: z.string().trim().max(8000, "Keep the AI draft under 8,000 characters.").optional(),
});

export type ActionState = { error?: string; ok?: number };

export async function addSampleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireConsentedUser();
  const parsed = SampleForm.safeParse({
    context: form.get("context"),
    text: form.get("text"),
    aiDraft: form.get("aiDraft") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const voice = await activeVoice(user.id);
  if ((await countSamples(voice)) >= MAX_SAMPLES) return { error: `You can add up to ${MAX_SAMPLES} samples. Delete one first.` };
  await addSample(voice, parsed.data);
  revalidatePath("/samples");
  return { ok: Date.now() }; // changes each time so the form can reset
}

export async function deleteSampleAction(form: FormData) {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (id.success) await deleteSample(await activeVoice(user.id), id.data);
  revalidatePath("/samples");
}

export async function startBuildAction() {
  const user = await requireConsentedUser();
  const voice = await activeVoice(user.id);
  if (!(await buildReadiness(voice)).ready) redirect("/samples?error=too_few");
  const res = await startBuild(voice, displayName(user));
  if ("error" in res) redirect(`/samples?error=${res.error}`);
  redirect(`/building?job=${res.jobId}`);
}
