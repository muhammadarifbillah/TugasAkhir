import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { completionGaps, progressFromGaps, stageProgress, stageUsesDeliverables } from "./stages";

const fullAnalysis = {
  analysis: {
    summary: "Scope",
    recommendedStack: { framework: "Next.js" },
    securityRequirements: ["MFA"],
    dataClassification: ["email: PII"],
  },
};

describe("stageProgress", () => {
  it("2 of 6 sub-steps met is 33", () => {
    const spec = { design: { uiDesign: ["Home"], architecture: ["Web → API"] } };
    expect(stageProgress("design", spec, {})).toBe(33);
    expect(progressFromGaps("design", completionGaps("design", spec, {}))).toEqual({ met: 2, total: 6, percent: 33 });
  });

  it("every sub-step met is 100", () => {
    expect(stageProgress("analysis", fullAnalysis, { recommendationCount: 3 })).toBe(100);
  });

  it("nothing met is 0", () => {
    expect(stageProgress("analysis", {}, {})).toBe(0);
  });

  it("does not depend on the stage status, so a reopened stage with its old results is not 0", () => {
    // Reopen only resets the status; the results in globalSpec stay.
    expect(stageProgress("analysis", fullAnalysis, { recommendationCount: 0 })).toBe(80);
  });

  it("partial progress never rounds to 0 or 100", () => {
    const gapsFor = (total: number, met: number) => Array.from({ length: total - met }, (_, i) => `g${i}`);
    // Handover has 5 steps; fake larger gap lists to hit the rounding edges.
    expect(progressFromGaps("handover", gapsFor(5, 1)).percent).toBe(20);
    expect(progressFromGaps("handover", gapsFor(5, 4)).percent).toBe(80);
    expect(progressFromGaps("handover", ["a", "b", "c", "d", "e", "f"]).percent).toBe(0);
    for (const code of ["analysis", "design", "development", "testing", "handover"]) {
      const total = progressFromGaps(code, []).total;
      for (let met = 1; met < total; met++) {
        const p = progressFromGaps(code, gapsFor(total, met)).percent;
        expect(p).toBeGreaterThan(0);
        expect(p).toBeLessThan(100);
      }
    }
  });
});

describe("one shared number in studio, dashboard and admin", () => {
  const read = (p: string) => readFileSync(p, "utf8");

  it("stageProgress (dashboard, admin, writers) equals progressFromGaps over completionGaps (studio)", () => {
    const handover = {
      handover: { manualBook: "# Manual", complianceReport: "# ISO", releaseChecklist: ["backups"] },
    };
    const cases: [string, Record<string, unknown>, { recommendationCount?: number; deliverableCount?: number }][] = [
      ["analysis", fullAnalysis, { recommendationCount: 3 }],
      ["design", { design: { uiDesign: ["Home"], architecture: ["Web → API"] } }, {}],
      ["handover", handover, { recommendationCount: 3, deliverableCount: 0 }],
      ["handover", handover, { recommendationCount: 3, deliverableCount: 1 }],
    ];
    for (const [code, spec, ctx] of cases) {
      expect(stageProgress(code, spec, ctx), code).toBe(progressFromGaps(code, completionGaps(code, spec, ctx)).percent);
    }
    expect(stageProgress("handover", handover, { recommendationCount: 3, deliverableCount: 0 })).toBe(60);
    expect(stageProgress("handover", handover, { recommendationCount: 3, deliverableCount: 1 })).toBe(100);
  });

  it("only stages whose gaps read the deliverable count query deliverables in the AI turn", () => {
    const spec = { handover: { manualBook: "m", complianceReport: "c", releaseChecklist: ["x"] } };
    for (const code of ["analysis", "design", "development", "testing", "handover"]) {
      const differs =
        completionGaps(code, spec, { recommendationCount: 3, deliverableCount: 0 }).join() !==
        completionGaps(code, spec, { recommendationCount: 3, deliverableCount: 1 }).join();
      expect(stageUsesDeliverables(code), code).toBe(code === "handover");
      if (differs) expect(stageUsesDeliverables(code), code).toBe(true);
    }
    expect(read("src/lib/ai/result.ts")).toContain(
      "stageUsesDeliverables(stageCode) ? await countHandoverDeliverables(project.id, tx) : 0",
    );
  });

  it("studio, dashboard and admin read the computed progress, not the stored column", () => {
    expect(read("src/app/[lang]/studio/[projectId]/[stage]/page.tsx")).toContain("progressFromGaps(");
    expect(read("src/app/[lang]/dashboard/page.tsx")).toContain("stageProgress(");
    const admin = read("src/lib/admin-data.ts");
    expect(admin).toContain("stageProgress(");
    expect(admin).not.toContain("percentage: row.completionPercentage");
  });

  it("every write of completionPercentage stores the computed value", () => {
    for (const p of ["src/app/api/stages/complete/route.ts", "src/app/api/stages/reopen/route.ts", "src/lib/ai/result.ts"]) {
      const src = read(p);
      expect(src, p).toMatch(/completionPercentage: stageProgress\(/);
      expect(src, p).not.toMatch(/completionPercentage: (0|100)\b/);
    }
  });
});
