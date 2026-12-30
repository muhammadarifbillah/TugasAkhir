import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { storedDraft } from "./brief-view";
import { briefFindings } from "./brief-findings";
import type { Dictionary } from "./i18n";
import { SITE_CATEGORIES } from "./site-categories";
import { featuresFor } from "./site-features";
import { overridesFromSaved, resolveWizard, type WizardOverrides } from "./wizard-model";

const DICTS = [id, en] as unknown as Dictionary[];
const [dictId] = DICTS;
const PORTFOLIO: WizardOverrides = {
  template: "portfolio", features: ["projects", "about", "contactForm"], targets: ["web"], theme: { themeId: "minimal", paletteId: "" }, name: "Karya",
  design: { colorMode: "light", navigation: "topbar" }, ux: { primaryGoal: "contact", contentLanguages: ["id"] },
  needs: { roles: ["guest"], stack: { mode: "ai" } }, security: { level: "basic", data: ["contact"], auth: ["none"] },
};
const wizard = (overrides: WizardOverrides, dict = dictId) => resolveWizard(overrides, dict, { outputLanguage: "id", fillsIdea: true });

describe("the texts written from the choices", () => {
  it("describe the site with its goal, features, platform and login", () => {
    expect(wizard(PORTFOLIO).description).toBe(
      "Situs satu orang untuk memamerkan karya, riwayat singkat, dan cara menghubungi Anda. Tujuan utama pengunjungnya adalah menghubungi. Rilis pertama memuat Galeri karya, Tentang saya, Formulir kontak. Situs dibuka lewat Web tanpa login.",
    );
  });

  it("list every choice under a heading, with a mark on what is only suggested", () => {
    const text = wizard(PORTFOLIO).requirements;
    for (const head of Object.values(id.wizard.drafts.requirements.heads)) expect(text).toContain(head);
    expect(text).toContain("- Semua halaman bisa dibuka tanpa login.\n");
    expect(text).toContain("- Navigasi: Bilah atas.\n");
    expect(text).toContain("- Nada bahasa: Ramah. (saran)");
    expect(text).toContain("- Data yang dikelola: Data kontak.\n");
  });

  it("are readable for every site type in both languages", () => {
    for (const dict of DICTS)
      for (const { id: category } of SITE_CATEGORIES)
        for (const core of [true, false]) {
          const template = category === "ecommerce" ? "e-commerce" : category === "api" ? "rest-api" : category;
          const r = wizard({ template, features: featuresFor(category).filter((f) => f.core || !core).map((f) => f.id) }, dict);
          for (const text of [r.description, r.requirements, ...Object.values(r.idea)]) {
            expect(text, template).not.toMatch(/undefined|null|\{|\}|: \.|, ,/);
            expect(text.trim().length, template).toBeGreaterThan(0);
          }
          expect([r.description.length <= 2000, r.requirements.length <= 10_000], template).toEqual([true, true]);
          expect(Object.values(r.idea).every((text) => text.length <= 500), template).toBe(true);
          expect(r.idea.value).toBeUndefined();
        }
  });

  it("still count as automatic once stored, and follow the choices; a changed letter makes them the user's", () => {
    const { payload } = wizard(PORTFOLIO);
    const saved = { ...payload!, designPrefs: payload!.designPrefs };
    expect(overridesFromSaved(saved, [dictId]).requirements).toBeUndefined();
    expect(overridesFromSaved({ ...saved, scopeRequirements: `${saved.scopeRequirements} x` }, [dictId]).requirements).toBeDefined();
    expect(storedDraft({ ...saved, targets: ["web", "mobile"] }, dictId)).toContain("untuk Web, Mobile.");
  });

  it("fill the idea only in the wizard, leave an emptied field empty, and ask in Stage 1 whether they are right", () => {
    expect(resolveWizard(PORTFOLIO, dictId).idea).toEqual({});
    const r = wizard({ ...PORTFOLIO, idea: { successMetric: "", problem: "Milik saya" } });
    expect(r.idea).toEqual({ problem: "Milik saya", audience: "Pengunjung umum yang memakai situs Portofolio pribadi.", mvp: "Galeri karya, Tentang saya, Formulir kontak." });
    const project = { ...wizard(PORTFOLIO).payload!, uiPreferences: "" } as unknown as Parameters<typeof briefFindings>[0];
    expect(briefFindings(project, dictId).map((f) => f.id)).toContain("idea.auto");
    expect(briefFindings({ ...project, idea: { problem: "Milik saya", audience: "Galeri" } }, dictId).map((f) => f.id)).not.toContain("idea.auto");
  });
});
