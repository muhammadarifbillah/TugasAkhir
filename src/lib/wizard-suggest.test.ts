import { withoutMarks } from "./detail-drafts";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "./i18n";
import type { Target } from "./platform";
import { SITE_CATEGORIES } from "./site-categories";
import { featuresFor } from "./site-features";
import { buildCreatePayload, previewContext, resolveWizard, withOverride, type WizardOverrides, type WizardStep } from "./wizard-model";
import { OPTION_GROUPS, OPTION_PATHS, optionsFor } from "./wizard-options";
import { acceptSuggestions, emptyFields, suggestedFields } from "./wizard-suggest";

const [dict, dictId] = [en, idDict] as unknown as Dictionary[];
const resolve = (overrides: WizardOverrides) => resolveWizard(overrides, dict);
const accept = (overrides: WizardOverrides, step: WizardStep) => acceptSuggestions(overrides, resolve(overrides), step);
const STEPS = [1, 2, 3, 4, 5, 6] as const;
const paths = (overrides: WizardOverrides) => suggestedFields(resolve(overrides), dict).map(({ path }) => path);

/** Every type and platform, with the core features or, for both platforms at once and for an API, also with all of them. */
const SITES: WizardOverrides[] = [null, ...SITE_CATEGORIES].flatMap((category) =>
  ([["web"], ["mobile"], ["web", "mobile"]] as Target[][]).filter((targets) => category?.id !== "api" || targets.join() === "web").flatMap((targets) =>
    (category && (targets.length === 2 || category.id === "api") ? [true, false] : [true]).map((core): WizardOverrides => ({
      template: category?.templates[0] ?? "custom",
      features: category ? featuresFor(category.id).filter((f) => f.core || !core).map((f) => f.id) : undefined,
      targets,
      name: "Site",
    })),
  ),
);

describe("acceptSuggestions", () => {
  it("makes the suggestions choices without changing what is sent, and never takes a locked option", () => {
    for (const site of SITES) {
      const label = `${site.template} ${site.targets} ${site.features?.length}`;
      const before = resolve(site);
      const all = STEPS.reduce(accept, site);
      const after = resolve(all);
      // Only the marks on what was still a suggestion go.
      const sent = (r: typeof before) => { const body = buildCreatePayload({ ...r, missing: [] }); return body && { ...body, scopeRequirements: withoutMarks(body.scopeRequirements, dict) }; };
      expect(sent(after), label).toEqual(sent(before));
      expect(after.adjustments, label).toEqual([]);
      // Where FUSE has no suggestion for the data, the user has to say so.
      expect(after.missing, label).toEqual(before.security.data.length === 0 ? ["data"] : []);
      const context = previewContext(after);
      for (const group of OPTION_GROUPS) {
        const value = OPTION_PATHS[group].split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], all);
        for (const chosen of [value ?? []].flat()) expect(optionsFor(group, context).find((o) => o.value === chosen)?.lock, `${label} ${group}`).toBeUndefined();
      }
      // What is left is the layout, where the AI picks, and what has nothing to suggest.
      expect(suggestedFields(after, dict).filter(({ path }) => path !== "layoutId"), label).toEqual([]);
      for (const step of STEPS) expect(accept(all, step), label).toBe(all);
    }
  });

  it("fills in one step only and leaves every choice of the user alone", () => {
    const own: WizardOverrides = { template: "blog", features: ["posts"], design: { imagery: "minimal" }, ux: { flows: [] }, needs: { customRoles: ["Reader"] } };
    const design = accept(own, 3);
    expect(design).toEqual({ ...own, design: { ...design.design, imagery: "minimal" } });
    expect(Object.keys(design.design!).sort()).toEqual(["brand", "colorMode", "content", "density", "iconStyle", "imagery", "motionLevel", "navigation", "textScale"]);
    expect(accept(own, 4).ux!.flows).toEqual([]);
    // A role of the user's own answers the question.
    expect(accept(own, 5).needs).not.toHaveProperty("roles");
    expect(accept(own, 6)).toMatchObject({ design: own.design, security: { auth: ["emailPassword"] } });
    expect(accept(own, 6).security).not.toHaveProperty("controls");
  });

  it("asks for a type itself, then takes its core features and the theme with its palette, and leaves the layout to the AI", () => {
    expect(accept({}, 1)).toEqual({ targets: ["web"] });
    expect(accept({ template: "company" }, 1)).toEqual({ template: "company", targets: ["web"], features: featuresFor("company").filter((f) => f.core).map((f) => f.id) });
    const { theme } = resolve({ template: "company" });
    expect(accept({ template: "company" }, 2)).toEqual({ template: "company", theme });
    const themed: WizardOverrides = { template: "company", theme: theme! };
    expect(accept(themed, 2)).toBe(themed);
    expect(accept({ template: "saas", theme: { themeId: "neon", paletteId: "" } }, 2).theme).toEqual({ themeId: "neon", paletteId: "neon-cyber" });
    const own = { themeId: "neon", paletteId: "neon-acid" } as const;
    expect(accept({ template: "saas", theme: own }, 2).theme).toEqual(own);
  });

  it("answers a question that is asked again, and keeps what may fit again later", () => {
    const own: WizardOverrides = { template: "company", needs: { roles: ["seller"] }, ux: { flows: ["guestCheckout"] } };
    expect(resolve(own).missing).toContain("roles");
    expect(accept(own, 5).needs!.roles).toEqual(["seller", "guest"]);
    expect(resolve(accept(own, 5)).missingByStep[5]).toEqual([]);
    // An optional answer that fits no more is still an answer.
    expect(accept(own, 4).ux!.flows).toEqual(["guestCheckout"]);
  });

  it("claims nothing where there is no suggestion", () => {
    const custom = accept({ template: "custom" }, 6);
    expect(custom.security).not.toHaveProperty("data");
    expect(resolve(custom).missingByStep[6]).toEqual(["data"]);
    expect(accept({ template: "custom" }, 5).needs).not.toHaveProperty("integrations");
  });
});

