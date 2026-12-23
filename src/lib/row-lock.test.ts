import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stackPlanToWrite } from "./ai/recommend-stack";
import { lockedAfterWait, StageLockedError } from "./stage-guard";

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

describe("final wave A2: a stage or project completed while a turn or an apply waited is not written", () => {
  it("lockedAfterWait answers STAGE_LOCKED for a completed stage or project, null otherwise", () => {
    expect(lockedAfterWait("testing", "active", "in_progress")).toBeNull();
    expect(lockedAfterWait("testing", "completed", "in_progress")).toMatchObject({
      status: 409,
      body: { error: "STAGE_LOCKED", stage: "testing" },
    });
    expect(lockedAfterWait("handover", "active", "completed")?.body.error).toBe("STAGE_LOCKED");
    const err = new StageLockedError(lockedAfterWait("design", "completed", "in_progress")!);
    expect(err.body).toMatchObject({ error: "STAGE_LOCKED", stage: "design" });
    expect(err.status).toBe(409);
  });

  it("fix round 1 (5): the re-check under the lock is the transaction-aware stage guard plus the project status", () => {
    const src = read("src/lib/stage-guard.ts");
    const fn = src.slice(src.indexOf("export async function writeErrorUnderLock"));
    expect(fn).toContain("stageWriteError(await loadStageGuard(projectStageId, userId, tx))");
    expect(fn).toContain("lockedAfterWait(");
  });

  it("persistStageResult runs the guard after the lock and throws before any write; its db is injectable", () => {
    const src = read("src/lib/ai/result.ts");
    const fn = src.slice(src.indexOf("export async function persistStageResult"));
    const lock = fn.search(LOCK);
    const check = fn.indexOf("writeErrorUnderLock(projectStage.id, input.userId, tx)");
    expect(check).toBeGreaterThan(lock);
    expect(fn.indexOf("throw new StageLockedError")).toBeGreaterThan(check);
    expect(fn.indexOf("throw new StageLockedError")).toBeLessThan(fn.indexOf("tx.websiteSnapshot.create"));
    expect(fn).toContain("db: PrismaClient = prisma");
    expect(fn).toContain("return db.$transaction(");
  });

  for (const route of ["src/app/api/artifacts/apply/route.ts", "src/app/api/projects/[id]/recommendations/apply/route.ts"]) {
    it(`${route} checks under the lock and answers the guard's error without writing`, () => {
      const src = read(route);
      const lock = src.search(LOCK);
      const check = src.indexOf("writeErrorUnderLock(projectStage.id, session.user.id, tx)");
      expect(check).toBeGreaterThan(lock);
      expect(check).toBeLessThan(src.indexOf("tx.websiteSnapshot.create"));
      expect(src).toContain("NextResponse.json(outcome.locked.body, { status: outcome.locked.status })");
    });
  }

  for (const route of ["src/app/api/chat/route.ts", "src/app/api/chat/build/route.ts", "src/app/api/chat/reparse/route.ts"]) {
    it(`${route} turns StageLockedError into the guard's answer (the reply is already saved as chat text)`, () => {
      expect(read(route)).toContain("if (err instanceof StageLockedError) return NextResponse.json(err.body, { status: err.status });");
    });
  }

  it("fix round 1 (6): a refused turn adds the 'not saved' note to the saved reply, then rethrows", () => {
    const src = read("src/lib/ai/engine.ts");
    for (const name of ["export async function runStageTurn", "export async function runBuildTurn"]) {
      const fn = src.slice(src.indexOf(name));
      const persist = fn.indexOf("persistStageResult(");
      expect(fn.indexOf(".catch(noteRefusal(chat.id, project.outputLanguage))")).toBeGreaterThan(persist);
    }
    expect(src).toContain("notSavedNote(outputLanguage, err.body.reason)");
  });

  it("the chat turns save the reply with its usage before persisting", () => {
    const src = read("src/lib/ai/engine.ts");
    for (const name of ["export async function runStageTurn", "export async function runBuildTurn"]) {
      const fn = src.slice(src.indexOf(name));
      expect(fn.indexOf("usage: usage ? { prompt: usage.inputTokens")).toBeLessThan(fn.indexOf("persistStageResult("));
    }
  });
});
