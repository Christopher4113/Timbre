// What changed since the last build. Pure so it can be tested without a database.

/** Ids of the samples and interview sessions a build read. Stored on the build's profile row. */
export type BuildInputs = { samples: string[]; interviews: string[] };

export type PendingChanges = { samplesAdded: number; samplesRemoved: number; interviewsAdded: number; interviewsRemoved: number };

const missingFrom = (from: string[], ids: string[]) => ids.filter((id) => !from.includes(id)).length;

export function diffInputs(built: BuildInputs, now: BuildInputs): PendingChanges {
  return {
    samplesAdded: missingFrom(built.samples, now.samples),
    samplesRemoved: missingFrom(now.samples, built.samples),
    interviewsAdded: missingFrom(built.interviews, now.interviews),
    interviewsRemoved: missingFrom(now.interviews, built.interviews),
  };
}

export const changeCount = (c: PendingChanges) => c.samplesAdded + c.samplesRemoved + c.interviewsAdded + c.interviewsRemoved;

/** Builds made before inputs were recorded: assume they read everything that existed at the time. */
export function inferInputs(builtAt: Date, now: { samples: { id: string; createdAt: Date }[]; interviews: { id: string; createdAt: Date }[] }): BuildInputs {
  const before = (rows: { id: string; createdAt: Date }[]) => rows.filter((r) => r.createdAt <= builtAt).map((r) => r.id);
  return { samples: before(now.samples), interviews: before(now.interviews) };
}

/** Why a build (publish) couldn't start. */
export const REBUILD_ERRORS = {
  processing: "Your answers are still being processed. Try again in a minute.",
  nothing: "Answer at least one question or add 3 writing samples first.",
  rate_limited: "You've built several profiles today. Try again tomorrow.",
  unavailable: "The build service isn't reachable right now. Try again in a minute.",
} as const;
