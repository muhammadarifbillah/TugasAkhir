import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint } from "./project-stats";
import { blockReason, blockingStageOf, scanGuard, stageWriteError, type StageGuard } from "./stage-guard";
import { stageErrorText } from "./stage-locked";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";

const guard = (over: Partial<StageGuard>): StageGuard => ({
  projectStageId: "x",
  stageCode: "design",
  blockingStage: null,
  completed: false,
  ...over,
});

describe("stageWriteError", () => {
  it("maps a missing guard to 404 NOT_FOUND", () => {
    const err = stageWriteError(null);
    expect(err?.status).toBe(404);
    expect(err?.body.error).toBe("NOT_FOUND");
  });

  it("locks a completed stage", () => {
    const err = stageWriteError(guard({ completed: true }));
    expect(err?.status).toBe(409);
    expect(err?.body.error).toBe("STAGE_LOCKED");
    expect(err?.body.stage).toBe("design");
  });

  it("blocks a stage whose predecessor is unfinished", () => {
    const err = stageWriteError(guard({ blockingStage: "analysis" }));
    expect(err?.status).toBe(409);
    expect(err?.body.error).toBe("STAGE_BLOCKED");
    expect(err?.body.stage).toBe("analysis");
  });

  it("allows an open, unblocked stage", () => {
    expect(stageWriteError(guard({}))).toBeNull();
  });
});

describe("round 1: completing a stage uses the same guard (CRITICAL 1)", () => {
  const code = { "package.json": "{}", "src/server.js": "app.listen()" };
  const spec = (scanned: Record<string, string>, current: Record<string, string>) => ({
    codeArtifacts: current,
    testing: {
      findings: [],
      fixedArtifacts: {},
      scanScore: 76,
      scan: { scannedAt: "2026-12-23T00:00:00.000Z", counts: { high: 0 }, codeFingerprint: artifactsFingerprint(scanned) },
    },
  });
  const done = (code: string, orderIndex: number) => ({ code, orderIndex, status: "completed", recommendationCount: 3 });
  // Analysis..development are satisfied by "completed" only here: their own gaps are not what this test is about.
  const siblings = [done("testing", 3), { code: "handover", orderIndex: 4, status: "active", recommendationCount: 3 }];

  it("Testing completed with a clean scan, then code saved in Handover: finishing is blocked by Testing, reason STALE_SCAN", () => {
    expect(blockingStageOf(siblings, 4, spec(code, code), 1)).toBeNull();
    const edited = spec(code, { ...code, ".env": "PORT=3000" });
    expect(blockingStageOf(siblings, 4, edited, 1)).toBe("testing");
    expect(blockReason("testing", edited)).toBe("STALE_SCAN");
    expect(blockReason("testing", spec(code, code))).toBeUndefined();
    const err = stageWriteError(guard({ stageCode: "handover", blockingStage: "testing", reason: "STALE_SCAN" }));
    expect(err?.status).toBe(409);
    expect(err?.body).toMatchObject({ error: "STAGE_BLOCKED", stage: "testing", reason: "STALE_SCAN" });
  });

  it("the complete route refuses through the guard before anything is written or auto-saved", () => {
    const src = readFileSync("src/app/api/stages/complete/route.ts", "utf8");
    const guardAt = src.indexOf("stageWriteError(await loadStageGuard(fresh.id, userId, tx))");
    expect(guardAt).toBeGreaterThan(-1);
    expect(guardAt).toBeLessThan(src.indexOf("tx.projectStage.update("));
    expect(guardAt).toBeLessThan(src.indexOf("after(() =>"));
    expect(src).not.toContain('siblings.some((s) => s.status !== "completed")');
  });

  it("round 2: guard and update run in one transaction behind the project row lock; the reopen marker uses the fresh read", () => {
    const src = readFileSync("src/app/api/stages/complete/route.ts", "utf8");
    const tx = src.indexOf("prisma.$transaction(async (tx) =>");
    const lock = src.indexOf('FOR UPDATE');
    expect(tx).toBeGreaterThan(-1);
    expect(lock).toBeGreaterThan(tx);
    expect(lock).toBeLessThan(src.indexOf("stageWriteError(await loadStageGuard(fresh.id, userId, tx))"));
    expect(src).toContain("reopenPendingAfterComplete(fresh.project.globalSpec,");
    expect(src).not.toContain("projectStage.project.globalSpec");
  });

  it("the studio shows the server's localized message for a refused complete, and a stale scan says to scan again", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    const complete = ws.slice(ws.indexOf("async function completeStage"), ws.indexOf("async function reopenStage"));
    expect(complete).toContain("completeErrorText(data, dict,");
    expect(complete).not.toMatch(/data\??\.(?:message|error)\b/);
    expect(ws).toContain("staleScan: w.scanStaleBlocked");
    expect(stageErrorText({ error: "STAGE_BLOCKED", stage: "testing", reason: "STALE_SCAN" }, "handover", false, {
      readOnly: "r", projectLocked: "p", otherReadOnly: "o", blocked: "b {stage}", staleScan: "pindai lagi", stageNames: {},
    })).toBe("pindai lagi");
  });
});

