import { z } from "zod";
import { completeInterview, findInterviewForWebhook } from "@/lib/db/queries";
import { verifyWebhookSignature } from "@/lib/elevenlabs";
import { ElevenLabsTranscript, toStoredTurns } from "@/lib/interview";

const Payload = z.object({
  type: z.string(),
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
  const parsed = Payload.safeParse(json);
  if (!parsed.success) return Response.json({ error: "bad_payload" }, { status: 400 });
  const { type, data } = parsed.data;
  if (type !== "post_call_transcription") return ok("ignored_type");
  if (data.agent_id !== process.env.ELEVENLABS_AGENT_ID) return ok("ignored_agent");

  const interview = await findInterviewForWebhook(data.conversation_id);
  if (!interview) return Response.json({ error: "unknown_conversation" }, { status: 404 });
  if (interview.status === "ready") return ok("duplicate"); // idempotent on conversation_id

  await completeInterview(interview.userId, interview.id, toStoredTurns(data.transcript));
  // No build here: an interview can span several sessions (pause/resume), so builds are
  // started from the interview's finish screen or the samples page instead.
  return ok("stored");
}
