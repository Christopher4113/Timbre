import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, getTableColumns, max, sql } from "drizzle-orm";
import { db } from "./client";
import { aiUsage, comparisons, consents, exportEvents, interviews, oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens, profileJobs, profiles, ruleSuggestions, samples, users, voices } from "./schema";
import type { BuildInputs } from "@/lib/changes";
import type { SuggestionInput } from "@/lib/suggestions";
import type { VoiceProfile } from "@/lib/schema";
import type { JobStage } from "@/lib/samples";
import { LIMITS, type LimitBucket } from "@/lib/rate-limit";

// Every function takes userId and scopes by it. Drizzle parameterizes all values;
// never build SQL with string concatenation or sql.raw on user input.
// Voice data (samples, interviews, profiles, jobs) takes a VoiceRef and filters by both
// the voice and its owner, so a voice id alone never reaches another user's rows.

export type Voice = typeof voices.$inferSelect;
export type VoiceRef = Pick<Voice, "id" | "userId">;

const inVoice = (t: typeof samples | typeof interviews | typeof profiles | typeof profileJobs, v: VoiceRef) =>
  and(eq(t.voiceId, v.id), eq(t.userId, v.userId));

export async function getLatestConsent(userId: string) {
  const [row] = await db.select().from(consents).where(eq(consents.userId, userId)).orderBy(desc(consents.acceptedAt)).limit(1);
  return row ?? null;
}

export async function listConsents(userId: string) {
  return db.select().from(consents).where(eq(consents.userId, userId)).orderBy(desc(consents.acceptedAt));
}

export async function recordConsent(userId: string, version: string, scopes: Record<string, boolean>) {
  await db.insert(consents).values({ userId, version, scopes });
}

/** Atomically count a hit. Returns ok=false once the window's max is exceeded. */
export async function hitRateLimit(userId: string, bucket: LimitBucket) {
  const { max, windowSec } = LIMITS[bucket];
  const expired = sql`${aiUsage.windowStart} < now() - make_interval(secs => ${windowSec})`;
  const [row] = await db
    .insert(aiUsage)
    .values({ key: `${userId}:${bucket}`, count: 1 })
    .onConflictDoUpdate({
      target: aiUsage.key,
      set: {
        count: sql`case when ${expired} then 1 else ${aiUsage.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${aiUsage.windowStart} end`,
      },
    })
    .returning({ count: aiUsage.count, windowStart: aiUsage.windowStart });
  const resetAt = new Date(row.windowStart.getTime() + windowSec * 1000);
  return { ok: row.count <= max, remaining: Math.max(0, max - row.count), resetAt };
}

// ---- Deletion (settings) ----
// Each returns what the caller needs for cleanup outside Postgres.

/** Deletes all interview transcripts. Returns their ElevenLabs conversation ids. */
export async function deleteInterviews(userId: string) {
  const rows = await db.delete(interviews).where(eq(interviews.userId, userId)).returning({ conversationId: interviews.conversationId });
  return rows.map((r) => r.conversationId);
}

/** Interview redo: every session of this voice's interview. Returns ElevenLabs conversation ids. */
export async function deleteVoiceInterviews(v: VoiceRef) {
  const rows = await db.delete(interviews).where(inVoice(interviews, v)).returning({ conversationId: interviews.conversationId });
  return rows.map((r) => r.conversationId);
}

export async function deleteSamples(userId: string) {
  const rows = await db.delete(samples).where(eq(samples.userId, userId)).returning({ id: samples.id });
  return rows.length;
}

/** Deletes every profile version. Playground comparisons cascade (they hold outputs made from the profile). */
export async function deleteProfiles(userId: string) {
  const rows = await db.delete(profiles).where(eq(profiles.userId, userId)).returning({ id: profiles.id });
  return rows.length;
}

/**
 * Deletes the user. Sessions, consents, interviews, samples, profiles, comparisons and jobs
 * cascade; rate-limit counters are keyed by user id, so they're removed explicitly.
 * Returns ElevenLabs conversation ids for cleanup.
 */
