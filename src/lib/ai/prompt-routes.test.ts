/**
 * Every AI call that is given a project, made through its real route with only the model and the database replaced. The
 * project has other stacks stored wherever a stack can be stored: none of them may reach a stage after Stage 1.
 */
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as BUILD } from "@/app/api/chat/build/route";
import { POST as PLAN } from "@/app/api/chat/plan/route";
import { POST as CHAT } from "@/app/api/chat/route";
import { POST as DESIGN_GENERATE } from "@/app/api/projects/[id]/design/generate/route";
import { POST as DESIGN_PLAN } from "@/app/api/projects/[id]/design/plan/route";
import { POST as FIX } from "@/app/api/projects/[id]/fix/route";
import { POST as PROCESSES } from "@/app/api/projects/[id]/processes/route";
import idDict from "@/dictionaries/id.json";
import { storedDraft } from "@/lib/brief-view";
import type { Dictionary } from "@/lib/i18n";
import { defaultNeeds } from "@/lib/project-needs";

const world = vi.hoisted(() => ({ project: {} as Record<string, unknown>, stage: "design", generate: vi.fn() }));
vi.mock("ai", () => ({ generateText: world.generate }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimited: () => false, rateLimitedAny: () => false }));
vi.mock("@/lib/audit", () => ({ requestIp: () => null, writeAudit: async () => {} }));
vi.mock("@/lib/ai/usage", () => ({ recordAiUsage: async () => {} }));
vi.mock("@/lib/ai/resolve-model", () => ({ resolveUserModel: async () => ({ model: "m", temperature: 0, maxTokens: 1000 }) }));
vi.mock("@/lib/stage-guard", () => ({
  loadStageGuard: async () => ({}), loadStageGuardByCode: async () => ({}), stageWriteError: () => null, writeErrorUnderLock: async () => null, StageLockedError: class extends Error {},
}));
vi.mock("@/lib/ai/result", async (original) => ({
  ...(await original<typeof import("@/lib/ai/result")>()),
  persistStageResult: async () => ({ recommendations: [], securityScore: null, snapshotSaved: false }),
}));
vi.mock("@/lib/prisma", () => {
  const project = async () => structuredClone(world.project);
  const stage = async () => ({ id: "ps1", projectId: "p1", status: "active", startedAt: null, stage: { code: world.stage, orderIndex: 1 }, project: await project(), recommendations: [] });
  const target = { id: "t1", title: "Open redirect", description: "d", content: "c", text: "t", reqId: "REQ-1", filePath: "a.js", links: [] };
  const table = (own: object = {}) => ({ findMany: async () => [], findFirst: async () => target, findUnique: async () => target, count: async () => 0, create: async () => target, update: async () => target, ...own });
  const db: Record<string, unknown> = {
    project: table({ findUnique: project, findUniqueOrThrow: project }), projectStage: table({ findUnique: stage, findFirst: stage, findMany: async () => [await stage()] }),
    chat: table(), message: table({ findFirst: async () => ({ id: "m", content: "", promptMeta: null }) }), aiRecommendation: table(), securityFinding: table(), securityRequirement: table(), deliverable: table(),
    $queryRaw: async () => [{ id: "p1", userId: "u1" }],
    $transaction: async (run: unknown) => (typeof run === "function" ? run(db) : Promise.all(run as Promise<unknown>[])),
  };
  return { prisma: db };
});

const needs = { ...defaultNeeds("ecommerce", ["cart"]), stack: { mode: "custom" as const, language: "PHP", framework: "Laravel" } };
const choices = { template: "e-commerce", features: ["cart"], targets: ["web"], needs };
const gin = { recommendedStack: { language: "Go", framework: "Gin" }, securityRequirements: [], decidedByUser: false };
const project = (languagePlan: object | null, recommendedStack: object) => ({
  ...choices, id: "p1", userId: "u1", name: "Toko", description: "Roti", status: "in_progress", outputLanguage: "id", uiPreferences: "Hangat", theme: null, designPrefs: null, uxPrefs: null, security: null, idea: null, languagePlan,
  scopeRequirements: storedDraft(choices, idDict as unknown as Dictionary),
  globalSpec: {
    codeArtifacts: { "a.js": "1" },
    analysis: {
      source: "brief", briefUsed: true, reviewed: true, briefItems: ["summary"], summary: "Toko.", roles: ["guest"], recommendedStack, securityRequirements: ["Hash"], dataClassification: ["Akun"],
      proposal: { id: "p", createdAt: "", items: [{ id: "s", step: "stack", target: "stack", value: { framework: "Django" } }] },
    },
  },
});

