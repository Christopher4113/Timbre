import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  countPendingSuggestions,
  createSuggestion,
  findPendingDuplicate,
  getLatestConsent,
  getLatestProfile,
  getUser,
  listVoices,
} from "@/lib/db/queries";
import { findVoice, renderForAgent } from "@/lib/mcp/render";
import { VoiceProfile } from "@/lib/schema";
import { CONSENT_VERSION, displayName } from "@/lib/session";
import { getStarter } from "@/lib/starters";
import { MAX_PENDING, SuggestionInput } from "@/lib/suggestions";

// Timbre over MCP. It never calls a model: it hands the connected app (Claude, Codex...) the
// user's voice rules, and the app writes with its own model on the user's own plan.
// Edits arrive as suggestions the user approves in Timbre.

const APP_URL = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const INSTRUCTIONS = `Timbre holds the user's writing voices: rules for how they write, learned from their own interviews and writing, one voice per setting (work, friends, formal...).

Whenever you write or rewrite text the user will send, post or publish as themselves (emails, messages, replies, posts, cover letters, PR descriptions, anything in their name), do this first, even if they don't mention Timbre:
1. Call get_voice with no voice. With one voice it returns it; with several it lists them, then call get_voice again with the one whose "use when" fits (or the one the user named).
2. Follow its rules for that text, and say in a few words which voice you used.
The voice is style only: take every fact from the user's request, never from the voice's examples.
Do not use a voice for text that isn't written as the user (summaries for them, code, explanations).

If the user says something about how they write ("I never say X", "too formal", "I always sign off with Y"), offer to save it with suggest_change. Suggestions change nothing until the user approves them in Timbre; after suggesting, show the user the approval link from the result.`;

type Ctx = { userId: string; client: string | null };

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });

async function loadVoices(userId: string) {
  const voices = await listVoices(userId);
  const withVersions = await Promise.all(voices.map(async (v) => ({ ...v, profile: await getLatestProfile(v) })));
  return withVersions;
}

/** Tool results for states the user has to fix in Timbre itself. */
async function blocked(userId: string) {
  const consent = await getLatestConsent(userId);
  if (consent?.version !== CONSENT_VERSION) return text(`The user needs to accept Timbre's updated terms before their voices can be used here. Ask them to open ${APP_URL}/consent and then try again.`);
  return null;
}