export async function deleteAccount(userId: string) {
  const conversationIds = (await db.select({ id: interviews.conversationId }).from(interviews).where(eq(interviews.userId, userId))).map((r) => r.id);
  await db.delete(aiUsage).where(sql`${aiUsage.key} like ${`${userId}:%`}`);
  await db.delete(users).where(eq(users.id, userId));
  return conversationIds;
}

export async function getDataCounts(userId: string) {
  const n = (t: typeof interviews | typeof samples | typeof profiles | typeof comparisons) =>
    db.select({ n: count() }).from(t).where(eq(t.userId, userId)).then((r) => r[0].n);
  const [interviewCount, sampleCount, profileCount, comparisonCount] = await Promise.all([n(interviews), n(samples), n(profiles), n(comparisons)]);
  return { interviews: interviewCount, samples: sampleCount, profiles: profileCount, comparisons: comparisonCount };
}

// ---- Voices ----
export async function listVoices(userId: string) {
  return db.select().from(voices).where(eq(voices.userId, userId)).orderBy(asc(voices.createdAt));
}

/** Voices with their latest version number (null before the first build) and sample count, for the voices page. */
export async function listVoiceSummaries(userId: string) {
  return db
    .select({
      ...getTableColumns(voices),
      // Spelled out: inside a select list drizzle prints columns unqualified, so voices.id would bind to the subquery's own id.
      version: sql<number | null>`(select max(p.version) from profiles p where p.voice_id = "voices"."id")`,
      samples: sql<number>`(select count(*) from samples s where s.voice_id = "voices"."id")::int`,
    })
    .from(voices)
    .where(eq(voices.userId, userId))
    .orderBy(asc(voices.createdAt));
}

export async function getVoice(userId: string, id: string) {
  const [row] = await db.select().from(voices).where(and(eq(voices.id, id), eq(voices.userId, userId)));
  return row ?? null;
}

export async function createVoice(userId: string, v: { name: string; starter: string }) {
  const [row] = await db.insert(voices).values({ userId, name: v.name, starter: v.starter }).returning();
  return row;
}

export async function renameVoice(userId: string, id: string, name: string) {
  await db.update(voices).set({ name }).where(and(eq(voices.id, id), eq(voices.userId, userId)));
}

/**
 * Copies a voice's samples and its latest profile into a new voice. Interviews stay with the
 * original: each is tied to one ElevenLabs conversation, and the copy's starter may ask other questions.
 */
export async function duplicateVoice(userId: string, id: string, name: string) {
  const from = await getVoice(userId, id);
  if (!from) return null;
  const [rows, [latest]] = await Promise.all([
    db.select().from(samples).where(inVoice(samples, from)).orderBy(asc(samples.createdAt)),
    db.select().from(profiles).where(inVoice(profiles, from)).orderBy(desc(profiles.version)).limit(1),
  ]);
  // neon-http has no interactive transactions; a batch runs as one, so the id is made here.
  const copy = { id: randomUUID(), userId, name, starter: from.starter };
  await db.batch([
    db.insert(voices).values(copy),
    ...(rows.length ? [db.insert(samples).values(rows.map((r) => ({ userId, voiceId: copy.id, context: r.context, text: r.text, aiDraft: r.aiDraft })))] : []),
    ...(latest ? [db.insert(profiles).values({ userId, voiceId: copy.id, version: 1, data: latest.data, source: "copy", promptVersion: latest.promptVersion, model: latest.model })] : []),
  ]);
  return copy;
}

/** Deletes a voice; its samples, interviews, versions and jobs cascade. Returns ElevenLabs conversation ids for cleanup. */
export async function deleteVoice(userId: string, id: string) {
  const voice = await getVoice(userId, id);
  if (!voice) return [];
  const conversationIds = (await db.select({ id: interviews.conversationId }).from(interviews).where(inVoice(interviews, voice))).map((r) => r.id);
  await db.delete(voices).where(and(eq(voices.id, id), eq(voices.userId, userId)));
  return conversationIds;
}

// ---- Samples ----
export type SampleContext = (typeof samples.$inferInsert)["context"];

export async function listSamples(v: VoiceRef) {
  return db.select().from(samples).where(inVoice(samples, v)).orderBy(asc(samples.createdAt));
}

