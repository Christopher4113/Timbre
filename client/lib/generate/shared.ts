import { generateText } from "ai";
import { callSettings, modelFromEnv } from "@/lib/llm";

/**
 * The draft without inline reasoning. Some open models (Gemma 4) write their thinking as
 * <thought>...</thought> before the answer over OpenAI-compatible APIs.
 */
export function stripThoughts(text: string) {
  return text.replace(/<thought>[\s\S]*?<\/thought>/g, "").replace(/^\s*<thought>[\s\S]*$/, "").trim();
}

/** One generation call. Baseline and personalized share the model, settings and task. */
export async function generateDraft(system: string, task: string, functionId: string) {
  const { text } = await generateText({ model: modelFromEnv("generate").model, ...callSettings("generate"), telemetry: { functionId }, system, prompt: task });
  return stripThoughts(text);
}
