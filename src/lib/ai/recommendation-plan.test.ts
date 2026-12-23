import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { completionGaps } from "@/lib/stages";
import { normalizeRecommendationTitle, planRecommendations, rebuiltLinkStatus, recommendationKey } from "./recommendation-plan";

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

  it("round 4: same title for two files in one reply → two rows", () => {
    const plan = planRecommendations([], [
      { title: "Escape output", filePath: "a.ts", content: "a" },
      { title: "Escape output", filePath: "b.ts", content: "b" },
    ]);
    expect(plan.map((p) => p.action)).toEqual(["create", "create"]);
  });

  it("round 4: same title for another file in the next turn is added; the first stays untouched", () => {
    const rows = [{ id: "a", title: "Escape output", filePath: "a.ts", content: "a", isApplied: false }];
    const plan = planRecommendations(rows, [{ title: "Escape output", filePath: "b.ts", content: "b" }]);
    expect(plan.map((p) => [p.action, p.id ?? null])).toEqual([["create", null]]);
  });

  it("round 4: an applied row for a.ts does not swallow advice for b.ts", () => {
    const rows = [{ id: "a", title: "Escape output", filePath: "a.ts", content: "a", isApplied: true }];
    const plan = planRecommendations(rows, [
      { title: "Escape output", filePath: "a.ts", content: "again" },
      { title: "Escape output", filePath: "b.ts", content: "b" },
    ]);
    expect(plan.map((p) => [p.action, p.id ?? null])).toEqual([["keep", "a"], ["create", null]]);
  });

  it("round 4: untitled advice is keyed by the start of its content, not one shared constant", () => {
    const a = recommendationKey({ title: null, filePath: null, content: "Use parameterized queries for orders" });
    const b = recommendationKey({ title: "", filePath: null, content: "Hash passwords with scrypt" });
    expect(a).not.toBe(b);
    // The stored placeholder title of an untitled row keys the same way as the incoming untitled advice.
    expect(recommendationKey({ title: "Recommendation", filePath: null, content: "Use parameterized queries for orders" })).toBe(a);
    expect(recommendationKey({ title: " Escape  Output ", filePath: undefined, content: "x" })).toBe(
      recommendationKey({ title: "escape output", filePath: "", content: "y" }),
    );
    expect(planRecommendations([], [
      { title: "", content: "Use parameterized queries for orders" },
      { title: "", content: "Hash passwords with scrypt" },
    ])).toHaveLength(2);
  });

  it("round 4: the stored progress counts distinct keys", () => {
    const src = readFileSync("src/lib/ai/result.ts", "utf8");
    expect(src).toContain("recommendationKey(r)");
  });

  it("round 4 (2): a rebuilt link that was implemented stays implemented", () => {
    const before = new Set(["req-1"]);
    expect(rebuiltLinkStatus(false, before, "req-1")).toBe("implemented");
    expect(rebuiltLinkStatus(false, before, "req-2")).toBe("recommended");
    expect(rebuiltLinkStatus(true, undefined, "req-2")).toBe("implemented");
    const src = readFileSync("src/lib/ai/result.ts", "utf8");
    expect(src.indexOf('status: "implemented" }')).toBeLessThan(src.indexOf("tx.requirementLink.deleteMany({ where: { recommendationId: step.id } })"));
    expect(src).toContain("rebuiltLinkStatus(rec.isApplied, implementedBefore.get(rec.id), requirementId)");
  });

  it("persistStageResult uses the plan and no longer deletes a message's rows (which also removed applied ones)", () => {
    const src = readFileSync("src/lib/ai/result.ts", "utf8");
    expect(src).toContain("planRecommendations(");
    expect(src).not.toContain("tx.aiRecommendation.deleteMany");
    expect(src).toContain("tx.requirementLink.deleteMany({ where: { recommendationId: step.id } })");
  });
});
