export const MIN_SAMPLES = 3;
export const MAX_SAMPLES = 10;

/** Profile build steps in order, as stored on profile_jobs.stage. */
export const JOB_STAGES = ["loading", "analyzing", "synthesizing", "saving"] as const;
export type JobStage = (typeof JOB_STAGES)[number];
