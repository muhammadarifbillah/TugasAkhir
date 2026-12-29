/** Another site type in the wizard: what goes on with it, and what the user has to be told. */
import type { ResolvedWizard, UnusualChoice, WizardAdjustment, WizardOverrides } from "./wizard-model";

/**
 * The choices for another type or other features. What does not fit stays among them: the resolver leaves it out and says so.
 * The roles and the security step start over with the type: those of a portfolio must not become those of a clinic unnoticed.
 * Without a type, for one that is taken back, so do the features.
 */
export function withType(overrides: WizardOverrides, template: string | undefined, features: string[] | null): WizardOverrides {
  const next = { ...overrides, template, features: features ?? undefined };
  if (template === overrides.template) return next;
  return { ...next, needs: next.needs && { ...next.needs, roles: undefined, customRoles: undefined }, security: undefined };
}

export interface TypeChange {
  /** Questions with choices that no longer fit, each with its reason. */
  dropped: WizardAdjustment[];
  /** How many choices those are. */
  count: number;
  /** Choices that stay, although nothing of the new type calls for them. */
  kept: UnusualChoice[];
  /** The roles that were chosen and are asked again: ids, and the user's own words. */
  rolesCleared: string[] | null;
  securityCleared: boolean;
  /** Over other types back at the first one. */
  isBack: boolean;
  /** Only when the type was taken back: whether it had features, which went with it. */
  featuresCleared?: boolean;
}

/** The choices of the user from before that nothing calls for any more. One made since is left out: the user has just made it. */
export function newlyUnusual(before: ResolvedWizard, after: ResolvedWizard): UnusualChoice[] {
  const wasUnusual = (path: string, value: string) => before.unusual.some((u) => u.path === path && u.values.includes(value));
  const wasChosen = (path: string, value: string) => {
    const values = path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], before) as string[];
    return before.meta[path].source !== "auto" && values.includes(value);
  };
  return after.unusual
    .map(({ path, values }) => ({ path, values: values.filter((value) => wasChosen(path, value) && !wasUnusual(path, value)) }))
    .filter(({ values }) => values.length > 0);
}

/** What the choices of the user lost between two types; null when there is nothing to tell. */
export function typeChange(before: ResolvedWizard, after: ResolvedWizard): TypeChange | null {
  const wasOut = (path: string, value: string) => before.adjustments.some((a) => a.path === path && a.dropped?.some((d) => d.value === value));
  const newlyOut = ({ path, dropped = [] }: WizardAdjustment) => dropped.filter(({ value }) => !wasOut(path, value)).length;
  const dropped = after.adjustments.filter((a) => newlyOut(a) > 0);
  const kept = newlyUnusual(before, after);
  const isCleared = (path: RegExp) => {
    const chosen = ({ meta }: ResolvedWizard) => Object.entries(meta).some(([key, { source }]) => path.test(key) && source !== "auto");
    return chosen(before) && !chosen(after);
  };
  const roles = [...before.needs.roles, ...before.needs.customRoles];
  const rolesCleared = isCleared(/^needs\.(roles|customRoles)$/) && roles.length > 0 ? roles : null;
  const securityCleared = isCleared(/^security\./);
  // Taking the type back is always told, as that itself can be undone.
  const released = after.template === null && { featuresCleared: before.keyChoices.features };
  if (!released && dropped.length + kept.length === 0 && !rolesCleared && !securityCleared) return null;
  return { dropped, count: dropped.reduce((n, a) => n + newlyOut(a), 0), kept, rolesCleared, securityCleared, isBack: before.template === after.template, ...released };
}
