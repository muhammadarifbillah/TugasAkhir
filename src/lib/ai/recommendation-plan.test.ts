import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { completionGaps } from "@/lib/stages";
import { normalizeRecommendationTitle, planRecommendations } from "./recommendation-plan";

type Row = { id: string; title: string; isApplied: boolean };

/** Applies a plan to an in-memory stage the way persistStageResult does. */
function run(rows: Row[], incoming: { title: string; content: string }[]): Row[] {
  const next = rows.map((r) => ({ ...r }));
  let n = next.length;
  for (const step of planRecommendations(next, incoming)) {
    if (step.action === "create") next.push({ id: `r${++n}`, title: step.rec.title, isApplied: false });
  }
  return next;
}

const turn = [
  { title: "Aktifkan CSP", content: "a" },
  { title: "Batasi laju login", content: "b" },
];

describe("round 3 (e): a stage that runs again does not store its recommendations twice", () => {
  it("the same turn twice keeps the same count", () => {
    const once = run([], turn);
    expect(once).toHaveLength(2);
    expect(run(once, turn)).toHaveLength(2);
  });

  it("titles match after normalizing case and spaces", () => {
    expect(normalizeRecommendationTitle("  Aktifkan   CSP ")).toBe(normalizeRecommendationTitle("aktifkan csp"));
    expect(run(run([], turn), [{ title: "AKTIFKAN  csp", content: "new" }])).toHaveLength(2);
  });

  it("an applied row stays (no change); an open row with the same title is updated in place; other titles stay", () => {
    const rows: Row[] = [
      { id: "a", title: "Aktifkan CSP", isApplied: true },
      { id: "b", title: "Batasi laju login", isApplied: false },
      { id: "c", title: "Rotasi kunci", isApplied: false },
    ];
    const plan = planRecommendations(rows, [...turn, { title: "Validasi unggahan", content: "c" }]);
    expect(plan.map((p) => [p.action, p.id ?? null])).toEqual([
      ["keep", "a"],
      ["update", "b"],
      ["create", null],
    ]);
    expect(run(rows, turn).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("duplicates inside one reply are written once", () => {
    expect(planRecommendations([], [...turn, { title: "aktifkan csp", content: "dup" }])).toHaveLength(2);
  });

  it("the >= 3 rule counts distinct recommendations: two titles run twice stay a gap", () => {
    const rows = run(run([], turn), turn);
    expect(completionGaps("analysis", { analysis: { summary: "s", recommendedStack: {}, securityRequirements: ["x"], dataClassification: ["y"] } }, { recommendationCount: rows.length })).toContain("recommendations");
  });

  it("persistStageResult uses the plan and no longer deletes a message's rows (which also removed applied ones)", () => {
    const src = readFileSync("src/lib/ai/result.ts", "utf8");
    expect(src).toContain("planRecommendations(");
    expect(src).not.toContain("tx.aiRecommendation.deleteMany");
    expect(src).toContain("tx.requirementLink.deleteMany({ where: { recommendationId: step.id } })");
  });
});
