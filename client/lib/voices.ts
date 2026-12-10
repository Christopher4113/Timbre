import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createVoice, listVoices } from "@/lib/db/queries";

/** Holds the id of the voice the user is working on. Ownership is checked on every read. */
export const VOICE_COOKIE = "timbre_voice";

export const DEFAULT_VOICE_NAME = "My voice";
export const MAX_VOICES = 12;

/**
 * The voice every page and route works on: the one in the cookie if the user owns it,
 * else their first voice. Creates "My voice" for a user with none.
 * Cached per request so the layout and the page share one lookup.
 */
export const activeVoice = cache(async (userId: string) => {
  const [all, jar] = await Promise.all([listVoices(userId), cookies()]);
  const picked = jar.get(VOICE_COOKIE)?.value;
  // ponytail: two first-ever requests at once could each create a default voice; harmless (the user can delete one), add a unique guard if it shows up.
  return all.find((v) => v.id === picked) ?? all[0] ?? (await createVoice(userId, { name: DEFAULT_VOICE_NAME, starter: "blank" }));
});

/** Rename input: trimmed, 1 to 40 characters. */
export function cleanVoiceName(raw: unknown): string | null {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return name.length >= 1 && name.length <= 40 ? name : null;
}
