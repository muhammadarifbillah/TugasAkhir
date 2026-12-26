import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { DRAFT_TTL_MS, clearDraft, draftKey, loadDraft, sanitizeOverrides, saveDraft } from "./wizard-draft";
import { resolveWizard, type WizardOverrides } from "./wizard-model";

const dict = en as unknown as Dictionary;

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

/** The overrides after a save and a resume. */
function reopened(overrides: WizardOverrides): WizardOverrides {
  const s = memoryStorage();
  saveDraft("u", { step: 4, overrides }, s);
  return loadDraft("u", Date.now(), s)!.overrides;
}

const every: WizardOverrides = {
  template: "company",
  features: ["contactForm"],
  targets: ["web"],
  theme: { themeId: "smooth", paletteId: "smooth-peach" },
  layoutId: "editorial",
  design: {
    colorMode: "dark",
    navigation: "topbar",
    imagery: "photo",
    iconStyle: "none",
    density: "compact",
    textScale: "large",
    motionLevel: "none",
    brand: { name: "Sari", tagline: "Fresh", logo: "later" },
    content: { source: "mine", initialItems: 0, references: ["https://a.example", "", "half typ"] },
  },
  ux: {
    primaryGoal: "contact",
    devicePriority: "equal",
    accessibility: { level: "AAA", extras: [] },
    contentLanguages: [],
    tone: "casual",
    flows: [],
    help: ["faq"],
    connection: "slow",
  },
  needs: {
    roles: ["guest"],
    customRoles: ["Baker"],
    integrations: [],
    stack: { mode: "custom", language: "PHP", framework: "Laravel", database: "MySQL" },
    laterFeatures: [],
    scale: { users: "small", release: "2w" },
  },
  security: {
    level: "strict",
    auth: ["none"],
    data: [],
    regulations: [],
    ops: [],
    retention: "3y",
    controls: { "baseline.backups": false, "baseline.httpsHeaders": "waived", "baseline.dependencyCheck": true },
    aiNotes: ["Rotate keys"],
  },
  idea: { problem: "Queues" },
  name: "Sari's Bakery",
  description: "",
  outputLanguage: "id",
  requirements: "Mine",
  uiPreferences: "Warm",
};

