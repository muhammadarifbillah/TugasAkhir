import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/projects/[id]/route";
import { POST } from "@/app/api/projects/route";
import { defaultDesignPrefs } from "./design-prefs";
import { defaultNeeds } from "./project-needs";
import { STAGE_DEFINITIONS } from "./stages";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  findProject: vi.fn(),
  findStages: vi.fn(),
  persist: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/validate-csrf", () => ({ validateCsrfRequest: async () => null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimited: () => false }));
vi.mock("@/lib/audit", () => ({ requestIp: () => null, writeAudit: async () => {} }));
vi.mock("@/lib/ai/result", () => ({ persistStageResult: mocks.persist }));
vi.mock("@/lib/requirements", () => ({ syncProjectRequirements: async () => {} }));
vi.mock("@/lib/stage-guard", () => ({
  loadStageGuardByCode: async () => null,
  stageWriteError: () => null,
  writeErrorUnderLock: async () => null,
  StageLockedError: class extends Error {},
}));
vi.mock("@/lib/prisma", () => {
  const project = { create: mocks.create, update: mocks.update, findUnique: mocks.findProject };
  const prisma = { project, stage: { findMany: mocks.findStages }, $transaction: (fn: (tx: unknown) => unknown) => fn({ project }) };
  return { prisma };
});

const source = (path: string) => readFileSync(path, "utf8");
const analysis = source("src/app/api/projects/[id]/analysis/route.ts");
const proposal = source("src/app/api/projects/[id]/analysis/proposal/route.ts");
const catalog = source("src/app/api/projects/[id]/analysis/catalog/route.ts");
const projectPatch = source("src/app/api/projects/[id]/route.ts");

describe("Stage 1 analysis routes", () => {
  it("guards POST /analysis with CSRF, session, rate limit, ownership and stage guard", () => {
    for (const marker of [
      'validateCsrfRequest(request, "/api/projects/[id]/analysis")',
      "if (!session?.user?.id)",
      "rateLimited(`analysis:${userId}`, 5)",
      "project.userId !== userId",
      'loadStageGuardByCode(id, "analysis", userId)',
      "step: z.enum([\"scope\", \"stack\", \"security\", \"data\", \"recommendations\"]).optional()",
      "gapPrompt(project, coverage, parsed.data.step)",
      "runStageTurn({",
      "if (!parsed.data.step && result.recommendations.length > 0)",
      "StageLockedError",
      "classifyProviderError(err)",
      'writeAudit(userId, "UPDATE_PROJECT"',
      'basis: { has: "catalog" }',
      "isApplied: false",
      "links: { none: {} }",
    ]) {
      expect(analysis, marker).toContain(marker);
    }
  });

  it("validates proposal accept/ignore, keeps stale ids as 409 and records accepted requirements", () => {
    for (const marker of [
      'validateCsrfRequest(request, "/api/projects/[id]/analysis/proposal")',
      "rateLimited(`analysis-proposal:${userId}`, 30)",
      "proposalId: z.string().min(1)",
      "accept: z.array(z.string()).max(200).default([])",
      "PROPOSAL_STALE",
      "status: 409",
      "applyProposal(analysis, proposal, parsed.data.accept)",
      "tx.securityRequirement.upsert({",
      "decidedByUser: true",
      "analysisProposalIgnored",
      "export async function DELETE",
      "FOR UPDATE",
    ]) {
      expect(proposal, marker).toContain(marker);
    }
  });

  it("writes catalog fallback directly, dedupes titles and only fills an empty stack", () => {
    for (const marker of [
      'validateCsrfRequest(request, "/api/projects/[id]/analysis/catalog")',
      "rateLimited(`analysis-catalog:${userId}`, 20)",
      'kind: z.enum(["recommendations", "stack"])',
      "const hasStack = Boolean(analysis.recommendedStack) || Boolean(fresh.languagePlan)",
      "catalogRecommendations(fresh, dict)",
      "const titles = new Set(existing.map((r) => r.title.trim().toLowerCase()))",
      "if (titles.has(key)) continue",
      'if (!briefItems.includes("ai:stack")) briefItems.push("ai:stack")',
      "basis: rec.basis",
      "writeAudit(",
      "FOR UPDATE",
    ]) {
      expect(catalog, marker).toContain(marker);
    }
  });

  it("clears optional preference columns with DbNull instead of dropping the update", () => {
    expect(projectPatch).toContain('import { prefJson } from "@/lib/pref-json"');
    expect(projectPatch).toContain("data.needs = prefJson(prefs.needs)");
    expect(projectPatch).toContain("data.designPrefs = prefJson(prefs.designPrefs)");
    expect(projectPatch).toContain("data.uxPrefs = prefJson(prefs.uxPrefs)");
    expect(projectPatch).toContain("data.security = prefJson(prefs.security)");
    expect(projectPatch).toContain("data.idea = prefJson(prefs.idea)");
    expect(projectPatch).toContain("needs: body.needs !== undefined ? prefs.needs : project.needs");
    expect(projectPatch).toContain("designPrefs: body.designPrefs !== undefined ? prefs.designPrefs : project.designPrefs");
    expect(projectPatch).toContain('body.analysisReviewed === true');
    expect(projectPatch).toContain("reviewed: true");
    expect(projectPatch).toContain("analysisReviewed must be sent alone");
    expect(projectPatch).toContain("refreshSeedAnalysis(analysis, seed)");
    expect(projectPatch).toContain("syncProjectRequirements(tx, id, refresh.requirementTexts)");
    expect(projectPatch).toContain("data.languagePlan = refresh.stack === null ? Prisma.DbNull");
  });
});

