import { type Context, CONTEXT_LABELS, type Rule, type VoiceProfile } from "@/lib/schema";
import { getStarter } from "@/lib/starters";

type VoiceMeta = { name: string; starter: string };
const DEFAULT_VOICE_NAME = "My voice"; // same as lib/voices.ts, which is server-only

/**
 * Skill folder and frontmatter name: lowercase, hyphens, ends in "voice".
 * The default voice keeps "personal-voice" so skills installed before multiple voices still match.
 */
export function skillName(voice?: VoiceMeta): string {
  if (!voice || voice.name === DEFAULT_VOICE_NAME) return "personal-voice";
  const slug = voice.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  if (!slug) return "personal-voice";
  return /(^|-)voice$/.test(slug) ? slug : `${slug}-voice`;
}

const SECTIONS = Object.entries({ ...CONTEXT_LABELS, general: "General style" }) as [Context, string][];

const bullets = (rules: Rule[]) => rules.map((r) => `- ${r.rule}`).join("\n");

/** Without a voice: the single-profile export, unchanged. With one: named and described for that voice, so Claude can pick between them. */
export function renderSkillMd(profile: VoiceProfile, name: string, voice?: VoiceMeta): string {
  const style = profile.rules.filter((r) => r.category !== "avoid");
  const avoid = profile.rules.filter((r) => r.category === "avoid");

  const parts = [
    "---",
    `name: ${skillName(voice)}`,
    `description: ${describe(name, voice)}`,
    "---",
    "",
    voice && voice.name !== DEFAULT_VOICE_NAME ? `# How ${name} writes: ${voice.name}` : `# How ${name} writes`,
    profile.summary,
  ];

  for (const [ctx, title] of SECTIONS) {
    const rules = style.filter((r) => r.context === ctx);
    if (rules.length) parts.push("", `# ${title}`, bullets(rules));
  }
  if (avoid.length) parts.push("", "# Avoid", bullets(avoid));

  const examples = profile.examples.slice(0, 3);
  if (examples.length) {
    parts.push("", "# Examples");
    for (const ex of examples) parts.push("", `${ex.context}:`, "```", ex.text, "```");
  }

  parts.push("", "# Guardrails", profile.guardrails.map((g) => `- ${g}`).join("\n"), "");
  return parts.join("\n");
}

function describe(name: string, voice?: VoiceMeta) {
  if (!voice || voice.name === DEFAULT_VOICE_NAME) return `Write in ${name}'s approved communication style for emails, messages and other writing tasks.`;
  return `Write in ${name}'s ${voice.name} voice. Use for ${getStarter(voice.starter).useWhen}.`;
}
