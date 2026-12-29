import { withOverride, type WizardOverrides } from "./wizard-model";

/** What a group holds beside the choice at its own path. */
const WITH: Record<string, string[]> = {
  "needs.roles": ["needs.roles", "needs.customRoles"],
  "needs.stack.mode": ["needs.stack"],
};

/** The choices without those of one group, by its path in ResolvedWizard.meta; a theme takes its palette along. */
export function withoutChoice(overrides: WizardOverrides, path: string): WizardOverrides {
  // A theme needs a palette, and "" stands for none picked.
  if (path === "theme.palette") return overrides.theme ? { ...overrides, theme: { ...overrides.theme, paletteId: "" } } : overrides;
  return (WITH[path] ?? [path]).reduce((next, each) => withOverride(next, each, undefined), overrides);
}
