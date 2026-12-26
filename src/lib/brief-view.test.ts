import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { defaultDesignPrefs } from "./design-prefs";
import { defaultUxPrefs } from "./ux-prefs";
import { defaultNeeds } from "./project-needs";
import { defaultSecurity } from "./security-controls";
import { briefCoverage, designUxWarnings, projectBriefView, requirementsDraft } from "./brief-view";

const dict = en as unknown as Dictionary;

const baseProject = {
  template: "e-commerce",
  features: ["cart", "checkout"],
  theme: { themeId: "smooth", paletteId: "smooth-peach", layoutId: "auto" },
  targets: ["web", "mobile"],
  needs: defaultNeeds("ecommerce", ["cart", "checkout"]),
  designPrefs: defaultDesignPrefs("ecommerce", { themeId: "smooth", paletteId: "smooth-peach" }, ["web", "mobile"]),
  uxPrefs: defaultUxPrefs("ecommerce", ["checkout"], "en"),
  security: defaultSecurity({ category: "ecommerce", features: ["cart", "checkout"] }),
  idea: { problem: "Sulit beli", audience: "UMKM" },
  description: "Toko online",
  scopeRequirements: "Jual produk",
  uiPreferences: null,
  outputLanguage: "en",
};

describe("projectBriefView", () => {
  it("renders localized labeled rows for all sections", () => {
    const sections = projectBriefView(baseProject, dict);
    const all = sections.flatMap((s) => s.rows);
    const find = (key: string) => all.find((r) => r.key === key);
    expect(find("type")?.value).toBe("E-commerce storefront");
    expect(find("features")?.value).toContain("Shopping cart");
    expect(find("design")?.value).toContain("Navigation");
    expect(find("ux")?.value).toContain("Main visitor goal");
    expect(find("security")?.value).toContain("Controls");
    expect(find("roles")?.value).toContain("Admin");
    expect(find("stack")?.value).toBeTruthy();
    expect(find("theme")?.value).toContain("Peach");
    expect(find("problem")?.value).toBe("Sulit beli");
    expect(find("platform")?.value).toContain("Mobile");
  });

  it("keeps rows in the right section when optional preferences are missing", () => {
    const sections = projectBriefView(
      {
        template: "company",
        features: [],
        theme: null,
        targets: ["web"],
        needs: null,
        designPrefs: null,
        uxPrefs: null,
        security: null,
        idea: null,
        description: "Profil perusahaan",
        scopeRequirements: null,
        uiPreferences: null,
        outputLanguage: "en",
      },
      dict,
    );
    expect(sections.map((s) => s.id)).toEqual(["product", "preferences", "details"]);
    expect(sections.find((s) => s.id === "product")?.rows.map((r) => r.key)).toEqual([
      "type",
      "features",
      "theme",
      "platform",
      "design",
      "ux",
    ]);
    expect(sections.find((s) => s.id === "preferences")?.rows.map((r) => r.key)).toEqual([
      "security",
      "roles",
      "stack",
    ]);
    expect(sections.find((s) => s.id === "details")?.rows.find((r) => r.key === "description")?.value).toBe("Profil perusahaan");
  });

  it("does not crash on malformed stored preferences", () => {
    const sections = projectBriefView(
      { ...baseProject, needs: { bad: true }, designPrefs: "nope", uxPrefs: { bad: true }, security: { controls: ["unknown"] }, idea: 42 },
      dict,
    );
    const keys = sections.flatMap((s) => s.rows.map((r) => r.key));
    expect(keys).toContain("type");
    expect(keys).toContain("description");
    expect(briefCoverage({ ...baseProject, designPrefs: "nope", needs: { bad: true }, security: { bad: true } }, dict).rows.length).toBe(5);
    expect(requirementsDraft({ template: "e-commerce", features: ["cart"], needs: { bad: true }, security: { bad: true } }, dict).length).toBeGreaterThan(0);
  });

  it("tolerates legacy projects with null preferences", () => {
    const sections = projectBriefView(
      {
        template: "custom",
        features: null,
        theme: null,
        targets: ["web"],
        needs: null,
        designPrefs: null,
        uxPrefs: null,
        security: null,
        idea: null,
        description: null,
        scopeRequirements: null,
        uiPreferences: null,
        outputLanguage: "en",
      },
      dict,
    );
    const values = sections.flatMap((s) => s.rows).map((r) => r.value);
    expect(values).toContain(dict.wizard.notFilled);
  });
});

describe("requirementsDraft / coverage / warnings", () => {
  it("builds localized requirement points from choices and returns [] for custom", () => {
    const points = requirementsDraft(
      {
        ...baseProject,
        features: [...baseProject.features, "orders"],
        laterFeatures: ["orders"],
        needs: { ...baseProject.needs, laterFeatures: ["orders"] },
      },
      dict,
    );
    expect(points.join("\n")).toContain("Shopping cart");
    expect(points.join("\n")).toContain("Order history");
    expect(points.join("\n")).toContain("Guest");
    expect(points.join("\n")).toContain("Order history");
    expect(requirementsDraft({ template: "custom", features: ["x"] }, dict)).toEqual([]);
    expect(requirementsDraft({ template: "e-commerce", features: [] }, dict)).toEqual([]);
  });

  it("computes brief coverage rows and missing hints", () => {
    const { rows } = briefCoverage(baseProject, dict);
    expect(rows.find((r) => r.step === "scope")?.status).toBe("ready");
    expect(rows.find((r) => r.step === "security")?.status).toBe("ready");
    expect(rows.find((r) => r.step === "recommendations")?.status).toBe("ready");
    const empty = briefCoverage(
      { template: "company", features: [], theme: null, targets: ["web"], needs: null, designPrefs: null, uxPrefs: null, security: null, idea: null },
      dict,
    );
    expect(empty.rows.find((r) => r.step === "scope")?.status).toBe("needsAi");
    expect(empty.missing.length).toBeGreaterThan(0);
  });

  it("flags conflicting design/ux combinations", () => {
    const design = { ...baseProject.designPrefs, motionLevel: "expressive" as const, textScale: "large" as const, density: "compact" as const, imagery: "photo" as const };
    const ux = {
      ...baseProject.uxPrefs,
      accessibility: { level: "AAA" as const, extras: [] },
      devicePriority: "mobileFirst" as const,
      contentLanguages: ["en", "id"],
      connection: "slow" as const,
    };
    const warnings = designUxWarnings(design, ux, ["web"]);
    expect(warnings).toEqual(
      expect.arrayContaining(["motionVsA11y", "largeTextCompact", "mobileFirstNoMobile", "translationEffort", "heavyImagesSlow"]),
    );
    expect(designUxWarnings(baseProject.designPrefs, baseProject.uxPrefs, baseProject.targets)).toEqual([]);
  });
});
