import type { Voice } from "@/lib/db/queries";
import { CONTEXT_LABELS, type Rule, type VoiceProfile } from "@/lib/schema";
import { getStarter } from "@/lib/starters";

// Pure helpers for the MCP server, kept apart so they're testable without the auth setup.

/** Case-insensitive name match, then a starter match ("work" finds a Workplace voice). */
export function findVoice<T extends Pick<Voice, "id" | "name" | "starter">>(voices: T[], query: string | undefined): T | null {
  if (!query) return voices.length === 1 ? voices[0] : null;
  const q = query.trim().toLowerCase();
  return (
    voices.find((v) => v.name.toLowerCase() === q) ??
    voices.find((v) => v.name.toLowerCase().includes(q) || q.includes(v.name.toLowerCase())) ??
    voices.find((v) => v.starter === q || getStarter(v.starter).name.toLowerCase().includes(q)) ??
    null
  );
}

/** A voice as instructions for another AI. Rule ids are included so suggest_change can point at one. */
export function renderForAgent(profile: VoiceProfile, person: string, voice: Pick<Voice, "name" | "starter">) {
  const line = (r: Rule) => `- [${r.id}] ${r.rule}`;
  const style = profile.rules.filter((r) => r.category !== "avoid");
  const avoid = profile.rules.filter((r) => r.category === "avoid");
  const parts = [
    `# ${person}'s voice: ${voice.name}`,
    `Use for ${getStarter(voice.starter).useWhen}. Write as ${person}, following these rules. Rules for a specific kind of writing apply only to that kind.`,
    // The examples are the user's own past writing: places, names and events in them must not leak into new text.
    "This describes how they write, not facts about them. Take every fact from the request, never from the examples.",
    "",
    profile.summary,
  ];
  const contexts = [...new Set(style.map((r) => r.context))].sort((a, b) => (a === "general" ? -1 : b === "general" ? 1 : 0));
  for (const ctx of contexts) parts.push("", `## ${ctx === "general" ? "General style" : CONTEXT_LABELS[ctx]}`, ...style.filter((r) => r.context === ctx).map(line));
  if (avoid.length) parts.push("", "## Avoid", ...avoid.map(line));
  const examples = profile.examples.slice(0, 3);
  if (examples.length) {
    parts.push(
      "",
      "## Examples of their writing (style only)",
      "Copy the tone, rhythm and word choice. Never reuse what these say: no places, names, events or details from them.",
      ...examples.flatMap((e) => ["```", e.text, "```"]),
    );
  }
  parts.push("", "## Guardrails", ...profile.guardrails.map((g) => `- ${g}`));
  return parts.join("\n");
}
