import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "./i18n";
import { sanitizeOverrides } from "./wizard-draft";
import { adjustmentText, resolveWizard, type WizardOverrides } from "./wizard-model";
import { OPTION_GROUPS, OPTION_PATHS } from "./wizard-options";
import { withoutChoice } from "./wizard-release";
import { acceptSuggestions } from "./wizard-suggest";

const dict = en as unknown as Dictionary;
const resolve = (overrides: WizardOverrides) => resolveWizard(overrides, dict);
const full: WizardOverrides = ([1, 2, 3, 4, 5, 6] as const).reduce((o, step) => acceptSuggestions(o, resolve(o), step), {
  template: "e-commerce", features: ["cart", "checkout", "promoCodes"], targets: ["web", "mobile"], layoutId: "visual", name: "Sari",
  ux: { accessibility: { extras: ["highContrast"] } },
  needs: { laterFeatures: ["promoCodes"] },
} as WizardOverrides);

describe("a choice taken back", () => {
  it("leaves its group open, as if it was never answered, and every other choice alone", () => {
    for (const path of ["features", "theme", "theme.palette", "layoutId", ...OPTION_GROUPS.map((group) => OPTION_PATHS[group])]) {
      expect(resolve(full).meta[path]?.source, path).not.toBe("auto");
      const without = withoutChoice(full, path);
      const { meta, theme } = resolve(without);
      expect(meta[path]?.source ?? "auto", path).toBe("auto");
      if (path === "theme.palette") expect(theme?.themeId).toBe(full.theme!.themeId);
      // The same after a reload.
      const draft = sanitizeOverrides(JSON.parse(JSON.stringify(without)));
      expect(resolve(draft).payload, path).toEqual(resolve(without).payload);
      expect(resolve(draft).missing, path).toEqual(resolve(without).missing);
      // Choosing the suggestions again brings back no less than there was.
      const again = ([1, 2, 3, 4, 5, 6] as const).reduce((o, step) => acceptSuggestions(o, resolve(o), step), without);
      expect(resolve(again).missing, path).toEqual([]);
    }
  });

  it("takes along what is typed in the group, and a theme its palette", () => {
    const own: WizardOverrides = { theme: { themeId: "minimal", paletteId: "minimal-ink" }, needs: { roles: ["guest"], customRoles: ["Cashier"], stack: { mode: "custom", framework: "Rails" }, integrations: ["email"] } };
    expect(withoutChoice(own, "needs.roles").needs).toEqual({ stack: own.needs!.stack, integrations: ["email"] });
    expect(withoutChoice(own, "needs.stack.mode").needs).toEqual({ roles: ["guest"], customRoles: ["Cashier"], integrations: ["email"] });
    expect(withoutChoice(own, "theme")).toEqual({ needs: own.needs });
    expect(withoutChoice(own, "theme.palette").theme).toEqual({ themeId: "minimal", paletteId: "" });
    // Typed beside a choice and still on screen, so it stays.
    const content: WizardOverrides = { design: { content: { source: "mine", references: ["https://a.example"] } } };
    expect(withoutChoice(content, "design.content.source")).toEqual({ design: { content: { references: ["https://a.example"] } } });
  });

  it("names what depended on it, which comes back with it", () => {
    const own: WizardOverrides = { ...full, targets: ["mobile"], design: { ...full.design, navigation: "bottomNav" }, ux: { ...full.ux, devicePriority: "mobileFirst" } };
    expect(resolve(own).adjustments).toEqual([]);
    const without = resolve(withoutChoice(own, "targets"));
    expect(without.adjustments.map(({ path }) => path)).toEqual(["design.navigation", "ux.devicePriority"]);
    for (const a of without.adjustments) expect(adjustmentText(a, without, dict)).toContain(dict.wizard.locks.needsMobile);
    const features = resolve(withoutChoice({ ...full, ux: { ...full.ux, flows: ["guestCheckout"] } }, "features"));
    expect(features.adjustments.map(({ path }) => path)).toContain("needs.laterFeatures");
    expect(resolve({ ...withoutChoice(own, "targets"), targets: ["mobile"] }).adjustments).toEqual([]);
  });
});
