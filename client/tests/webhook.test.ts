import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

const secret = "wsec_test";
const sign = (body: string) => {
  const t = Math.floor(Date.now() / 1000);
  return `t=${t},v0=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
};
const post = async (body: object, signature?: string) => {
  const raw = JSON.stringify(body);
  const { POST } = await import("@/app/api/webhooks/elevenlabs/route");
  const res = await POST(new Request("http://x/api/webhooks/elevenlabs", { method: "POST", body: raw, headers: { "elevenlabs-signature": signature ?? sign(raw) } }));
  return { status: res.status, body: (await res.json()) as { note?: string; error?: string } };
};

describe("ElevenLabs webhook (no DB paths)", () => {
  beforeAll(() => {
    process.env.ELEVENLABS_WEBHOOK_SECRET = secret;
    process.env.ELEVENLABS_AGENT_ID = "agent_ours";
    process.env.DATABASE_URL ??= "postgresql://u:p@localhost/db"; // parsed at import, never connected on these paths
  });

  it("rejects a bad signature", async () => {
    expect((await post({ type: "post_call_transcription" }, "t=1,v0=bad")).status).toBe(401);
  });

  it("acknowledges other event types with 200 (dashboard test events)", async () => {
    const r = await post({ type: "speech_to_text_transcription", data: { request_id: "x" } });
    expect(r).toEqual({ status: 200, body: { ok: true, note: "ignored_type" } });
  });

  it("acknowledges post-call events for other agents with 200", async () => {
    const r = await post({ type: "post_call_transcription", data: { agent_id: "agent_other", conversation_id: "c1", transcript: [] } });
    expect(r.body.note).toBe("ignored_agent");
  });

  it("still rejects a malformed post-call payload", async () => {
    expect((await post({ type: "post_call_transcription", data: {} })).status).toBe(400);
  });
});
