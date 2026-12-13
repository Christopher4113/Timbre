// Round 1 of the draft-model bake-off (docs/python-plan.md): same voices, same tasks, one
// model at a time; every draft scored by the style scorer (services/ml).
//   pnpm bakeoff
//   pnpm bakeoff --models anthropic:claude-haiku-5-5,gemini:gemma-4-26b-a4b-it --tasks 6
// Needs ML_URL/ML_SECRET (local: the "ml" launch config) and each model's API key.
// Uses only the made-up personas in fixtures/bakeoff: free tiers may keep prompts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateText } from "ai";
import { buildProfile } from "@/lib/extract/pipeline";
import { personalizedSystem } from "@/lib/generate/personalized";
import { stripThoughts } from "@/lib/generate/shared";
import { callSettings, modelFromId } from "@/lib/llm";
import { scoreStyle } from "@/lib/ml";
import { VoiceProfile } from "@/lib/schema";

try {
  process.loadEnvFile(".env.local");
} catch {}

// List price, $ per 1M tokens [input, output]. Add an open model's price from the host you'd
// actually pay (free tiers don't count: you can't serve users from them).
const PRICES: Record<string, [number, number]> = {
  "anthropic:claude-haiku-5-5": [0.1, 0.5],
};
const DEFAULT_MODELS = ["anthropic:claude-haiku-5-5", "gemini:gemma-4-26b-a4b-it", "gemini:gemma-4-31b-it"];
const DIR = "fixtures/bakeoff";
const CONCURRENCY = 3;

