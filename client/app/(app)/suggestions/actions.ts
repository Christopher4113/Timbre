"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decideSuggestion, getLatestProfile, getSuggestion, getVoice, insertProfileVersion } from "@/lib/db/queries";
import { VoiceProfile } from "@/lib/schema";
import { requireConsentedUser } from "@/lib/session";
import { applySuggestion } from "@/lib/suggestions";

export type DecideState = { error?: string; done?: "approved" | "dismissed" };

const GONE = "That rule changed since this was suggested (probably a rebuild), so it can't be applied. Dismiss it, or ask the app to suggest it again.";

/** Applies the change as a new version of the voice, then closes the suggestion. */
export async function approveSuggestionAction(_prev: DecideState, form: FormData): Promise<DecideState> {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Suggestion not found." };
  const s = await getSuggestion(user.id, id.data);
  if (!s || s.status !== "pending") return { error: "This suggestion was already handled." };
  const voice = await getVoice(user.id, s.voiceId);
  const latest = voice && (await getLatestProfile(voice));
  if (!voice || !latest) return { error: "That voice has no rules to change anymore." };

  const res = applySuggestion(VoiceProfile.parse(latest.data), s);
  if ("error" in res) return { error: res.error === "rule_gone" ? GONE : "This suggestion isn't valid. Dismiss it." };
  // Claim first so a double click or a second tab can't apply it twice.
  if (!(await decideSuggestion(user.id, s.id, "approved"))) return { error: "This suggestion was already handled." };
  await insertProfileVersion(voice, { data: res.profile, source: "suggestion" });
  revalidatePath("/", "layout");
  return { done: "approved" };
}

export async function dismissSuggestionAction(_prev: DecideState, form: FormData): Promise<DecideState> {
  const user = await requireConsentedUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (id.success) await decideSuggestion(user.id, id.data, "dismissed");
  revalidatePath("/", "layout");
  return { done: "dismissed" };
}