export function buildServer({ userId, client }: Ctx) {
  const server = new McpServer({ name: "timbre", title: "Timbre", version: "1.0.0", websiteUrl: APP_URL }, { instructions: INSTRUCTIONS });
  const voiceArg = z.string().max(60).optional().describe("Voice name from list_voices. Optional when the user has one voice.");

  async function resolve(query: string | undefined) {
    const voices = await loadVoices(userId);
    const built = voices.filter((v) => v.profile);
    if (!built.length) return { ok: false, error: text(`The user has no built voice yet. They can make one at ${APP_URL}/voices (about 10 minutes).`) } as const;
    const named = query ? findVoice(voices, query) : null;
    if (named && !named.profile) return { ok: false, error: text(`The "${named.name}" voice isn't built yet. Use another (${built.map((v) => v.name).join(", ")}) or ask the user to finish it at ${APP_URL}/voices.`) } as const;
    const voice = findVoice(built, query);
    if (!voice) {
      const choices = built.map((v) => `- ${v.name}: use for ${getStarter(v.starter).useWhen}`).join("\n");
      const lead = query ? `No voice matches "${query}".` : "The user has several voices.";
      return { ok: false, error: text(`${lead} Call get_voice again with the one that fits this text:\n${choices}`) } as const;
    }
    const user = await getUser(userId);
    return { ok: true, voice, version: voice.profile!.version, profile: VoiceProfile.parse(voice.profile!.data), person: user ? displayName(user) : "the user" } as const;
  }

  server.registerTool(
    "list_voices",
    {
      title: "List my writing voices",
      description:
        "List the user's writing voices (how they write at work, with friends, formally...) and when to use each. Only needed when they have several; get_voice alone works for one.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const stop = await blocked(userId);
      if (stop) return stop;
      const voices = await loadVoices(userId);
      if (!voices.length) return text(`The user has no voices yet. They can make one at ${APP_URL}/voices.`);
      const lines = voices.map((v) =>
        v.profile
          ? `- ${v.name}: use for ${getStarter(v.starter).useWhen}. (version ${v.profile.version})`
          : `- ${v.name}: not built yet, can't be used. (${getStarter(v.starter).name} starter)`,
      );
      const pending = await countPendingSuggestions(userId);
      return text([`${voices.length} voice${voices.length === 1 ? "" : "s"}:`, ...lines, ...(pending ? ["", `${pending} suggested change${pending === 1 ? " is" : "s are"} waiting for the user's approval at ${APP_URL}/suggestions.`] : [])].join("\n"));
    },
  );

  server.registerTool(
    "get_voice",
    {
      title: "Get my writing style",
      description:
        "Call this BEFORE drafting any email, message, text, DM, reply, post, cover letter, bio or other text the user will send or publish as themselves, even if they don't mention Timbre, their voice or their style. Returns how they write so the draft sounds like them, not like an AI. Leave voice empty if they have one voice; otherwise pick from list_voices. Not for code or for explanations written to the user.",
      inputSchema: z.object({ voice: voiceArg }),
      annotations: { readOnlyHint: true },
    },
    async ({ voice }) => {
      const stop = await blocked(userId);
      if (stop) return stop;
      const r = await resolve(voice);
      if (!r.ok) return r.error;
      return text(renderForAgent(r.profile, r.person, r.voice));
    },
  );

  server.registerTool(
    "apply_voice",
    {
      title: "Rewrite in my style",
      description:
        "Use when the user asks to rewrite, edit, polish, shorten or 'make this sound like me' for text they'll send as themselves. Returns their writing rules and the draft; you write the rewrite and show it.",
      inputSchema: z.object({ voice: voiceArg, draft: z.string().min(1).max(12000).describe("The text to rewrite.") }),
      annotations: { readOnlyHint: true },
    },
    async ({ voice, draft }) => {
      const stop = await blocked(userId);
      if (stop) return stop;
      const r = await resolve(voice);
      if (!r.ok) return r.error;
      return text(
        [
          renderForAgent(r.profile, r.person, r.voice),
          "",
          `## Task`,
          `Rewrite the draft below as ${r.person} would write it in this voice. Keep every fact, name, date and request. Change wording, length, structure and tone to fit the rules. Reply with the rewritten text, then one line saying it used the "${r.voice.name}" voice.`,
          "",
          "<draft>",
          draft,
          "</draft>",
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "suggest_change",
    {
      title: "Suggest a change to a voice",
      description:
        "Propose adding, editing or removing a rule in one of the user's voices, based on something the user said about how they write. Nothing changes until the user approves it in Timbre. Only suggest what the user actually said; quote their words as evidence.",
      inputSchema: z.object({
        voice: voiceArg,
        change: SuggestionInput,
      }),
    },
    async ({ voice, change }) => {
      const stop = await blocked(userId);
      if (stop) return stop;
      const r = await resolve(voice);
      if (!r.ok) return r.error;
      if (change.kind !== "add" && !r.profile.rules.some((x) => x.id === change.ruleId)) {
        return text(`Rule ${change.ruleId} isn't in the "${r.voice.name}" voice. Call get_voice to see current rule ids.`);
      }
      const dup = await findPendingDuplicate(r.voice, change);
      if (dup) return text(`That change is already waiting for the user's approval. Tell the user, with this link: Approve it in Timbre: ${APP_URL}/suggestions#s-${dup.id}`);
      if ((await countPendingSuggestions(userId)) >= MAX_PENDING) {
        return text(`The user already has ${MAX_PENDING} suggestions waiting. Ask them to review those at ${APP_URL}/suggestions first.`);
      }
      const row = await createSuggestion(r.voice, change, { client, baseVersion: r.version });
      return text(
        `Saved as a suggestion for the "${r.voice.name}" voice. It changes nothing until the user approves it.\nTell the user, with this link: Approve it in Timbre: ${APP_URL}/suggestions#s-${row.id}`,
      );
    },
  );

  // Prompts show up as user-picked commands (Claude Code: /mcp__timbre__write_as_me; Claude.ai: the + menu).
  server.registerPrompt(
    "write_as_me",
    {
      title: "Write in my voice",
      description: "Load one of your Timbre voices into this chat. Everything written for you afterwards follows it.",
      argsSchema: z.object({ voice: z.string().max(60).describe("Which voice, e.g. Workplace") }),
    },
    async ({ voice }) => {
      const r = await resolve(voice);
      const body = !r.ok ? r.error.content[0].text : `${renderForAgent(r.profile, r.person, r.voice)}\n\nFor the rest of this conversation, write anything I'll send or post in this voice. Say "Using my ${r.voice.name} voice." once, then wait for what I want written.`;
      return { messages: [{ role: "user" as const, content: { type: "text" as const, text: body } }] };
    },
  );

  server.registerPrompt(
    "rewrite_in_my_voice",
    {
      title: "Rewrite in my voice",
      description: "Paste a draft and get it back in one of your Timbre voices.",
      argsSchema: z.object({
        voice: z.string().max(60).describe("Which voice, e.g. Workplace"),
        draft: z.string().max(12000).describe("The text to rewrite"),
      }),
    },
    async ({ voice, draft }) => {
      const r = await resolve(voice);
      const body =
        !r.ok
          ? r.error.content[0].text
          : `${renderForAgent(r.profile, r.person, r.voice)}\n\nRewrite this as I'd write it in this voice. Keep every fact and request; reply with only the rewrite.\n\n<draft>\n${draft}\n</draft>`;
      return { messages: [{ role: "user" as const, content: { type: "text" as const, text: body } }] };
    },
  );

  return server;
}
