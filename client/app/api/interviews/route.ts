import { z } from "zod";
import { getVoice, registerInterview } from "@/lib/db/queries";
import { apiUser } from "@/lib/session";

const Body = z.object({ conversationId: z.string().min(1).max(128).regex(/^[\w-]+$/), voiceId: z.uuid() });

/** Ties a new ElevenLabs conversation to the signed-in user so the webhook can find its owner. */
export async function POST(req: Request) {
  const auth = await apiUser();
  if ("error" in auth) return auth.error;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad_request" }, { status: 400 });
  // The voice the interview page was opened for, not the cookie: the user may switch voices in another tab mid-call.
  const voice = await getVoice(auth.user.id, body.data.voiceId);
  if (!voice) return Response.json({ error: "not_found" }, { status: 404 });
  const row = await registerInterview(voice, body.data.conversationId);
  if (!row) return Response.json({ error: "conflict" }, { status: 409 });
  return Response.json({ id: row.id });
}
