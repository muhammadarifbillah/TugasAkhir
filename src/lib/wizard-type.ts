/** Another site type in the wizard: what goes on with it, and what the user has to be told. */
import type { ResolvedWizard, WizardAdjustment, WizardOverrides } from "./wizard-model";

/**
 * The choices for another type or other features. What does not fit stays among them: the resolver leaves it out and says so.
 * The security step starts over with the type: a level chosen for a portfolio must not become that of a clinic unnoticed.
 */
export function withType(overrides: WizardOverrides, template: string, features: string[] | null): WizardOverrides {
  return { ...overrides, template, features: features ?? undefined, ...(template === overrides.template ? {} : { security: undefined }) };
}

export interface TypeChange {
  /** Choices that no longer fit, each with its reason. */
  dropped: WizardAdjustment[];
  securityCleared: boolean;
}

/** What the choices of the user lost between two types; null when nothing went. */
export function typeChange(before: ResolvedWizard, after: ResolvedWizard): TypeChange | null {
  const wasOut = (path: string, value: string) => before.adjustments.some((a) => a.path === path && a.dropped?.some((d) => d.value === value));
  const dropped = after.adjustments.filter((a) => a.dropped?.some(({ value }) => !wasOut(a.path, value)));
  const hasSecurity = ({ meta }: ResolvedWizard) => Object.entries(meta).some(([path, { source }]) => path.startsWith("security.") && source !== "auto");
  const securityCleared = hasSecurity(before) && !hasSecurity(after);
  return dropped.length > 0 || securityCleared ? { dropped, securityCleared } : null;
}
