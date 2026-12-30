import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { defaultDesignPrefs } from "./design-prefs";
import { defaultUxPrefs } from "./ux-prefs";
import { defaultNeeds } from "./project-needs";
import { defaultSecurity } from "./security-controls";
import { briefCoverage, designUxWarnings, projectBriefView, legacyRequirementsDraft, refreshedRequirements, storedDraft } from "./brief-view";

const dict = en as unknown as Dictionary;
const dictId = idDict as unknown as Dictionary;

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

  it("names content source, logo, content languages and later features in the user's language", () => {
    const project = {
      ...baseProject,
      needs: { ...baseProject.needs, laterFeatures: ["checkout"], stack: { mode: "custom", framework: "Laravel", hosting: "Vercel" } },
      designPrefs: {
        ...baseProject.designPrefs,
        brand: { name: "", tagline: "", logo: "later" },
        content: { source: "aiSample", references: [] },
      },
      uxPrefs: { ...baseProject.uxPrefs, contentLanguages: ["id", "en"] },
    };
    const rows = projectBriefView(project, dictId).flatMap((s) => s.rows);
    const value = (key: string) => rows.find((r) => r.key === key)?.value;
    expect(value("design")).toContain(`Konten: ${idDict.wizard.content.items.aiSample.name}`);
    expect(value("design")).toContain(`(${idDict.wizard.design.brand.logo.items.later.name})`);
    expect(value("ux")).toContain("Bahasa konten: Bahasa Indonesia, English");
    expect(value("later")).toBe(idDict.wizard.features.ecommerce.checkout.name);
    expect(value("stack")).toBe("Laravel, Vercel");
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
    expect(legacyRequirementsDraft({ template: "e-commerce", features: ["cart"], needs: { bad: true }, security: { bad: true } }, dict).length).toBeGreaterThan(0);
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

describe("legacyRequirementsDraft / coverage / warnings", () => {
  const customStack = { mode: "custom", language: "PHP", framework: "Laravel", database: "MySQL" };

  it("carries every wizard choice into the points, in the user's language", () => {
    const w = idDict.wizard;
    const points = legacyRequirementsDraft(
      {
        ...baseProject,
        needs: { ...baseProject.needs, stack: customStack },
        designPrefs: { ...baseProject.designPrefs, colorMode: "dark", navigation: "sidebar" },
      },
      dictId,
    );
    expect(points).toContain("Platform: Web, Mobile");
    expect(points).toContain("Mode warna: Gelap; Navigasi: Sidebar");
    expect(points).toContain("Preferensi stack: PHP, Laravel, MySQL");
    expect(points).toContain("Tujuan utama pengunjung: Membeli");
    expect(points).toContain("Bahasa konten: English");
    const line = (label: string) => points.find((p) => p.startsWith(`${label}: `));
    expect(line(w.needs.roles.label)).toContain(w.needs.roles.items.admin.name);
    expect(line(w.security.auth.label)).toContain(w.security.auth.items.emailPassword.name);
    expect(line(w.requirementDraft.mvp)).toContain(w.features.ecommerce.cart.name);
  });

  it("keeps the non-feature points for a custom site", () => {
    const points = legacyRequirementsDraft(
      {
        template: "custom",
        features: [],
        targets: ["mobile"],
        needs: { ...defaultNeeds(null, []), stack: customStack },
        uxPrefs: defaultUxPrefs(null, [], "en", ["mobile"]),
        security: defaultSecurity({ category: null, features: [] }),
      },
      dict,
    );
    expect(points).toContain("Platform: Mobile");
    expect(points).toContain("Main visitor goal: Get in touch");
    expect(points).toContain("Technology stack: PHP, Laravel, MySQL");
    expect(points.some((p) => p.startsWith("Login methods: Email and password"))).toBe(true);
    expect(points.join("\n")).not.toContain(en.wizard.requirementDraft.mvp);
  });

  it("adds no platform or stack point when none was chosen", () => {
    const points = legacyRequirementsDraft({ ...baseProject, targets: ["tv"] }, dict).join("\n");
    expect(points).not.toContain("Platform");
    expect(points).not.toContain("Technology stack");
  });

  describe("refreshedRequirements", () => {
    const dicts = [dict, dictId];
    const before = { ...baseProject, targets: ["web"], needs: { ...baseProject.needs, laterFeatures: ["checkout"] } };
    const after = { ...before, targets: ["web", "mobile"] };
    const draft = (project: typeof before, d: Dictionary) =>
      legacyRequirementsDraft({ ...project, laterFeatures: project.needs.laterFeatures }, d).join("\n");

    it("follows the new choices in the language the draft was written in, and gives an older draft its present form", () => {
      for (const d of dicts) {
        for (const text of [draft(before, d), `\r\n${draft(before, d).replaceAll("\n", "\r\n")}  `, storedDraft(before, d)]) expect(refreshedRequirements(text, before, after, dicts)).toBe(storedDraft(after, d));
        // Nothing was edited: the text a stage was approved with keeps its form.
        expect(refreshedRequirements(draft(before, d), before, after, dicts, true)).toBe(draft(after, d));
        expect(refreshedRequirements(storedDraft(before, d), before, after, dicts, true)).toBe(storedDraft(after, d));
      }
    });

    it("returns text the user wrote, edited or emptied exactly as stored", () => {
      for (const text of [`${draft(before, dict)}\nGift wrapping`, " Jual produk\r\n", "", "  "]) {
        expect(refreshedRequirements(text, before, after, dicts)).toBe(text);
      }
    });

    it("copes with null and malformed preferences", () => {
      const legacy = { template: null, features: null };
      const broken = { template: "e-commerce", features: "x", targets: 3, needs: { bad: true }, uxPrefs: "x", designPrefs: 1, security: { controls: ["unknown"] } };
      for (const project of [legacy, broken]) {
        expect(refreshedRequirements("Jual produk", project, { ...project, targets: ["web"] }, dicts)).toBe("Jual produk");
        expect(refreshedRequirements("", project, { ...project, targets: ["web"] }, dicts)).toBe("");
      }
    });
  });

  it("lists each missing part of the brief once", () => {
    const missing = (project: Partial<typeof baseProject>) => briefCoverage({ ...baseProject, idea: undefined, ...project }, dict).missing;
    const description = en.wizard.brief.missingDescription;
    const roles = en.wizard.needs.roles.label;
    const noRoles = { ...baseProject.needs, roles: [] };
    expect(missing({ description: "" })).toEqual([description]);
    expect(missing({ needs: noRoles })).toEqual([roles]);
    expect(missing({ description: "", needs: noRoles })).toEqual([description, roles]);
    expect(missing({})).toEqual([]);
  });

  it("builds localized requirement points from choices and returns [] when there are none", () => {
    const points = legacyRequirementsDraft(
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
    expect(legacyRequirementsDraft({ template: "custom", features: ["x"] }, dict)).toEqual([]);
    expect(legacyRequirementsDraft({ template: "e-commerce", features: [] }, dict)).toEqual([]);
  });

  it("computes brief coverage rows and missing hints", () => {
    const { rows } = briefCoverage(baseProject, dict);
    expect(rows.find((r) => r.step === "scope")?.status).toBe("ready");
    expect(rows.find((r) => r.step === "security")?.status).toBe("ready");
    expect(rows.find((r) => r.step === "recommendations")?.status).toBe("ready");
    // In words, not as stored ids.
    const { data } = dict.wizard.security;
    expect(rows.find((r) => r.step === "data")?.detail).toBe(baseProject.security.data.map((d) => data.items[d as keyof typeof data.items].name).join(", "));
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
