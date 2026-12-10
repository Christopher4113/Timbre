import { z } from "zod";
import { Rule, SAMPLE_KINDS } from "@/lib/schema";

export const SampleContext = z.enum([...SAMPLE_KINDS, "other", "outreach", "application", "technical"]);

export const Turn = z.object({
  role: z.enum(["user", "agent"]),
  text: z.string(),
  scenario: z.string().nullable().default(null),
});
export type Turn = z.infer<typeof Turn>;

export const Sample = z.object({
  id: z.string(),
  context: SampleContext,
  text: z.string().min(1),
  aiDraft: z.string().optional(),
});
export type Sample = z.infer<typeof Sample>;

// A profile can come from writing samples, interview answers, or both.
export const PipelineInput = z
  .object({
    name: z.string().default("the user"),
    // The voice's setting from its starter route ("Workplace communication..."). Empty for blank.
    focus: z.string().default(""),
    turns: z.array(Turn),
    samples: z.array(Sample),
  })
  .refine((i) => i.samples.length > 0 || i.turns.some((t) => t.role === "user" && t.text.trim()), "Needs writing samples or interview answers.");
export type PipelineInput = z.infer<typeof PipelineInput>;

// What the model returns. Kept free of min/max constraints (not all structured-output
// backends support them); those are enforced in code after the call.
export const Candidate = Rule.pick({ category: true, context: true, rule: true, evidence: true, confidence: true }).extend({
  context: z.enum(["general", ...SAMPLE_KINDS]), // new rules never use the legacy contexts
  rule: z.string(),
  evidence: z.array(z.string()),
});
export type Candidate = z.infer<typeof Candidate>;
