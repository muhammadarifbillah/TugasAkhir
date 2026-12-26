import { describe, expect, it } from "vitest";
import { briefChanges, briefIsUsed, isBriefFirst } from "./stage-one";

describe("which Stage 1 a project has", () => {
  it("counts a brief-based project from before the button as used", () => {
    expect(briefIsUsed({ source: "brief" })).toBe(true);
    expect(briefIsUsed({ source: "brief", briefUsed: true })).toBe(true);
    expect(briefIsUsed({ source: "brief", briefUsed: false })).toBe(false);
    for (const analysis of [{}, null, undefined, { briefUsed: true }]) {
      expect(briefIsUsed(analysis)).toBe(false);
      expect(isBriefFirst(analysis)).toBe(false);
    }
    expect(isBriefFirst({ source: "brief", briefUsed: false })).toBe(true);
  });
});

describe("briefChanges", () => {
  const before = {
    summary: "Shop — old",
    roles: ["guest", "admin"],
    recommendedStack: { language: "PHP", framework: "Laravel" },
    securityRequirements: ["A", "B"],
    dataClassification: ["account: account data"],
    requirementItems: [{ id: "REQ-SEC-001", text: "A" }],
    reviewed: true,
  };

  it("finds nothing when only the order, or what is not shown, differs", () => {
    expect(briefChanges(before, structuredClone(before))).toEqual([]);
    expect(
      briefChanges(before, {
        ...before,
        roles: ["admin", "guest"],
        securityRequirements: ["B", "A"],
        recommendedStack: { framework: "Laravel", language: "PHP", database: "" },
        requirementItems: [],
        reviewed: false,
      }),
    ).toEqual([]);
    expect(briefChanges({}, { roles: [], securityRequirements: [] })).toEqual([]);
    expect(briefChanges({ recommendedStack: { languages: ["Go", "SQL"] } }, { recommendedStack: { languages: ["SQL", "Go"] } })).toEqual([]);
  });

  it("lists what was added and removed per sub-step", () => {
    const after = {
      ...before,
      summary: "Shop — new",
      roles: ["guest", "seller"],
      recommendedStack: { language: "PHP", framework: "Symfony" },
      securityRequirements: ["B", "C"],
      dataClassification: undefined,
    };
    expect(briefChanges(before, after)).toEqual([
      { step: "scope", added: ["Shop — new", "seller"], removed: ["Shop — old", "admin"] },
      { step: "stack", added: ["framework: Symfony"], removed: ["framework: Laravel"] },
      { step: "security", added: ["C"], removed: ["A"] },
      { step: "data", added: [], removed: ["account: account data"] },
    ]);
  });
});
