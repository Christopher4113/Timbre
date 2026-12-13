import { randomInt } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { getLatestProfile, insertComparison, listReadyInterviews, listSamples, updateComparison, type VoiceRef } from "@/lib/db/queries";
import { generateBaseline } from "@/lib/generate/baseline";
import { generatePersonalized } from "@/lib/generate/personalized";
import { GENERATE_PROMPT_VERSION } from "@/lib/generate/prompts/system";
import { toTurns } from "@/lib/interview";
import { traced } from "@/lib/langfuse";
import { modelFromEnv } from "@/lib/llm";
import { scoreStyle } from "@/lib/ml";
import { VoiceProfile } from "@/lib/schema";
import { apiUser } from "@/lib/session";
import { activeVoice } from "@/lib/voices";

export const maxDuration = 120;

const Body = z.object({ task: z.string().trim().min(10).max(4000) });

/** Playground: baseline and profile drafts for one task, returned unlabeled in random order. */
export async function POST(req: Request) {
  const auth = await apiUser("generate");
  if ("error" in auth) return auth.error;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad_request" }, { status: 400 });

  const voice = await activeVoice(auth.user.id);
  const row = await getLatestProfile(voice);
  if (!row) return Response.json({ error: "no_profile" }, { status: 409 });
  const profile = VoiceProfile.parse(row.data);

  let baseline: string, personalized: string;
  try {
    [baseline, personalized] = await traced(auth.user.id, "playground", () =>
      Promise.all([generateBaseline(body.data.task), generatePersonalized(body.data.task, profile)]),
    );
  } catch (e) {
    console.error("playground generation failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "generation_failed" }, { status: 502 });
  }

  const leftIs = randomInt(2) === 0 ? "baseline" : "profile";
  const saved = await insertComparison(auth.user.id, {
    profileId: row.id,
    task: body.data.task,
    baselineOutput: baseline,
    profileOutput: personalized,
    leftIs,
    model: modelFromEnv("generate").id,
    promptVersion: GENERATE_PROMPT_VERSION,
  });

  // Score both drafts against the user's own writing once the response is out; never delays it.
  after(async () => {
    const avoid = profile.rules.filter((r) => r.category === "avoid").map((r) => r.rule);
    const scores = await scoreStyle({ references: await styleReferences(voice), candidates: [baseline, personalized], avoid });
    if (scores) await updateComparison(auth.user.id, saved.id, { baselineScore: scores[0].score, profileScore: scores[1].score });
  });

  // Never tell the client which side is which.
  const [left, right] = leftIs === "baseline" ? [baseline, personalized] : [personalized, baseline];
  return Response.json({ id: saved.id, left, right });
}

/** The user's own words for this voice: each writing sample, and each interview session's answers. */
async function styleReferences(voice: VoiceRef) {
  const [samples, interviews] = await Promise.all([listSamples(voice), listReadyInterviews(voice)]);
  const spoken = interviews
    .map((i) => toTurns(i.transcript, i.scenarioSegments).filter((t) => t.role === "user").map((t) => t.text).join("\n"))
    .filter(Boolean);
  return [...samples.map((s) => s.text), ...spoken];
}
