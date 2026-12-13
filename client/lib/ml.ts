import "server-only";
import { createHmac } from "node:crypto";

// Client for services/ml (the Python style-match scorer). Requests are HMAC-signed with
// ML_SECRET, the scheme lib/elevenlabs.ts verifies for webhooks. The scorer is optional:
// without ML_URL, or if it fails, callers get null and carry on.

export type StyleScore = {
  score: number;
  confidence: number;
  signals: { distance: number; function_words: number; tells: number };
  tells: string[];
  top_differences: string[];
};

export async function scoreStyle(input: { references: string[]; candidates: string[]; avoid?: string[] }): Promise<StyleScore[] | null> {
  const url = process.env.ML_URL;
  const secret = process.env.ML_SECRET;
  if (!url || !secret || !input.references.length) return null;
  const body = JSON.stringify(input);
  const t = Math.floor(Date.now() / 1000);
  const v0 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-timbre-signature": `t=${t},v0=${v0}` },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`ml /score ${res.status}`);
    return ((await res.json()) as { scores: StyleScore[] }).scores;
  } catch (e) {
    console.error("style scorer unavailable", e instanceof Error ? e.message : e);
    return null;
  }
}