describe("round 1: a completed Testing stage can be rescanned (IMPORTANT 2)", () => {
  it("scanGuard lets the scan run on a completed (even finished) Testing stage, but not past a blocked predecessor", () => {
    expect(stageWriteError(scanGuard(guard({ stageCode: "testing", completed: true })))).toBeNull();
    expect(stageWriteError(scanGuard(guard({ stageCode: "testing", blockingStage: "development" })))?.body.error).toBe("STAGE_BLOCKED");
    expect(stageWriteError(scanGuard(null))?.status).toBe(404);
    expect(readFileSync("src/app/api/projects/[id]/scan/route.ts", "utf8")).toContain(
      'stageWriteError(scanGuard(await loadStageGuardByCode(id, "testing", session.user.id)))',
    );
  });

  it("the stale notice also shows on a finished project; new highs on a completed Testing stage point to reopening it", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(ws).toContain('const staleTesting = stage.code === "testing" && scoreInfo.stale && completionGaps.includes("score");');
    expect(ws).toContain("{staleTesting && (");
    expect(ws).toContain("w.testingReopenToFix");
  });

  it("FW-B4: a finished project whose rescan found problems offers to reopen Testing", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(ws).toMatch(/const testingProblems =\s*!projectCompleted && stage\.code === "testing" && storedStatus === "completed" && !scoreInfo\.stale && completionGaps\.length > 0;/);
    // Fix round 1: a finished project follows finishedAction (the reopen route's rule).
    expect(ws).toMatch(/stage\.code === "testing"\s*\?\s*w\.testingFinishedProblems/);
    expect(id.workspace.testingFinishedProblems).toBe(
      "Pindai terbaru menemukan masalah. Buka lagi Tahap Pengujian untuk memperbaikinya; proyek kembali berstatus berjalan.",
    );
    expect(en.workspace.testingFinishedProblems).toBe(
      "The newest scan found problems. Reopen the Testing stage to fix them; the project becomes in progress again.",
    );
  });
});

describe("round 2: the auto-save retry pushes only code that passed its checks (MINOR 5)", () => {
  it("a retried Testing save is blocked once code changed after the scan", () => {
    const code = { "package.json": "{}" };
    const stale = {
      codeArtifacts: { ...code, ".env": "X=1" },
      testing: { findings: [], fixedArtifacts: {}, scanScore: 80, scan: { counts: { high: 0 }, codeFingerprint: artifactsFingerprint(code) } },
    };
    const rows = [{ code: "testing", orderIndex: 3, status: "completed", recommendationCount: 3 }];
    // "through testing" = every stage up to and including the retried one.
    expect(blockingStageOf(rows, 3 + 1, stale, 0)).toBe("testing");
    expect(blockReason("testing", stale)).toBe("STALE_SCAN");
  });

  it("the sync retry route refuses with STAGE_BLOCKED before pushing, and the status box localizes it", () => {
    const src = readFileSync("src/app/api/projects/[id]/github/sync/route.ts", "utf8");
    const check = src.indexOf("await loadBlockingThrough(ctx.id, stage.orderIndex)");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(src.indexOf("runStageSync(ctx.id"));
    expect(src).toContain('error: "STAGE_BLOCKED"');
    const box = readFileSync("src/components/studio/github-sync-status.tsx", "utf8");
    expect(box).toContain('data?.reason === "STALE_SCAN"');
    expect(box).toContain("dict.workspace.scanStaleBlocked");
  });

  it("round 3 (d): a refused retry outside the stale case has its own retry wording", () => {
    const box = readFileSync("src/components/studio/github-sync-status.tsx", "utf8");
    expect(box).toContain("stageBlockedText(d.syncRetryBlocked, dict.stages, d.syncRetryBlockedUnknown)(data.stage)");
    expect(box).not.toContain("dict.workspace.stageBlocked,");
    expect(id.deliverables.syncRetryBlocked).toContain("{stage}");
    expect(id.deliverables.syncRetryBlocked).not.toMatch(/sebelum mengubah tahap ini/);
    expect(id.deliverables.syncRetryBlocked).toContain("tidak lagi selesai");
    expect(id.deliverables.syncRetryBlockedUnknown).toContain("tidak lagi selesai");
    expect(en.deliverables.syncRetryBlocked).toContain("{stage}");
    expect(id.deliverables.syncRetryBlockedUnknown).toBeTruthy();
    expect(en.deliverables.syncRetryBlockedUnknown).toBeTruthy();
  });
});

describe("route coverage", () => {
  const routes = [
    "src/app/api/chat/route.ts",
    "src/app/api/chat/plan/route.ts",
    "src/app/api/chat/build/route.ts",
    "src/app/api/chat/reparse/route.ts",
    "src/app/api/artifacts/apply/route.ts",
    "src/app/api/projects/[id]/fix/route.ts",
    "src/app/api/projects/[id]/recommendations/apply/route.ts",
    "src/app/api/projects/[id]/design/route.ts",
    "src/app/api/projects/[id]/design/plan/route.ts",
    "src/app/api/projects/[id]/design/generate/route.ts",
    "src/app/api/projects/[id]/artifacts/route.ts",
    "src/app/api/projects/[id]/snapshots/[snapshotId]/restore/route.ts",
    "src/app/api/projects/[id]/scan/route.ts",
  ];

  it.each(routes)("%s uses the guard", (file) => {
    expect(readFileSync(file, "utf8")).toContain("stageWriteError(");
  });

  it("design/plan guards both POST and PATCH", () => {
    const src = readFileSync("src/app/api/projects/[id]/design/plan/route.ts", "utf8");
    expect(src.match(/stageWriteError\(/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