export async function countSamples(v: VoiceRef) {
  const [row] = await db.select({ n: count() }).from(samples).where(inVoice(samples, v));
  return row.n;
}

export async function addSample(v: VoiceRef, s: { context: SampleContext; text: string; aiDraft?: string | null }) {
  await db.insert(samples).values({ userId: v.userId, voiceId: v.id, context: s.context, text: s.text, aiDraft: s.aiDraft || null });
}

export async function deleteSample(v: VoiceRef, id: string) {
  await db.delete(samples).where(and(eq(samples.id, id), inVoice(samples, v)));
}

// ---- Interviews ----
export async function listReadyInterviews(v: VoiceRef) {
  return db.select().from(interviews).where(and(inVoice(interviews, v), eq(interviews.status, "ready")));
}

/** Every session of the current interview (pause/resume creates one row per session). */
export async function listInterviews(v: VoiceRef) {
  return db
    .select({ id: interviews.id, conversationId: interviews.conversationId, status: interviews.status, scenarioSegments: interviews.scenarioSegments, createdAt: interviews.createdAt })
    .from(interviews)
    .where(inVoice(interviews, v))
    .orderBy(asc(interviews.createdAt));
}

export async function getLatestInterview(v: VoiceRef) {
  const [row] = await db.select().from(interviews).where(inVoice(interviews, v)).orderBy(desc(interviews.createdAt)).limit(1);
  return row ?? null;
}

/** Called by the client right after the voice session connects. Ownership comes from the session, never the agent. */
export async function registerInterview(v: VoiceRef, conversationId: string) {
  const [row] = await db.insert(interviews).values({ userId: v.userId, voiceId: v.id, conversationId }).onConflictDoNothing().returning({ id: interviews.id });
  return row ?? null; // null: conversation already registered (possibly by someone else)
}

export async function saveSegments(userId: string, id: string, segments: unknown) {
  await db.update(interviews).set({ scenarioSegments: segments }).where(and(eq(interviews.id, id), eq(interviews.userId, userId)));
}

/** Webhook only: the post-call webhook has no session, so it looks up the owner by conversation id. */
export async function findInterviewForWebhook(conversationId: string) {
  const [row] = await db.select().from(interviews).where(eq(interviews.conversationId, conversationId));
  return row ?? null;
}

export async function completeInterview(userId: string, id: string, transcript: unknown) {
  await db.update(interviews).set({ transcript, status: "ready" }).where(and(eq(interviews.id, id), eq(interviews.userId, userId)));
}

export async function getUser(userId: string) {
  const [row] = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, userId));
  return row ?? null;
}

// ---- Profiles (append-only) ----
export async function getLatestProfile(v: VoiceRef) {
  const [row] = await db.select().from(profiles).where(inVoice(profiles, v)).orderBy(desc(profiles.version)).limit(1);
  return row ?? null;
}

/** Latest version produced by the build pipeline (edits are skipped). */
export async function getLatestBuild(v: VoiceRef) {
  const [row] = await db
    .select()
    .from(profiles)
    .where(and(inVoice(profiles, v), eq(profiles.source, "build")))
    .orderBy(desc(profiles.version))
    .limit(1);
  return row ?? null;
}

/** Inserts the voice's next version. The (voice_id, version) unique index rejects a concurrent duplicate. */
export async function insertProfileVersion(
  voice: VoiceRef,
  v: { data: VoiceProfile; source: "build" | "edit" | "copy" | "suggestion"; promptVersion?: string | null; model?: string | null; inputs?: BuildInputs },
) {
  const [{ latest }] = await db.select({ latest: max(profiles.version) }).from(profiles).where(inVoice(profiles, voice));
  const [row] = await db
    .insert(profiles)
    .values({ userId: voice.userId, voiceId: voice.id, version: (latest ?? 0) + 1, parentVersion: latest, data: v.data, source: v.source, promptVersion: v.promptVersion, model: v.model, inputs: v.inputs })
    .returning();
  return row;
}

// ---- Profile build jobs ----
export async function createJob(v: VoiceRef) {
  const [row] = await db.insert(profileJobs).values({ userId: v.userId, voiceId: v.id, status: "running" }).returning();
  return row;
}