type Persona = { id: string; name: string; samples: { id: string; context: string; text: string }[]; tasks: string[] };
type Row = {
  model: string;
  persona: string;
  task: string;
  draft: string;
  ms: number;
  inTokens: number;
  outTokens: number;
  error?: string;
  score?: number;
  confidence?: number;
  tells?: string[];
};

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** Each persona's profile, built once with the real pipeline and cached, so every model gets the same one. */
async function profileFor(p: Persona): Promise<VoiceProfile> {
  const path = join(DIR, "profiles", `${p.id}.json`);
  if (existsSync(path)) return VoiceProfile.parse(JSON.parse(readFileSync(path, "utf8")));
  console.log(`building profile for ${p.name}...`);
  const { profile } = await buildProfile({ name: p.name, turns: [], samples: p.samples });
  mkdirSync(join(DIR, "profiles"), { recursive: true });
  writeFileSync(path, JSON.stringify(profile, null, 2));
  return profile;
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

async function draft(model: string, p: Persona, profile: VoiceProfile, task: string): Promise<Row> {
  const started = Date.now();
  try {
    const r = await generateText({ model: modelFromId(model), ...callSettings("generate"), system: personalizedSystem(profile), prompt: task });
    const text = stripThoughts(r.text);
    // Some hosts don't count inline reasoning as output; estimate it from the raw text instead (~4 chars a token).
    const outTokens = Math.max(r.usage.outputTokens ?? 0, Math.ceil(r.text.length / 4));
    return { model, persona: p.id, task, draft: text, ms: Date.now() - started, inTokens: r.usage.inputTokens ?? 0, outTokens, ...(text ? {} : { error: "empty draft" }) };
  } catch (e) {
    return { model, persona: p.id, task, draft: "", ms: Date.now() - started, inTokens: 0, outTokens: 0, error: e instanceof Error ? e.message.slice(0, 200) : String(e) };
  }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const median = (xs: number[]) => (xs.length ? xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN);

async function main() {
  const models = (arg("models") ?? DEFAULT_MODELS.join(",")).split(",").map((m) => m.trim()).filter(Boolean);
  const perPersona = Number(arg("tasks") ?? 12);
  const personas: Persona[] = JSON.parse(readFileSync(join(DIR, "personas.json"), "utf8"));
  if (!process.env.ML_URL) throw new Error("ML_URL is not set: start the style scorer (launch config 'ml').");

  const profiles = new Map<string, VoiceProfile>();
  for (const p of personas) profiles.set(p.id, await profileFor(p));
  const jobs = personas.flatMap((p) => p.tasks.slice(0, perPersona).map((task) => ({ p, task })));

  const rows: Row[] = [];
  for (const model of models) {
    console.log(`\n${model}: ${jobs.length} drafts`);
    const done = await pool(jobs, CONCURRENCY, ({ p, task }) => draft(model, p, profiles.get(p.id)!, task));
    // Score against each persona's own writing; the scorer takes up to 10 candidates a call.
    for (const p of personas) {
      const mine = done.filter((r) => r.persona === p.id && !r.error);
      const avoid = profiles.get(p.id)!.rules.filter((r) => r.category === "avoid").map((r) => r.rule);
      for (let i = 0; i < mine.length; i += 10) {
        const batch = mine.slice(i, i + 10);
        const scores = await scoreStyle({ references: p.samples.map((s) => s.text), candidates: batch.map((r) => r.draft), avoid });
        if (!scores) throw new Error("style scorer unavailable");
        batch.forEach((r, j) => Object.assign(r, { score: scores[j].score, confidence: scores[j].confidence, tells: scores[j].tells }));
      }
    }
    rows.push(...done);
    const errors = done.filter((r) => r.error);
    console.log(`  done, ${errors.length} errors${errors.length ? `: ${errors[0].error}` : ""}`);
  }

  // Paired against the first model: same persona and task, so task difficulty cancels out.
  const key = (r: Row) => `${r.persona}|${r.task}`;
  const base = new Map(rows.filter((r) => r.model === models[0] && r.score !== undefined).map((r) => [key(r), r.score!]));
  const table = models.map((model) => {
    const ok = rows.filter((r) => r.model === model && r.score !== undefined);
    const diffs = ok.filter((r) => base.has(key(r))).map((r) => r.score! - base.get(key(r))!);
    const sd = Math.sqrt(mean(diffs.map((d) => (d - mean(diffs)) ** 2)));
    const price = PRICES[model];
    const perDraft = price ? (mean(ok.map((r) => r.inTokens)) * price[0] + mean(ok.map((r) => r.outTokens)) * price[1]) / 1e6 : NaN;
    return {
      model,
      drafts: ok.length,
      errors: rows.filter((r) => r.model === model && r.error).length,
      style: mean(ok.map((r) => r.score!)),
      vsFirst: model === models[0] ? 0 : mean(diffs),
      ci95: model === models[0] ? 0 : (1.96 * sd) / Math.sqrt(diffs.length || 1),
      tellRate: mean(ok.map((r) => (r.tells?.length ? 1 : 0))),
      words: mean(ok.map((r) => r.draft.split(/\s+/).length)),
      medianSec: median(ok.map((r) => r.ms)) / 1000,
      per1k: perDraft * 1000,
    };
  });

  const f = (n: number, d = 3) => (Number.isFinite(n) ? n.toFixed(d) : "n/a");
  const lines = [
    `| model | drafts | errors | style score | vs ${models[0]} (95% CI) | drafts with AI tells | avg words | median latency | $ per 1k drafts |`,
    "|---|---|---|---|---|---|---|---|---|",
    ...table.map((t) =>
      `| ${t.model} | ${t.drafts} | ${t.errors} | ${f(t.style)} | ${t.model === models[0] ? "baseline" : `${t.vsFirst >= 0 ? "+" : ""}${f(t.vsFirst)} ± ${f(t.ci95)}`} | ${f(t.tellRate * 100, 0)}% | ${f(t.words, 0)} | ${f(t.medianSec, 1)}s | ${Number.isFinite(t.per1k) ? `$${t.per1k.toFixed(3)}` : "n/a"} |`,
    ),
  ];
  const out = join("fixtures/out", `bakeoff-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "results.json"), JSON.stringify({ models, perPersona, table, rows }, null, 2));
  writeFileSync(join(out, "report.md"), `# Bake-off round 1\n\n${lines.join("\n")}\n`);
  console.log(`\n${lines.join("\n")}\n\nWrote ${out}/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
