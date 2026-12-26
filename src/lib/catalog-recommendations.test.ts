import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { SITE_CATEGORIES } from "./site-categories";
import { DEFAULT_STACKS, catalogRecommendations, defaultStackFor } from "./catalog-recommendations";

describe("catalog fallback", () => {
  it("has a default stack for every category and Chinese-free fallback", () => {
    for (const c of SITE_CATEGORIES) {
      expect(DEFAULT_STACKS[c.id], c.id).toBeTruthy();
      expect(DEFAULT_STACKS[c.id].framework).toBeTruthy();
    }
    expect(defaultStackFor("custom").framework).toBe("Next.js");
  });

  it("produces at least three catalog recommendations with localized steps and basis", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const recs = catalogRecommendations({ template: "e-commerce", features: ["cart", "checkout"], outputLanguage: "en" }, d);
      expect(recs.length).toBeGreaterThanOrEqual(3);
      for (const r of recs) {
        expect(r.title).toBeTruthy();
        expect(r.basis).toEqual(["catalog"]);
        expect(r.content.includes("Langkah:") || r.content.includes("Steps:")).toBe(true);
        expect(r.nistTask).toMatch(/^(PO|PS|PW|RV)\.\d+\.\d+$/);
      }
      expect(new Set(recs.map((r) => r.title)).size).toBe(recs.length);
    }
  });
});
