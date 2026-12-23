import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stackPlanToWrite } from "./ai/recommend-stack";

const read = (p: string) => readFileSync(p, "utf8");
const LOCK = /FOR UPDATE/;

describe("round 3 (1): the background stack recommendation never overwrites a stack chosen meanwhile", () => {
  const result = { recommendedStack: { languages: ["Node.js"] }, securityRequirements: ["Hash passwords"] };

  it("writes only while no plan exists yet", () => {
    expect(stackPlanToWrite(null, result)).toEqual({
      recommendedStack: result.recommendedStack,
      securityRequirements: result.securityRequirements,
      decidedByUser: false,
    });
    expect(stackPlanToWrite({ recommendedStack: { languages: ["Go"] }, decidedByUser: true }, result)).toBeNull();
    // A plan written meanwhile by the analysis turn is newer, so it stays too.
    expect(stackPlanToWrite({ recommendedStack: { languages: ["PHP"] }, decidedByUser: false }, result)).toBeNull();
    expect(stackPlanToWrite(null, { securityRequirements: [] })).toBeNull();
  });

  it("decides and writes after the AI call, under the project row lock, on a fresh read, only languagePlan", () => {
    const src = read("src/lib/ai/recommend-stack.ts");
    const ai = src.indexOf("await generateText(");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    expect(tx).toBeGreaterThan(ai);
    expect(src.slice(tx)).toMatch(LOCK);
    expect(src).toContain("stackPlanToWrite(fresh?.languagePlan ?? null, result)");
    expect(src).toMatch(/tx\.project\.update\(\{\s*where: \{ id: projectId \},\s*data: \{ languagePlan: plan as unknown as Prisma\.InputJsonValue \},/);
  });
});

describe("round 3 (2): processes write under the row lock", () => {
  it("locks before the fresh read inside the existing transaction", () => {
    const src = read("src/app/api/projects/[id]/processes/route.ts");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    const lock = src.search(LOCK);
    expect(lock).toBeGreaterThan(tx);
    expect(lock).toBeLessThan(src.indexOf("tx.project.findUniqueOrThrow"));
  });
});

describe("round 3 (b): reopen locks the project row first and merges into a fresh read", () => {
  it("one interactive transaction: lock, re-read, plan, marker from the fresh spec, then the stage updates", () => {
    const src = read("src/app/api/stages/reopen/route.ts");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    const lock = src.search(LOCK);
    expect(tx).toBeGreaterThan(-1);
    expect(lock).toBeGreaterThan(tx);
    expect(lock).toBeLessThan(src.indexOf("tx.projectStage.update("));
    expect(src).toContain("reopenMarker(fresh.globalSpec,");
    expect(src).not.toContain("projectStage.project.globalSpec");
  });
});

describe("round 4 (3): applying fixes merges codeArtifacts into a fresh read under the row lock", () => {
  for (const route of ["src/app/api/artifacts/apply/route.ts", "src/app/api/projects/[id]/recommendations/apply/route.ts"]) {
    it(route, () => {
      const src = read(route);
      const tx = src.indexOf("prisma.$transaction(async (tx) =>");
      const lock = src.search(LOCK);
      expect(tx).toBeGreaterThan(-1);
      expect(lock).toBeGreaterThan(tx);
      const freshRead = src.indexOf("tx.project.findUniqueOrThrow");
      expect(freshRead).toBeGreaterThan(lock);
      expect(src).toContain("globalSpec: { ...freshSpec, codeArtifacts: merged }");
      expect(src).not.toContain("projectStage.project.globalSpec");
    });
  }
});

describe("round 3 (c): the scan's requirement-link updates join its transaction", () => {
  it("uses tx for the links, inside the locked transaction", () => {
    const src = read("src/app/api/projects/[id]/scan/route.ts");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    expect(src.indexOf("tx.requirementLink.updateMany")).toBeGreaterThan(tx);
    expect(src).not.toContain("prisma.requirementLink.updateMany");
    expect(src).not.toContain("prisma.securityRequirement.findMany");
  });
});
