import { describe, expect, it } from "vitest";
import { appliedRecommendationsContext, recommendationStep, splitInnovation } from "./recommendation-meta";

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
    const many = Array.from({ length: 12 }, (_, i) => ({
      title: `T${i}`,
      content: "c".repeat(400),
      isApplied: true,
      stageCode: "analysis",
    }));
    const out = appliedRecommendationsContext(many);
    expect(out).toContain("User-selected recommendations (optional, treat as preferences)");
    expect(out.split("\n")).toHaveLength(11);
    expect(out).not.toContain("c".repeat(301));
    const filtered = appliedRecommendationsContext([
      { title: "Stage3", content: "x", isApplied: true, stageCode: "development" },
      { title: "Unchecked", content: "y", isApplied: false, stageCode: "analysis" },
    ]);
    expect(filtered).toBe("");
    expect(appliedRecommendationsContext([{ title: "Keep", content: "ok", isApplied: true, stageCode: "analysis" }])).toContain("Keep");
  });
});