describe("wizard draft", () => {
  it("saves, loads and clears the user's own choices under fuse.projectDraft.<userId>", () => {
    const s = memoryStorage();
    const overrides: WizardOverrides = { template: "company", targets: ["web"], design: { colorMode: "dark" } };
    saveDraft("user-1", { step: 4, overrides, visited: [1, 2, 3, 4] }, s);
    expect(s.map.has(draftKey("user-1"))).toBe(true);
    expect(loadDraft("user-1", Date.now(), s)).toEqual({ v: 2, savedAt: expect.any(Number), step: 4, overrides, visited: [1, 2, 3, 4] });
    clearDraft("user-1", s);
    expect(loadDraft("user-1", Date.now(), s)).toBeNull();
  });

  it("keeps every field the wizard can change, also what was emptied or half typed", () => {
    expect(reopened(every)).toEqual(every);
  });

  it("never stores or returns a token or any other unknown field, at any depth", () => {
    const s = memoryStorage();
    const secret = "ghp_secret";
    const overrides = {
      template: "saas",
      pat: secret,
      unknown: secret,
      design: { colorMode: "dark", pat: secret, brand: { token: secret } },
      needs: { stack: { mode: "ai", token: secret } },
      security: { token: secret, controls: { [secret]: true, "baseline.backups": secret } },
      idea: { token: secret },
    } as unknown as WizardOverrides;
    const clean = { template: "saas", design: { colorMode: "dark", brand: {} }, needs: { stack: { mode: "ai" } }, security: { controls: {} }, idea: {} };
    saveDraft("u", { step: 7, overrides, pat: secret, token: secret } as never, s);
    expect(s.map.get(draftKey("u"))).not.toContain(secret);
    expect(loadDraft("u", Date.now(), s)?.overrides).toEqual(clean);
    // Nor when storage was written by something else.
    s.map.set(draftKey("u"), JSON.stringify({ v: 2, savedAt: Date.now(), step: 7, overrides, pat: secret }));
    expect(JSON.stringify(loadDraft("u", Date.now(), s))).not.toContain(secret);
  });

  it("drops values of the wrong type and a layout style that does not exist, which the resolver would take over", () => {
    const wrong = {
      template: 1,
      features: "cart",
      targets: ["web", 2],
      theme: { themeId: "glass" },
      layoutId: "sideways",
      design: [],
      ux: { flows: { a: 1 }, tone: null },
      needs: "x",
      security: { controls: ["baseline.backups"], auth: [null, "otp"] },
      name: {},
    };
    expect(sanitizeOverrides(wrong)).toEqual({ targets: ["web"], ux: {}, security: { auth: ["otp"] } });
    for (const raw of [null, undefined, "x", 3, []]) expect(sanitizeOverrides(raw)).toEqual({});
    expect(() => resolveWizard(sanitizeOverrides(wrong), dict)).not.toThrow();
  });

  it("rejects corrupt, outdated, future and out-of-range drafts", () => {
    const s = memoryStorage();
    const now = Date.now();
    const load = (raw: unknown) => {
      s.map.set(draftKey("u"), typeof raw === "string" ? raw : JSON.stringify(raw));
      return loadDraft("u", now, s);
    };
    const good = { v: 2, savedAt: now, step: 1, overrides: {} };
    expect(load(good)).toEqual({ ...good, visited: [] });
    expect(load({ ...good, savedAt: now + 60_000 })).not.toBeNull();
    for (const bad of [
      "{not json",
      "null",
      { ...good, v: 0 },
      { ...good, v: 3 },
      { ...good, savedAt: now - DRAFT_TTL_MS - 1 },
      { ...good, savedAt: now + 60_001 },
      { ...good, savedAt: "today" },
      { ...good, step: 0 },
      { ...good, step: 8 },
      { ...good, step: 1.5 },
      { ...good, overrides: undefined },
      { ...good, overrides: [] },
      { ...good, overrides: "x" },
    ])
      expect(load(bad), JSON.stringify(bad)).toBeNull();
    expect(load({ ...good, visited: [1, "2", 9, 3] })?.visited).toEqual([1, 3]);
  });
});

describe("a reopened draft", () => {
  it("still has the content languages emptied, with the tone and the goal", () => {
    const r = resolveWizard(reopened({ template: "company", ux: { contentLanguages: [], tone: "casual", primaryGoal: "contact" } }), dict);
    expect(r.ux.contentLanguages).toEqual([]);
    expect(r.missingByStep[4]).toEqual(["devicePriority", "contentLanguages"]);
    expect([r.ux.tone, r.ux.primaryGoal]).toEqual(["casual", "contact"]);
    expect([r.meta["ux.tone"].source, r.meta["ux.primaryGoal"].source]).toEqual(["user", "user"]);
  });

  it("brings the bottom bar back once Mobile is on again", () => {
    const draft = reopened({ template: "company", targets: ["web"], design: { navigation: "bottomNav" } });
    expect(resolveWizard(draft, dict).design.navigation).not.toBe("bottomNav");
    expect(resolveWizard({ ...draft, targets: ["web", "mobile"] }, dict).design.navigation).toBe("bottomNav");
  });

  it("does not count the colour mode as chosen when only the navigation was", () => {
    const { keyChoices } = resolveWizard(reopened({ template: "company", design: { navigation: "topbar" } }), dict);
    expect([keyChoices.navigation, keyChoices.colorMode]).toEqual([true, false]);
  });

  it("keeps an accepted risk", () => {
    const { security } = resolveWizard(reopened({ template: "company", security: { controls: { "baseline.httpsHeaders": "waived" } } }), dict);
    expect(security.waived).toEqual(["baseline.httpsHeaders"]);
  });
});