describe("suggestedFields", () => {
  const shop: WizardOverrides = { template: "e-commerce", features: ["checkout", "promoCodes"], theme: { themeId: "neon", paletteId: "" } };

  it("lists the optional questions nobody answered, in the order of the steps, with the suggestion in words", () => {
    const list = suggestedFields(resolve(shop), dictId);
    expect(list.map(({ path }) => path)).toEqual([
      "theme.palette", "layoutId",
      "design.imagery", "design.iconStyle", "design.density", "design.textScale", "design.motionLevel", "design.brand.logo", "design.content.source",
      "ux.devicePriority", "ux.accessibility.level", "ux.tone", "ux.flows", "ux.help", "ux.connection",
      "needs.integrations", "needs.scale.users", "needs.scale.release",
      "security.regulations", "security.ops", "security.retention",
    ]);
    // Without a suggestion nothing is used, so these are no part of it.
    expect(emptyFields(resolve(shop), dictId).map(({ step, path }) => [step, path])).toEqual([[4, "ux.accessibility.extras"], [5, "needs.laterFeatures"]]);
    expect([...new Set(list.map(({ step }) => step))]).toEqual([2, 3, 4, 5, 6]);
    const at = (path: string) => list.find((field) => field.path === path);
    expect(at("theme.palette")).toEqual({ step: 2, path: "theme.palette", label: "Palet warna", value: dictId.wizard.palettes["neon-cyber"] });
    expect(at("needs.integrations")).toEqual({ step: 5, path: "needs.integrations", label: "Integrasi", value: "Pembayaran" });
    expect([at("layoutId")?.label, at("layoutId")?.value]).toEqual(["Gaya tata letak", "AI yang memilih"]);
    expect(suggestedFields(resolve(shop), dict).find(({ path }) => path === "layoutId")).toMatchObject({ label: "Layout style", value: "chosen by the AI" });
  });

  it("leaves out what is chosen, still required, or not on offer", () => {
    expect(paths({ ...shop, ux: { flows: [], tone: "casual" } })).not.toEqual(expect.arrayContaining(["ux.flows"]));
    expect(paths(withOverride(shop, "layoutId", "auto"))).not.toContain("layoutId");
    // The palette goes with the theme, which is asked for by itself.
    expect(paths({ ...shop, theme: undefined })).not.toContain("theme.palette");
    const saas = paths({ template: "saas", features: featuresFor("saas").filter((f) => f.core).map((f) => f.id) });
    expect(saas).not.toContain("layoutId");
    expect(saas).not.toContain("needs.laterFeatures");
    expect(paths({ template: "custom" })).toContain("layoutId");
  });
});
