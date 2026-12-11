import { describe, expect, it } from "vitest";
import { findVoice, renderForAgent } from "@/lib/mcp/render";
import { handProfile } from "./fixtures";

const voices = [
  { id: "1", name: "My voice", starter: "blank" },
  { id: "2", name: "Work Slack", starter: "workplace" },
  { id: "3", name: "Mom", starter: "family" },
];

describe("findVoice", () => {
  it("matches names case-insensitively, then partial names, then starters", () => {
    expect(findVoice(voices, "work slack")?.id).toBe("2");
    expect(findVoice(voices, "slack")?.id).toBe("2");
    expect(findVoice(voices, "Family")?.id).toBe("3");
    expect(findVoice(voices, "workplace")?.id).toBe("2");
    expect(findVoice(voices, "pirate")).toBeNull();
  });

  it("needs a name unless there's only one voice", () => {
    expect(findVoice(voices, undefined)).toBeNull();
    expect(findVoice([voices[1]], undefined)?.id).toBe("2");
  });
});

describe("renderForAgent", () => {
  it("includes rule ids, when to use it, and no SKILL.md frontmatter", () => {
    const out = renderForAgent(handProfile, "Sam", { name: "Work Slack", starter: "workplace" });
    expect(out).toMatch(/^# Sam's voice: Work Slack\nUse for messages to coworkers/);
    expect(out).toContain(`[${handProfile.rules[0].id}] ${handProfile.rules[0].rule}`);
    expect(out).not.toContain("---");
  });
});

describe("renderForAgent examples", () => {
  it("marks examples as style only, so their facts aren't reused", () => {
    const out = renderForAgent(handProfile, "Sam", { name: "My voice", starter: "blank" });
    expect(out).toContain("## Examples of their writing (style only)");
    expect(out).toMatch(/Never reuse what these say/);
    expect(out).toMatch(/Take every fact from the request/);
  });
});