export async function getJob(userId: string, id: string) {
  const [row] = await db.select().from(profileJobs).where(and(eq(profileJobs.id, id), eq(profileJobs.userId, userId)));
  return row ?? null;
}

export async function getActiveJob(v: VoiceRef) {
  const [row] = await db
    .select()
    .from(profileJobs)
    // A job "running" for over 10 min is treated as dead so the user can start another.
    .where(and(inVoice(profileJobs, v), eq(profileJobs.status, "running"), sql`${profileJobs.createdAt} > now() - interval '10 minutes'`))
    .orderBy(desc(profileJobs.createdAt))
    .limit(1);
  return row ?? null;
}

export async function setJobStage(userId: string, id: string, stage: JobStage) {
  await db.update(profileJobs).set({ stage }).where(and(eq(profileJobs.id, id), eq(profileJobs.userId, userId)));
}

export async function finishJob(userId: string, id: string, result: { profileId: string } | { error: string }) {
  await db
    .update(profileJobs)
    .set("profileId" in result ? { status: "done", profileId: result.profileId } : { status: "failed", error: result.error })
    .where(and(eq(profileJobs.id, id), eq(profileJobs.userId, userId)));
}

// ---- Playground comparisons ----
export async function insertComparison(userId: string, c: Omit<typeof comparisons.$inferInsert, "id" | "userId" | "createdAt">) {
  const [row] = await db.insert(comparisons).values({ ...c, userId }).returning({ id: comparisons.id });
  return row;
}

export async function getComparison(userId: string, id: string) {
  const [row] = await db.select().from(comparisons).where(and(eq(comparisons.id, id), eq(comparisons.userId, userId)));
  return row ?? null;
}

export async function updateComparison(
  userId: string,
  id: string,
  patch: Partial<Pick<typeof comparisons.$inferInsert, "picked" | "sendAsIs" | "editedText" | "editDistance" | "baselineScore" | "profileScore">>,
) {
  await db.update(comparisons).set(patch).where(and(eq(comparisons.id, id), eq(comparisons.userId, userId)));
}

export async function countComparisons(userId: string) {
  const [row] = await db
    .select({ total: count(), picked: count(comparisons.picked) })
    .from(comparisons)
    .where(eq(comparisons.userId, userId));
  return row;
}

// ---- Export tracking ----
export type ExportKind = (typeof exportEvents.$inferInsert)["kind"];

export async function logExport(userId: string, kind: ExportKind, profileVersion?: number) {
  await db.insert(exportEvents).values({ userId, kind, profileVersion });
}

// ---- Suggestions from connected AI apps ----
export type Suggestion = typeof ruleSuggestions.$inferSelect;

export async function countPendingSuggestions(userId: string) {
  const [row] = await db.select({ n: count() }).from(ruleSuggestions).where(and(eq(ruleSuggestions.userId, userId), eq(ruleSuggestions.status, "pending")));
  return row.n;
}

export async function createSuggestion(voice: VoiceRef, s: SuggestionInput, meta: { client: string | null; baseVersion: number | null }) {
  const [row] = await db
    .insert(ruleSuggestions)
    .values({
      userId: voice.userId,
      voiceId: voice.id,
      kind: s.kind,
      ruleId: "ruleId" in s ? s.ruleId : null,
      rule: "rule" in s ? s.rule : null,
      category: "category" in s ? s.category : null,
      context: "context" in s ? s.context : null,
      evidence: s.evidence,
      reason: s.reason ?? null,
      client: meta.client,
      baseVersion: meta.baseVersion,
    })
    .returning();
  return row;
}

