import { describe, expect, it } from "vitest";
import { applySuggestion, SuggestionInput } from "@/lib/suggestions";
import { handProfile } from "./fixtures";

const base = { ruleId: null, rule: null, category: null, context: null, evidence: [] as string[] };

describe("applySuggestion", () => {
  it("adds an approved chat rule with the next free id", () => {
    const res = applySuggestion(handProfile, { ...base, kind: "add", rule: "Never say circle back.", category: "avoid", context: "general", evidence: ["I never say circle back"] });
    if (!("profile" in res)) throw new Error(res.error);
    const added = res.profile.rules.at(-1)!;
    expect(added).toMatchObject({ rule: "Never say circle back.", source: "chat", status: "approved" });
    expect(handProfile.rules.some((r) => r.id === added.id)).toBe(false);
    expect(res.profile.rules).toHaveLength(handProfile.rules.length + 1);
  });

  it("edits text, keeps old evidence, marks edited", () => {
    const target = handProfile.rules[0];
    const res = applySuggestion(handProfile, { ...base, kind: "edit", ruleId: target.id, rule: "Shorter, please.", evidence: ["keep it short"] });
    if (!("profile" in res)) throw new Error(res.error);
    const edited = res.profile.rules[0];
    expect(edited).toMatchObject({ id: target.id, rule: "Shorter, please.", status: "edited" });
    expect(edited.evidence).toEqual([...target.evidence, "keep it short"]);
  });

  it("removes a rule, and reports a rule that no longer exists", () => {
    const res = applySuggestion(handProfile, { ...base, kind: "remove", ruleId: handProfile.rules[0].id });
    expect("profile" in res && res.profile.rules).toHaveLength(handProfile.rules.length - 1);
    expect(applySuggestion(handProfile, { ...base, kind: "remove", ruleId: "r999" })).toEqual({ error: "rule_gone" });
  });

  it("rejects an add with a category the profile schema doesn't know", () => {
    expect(applySuggestion(handProfile, { ...base, kind: "add", rule: "Use more vibes.", category: "vibes", evidence: ["x y"] })).toEqual({ error: "invalid" });
  });
});

describe("SuggestionInput", () => {
  it("needs the user's own words for adds and edits, and bounds sizes", () => {
    expect(SuggestionInput.safeParse({ kind: "add", rule: "Never say circle back.", category: "avoid", evidence: [] }).success).toBe(false);
    expect(SuggestionInput.safeParse({ kind: "edit", ruleId: "r1", rule: "x".repeat(401), evidence: ["ok then"] }).success).toBe(false);
    expect(SuggestionInput.safeParse({ kind: "remove", ruleId: "r1" }).success).toBe(true);
  });
});
