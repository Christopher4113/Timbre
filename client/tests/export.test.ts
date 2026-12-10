import { describe, expect, it } from "vitest";
import { renderSkillMd } from "@/lib/export/skill-md";
import { renderCustomInstructions } from "@/lib/export/custom-instructions";
import { handProfile } from "./fixtures";

describe("renderSkillMd", () => {
  it("matches snapshot", () => expect(renderSkillMd(handProfile, "Sam")).toMatchSnapshot());
  it("has no em dashes", () => expect(renderSkillMd(handProfile, "Sam")).not.toContain("—"));

  it("keeps the old name and description for the default voice", () => {
    expect(renderSkillMd(handProfile, "Sam", { name: "My voice", starter: "blank" })).toBe(renderSkillMd(handProfile, "Sam"));
  });

  it("names and describes other voices from their starter", () => {
    const out = renderSkillMd(handProfile, "Sam", { name: "Work Slack", starter: "workplace" });
    expect(out).toContain("name: work-slack-voice\n");
    expect(out).toContain("description: Write in Sam's Work Slack voice. Use for messages to coworkers");
    expect(out).toContain("# How Sam writes: Work Slack");
  });
});

describe("skillName", () => {
  it("slugs, adds a voice suffix once, falls back for empty names", async () => {
    const { skillName } = await import("@/lib/export/skill-md");
    expect(skillName({ name: "Family & Close", starter: "family" })).toBe("family-close-voice");
    expect(skillName({ name: "Work voice", starter: "workplace" })).toBe("work-voice");
    expect(skillName({ name: "🙂", starter: "blank" })).toBe("personal-voice");
  });
});

describe("renderCustomInstructions", () => {
  it("matches snapshot", () => expect(renderCustomInstructions(handProfile)).toMatchSnapshot());

  it("drops low-confidence rules and puts approved/edited first", () => {
    const out = renderCustomInstructions(handProfile);
    expect(out).not.toContain("self-deprecating");
    expect(out.indexOf("Lead with the reason")).toBeLessThan(out.indexOf("under five sentences"));
  });

  it("trims examples then rules to fit the limit", () => {
    const out = renderCustomInstructions(handProfile, 400);
    expect(out.length).toBeLessThanOrEqual(400);
    expect(out).not.toContain("Examples of my writing");
  });
});