type Handler = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
const turn = { projectId: "p1", projectStageId: "ps1", prompt: "Lanjut" };
const plan = { type: "plan", summary: "s", actions: [{ step: 1, description: "d", files: [], impact: "i" }], warnings: [], estimatedSubSteps: [] };
/** Each route that gives a project to the model: the bodies that lead to its different prompts, and whether they name the stack. */
const ROUTES: Record<string, { file: string; run: Handler; bodies: object[]; stages?: string[]; names?: boolean }> = {
  chat: { file: "lib/ai/engine.ts", run: CHAT as Handler, bodies: [turn], stages: ["design", "development"], names: true },
  "chat/plan": { file: "lib/ai/engine.ts", run: PLAN as Handler, bodies: [turn], stages: ["design", "development"], names: true },
  "chat/build": { file: "lib/ai/engine.ts", run: BUILD as Handler, bodies: [{ ...turn, approvedPlan: plan }], stages: ["design", "development"], names: true },
  "chat, code only": { file: "lib/ai/engine.ts", run: CHAT as Handler, bodies: [turn], stages: ["testing", "handover"] },
  "design/plan": { file: "app/api/projects/[id]/design/plan/route.ts", run: DESIGN_PLAN, bodies: [{}], names: true },
  "design/generate": { file: "app/api/projects/[id]/design/generate/route.ts", run: DESIGN_GENERATE, bodies: [{ prompt: "Login" }, { prompt: "Semua", multi: true }, { prompt: "Semua", multi: true, role: "Guest" }] },
  processes: { file: "app/api/projects/[id]/processes/route.ts", run: PROCESSES, bodies: [{}] },
  fix: { file: "app/api/projects/[id]/fix/route.ts", run: FIX, bodies: ["finding", "requirement", "recommendation"].map((kind) => ({ projectStageId: "ps1", kind, targetId: "t1" })) },
};
/** Tests a key and knows no project. */
const KEY_TEST = "app/api/keys/test/route.ts";
/** Whether a file takes anything but types from "ai", under whatever name. */
function callsModel(source: string): boolean {
  if (/\b(?:import|require)\(\s*["']ai["']/.test(source)) return true;
  return [...source.matchAll(/\b(?:import|export)\s+([^;"']*?)\s*\bfrom\s*["']ai["']/g)].some(
    ([, names]) => !/^type\s/.test(names) && names.replace(/[{}]/g, "").split(",").some((name) => name.trim() && !/^type\s/.test(name.trim())),
  );
}

beforeEach(() => {
  world.generate.mockReset();
  // No usable answer first, so that the second try and the missing recommendations are asked for as well.
  world.generate.mockResolvedValueOnce({ text: "Baik.", usage: {}, finishReason: "stop" });
  world.generate.mockResolvedValue({ text: '{"summary":"s","architecture":["a"]}', usage: {}, finishReason: "stop" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("what the model is told about the stack", () => {
  it("is tested here for every place that calls it", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .map((entry) => entry.replaceAll("\\", "/"))
      .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test.") && !file.startsWith("generated/") && callsModel(readFileSync(`src/${file}`, "utf8")));
    expect(new Set(files)).toEqual(new Set([KEY_TEST, ...Object.values(ROUTES).map(({ file }) => file)]));
  });

  it.each([
    ['import { generateText as ask } from "ai";', true],
    ['import {\n  type LanguageModel,\n  streamText,\n} from "ai";', true],
    ["import * as ai from 'ai'", true],
    ['export { generateText } from "ai";', true],
    ['const { generateText } = await import("ai");', true],
    ['import type { LanguageModel } from "ai";', false],
    ['import { type LanguageModel, type Tool } from "ai";', false],
    ['import { generateText } from "@/lib/ai/engine";', false],
  ])("sees whether a file can call it: %s", (source, calls) => expect(callsModel(source)).toBe(calls));

  const stored = { "another one in Stage 1": project(gin, { language: "PHP", framework: "Laravel" }), "no plan": project(null, gin.recommendedStack) };
  const cases = Object.entries(ROUTES).flatMap(([name, route]) => (route.stages ?? ["design"]).flatMap((stage) => Object.keys(stored).map((kind) => [name, stage, kind as keyof typeof stored] as const)));
  it.each(cases)("%s in %s, with %s", async (name, stage, kind) => {
    const { run, bodies, names, file } = ROUTES[name];
    Object.assign(world, { project: stored[kind], stage });
    for (const body of bodies) {
      const before = world.generate.mock.calls.length;
      await run(new Request("http://test", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "p1" }) });
      expect(world.generate.mock.calls.length, JSON.stringify(body)).toBeGreaterThan(before);
    }
    // The turn, its second try and the missing recommendations.
    if (file.includes("engine") && name !== "chat/plan") expect(world.generate).toHaveBeenCalledTimes(3);
    for (const [asked] of world.generate.mock.calls) {
      const sent = JSON.stringify(asked);
      for (const wrong of ["Laravel", "PHP", "Django", "let the AI choose"]) expect(sent).not.toContain(wrong);
      if (names) expect(sent).toContain("Gin");
    }
  });
});
