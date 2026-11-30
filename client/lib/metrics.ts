import { diffChars } from "diff";

/** Characters inserted plus characters removed to turn `from` into `to`. */
export function editDistance(from: string, to: string): number {
  return diffChars(from, to).reduce((n, part) => n + (part.added || part.removed ? part.value.length : 0), 0);
}

type Picked = { picked: "baseline" | "profile" | null; sendAsIs: boolean | null };

/** Share of decided comparisons where the profile output won. */
export function winRate(rows: Picked[]): number | null {
  const decided = rows.filter((r) => r.picked);
  return decided.length ? decided.filter((r) => r.picked === "profile").length / decided.length : null;
}

/** Share of picked outputs the user would send without changes. */
export function sendAsIsRate(rows: Picked[]): number | null {
  const answered = rows.filter((r) => r.picked && r.sendAsIs !== null);
  return answered.length ? answered.filter((r) => r.sendAsIs).length / answered.length : null;
}

// ---- Tester funnel (instructions.md sections 16-17) ----

/** Targets to judge results against. Set before testers start (section 17); null = not set yet. */
export const TARGETS = {
  winRate: null as number | null,
  sendAsIsRate: null as number | null,
  minutesToExport: 20,
  completedTesters: 5,
  tasksPerTester: 3,
};

type MetricsData = {
  users: { id: string; email: string; createdAt: Date }[];
  profiles: { userId: string }[];
  samples: { userId: string }[];
  interviews: { userId: string; status: string }[];
  comparisons: { userId: string; picked: "baseline" | "profile" | null; sendAsIs: boolean | null; editDistance: number | null }[];
  exports: { userId: string; kind: "view" | "skill-md" | "custom-instructions"; createdAt: Date }[];
};

export type TesterRow = {
  id: string;
  email: string;
  signedUpAt: Date;
  interviews: number;
  samples: number;
  profiles: number;
  tasks: number; // decided comparisons
  winRate: number | null;
  sendAsIsRate: number | null;
  medianEditDistance: number | null;
  reachedExport: boolean;
  minutesToExport: number | null; // sign-up to first download/copy
  completed: boolean; // profile + 3 tasks + exported
};

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = xs.toSorted((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const countBy = <T extends { userId: string }>(rows: T[]) => rows.reduce((m, r) => m.set(r.userId, (m.get(r.userId) ?? 0) + 1), new Map<string, number>());

/** Admins and test accounts are not external testers. */
export function isExcluded(email: string, adminEmails: string[]) {
  const e = email.toLowerCase();
  return adminEmails.includes(e) || e.endsWith(".test") || e.endsWith("@resend.dev");
}

export function computeMetrics(data: MetricsData, adminEmails: string[]) {
  const profiles = countBy(data.profiles);
  const samples = countBy(data.samples);
  const interviews = countBy(data.interviews.filter((i) => i.status === "ready"));

  const testers: TesterRow[] = data.users
    .filter((u) => !isExcluded(u.email, adminEmails))
    .map((u) => {
      const comps = data.comparisons.filter((c) => c.userId === u.id);
      const decided = comps.filter((c) => c.picked);
      const exp = data.exports.filter((e) => e.userId === u.id);
      const firstTake = exp.filter((e) => e.kind !== "view").map((e) => e.createdAt.getTime()).toSorted((a, b) => a - b)[0];
      const minutesToExport = firstTake ? Math.max(0, Math.round((firstTake - u.createdAt.getTime()) / 60000)) : null;
      const row: TesterRow = {
        id: u.id,
        email: u.email,
        signedUpAt: u.createdAt,
        interviews: interviews.get(u.id) ?? 0,
        samples: samples.get(u.id) ?? 0,
        profiles: profiles.get(u.id) ?? 0,
        tasks: decided.length,
        winRate: winRate(comps),
        sendAsIsRate: sendAsIsRate(comps),
        medianEditDistance: median(decided.flatMap((c) => (c.editDistance == null ? [] : [c.editDistance]))),
        reachedExport: exp.length > 0,
        minutesToExport,
        completed: false,
      };
      row.completed = row.profiles > 0 && row.tasks >= TARGETS.tasksPerTester && minutesToExport !== null;
      return row;
    })
    .toSorted((a, b) => b.signedUpAt.getTime() - a.signedUpAt.getTime());

  const ids = new Set(testers.map((t) => t.id));
  const comps = data.comparisons.filter((c) => ids.has(c.userId));
  const decided = comps.filter((c) => c.picked);
  const times = testers.flatMap((t) => (t.minutesToExport == null ? [] : [t.minutesToExport]));

  return {
    testers,
    summary: {
      testers: testers.length,
      withProfile: testers.filter((t) => t.profiles > 0).length,
      reachedExport: testers.filter((t) => t.reachedExport).length,
      exported: times.length,
      completed: testers.filter((t) => t.completed).length,
      medianMinutesToExport: median(times),
      under20: times.filter((m) => m < TARGETS.minutesToExport).length,
      tasks: decided.length,
      winRate: winRate(comps),
      sendAsIsRate: sendAsIsRate(comps),
      medianEditDistance: median(decided.flatMap((c) => (c.editDistance == null ? [] : [c.editDistance]))),
    },
  };
}
