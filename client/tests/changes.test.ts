import { describe, expect, it } from "vitest";
import { changeCount, diffInputs, inferInputs } from "@/lib/changes";

describe("diffInputs", () => {
  it("counts added and removed samples and sessions", () => {
    const c = diffInputs({ samples: ["a", "b"], interviews: ["i1"] }, { samples: ["b", "c", "d"], interviews: ["i1", "i2"] });
    expect(c).toEqual({ samplesAdded: 2, samplesRemoved: 1, interviewsAdded: 1, interviewsRemoved: 0 });
    expect(changeCount(c)).toBe(4);
  });

  it("is zero when nothing changed", () => {
    const same = { samples: ["a"], interviews: ["i1"] };
    expect(changeCount(diffInputs(same, same))).toBe(0);
  });
});

describe("inferInputs", () => {
  it("keeps rows created at or before the build", () => {
    const t = new Date("2026-01-02");
    const rows = [{ id: "old", createdAt: new Date("2026-01-01") }, { id: "new", createdAt: new Date("2026-01-03") }];
    expect(inferInputs(t, { samples: rows, interviews: [] })).toEqual({ samples: ["old"], interviews: [] });
  });
});