describe("project routes carry the wizard choices", () => {
  const idea = { problem: "Hard to shop", audience: "Locals" };
  const stages = STAGE_DEFINITIONS.map((s, i) => ({ id: s.code, code: s.code, orderIndex: i }));
  const send = (method: string, body: unknown) => new Request("http://test/api/projects", { method, body: JSON.stringify(body) });

  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findStages.mockResolvedValue(stages);
    mocks.create.mockImplementation(async ({ data }) => ({ ...data, id: "p1", projectStages: [{ id: "ps1", stageId: "analysis" }] }));
    mocks.update.mockImplementation(async ({ data }) => data);
  });

  async function createWith(body: Record<string, unknown>) {
    const res = await POST(send("POST", { name: "Shop", template: "e-commerce", features: ["cart"], idea, ...body }));
    expect(res.status).toBe(201);
    return { data: mocks.create.mock.calls[0][0].data, seeded: mocks.persist.mock.calls[0][0].result };
  }
  const withStack = (stack: Record<string, string>) => ({ needs: { ...defaultNeeds("ecommerce", ["cart"]), stack: { mode: "custom", ...stack } } });

  it("falls back to the default platform and seeds the summary with it", async () => {
    const { data, seeded } = await createWith({});
    expect(data.targets).toEqual(["web"]);
    expect(seeded.summary).toContain("Platforms: Web.");
  });

  it("keeps the platforms that were sent", async () => {
    const { data, seeded } = await createWith({ targets: ["web", "mobile"] });
    expect(data.targets).toEqual(["web", "mobile"]);
    expect(seeded.summary).toContain("Platforms: Web, Mobile.");
  });

  it("stores hosting in the user's stack only when it was sent", async () => {
    const legacy = await createWith(withStack({ framework: "Laravel", hosting: "Vercel" }));
    expect(legacy.data.languagePlan).toEqual({
      recommendedStack: { framework: "Laravel", hosting: "Vercel" },
      securityRequirements: [],
      decidedByUser: true,
    });
    mocks.create.mockClear();
    const current = await createWith(withStack({ framework: "Laravel" }));
    expect(current.data.languagePlan.decidedByUser).toBe(true);
    expect(current.data.languagePlan.recommendedStack).toEqual({ framework: "Laravel" });
  });

  it("refreshes the seeded summary with the edited platforms and design", async () => {
    mocks.findProject.mockResolvedValue({
      id: "p1",
      userId: "u1",
      name: "Shop",
      description: null,
      template: "e-commerce",
      features: ["cart"],
      targets: ["web", "mobile"],
      needs: null,
      security: null,
      idea,
      outputLanguage: "en",
      globalSpec: { analysis: { source: "brief", briefItems: ["summary", "ai:stack"], summary: "old" } },
    });
    const designPrefs = { ...defaultDesignPrefs("ecommerce", null, ["web"]), colorMode: "dark" };
    const res = await PATCH(send("PATCH", { targets: ["web"], designPrefs }), { params: Promise.resolve({ id: "p1" }) });
    expect(res.status).toBe(200);
    const { analysis: refreshed } = mocks.update.mock.calls[0][0].data.globalSpec;
    expect(refreshed.summary).toContain("Platforms: Web.");
    expect(refreshed.summary).toContain("Color mode: Dark.");
    expect(refreshed.source).toBe("brief");
    expect(refreshed.briefItems).toEqual(["summary", "ai:stack"]);
  });
});
