import { z } from "zod";
import { completeInterview, findInterviewForWebhook } from "@/lib/db/queries";
import { verifyWebhookSignature } from "@/lib/elevenlabs";
import { ElevenLabsTranscript, toStoredTurns } from "@/lib/interview";

// Respond 2xx to everything we deliberately ignore: ElevenLabs marks an endpoint
// Degraded after repeated 4xx, and test events from its dashboard use other types.
const Envelope = z.object({ type: z.string() }).loose();
const Payload = z.object({
  type: z.literal("post_call_transcription"),
  data: z.object({
    agent_id: z.string(),
    conversation_id: z.string(),
    transcript: ElevenLabsTranscript,
  }).loose(),
});

const ok = (note: string) => Response.json({ ok: true, note });

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("elevenlabs-signature"), process.env.ELEVENLABS_WEBHOOK_SECRET ?? "")) {
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const envelope = Envelope.safeParse(json);
  if (!envelope.success) return Response.json({ error: "bad_payload" }, { status: 400 });
  if (envelope.data.type !== "post_call_transcription") return ok("ignored_type"); // e.g. audio, STT, dashboard tests

  const parsed = Payload.safeParse(json);
  if (!parsed.success) return Response.json({ error: "bad_payload" }, { status: 400 });
  const { data } = parsed.data;
  if (data.agent_id !== process.env.ELEVENLABS_AGENT_ID) return ok("ignored_agent");

  // Calls the app never registered (e.g. dashboard Preview) have no owner here.
  const interview = await findInterviewForWebhook(data.conversation_id);
  if (!interview) return ok("ignored_unknown_conversation");
  if (interview.status === "ready") return ok("duplicate"); // idempotent on conversation_id

  await completeInterview(interview.userId, interview.id, toStoredTurns(data.transcript));
  // No build here: an interview can span several sessions (pause/resume), so builds are
  // started from the interview's finish screen or the samples page instead.
  return ok("stored");
}
