// Per-user limits for anything that spends model credits, plus MCP traffic. Tune here.
export const LIMITS = {
  generate: { max: 30, windowSec: 60 * 60 },     // playground comparisons per hour
  profileBuild: { max: 5, windowSec: 24 * 60 * 60 }, // profile builds per day
  interview: { max: 5,  windowSec: 24 * 60 * 60 },   // voice sessions per day (pause/resume starts a new one)
  mcp: { max: 300, windowSec: 60 * 60 },             // MCP requests per hour from connected AI apps (no model credits, just DB)
} as const;

export type LimitBucket = keyof typeof LIMITS;
