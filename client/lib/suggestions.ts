import { z } from "zod";
import { Context, Rule, type VoiceProfile } from "@/lib/schema";

// Changes to a voice proposed from a connected AI app. Pure, so the merge is tested without a database.

export const MAX_PENDING = 30;

const quote = z.string().trim().min(2).max(300);

/** What an AI app may send. Untrusted: bounded and enum-checked here, applied only after the user approves. */
export const SuggestionInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("add"),
    rule: z.string().trim().min(5).max(400),
    category: Rule.shape.category,
    context: Context.default("general"),
    evidence: z.array(quote).min(1).max(3),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    kind: z.literal("edit"),
    ruleId: z.string().max(20),
    rule: z.string().trim().min(5).max(400),
    evidence: z.array(quote).min(1).max(3),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    kind: z.literal("remove"),
    ruleId: z.string().max(20),
    evidence: z.array(quote).max(3).default([]),
    reason: z.string().trim().max(300).optional(),
  }),
]);
export type SuggestionInput = z.infer<typeof SuggestionInput>;

/** As stored on rule_suggestions. */
export type StoredSuggestion = {
  kind: "add" | "edit" | "remove";
  ruleId: string | null;
  rule: string | null;
  category: string | null;
  context: string | null;
  evidence: string[];
};

/**
 * The profile with the suggestion applied, or why it can't be: the rule it edits or removes
 * may be gone after a rebuild. Approved rules count as the user's own ("approved" / "edited").
 */
export function applySuggestion(profile: VoiceProfile, s: StoredSuggestion): { profile: VoiceProfile } | { error: "rule_gone" | "invalid" } {
  if (s.kind === "add") {
    const parsed = Rule.safeParse({
      id: nextRuleId(profile),
      category: s.category,
      context: s.context ?? "general",
      rule: s.rule,
      source: "chat",
      evidence: s.evidence,
      confidence: "high", // the user said it and approved it
      status: "approved",
    });
    if (!parsed.success) return { error: "invalid" };
    return { profile: { ...profile, rules: [...profile.rules, parsed.data] } };
  }
  const target = profile.rules.find((r) => r.id === s.ruleId);
  if (!target) return { error: "rule_gone" };
  if (s.kind === "remove") return { profile: { ...profile, rules: profile.rules.filter((r) => r !== target) } };
  if (!s.rule) return { error: "invalid" };
  const evidence = [...new Set([...target.evidence, ...s.evidence])];
  return { profile: { ...profile, rules: profile.rules.map((r) => (r === target ? { ...r, rule: s.rule!, evidence, status: "edited" } : r)) } };
}

function nextRuleId(profile: VoiceProfile) {
  const max = Math.max(0, ...profile.rules.map((r) => Number(/^r(\d+)$/.exec(r.id)?.[1] ?? 0)));
  return `r${max + 1}`;
}