/** The same change already waiting (an app retrying, or the user saying it twice). */
export async function findPendingDuplicate(voice: VoiceRef, s: SuggestionInput) {
  const [row] = await db
    .select({ id: ruleSuggestions.id })
    .from(ruleSuggestions)
    .where(
      and(
        eq(ruleSuggestions.voiceId, voice.id),
        eq(ruleSuggestions.userId, voice.userId),
        eq(ruleSuggestions.status, "pending"),
        eq(ruleSuggestions.kind, s.kind),
        "ruleId" in s ? eq(ruleSuggestions.ruleId, s.ruleId) : sql`${ruleSuggestions.ruleId} is null`,
        "rule" in s ? sql`lower(${ruleSuggestions.rule}) = lower(${s.rule})` : sql`${ruleSuggestions.rule} is null`,
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Pending suggestions with their voice's name, oldest first. */
export async function listPendingSuggestions(userId: string) {
  return db
    .select({ ...getTableColumns(ruleSuggestions), voiceName: voices.name })
    .from(ruleSuggestions)
    .innerJoin(voices, eq(voices.id, ruleSuggestions.voiceId))
    .where(and(eq(ruleSuggestions.userId, userId), eq(ruleSuggestions.status, "pending")))
    .orderBy(asc(ruleSuggestions.createdAt));
}

export async function getSuggestion(userId: string, id: string) {
  const [row] = await db.select().from(ruleSuggestions).where(and(eq(ruleSuggestions.id, id), eq(ruleSuggestions.userId, userId)));
  return row ?? null;
}

/** Closes a pending suggestion. Returns null if it was already decided (double click, second tab). */
export async function decideSuggestion(userId: string, id: string, status: "approved" | "dismissed") {
  const [row] = await db
    .update(ruleSuggestions)
    .set({ status, decidedAt: new Date() })
    .where(and(eq(ruleSuggestions.id, id), eq(ruleSuggestions.userId, userId), eq(ruleSuggestions.status, "pending")))
    .returning();
  return row ?? null;
}

// ---- Connected AI apps (OAuth clients the user consented to) ----
export async function getOAuthClientName(clientId: string) {
  const [row] = await db.select({ name: oauthClients.name }).from(oauthClients).where(eq(oauthClients.clientId, clientId));
  return row?.name ?? null;
}

/** Disconnecting deletes the consent, so a still-valid access token stops working at once. */
export async function hasOAuthConsent(userId: string, clientId: string) {
  const [row] = await db.select({ id: oauthConsents.id }).from(oauthConsents).where(and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, clientId))).limit(1);
  return !!row;
}

export async function listConnectedApps(userId: string) {
  return db
    .select({ clientId: oauthConsents.clientId, name: oauthClients.name, connectedAt: oauthConsents.createdAt })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(eq(oauthConsents.userId, userId))
    .orderBy(desc(oauthConsents.createdAt));
}

export async function disconnectApp(userId: string, clientId: string) {
  const mine = <T extends typeof oauthConsents | typeof oauthAccessTokens | typeof oauthRefreshTokens>(t: T) => and(eq(t.userId, userId), eq(t.clientId, clientId));
  await db.batch([
    db.delete(oauthAccessTokens).where(mine(oauthAccessTokens)),
    db.delete(oauthRefreshTokens).where(mine(oauthRefreshTokens)),
    db.delete(oauthConsents).where(mine(oauthConsents)),
  ]);
}

// ---- Admin metrics ----
// Not user-scoped on purpose: only the admin metrics page calls this, after an admin check.
// ponytail: loads every row and aggregates in JS; fine for tester-scale data, move to SQL aggregates past a few thousand users.
export async function loadMetricsData() {
  const [userRows, profileRows, sampleRows, interviewRows, comparisonRows, exportRows] = await Promise.all([
    db.select({ id: users.id, email: users.email, createdAt: users.createdAt }).from(users),
    db.select({ userId: profiles.userId }).from(profiles),
    db.select({ userId: samples.userId }).from(samples),
    db.select({ userId: interviews.userId, status: interviews.status }).from(interviews),
    db.select({ userId: comparisons.userId, picked: comparisons.picked, sendAsIs: comparisons.sendAsIs, editDistance: comparisons.editDistance }).from(comparisons),
    db.select({ userId: exportEvents.userId, kind: exportEvents.kind, createdAt: exportEvents.createdAt }).from(exportEvents),
  ]);
  return { users: userRows, profiles: profileRows, samples: sampleRows, interviews: interviewRows, comparisons: comparisonRows, exports: exportRows };
}
