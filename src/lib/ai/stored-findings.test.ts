/** The findings of a new audit as they are stored, and what that means for completing Testing. Earlier ones stay as they are. */
import { expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { withScanResult } from "@/lib/scan-result";
import { completionGaps } from "@/lib/stages";
import { parseStageResult, persistStageResult } from "./result";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/stage-guard", () => ({ writeErrorUnderLock: async () => null, StageLockedError: class extends Error {} }));

type Finding = Record<string, unknown>;
type Spec = { testing: { findings: Finding[]; [key: string]: unknown } };

/** The project after this reply was stored in Testing. */
async function store(reply: object, earlier: Finding[] = []): Promise<Spec> {
  const project = { id: "p1", globalSpec: { testing: { findings: earlier, fixedArtifacts: {}, scanScore: 90 } } as unknown };
  const none = async () => [];
  const db: Record<string, unknown> = {
    projectStage: { findUnique: async () => ({ id: "ps1", projectId: "p1", stage: { code: "testing" } }), update: async () => null },
    project: { findUniqueOrThrow: async () => structuredClone(project), update: async ({ data }: { data: object }) => Object.assign(project, structuredClone(data)) },
    message: { findFirst: async () => null },
    securityRequirement: { findMany: none },
    aiRecommendation: { findMany: none },
    $queryRaw: async () => [{ id: "p1", userId: "u1" }],
    $transaction: async (run: (tx: unknown) => unknown) => run(db),
  };
  await persistStageResult({ projectStageId: "ps1", userId: "u1", result: parseStageResult(JSON.stringify(reply))! }, db as unknown as PrismaClient);
  return project.globalSpec as Spec;
}
const held = (spec: object) => completionGaps("testing", spec as Record<string, unknown>, { recommendationCount: 3 }).includes("remediation");
const audit = async (finding: Finding) => {
  const spec = await store({ findings: [finding] });
  return { stored: spec.testing.findings[0], held: held(spec) };
};

it.each([["High", "high"], [" critical ", "critical"], ["CRITICAL", "critical"]])("a new finding of severity %j holds the stage", async (severity, plain) => {
  expect(await audit({ severity, title: "T", file: "a.ts" })).toEqual({ stored: { severity: plain, title: "T", file: "a.ts" }, held: true });
});

it.each([{}, { file: null }, { file: "" }, { file: 12 }, { file: ["a.ts"] }, { file: { path: "a.ts" } }])("a new severe finding without a file holds the stage: %j", async (file) => {
  for (const severity of ["high", "critical", "High"]) {
    expect(await audit({ severity, title: "T", ...file })).toEqual({ stored: { severity: severity.toLowerCase(), title: "T", file: "" }, held: true });
  }
});

it("leaves everything else of a finding as the model gave it", async () => {
  expect(await audit({ severity: " Low", title: "T", category: "ux" })).toEqual({ stored: { severity: "low", title: "T", category: "ux" }, held: false });
  expect(await audit({ severity: " Urgent ", title: "T" })).toEqual({ stored: { severity: " Urgent ", title: "T" }, held: false });
  expect(await audit({ title: "T" })).toEqual({ stored: { title: "T" }, held: false });
});

it("does not touch the findings of an earlier audit", async () => {
  const earlier = [{ severity: "High", title: "A", file: "a.ts" }, { severity: "high", title: "B" }];
  const spec = await store({ summary: "Only an answer." }, earlier);
  expect(spec.testing.findings).toEqual(earlier);
  expect(held(spec)).toBe(false);
  const scanned = withScanResult(spec, {}, { score: 90, scannedAt: "2026-12-28T00:00:00.000Z", toolsRun: [], toolsSkipped: [], counts: {}, findingCount: 0, durationMs: 1 });
  expect((scanned as Spec).testing.findings).toEqual(earlier);
  // The next audit replaces them, which is the way to clear one that holds the stage.
  expect(held(await store({ findings: [] }, [{ severity: "high", title: "B", file: "" }]))).toBe(false);
});
