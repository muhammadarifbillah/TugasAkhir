import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
    expect(projectPatch).toContain('body.analysisReviewed === true');
    expect(projectPatch).toContain("reviewed: true");
    expect(projectPatch).toContain("analysisReviewed must be sent alone");
    expect(projectPatch).toContain("refreshSeedAnalysis(analysis, seed)");
    expect(projectPatch).toContain("syncProjectRequirements(tx, id, refresh.requirementTexts)");
    expect(projectPatch).toContain("data.languagePlan = refresh.stack === null ? Prisma.DbNull");
  });
});
