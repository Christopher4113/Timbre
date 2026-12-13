import { anthropic } from "@ai-sdk/anthropic";
import { createOpenAI, openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

// Model ids come from env as "provider:model", e.g. "anthropic:claude-opus-5-5".
const DEFAULT_MODEL = "anthropic:claude-opus-5-5";
const DEFAULT_GENERATE_MODEL = "anthropic:claude-haiku-5-5"; // playground: cheap, high volume

// Hosts for open models (Gemma, Qwen, Llama, gpt-oss) that speak the OpenAI chat API.
// Check each one's data-retention terms before sending user data: see docs/python-plan.md.
const OPENAI_COMPATIBLE: Record<string, { baseURL: string; keyEnv: string }> = {
  gemini: { baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", keyEnv: "GEMINI_API_KEY" },
  openrouter: { baseURL: "https://openrouter.ai/api/v1", keyEnv: "OPENROUTER_API_KEY" },
  together: { baseURL: "https://api.together.xyz/v1", keyEnv: "TOGETHER_API_KEY" },
  groq: { baseURL: "https://api.groq.com/openai/v1", keyEnv: "GROQ_API_KEY" },
};

/** "provider:model" to a model the AI SDK can call. */
export function modelFromId(id: string): LanguageModel {
  const [provider, ...rest] = id.split(":");
  const name = rest.join(":");
  if (!name) throw new Error(`Bad model id "${id}". Use provider:model, e.g. ${DEFAULT_MODEL}`);
  if (provider === "anthropic") return anthropic(name);
  if (provider === "openai") return openai(name);
  const host = OPENAI_COMPATIBLE[provider];
  if (!host) throw new Error(`Unknown provider "${provider}" in "${id}"`);
  const apiKey = process.env[host.keyEnv];
  if (!apiKey) throw new Error(`${host.keyEnv} is not set (needed for "${id}")`);
  // Chat completions, not the Responses API: that's what these hosts implement.
  return createOpenAI({ baseURL: host.baseURL, apiKey }).chat(name);
}

export function modelFromEnv(kind: "extract" | "generate"): { model: LanguageModel; id: string } {
  const id = (kind === "extract" ? process.env.EXTRACT_MODEL : process.env.GENERATE_MODEL)?.trim() || (kind === "extract" ? DEFAULT_MODEL : DEFAULT_GENERATE_MODEL);
  return { model: modelFromId(id), id };
}

/**
 * Shared call settings. No temperature: current Claude models reject sampling params.
 * Anthropic-only options are ignored by other providers.
 */
export function callSettings(kind: "extract" | "generate") {
  return {
    maxOutputTokens: 16_000,
    maxRetries: 2,
    providerOptions: {
      anthropic: {
        effort: kind === "extract" ? "high" : "medium",
        fallbacks: "default", // re-run on a fallback model if the request is declined
      },
    },
  } as const;
}
