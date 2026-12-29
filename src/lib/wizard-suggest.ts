/** What nobody has chosen yet: the suggestions as choices of the user, and the list of what will use them. */
import type { Dictionary } from "./i18n";
import { hasFlexiblePages } from "./page-roles";
import {
  REQUIRED_CHOICES,
  previewContext,
  wizardDetail,
  withOverride,
  type ResolvedWizard,
  type WizardOverrides,
  type WizardStep,
} from "./wizard-model";
import { OPTION_GROUPS, OPTION_PATHS, optionSelection, optionsFor, suggestedValues } from "./wizard-options";
import { coreFeatures } from "./wizard-resolve";

const SECTION_STEPS: Record<string, WizardStep> = { design: 3, ux: 4, needs: 5, security: 6 };
const stepOf = (path: string) => SECTION_STEPS[path.split(".")[0]] ?? 1;

const isOpen = (resolved: ResolvedWizard, path: string) => resolved.meta[path]?.source === "auto";
/** The open questions of a step that have a suggestion, by their path, with the choices it stands for. */
export function openSuggestions(resolved: ResolvedWizard, step: WizardStep): { path: string; values: string[] }[] {
  const { theme, category } = resolved;
  if (step === 2) {
    // Not the layout: the style FUSE recommends is another one than leaving it to the AI, which an open question already does.
    return [
      ...(theme && isOpen(resolved, "theme") ? [{ path: "theme", values: [theme.themeId] }] : []),
      ...(theme && (isOpen(resolved, "theme") || isOpen(resolved, "theme.palette")) ? [{ path: "theme.palette", values: [theme.paletteId] }] : []),
    ];
  }
  const context = previewContext(resolved);
  const missing = REQUIRED_CHOICES.filter(({ id }) => resolved.missing.includes(id)).map(({ path }) => path);
  const groups = OPTION_GROUPS.map((group) => ({ path: OPTION_PATHS[group], values: suggestedValues(group, context) }));
  return [{ path: "features", values: coreFeatures(category) }, ...groups].filter(
    // A required question can be open again with a choice that fits no more.
    ({ path, values }) => stepOf(path) === step && values.length > 0 && (path === "features" ? category !== null && missing.includes(path) : isOpen(resolved, path) || missing.includes(path)),
  );
}

/** Writes the suggestions for what is still open in one step as choices of the user; the same object when there are none. */
export function acceptSuggestions(overrides: WizardOverrides, resolved: ResolvedWizard, step: WizardStep): WizardOverrides {
  return openSuggestions(resolved, step).reduce((next, { path, values }) => {
    if (path === "theme" || path === "theme.palette") return { ...next, theme: resolved.theme };
    const single = OPTION_GROUPS.some((group) => OPTION_PATHS[group] === path && optionSelection(group) === "radio");
    if (single) return withOverride(next, path, values[0]);
    // What does not fit now stays among the choices, as when the user ticks something beside it.
    const own = path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], next) as string[] | undefined;
    return withOverride(next, path, [...(own ?? []), ...values]);
  }, overrides);
}

export interface OpenField {
  step: WizardStep;
  path: string;
  label: string;
  value: string;
}

/** The optional questions that nobody answered, in the order of the steps: those with a suggestion, or those without. */
function openFields(resolved: ResolvedWizard, dict: Dictionary, hasSuggestion: boolean): OpenField[] {
  const { layoutLabel, layoutByAi } = dict.wizard.details;
  const groups = new Map(OPTION_GROUPS.map((group) => [OPTION_PATHS[group], group]));
  const context = previewContext(resolved);
  const isListed = (path: string) => {
    if (path === "theme.palette") return hasSuggestion && resolved.keyChoices.theme;
    // No question where all pages of the type are fixed.
    if (path === "layoutId") return hasSuggestion && (resolved.category === null || hasFlexiblePages(resolved.category));
    const group = groups.get(path);
    if (!group || REQUIRED_CHOICES.some((r) => r.path === path) || optionsFor(group, context).length === 0) return false;
    return suggestedValues(group, context).length > 0 === hasSuggestion;
  };
  return wizardDetail(resolved, dict).flatMap(({ rows }, i) =>
    rows
      .filter(({ key, source }) => source === "auto" && isListed(key))
      .map(({ key, label, value }) => ({ step: (i + 1) as WizardStep, path: key, ...(key === "layoutId" ? { label: layoutLabel, value: layoutByAi } : { label, value }) })),
  );
}

/** With what is used for each. */
export const suggestedFields = (resolved: ResolvedWizard, dict: Dictionary) => openFields(resolved, dict, true);
/** For which nothing is used. */
export const emptyFields = (resolved: ResolvedWizard, dict: Dictionary) => openFields(resolved, dict, false);
