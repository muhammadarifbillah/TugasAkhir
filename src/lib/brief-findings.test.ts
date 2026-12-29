import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { EditBriefProject } from "./brief-edit";
import { briefFindings } from "./brief-findings";
import { fmt } from "./format";
import type { Dictionary } from "./i18n";
import { resolveWizard, type WizardOverrides } from "./wizard-model";

const dicts: [string, Dictionary][] = [["English", en as unknown as Dictionary], ["Indonesian", id as unknown as Dictionary]];

const chosen: WizardOverrides = {
  template: "e-commerce",
  features: ["cart", "checkout"],
  targets: ["web", "mobile"],
  theme: { themeId: "smooth", paletteId: "smooth-peach" },
  design: { colorMode: "light", navigation: "bottomNav" },
  ux: { primaryGoal: "buy", devicePriority: "mobileFirst", contentLanguages: ["en"] },
  needs: { roles: ["guest", "customer"], stack: { mode: "custom", framework: "Laravel" } },
  security: { level: "standard", auth: ["emailPassword"], data: ["contact", "payment", "location", "usage"] },
  idea: { problem: "Shopping is slow", audience: "Busy parents" },
  name: "Sari",
};
const project = (change: Partial<WizardOverrides> = {}): EditBriefProject => {
  const payload = resolveWizard({ ...chosen, ...change }, dicts[0][1]).payload!;
  return { ...payload, features: payload.features! };
};
const bare: EditBriefProject = {
  template: "e-commerce", features: [], theme: null, targets: [], needs: null, designPrefs: null, uxPrefs: null, security: null, idea: null,
  name: "Old", description: "", scopeRequirements: "", uiPreferences: "", outputLanguage: "en",
};
const missing = (dict: Dictionary) => [
  { id: "idea.problem", kind: "missing", text: dict.wizard.idea.problem.label, tab: "details" },
  { id: "idea.audience", kind: "missing", text: dict.wizard.idea.audience.label, tab: "details" },
  { id: "stack", kind: "missing", text: dict.wizard.coverage.stack, tab: "needs" },
];

describe.each(dicts)("briefFindings in %s", (_, dict) => {
  it("finds nothing in a complete brief without contradictions", () => {
    expect(briefFindings(project(), dict)).toEqual([]);
  });

  it("words each contradiction as the wizard does, with the tab where it is solved", () => {
    const design = { ...chosen.design, motionLevel: "expressive", textScale: "large", density: "compact" } as const;
    const ux = { ...chosen.ux, accessibility: { level: "AAA" }, contentLanguages: ["id", "en"] } as const;
    const found = briefFindings(
      project({ design, ux: { ...ux, contentLanguages: [...ux.contentLanguages] }, needs: { roles: ["guest"], stack: { mode: "custom" } }, security: { ...chosen.security, auth: ["none"] } }),
      dict,
    );
    const { warnings: w, security } = dict.wizard;
    expect(found).toEqual([
      { id: "motionVsA11y", kind: "conflict", text: w.motionVsA11y, tab: "design" },
      { id: "largeTextCompact", kind: "conflict", text: w.largeTextCompact, tab: "design" },
      { id: "translationEffort", kind: "conflict", text: w.translationEffort, tab: "ux" },
      // An own stack without anything in it is a contradiction, not a second time a gap.
      { id: "emptyStack", kind: "conflict", text: w.emptyStack, tab: "needs" },
      { id: "sensitiveNoLogin", kind: "conflict", text: security.warnings.sensitiveNoLogin, tab: "security" },
    ]);
  });

  it("names the controls behind a warning", () => {
    const stored = project();
    const security = stored.security as { controls: string[] };
    const off = "baseline.httpsHeaders";
    const found = briefFindings({ ...stored, security: { ...security, controls: security.controls.filter((c) => c !== off) } }, dict);
    const names = dict.wizard.security.controls[off].name;
    expect(found).toEqual([{ id: "requiredOff", kind: "conflict", text: fmt(dict.wizard.security.warnings.requiredOff, { names }), tab: "security" }]);
  });

  it("finds data the features handle that nobody ticked, but reads an older project as it always has", () => {
    const { data, warnings } = dict.wizard.security;
    const none = project({ security: { ...chosen.security, data: [] } });
    const names = (["contact", "payment", "location", "usage"] as const).map((tag) => data.items[tag].name).join(", ");
    expect(briefFindings(none, dict)).toEqual([{ id: "noDataMismatch", kind: "conflict", text: `${fmt(warnings.noDataMismatch, { names })} ${warnings.noDataControls}`, tab: "security" }]);
    // Before `off` was stored, only the ticked data counted.
    const older = { ...none, security: { ...(none.security as object), off: undefined } };
    expect(briefFindings(older, dict)).toEqual([{ id: "paymentMismatch", kind: "conflict", text: warnings.paymentMismatch, tab: "security" }]);
  });

  it("lists the empty problem, target users and stack", () => {
    expect(briefFindings(project({ idea: { value: "Fast", problem: "  " }, needs: { roles: ["guest"], stack: { mode: "ai" } } }), dict)).toEqual(missing(dict));
  });

  it("copes with columns that are empty or cannot be read, and never reports a suggestion as the user's choice", () => {
    expect(briefFindings(bare, dict)).toEqual(missing(dict));
    for (const broken of ["text", 7, [], { level: "none" }, { roles: "admin", stack: null }]) {
      expect(briefFindings({ ...bare, theme: broken, needs: broken, designPrefs: broken, uxPrefs: broken, security: broken, idea: broken }, dict)).toEqual(missing(dict));
    }
    expect(briefFindings({ ...bare, template: null }, dict)).toEqual(missing(dict));
    // The suggested payment data does not match these needs, but nobody chose it.
    const needs = { roles: ["guest"], integrations: [], stack: { mode: "ai" } };
    expect(briefFindings({ ...bare, features: ["cart", "checkout"], needs }, dict)).toEqual(missing(dict));
  });
});
