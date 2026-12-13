import { describe, expect, it } from "vitest";
import { baselineSystem } from "@/lib/generate/baseline";
import { personalizedSystem } from "@/lib/generate/personalized";
import { editDistance, sendAsIsRate, winRate } from "@/lib/metrics";
import { handProfile } from "./fixtures";

describe("generation prompts", () => {
  it("personalized = baseline + profile block, nothing else", () => {
    const p = personalizedSystem(handProfile);
    expect(p.startsWith(baselineSystem())).toBe(true);
    expect(p).toContain("<voice_profile>");
    expect(p).toContain("Lead with the reason for reaching out.");
  });
});

describe("editDistance", () => {
  it("is 0 for identical text", () => expect(editDistance("Hi Sam,", "Hi Sam,")).toBe(0));
  it("counts inserted and removed characters", () => {
    expect(editDistance("Hi Sam", "Hi Sam!")).toBe(1);
    expect(editDistance("Hello there", "Hi there")).toBe("ello".length + "i".length);
  });
});

describe("rates", () => {
  const rows = [
    { picked: "profile", sendAsIs: true },
    { picked: "profile", sendAsIs: false },
    { picked: "baseline", sendAsIs: null },
    { picked: null, sendAsIs: null },
  ] as const;
  it("win rate ignores undecided comparisons", () => expect(winRate([...rows])).toBeCloseTo(2 / 3));
  it("send-as-is rate counts answered picks only", () => expect(sendAsIsRate([...rows])).toBe(0.5));
  it("returns null with no data", () => expect(winRate([])).toBeNull());
});

describe("computeMetrics", () => {
  const t0 = new Date("2026-12-01T10:00:00Z");
  const at = (min: number) => new Date(t0.getTime() + min * 60000);
  const data = {
    users: [
      { id: "a", email: "a@gmail.com", createdAt: t0 },
      { id: "b", email: "b@gmail.com", createdAt: t0 },
      { id: "admin", email: "Founder@x.com", createdAt: t0 },
      { id: "qa", email: "qa@timbre.test", createdAt: t0 },
    ],
    profiles: [{ userId: "a" }, { userId: "b" }, { userId: "admin" }],
    samples: [{ userId: "a" }],
    interviews: [{ userId: "a", status: "ready" }, { userId: "a", status: "pending" }],
    comparisons: [
      { userId: "a", picked: "profile", sendAsIs: true, editDistance: null },
      { userId: "a", picked: "profile", sendAsIs: false, editDistance: 10 },
      { userId: "a", picked: "baseline", sendAsIs: false, editDistance: 30 },
      { userId: "b", picked: "profile", sendAsIs: null, editDistance: null },
      { userId: "admin", picked: "baseline", sendAsIs: false, editDistance: 999 },
    ],
    exports: [
      { userId: "a", kind: "view", createdAt: at(5) },
      { userId: "a", kind: "skill-md", createdAt: at(14) },
      { userId: "b", kind: "view", createdAt: at(30) },
    ],
  } as const;

  it("excludes admins and test accounts, scores the funnel", async () => {
    const { computeMetrics } = await import("@/lib/metrics");
    const { summary, testers } = computeMetrics(structuredClone(data) as never, ["founder@x.com"]);
    expect(testers.map((t) => t.id).sort()).toEqual(["a", "b"]);
    expect(summary).toMatchObject({ testers: 2, withProfile: 2, reachedExport: 2, exported: 1, completed: 1, medianMinutesToExport: 14, under20: 1, tasks: 4 });
    expect(summary.winRate).toBeCloseTo(3 / 4); // admin's baseline pick not counted
    expect(summary.medianEditDistance).toBe(20);
    const a = testers.find((t) => t.id === "a")!;
    expect(a).toMatchObject({ interviews: 1, samples: 1, tasks: 3, minutesToExport: 14, completed: true });
    expect(testers.find((t) => t.id === "b")!.completed).toBe(false); // viewed export but never took a file, 1 task
  });
});

describe("stripThoughts", () => {
  it("drops inline reasoning blocks, and an unfinished one entirely", async () => {
    const { stripThoughts } = await import("@/lib/generate/shared");
    expect(stripThoughts("<thought>count words...\n1 2 3</thought>Hello Jordan, how are you?")).toBe("Hello Jordan, how are you?");
    expect(stripThoughts("Plain answer.")).toBe("Plain answer.");
    expect(stripThoughts("<thought>ran out of tokens mid-thought")).toBe("");
  });
});
