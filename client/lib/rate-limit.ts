// Per-user limits for anything that spends model credits. Tune here.
export const LIMITS = {
  generate: { max: 30, windowSec: 60 * 60 },     // playground comparisons per hour
  profileBuild: { max: 5, windowSec: 24 * 60 * 60 }, // profile builds per day
  interview: { max: 20, windowSec: 24 * 60 * 60 },   // voice sessions per day (pause/resume starts a new one)
} as const;

export type LimitBucket = keyof typeof LIMITS;
