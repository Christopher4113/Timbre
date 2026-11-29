import { z } from "zod";
import type { Turn } from "@/lib/extract/types";

// Stored on interviews.transcript (from the webhook) and interviews.scenario_segments (from the client).
export const StoredTurn = z.object({ role: z.enum(["user", "agent"]), text: z.string(), timeSec: z.number() });
export const Segment = z.object({
  name: z.string().max(40),
  atSec: z.number().min(0).max(7200),
  answered: z.boolean().optional(), // false when the user paused or finished before answering
});
export type StoredTurn = z.infer<typeof StoredTurn>;

/** Transcript as ElevenLabs sends it (post-call webhook and GET conversation share this shape). */
export const ElevenLabsTranscript = z
  .array(z.object({ role: z.enum(["user", "agent"]), message: z.string().nullish(), time_in_call_secs: z.number().default(0) }).loose())
  .default([]);

/** Text turns only; tool-call turns have no message. Audio is never requested or stored. */
export function toStoredTurns(transcript: z.infer<typeof ElevenLabsTranscript>): StoredTurn[] {
  return transcript
    .filter((t) => t.message?.trim())
    .map((t) => ({ role: t.role, text: t.message!.trim(), timeSec: t.time_in_call_secs }));
}
export type Segment = z.infer<typeof Segment>;

// The only questions the interviewer asks, in order. General on purpose: anyone can answer them,
// and together they show storytelling, explaining, directness and persuasion.
export const SCENARIOS = [
  { name: "hometown", label: "Where you're from", question: "Where are you from, and what was it like growing up there?" },
  { name: "childhood_story", label: "A childhood memory", question: "Tell me a story from when you were a kid that you still remember." },
  { name: "explain_something", label: "Something you know well", question: "Pick something you know a lot about, like a hobby, a skill or your work, and explain it to me like I've never heard of it." },
  { name: "disagreement", label: "A time you disagreed", question: "Tell me about a time you disagreed with someone. What did you say to them?" },
  { name: "recommendation", label: "Something you'd recommend", question: "What's something you'd recommend to a friend, and how would you convince them to try it?" },
] as const;

export type ScenarioName = (typeof SCENARIOS)[number]["name"];

/** Questions the user has answered across every session of the current interview. */
export function answeredScenarios(segmentLists: unknown[]): ScenarioName[] {
  const names = new Set<string>();
  for (const list of segmentLists) {
    for (const s of z.array(Segment).safeParse(list).data ?? []) if (s.answered !== false) names.add(s.name);
  }
  return SCENARIOS.map((s) => s.name).filter((n) => names.has(n));
}

/** Dynamic variables for the ElevenLabs agent: the questions left to ask and how to open. */
export function sessionVariables(answered: readonly string[]) {
  const remaining = SCENARIOS.filter((s) => !answered.includes(s.name));
  const resuming = answered.length > 0;
  return {
    questions: remaining.map((s, i) => `${i + 1}. [${s.name}] ${s.question}`).join("\n"),
    opening: resuming
      ? `Welcome back. Let's pick up where we left off. You have ${remaining.length} question${remaining.length === 1 ? "" : "s"} left, and you can stop whenever you like. Ready?`
      : "Hi, I'm the Timbre interviewer. I'll ask you up to five short questions about yourself. Answer as many as you like, and you can pause or finish whenever you want. There are no right answers. Ready for the first one?",
  };
}

/** Label each turn with the scenario the agent had most recently switched to. */
export function toTurns(transcript: unknown, segments: unknown): Turn[] {
  const turns = z.array(StoredTurn).safeParse(transcript).data ?? [];
  const segs = (z.array(Segment).safeParse(segments).data ?? []).toSorted((a, b) => a.atSec - b.atSec);
  return turns.map((t) => ({
    role: t.role,
    text: t.text,
    scenario: segs.findLast((s) => s.atSec <= t.timeSec)?.name ?? null,
  }));
}
