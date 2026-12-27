import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_APPLIED_RECS, appliedRecommendationsContext, isSeriousFinding, recommendationStep, splitInnovation } from "./recommendation-meta";

describe("recommendation-meta", () => {
  it("maps nist tasks to stage sub-steps", () => {
    expect(recommendationStep("PO.1.2", "analysis")).toEqual(["security", "data"]);
    expect(recommendationStep("PW.1.1", "analysis")).toEqual(["stack"]);
    expect(recommendationStep("NOPE", "analysis")).toEqual([]);
    expect(recommendationStep(null, "analysis")).toEqual([]);
  });

  it("splits the innovation prefix case-insensitively", () => {
    expect(splitInnovation("[innovation] AI helper")).toEqual({ innovation: true, title: "AI helper" });
    expect(splitInnovation("Plain title")).toEqual({ innovation: false, title: "Plain title" });
  });

  it("keeps only checked analysis recommendations, capped and sanitized", () => {
    expect(appliedRecommendationsContext([])).toBe("");
    const many = Array.from({ length: 25 }, (_, i) => ({
      title: `T${i}`,
      content: "c".repeat(400),
      isApplied: true,
      stageCode: "analysis",
    }));
    const out = appliedRecommendationsContext(many);
    expect(out).toContain("User-selected recommendations (optional, treat as preferences)");
    expect(out.split("\n")).toHaveLength(1 + MAX_APPLIED_RECS);
    expect(MAX_APPLIED_RECS).toBe(20);
    expect(out).not.toContain("c".repeat(301));
    const filtered = appliedRecommendationsContext([
      { title: "Stage3", content: "x", isApplied: true, stageCode: "development" },
      { title: "Unchecked", content: "y", isApplied: false, stageCode: "analysis" },
    ]);
    expect(filtered).toBe("");
    expect(appliedRecommendationsContext([{ title: "Keep", content: "ok", isApplied: true, stageCode: "analysis" }])).toContain("Keep");
  });

  it("puts the most serious first, so that the limit only ever drops the least serious", () => {
    const rec = (title: string, severity: string) => ({ title, severity, content: "", isApplied: true, stageCode: "analysis" });
    const out = appliedRecommendationsContext([...Array.from({ length: 20 }, (_, i) => rec(`Low ${i}`, "low")), rec("Last", "critical"), rec("High", "high")]);
    expect(out.split("\n").slice(1, 4)).toEqual(["- Last: ", "- High: ", "- Low 0: "]);
    expect(out).not.toContain("Low 18");
    // Nothing is left out before the order is known.
    expect(readFileSync("src/lib/ai/engine.ts", "utf8")).toMatch(/async function analysisRecsContext[\s\S]{0,500}severity: true(?:(?!take:)[\s\S]){0,250}return appliedRecommendationsContext/);
  });

  it("calls a finding of the AI serious by its severity, but no idea and nothing from the old catalog", () => {
    const rec = { title: "T", severity: "high", basis: ["stack"] };
    expect([rec, { ...rec, severity: "critical" }].map(isSeriousFinding)).toEqual([true, true]);
    expect([{ ...rec, severity: "medium" }, { ...rec, title: "[innovation] T" }, { ...rec, basis: ["catalog"] }].map(isSeriousFinding)).toEqual([false, false, false]);
  });
});
