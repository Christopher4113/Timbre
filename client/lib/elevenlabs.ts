import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ElevenLabsTranscript, toStoredTurns, type StoredTurn } from "@/lib/interview";

/** Short-lived (15 min) signed WebSocket URL for one session with the private interview agent. Server-side only. */
export async function getSignedUrl(): Promise<string> {
  const url = new URL("https://api.elevenlabs.io/v1/convai/conversation/get-signed-url");
  url.searchParams.set("agent_id", process.env.ELEVENLABS_AGENT_ID!);
  const res = await fetch(url, { headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! }, cache: "no-store" });
  if (!res.ok) throw new Error(`ElevenLabs signed URL: ${res.status}`);
  const body = (await res.json()) as { signed_url?: string };
  if (!body.signed_url) throw new Error("ElevenLabs signed URL: missing signed_url");
  return body.signed_url;
}

/**
 * Verifies the `ElevenLabs-Signature` header: "t=<unix seconds>,v0=<hex HMAC-SHA256 of `${t}.${rawBody}`>".
 * Rejects stale timestamps to block replays.
 */
export function verifyWebhookSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSec = Date.now() / 1000,
  toleranceSec = 30 * 60,
): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v0 || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v0);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Deletes ElevenLabs' own copy of these conversations (transcript and any logs).
 * Best effort: failures are logged, never thrown, so a user's deletion always completes here.
 */
export async function deleteConversations(conversationIds: string[]) {
  const results = await Promise.allSettled(
    conversationIds.map(async (id) => {
      const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! },
      });
      if (!res.ok && res.status !== 404) throw new Error(`${id}: ${res.status}`);
    }),
  );
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length) console.error("ElevenLabs conversation delete failed", failed.map((f) => (f as PromiseRejectedResult).reason?.message));
  return { deleted: results.length - failed.length, failed: failed.length };
}

/**
 * Fetches a finished conversation's transcript straight from ElevenLabs. Fallback for a
 * missed post-call webhook. Returns null while the call is still processing or on error.
 */
export async function fetchConversationTranscript(conversationId: string): Promise<StoredTurn[] | null> {
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversationId)}`, {
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = z
    .object({ agent_id: z.string(), status: z.string(), transcript: ElevenLabsTranscript })
    .loose()
    .safeParse(await res.json());
  if (!body.success || body.data.agent_id !== process.env.ELEVENLABS_AGENT_ID || body.data.status !== "done") return null;
  return toStoredTurns(body.data.transcript);
}
