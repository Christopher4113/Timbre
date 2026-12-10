"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createVoice, deleteVoice, duplicateVoice, getVoice, listVoices, renameVoice } from "@/lib/db/queries";
import { deleteConversations } from "@/lib/elevenlabs";
import { deleteUserTraces } from "@/lib/langfuse";
import { requireConsentedUser, requireUser } from "@/lib/session";
import { getStarter, STARTER_IDS } from "@/lib/starters";
import { cleanVoiceName, MAX_VOICES, VOICE_COOKIE } from "@/lib/voices";

export type VoiceFormState = { error?: string };

async function setActiveVoice(id: string) {
  (await cookies()).set(VOICE_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

/** New voice from a starter route; it becomes the active one and the user lands on its steps. */
export async function createVoiceAction(_prev: VoiceFormState, form: FormData): Promise<VoiceFormState> {
  const user = await requireConsentedUser();
  const starter = z.enum(STARTER_IDS).safeParse(form.get("starter"));
  if (!starter.success) return { error: "Pick a starter." };
  const name = cleanVoiceName(form.get("name") || getStarter(starter.data).name);
  if (!name) return { error: "Give it a name under 40 characters." };
  if ((await listVoices(user.id)).length >= MAX_VOICES) return { error: `You can have up to ${MAX_VOICES} voices. Delete one first.` };
  const voice = await createVoice(user.id, { name, starter: starter.data });
  await setActiveVoice(voice.id);
  revalidatePath("/", "layout");
  redirect("/onboarding");
}

export async function switchVoiceAction(form: FormData) {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success || !(await getVoice(user.id, id.data))) return;
  await setActiveVoice(id.data);
  revalidatePath("/", "layout");
}

export async function renameVoiceAction(_prev: VoiceFormState, form: FormData): Promise<VoiceFormState> {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  const name = cleanVoiceName(form.get("name"));
  if (!id.success) return { error: "Voice not found." };
  if (!name) return { error: "Give it a name under 40 characters." };
  await renameVoice(user.id, id.data, name);
  revalidatePath("/", "layout");
  return {};
}

/** Copies samples and the latest rules into a new voice and switches to it. */
export async function duplicateVoiceAction(form: FormData) {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const voices = await listVoices(user.id);
  const from = voices.find((v) => v.id === id.data);
  if (!from || voices.length >= MAX_VOICES) return;
  const copy = await duplicateVoice(user.id, from.id, `${from.name} copy`.slice(0, 40));
  if (copy) await setActiveVoice(copy.id);
  revalidatePath("/", "layout");
}

/**
 * Deletes a voice with its samples, interviews (and ElevenLabs' copies) and versions.
 * Like the settings deletes, it also removes the user's AI request traces, which hold those inputs.
 * requireUser: deletion works even without current consent.
 */
export async function deleteVoiceAction(form: FormData) {
  const user = await requireUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  await deleteConversations(await deleteVoice(user.id, id.data));
  await deleteUserTraces(user.id);
  revalidatePath("/", "layout");
}
