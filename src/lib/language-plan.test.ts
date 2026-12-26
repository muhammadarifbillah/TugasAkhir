import { describe, expect, it } from "vitest";
import { ownStack, readLanguagePlan, securityRequirementsOf, userPlan } from "./language-plan";
import { defaultNeeds, type ProjectNeeds } from "./project-needs";
import { getProjectStack } from "./project-stats";

const needs = (stack: ProjectNeeds["stack"]) => ({ ...defaultNeeds("company", []), stack });

describe("ownStack", () => {
  it("is what the user filled in for their own stack, and null when that is nothing", () => {
    expect(ownStack(needs({ mode: "custom", language: "PHP", framework: "Laravel", hosting: "" }))).toEqual({ language: "PHP", framework: "Laravel" });
    expect(ownStack(needs({ mode: "custom" }))).toBeNull();
    expect(ownStack(needs({ mode: "ai" }))).toBeNull();
    expect(ownStack(null)).toBeNull();
  });
});

describe("readLanguagePlan", () => {
  it("returns a plan as it was stored", () => {
    const mine = userPlan({ framework: "Laravel" });
    expect(mine).toEqual({ recommendedStack: { framework: "Laravel" }, securityRequirements: [], decidedByUser: true });
    expect(readLanguagePlan(mine)).toEqual(mine);
    const ai = { recommendedStack: { languages: ["Go"] }, securityRequirements: ["Hash"], decidedByUser: false };
    expect(readLanguagePlan(ai)).toEqual(ai);
    expect(readLanguagePlan({ recommendedStack: { languages: ["Go"] } })).toEqual({ ...ai, securityRequirements: [] });
  });

  it("recognises the user's stack that was stored without its plan", () => {
    expect(readLanguagePlan({ language: "PHP", framework: "Laravel" })).toEqual(userPlan({ language: "PHP", framework: "Laravel" }));
    // An accepted AI requirement may have been added to it since.
    expect(readLanguagePlan({ framework: "Laravel", securityRequirements: ["Hash"] })).toEqual({ ...userPlan({ framework: "Laravel" }), securityRequirements: ["Hash"] });
  });

  it("takes a plan without a stack for none", () => {
    for (const raw of [null, undefined, "x", [], {}, { recommendedStack: {}, securityRequirements: [], decidedByUser: true }, { recommendedStack: null }]) expect(readLanguagePlan(raw)).toBeNull();
  });
});

describe("securityRequirementsOf", () => {
  const plan = { recommendedStack: { framework: "x" }, securityRequirements: ["From the plan"], decidedByUser: false };

  it("takes the list of the analysis for a project made from a brief, also when it is empty", () => {
    expect(securityRequirementsOf({ source: "brief", securityRequirements: ["Now"] }, plan)).toEqual(["Now"]);
    expect(securityRequirementsOf({ source: "brief", securityRequirements: ["Now"] }, userPlan({ framework: "x" }))).toEqual(["Now"]);
    expect(securityRequirementsOf({ source: "brief" }, plan)).toEqual([]);
  });

  it("takes the plan's list for an older project, and the analysis where the plan has none", () => {
    expect(securityRequirementsOf({ securityRequirements: ["Old"] }, plan)).toEqual(["From the plan"]);
    expect(securityRequirementsOf({ securityRequirements: ["Old"] }, { ...plan, securityRequirements: [] })).toEqual(["Old"]);
    expect(securityRequirementsOf({ securityRequirements: ["Old"] }, null)).toEqual(["Old"]);
    expect(securityRequirementsOf(null, null)).toEqual([]);
  });
});

describe("getProjectStack", () => {
  it("names the user's own stack, also one stored without its plan", () => {
    const stack = { language: "PHP", framework: "Laravel", database: "MySQL" };
    for (const languagePlan of [{ ...userPlan(stack) }, stack]) expect(getProjectStack({ globalSpec: null, languagePlan: languagePlan as never })).toBe("PHP + Laravel");
    expect(getProjectStack({ globalSpec: null, languagePlan: { ...userPlan({ database: "MySQL" }) } as never })).toBe("TBD");
  });
});