describe("a draft from before (v1)", () => {
  const base = resolveWizard({ template: "company", targets: ["web", "mobile"], security: { controls: { "baseline.httpsHeaders": "waived" } } }, dict);
  /** As the old wizard saved it: every field always there, `touched` telling which ones the user changed. */
  const v1 = {
    v: 1,
    step: 5,
    template: "company",
    features: ["contactForm"],
    theme: { themeId: "smooth", paletteId: "smooth-peach" },
    layoutId: "editorial",
    targets: ["web", "mobile"],
    designPrefs: base.design,
    uxPrefs: base.ux,
    needs: base.needs,
    security: base.security,
    idea: { problem: "Queues" },
    name: "Sari",
    description: "A bakery",
    requirements: "Mine",
    uiPreferences: "Warm",
    outputLanguage: "id",
    visited: [1, 2, 5],
  };
  const load = (draft: object) => {
    const s = memoryStorage();
    s.map.set(draftKey("u"), JSON.stringify({ savedAt: Date.now(), ...draft }));
    return loadDraft("u", Date.now(), s);
  };

  it("brings over what the user had touched", () => {
    const touched = { design: true, ux: true, needs: true, security: true, requirements: true, uiPreferences: true, targets: true };
    const d = load({ ...v1, touched, themePicked: true })!;
    expect([d.v, d.step, d.visited]).toEqual([2, 5, [1, 2, 5]]);
    expect(d.overrides).toMatchObject({
      template: "company",
      features: ["contactForm"],
      theme: { themeId: "smooth", paletteId: "smooth-peach" },
      layoutId: "editorial",
      targets: ["web", "mobile"],
      idea: { problem: "Queues" },
      name: "Sari",
      description: "A bakery",
      requirements: "Mine",
      uiPreferences: "Warm",
      outputLanguage: "id",
    });
    const r = resolveWizard(d.overrides, dict);
    expect([r.design, r.ux, r.needs]).toEqual([base.design, base.ux, base.needs]);
    expect(r.security.waived).toEqual(["baseline.httpsHeaders"]);
    expect(r.missing).toEqual([]);
  });

  it("does not turn untouched values into choices", () => {
    for (const touched of [undefined, null, {}, { design: false }]) {
      const { overrides } = load({ ...v1, touched, themePicked: false })!;
      expect(Object.keys(overrides).sort()).toEqual(["description", "features", "idea", "layoutId", "name", "outputLanguage", "template"]);
    }
    const { overrides } = load({ ...v1, features: null, layoutId: "auto", touched: { ux: true } })!;
    expect(overrides).not.toHaveProperty("features");
    expect(overrides).not.toHaveProperty("layoutId");
    expect(overrides).not.toHaveProperty("design");
    expect(overrides.ux).toBeDefined();
  });

  it("follows the type's own text where the description was empty", () => {
    for (const description of ["", "  "]) {
      const { overrides } = load({ ...v1, description })!;
      expect(overrides).not.toHaveProperty("description");
      expect(resolveWizard(overrides, dict).description).toBe(dict.dashboard.templateCompanyDesc);
    }
    // In a new draft an empty description is the user's own.
    expect(reopened({ template: "company", description: "" })).toEqual({ template: "company", description: "" });
  });

  it("does not open with an emptied name", () => {
    for (const name of ["", "  "]) {
      expect(load({ ...v1, name })!.overrides).not.toHaveProperty("name");
      expect(reopened({ template: "blog", name })).toEqual({ template: "blog" });
    }
  });

  it("leaves unknown and malformed parts out", () => {
    const d = load({ ...v1, pat: "ghp_secret", layoutId: "sideways", designPrefs: { colorMode: "neon" }, touched: { design: true } })!;
    expect(JSON.stringify(d)).not.toContain("ghp_secret");
    expect(d.overrides).not.toHaveProperty("layoutId");
    expect(d.overrides).not.toHaveProperty("design");
    expect(d.overrides.template).toBe("company");
  });
});
