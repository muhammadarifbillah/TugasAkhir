/** A stored project as choices of the wizard. */
import { draftDictionary } from "./brief-view";
import { parseDesignPrefs } from "./design-prefs";
import type { Dictionary } from "./i18n";
import { isLayoutId } from "./layout-styles";
import { normalizeTargets } from "./platform";
import { IDEA_FIELDS, parseIdea, type ProjectIdea } from "./project-idea";
import { parseNeeds, type ProjectNeeds } from "./project-needs";
import { safeParse } from "./safe-parse";
import { parseSecurity, protectedProfile, savedProfile, type ProjectSecurity, type SecurityProfile } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { themeById } from "./site-themes";
import { parseUxPrefs } from "./ux-prefs";
import type { NeedsOverrides, SavedProjectChoices, WizardOverrides } from "./wizard-model";
import { coreFeatures } from "./wizard-resolve";

/** Only where the stored state differs from today's rules for the stored choices; every other control keeps following them. */
function savedControls(saved: SavedProjectChoices, needs: ProjectNeeds | null, security: ProjectSecurity): Record<string, boolean | "waived"> {
  const category = categoryForTemplate(saved.template)?.id ?? null;
  const choices = {
    category,
    features: Array.isArray(saved.features) ? saved.features : coreFeatures(category),
    ...(needs ? { roles: needs.roles, integrations: needs.integrations } : {}),
    security,
  };
  const automatic = ({ controls }: SecurityProfile) => controls.filter((c) => c.status !== "optional").map((c) => c.id);
  // In an older project what only the features call for was not switched off: it was never listed. Where it is on, it came with them.
  const [listed, withFeatures] = [automatic(savedProfile(choices)), automatic(protectedProfile(choices))];
  return Object.fromEntries([
    ...(security.off ?? []).map((id) => [id, false] as const),
    ...listed.filter((id) => !security.controls.includes(id)).map((id) => [id, false] as const),
    ...security.controls.filter((id) => !withFeatures.includes(id)).map((id) => [id, true] as const),
    ...security.waived.map((id) => [id, "waived"] as const),
  ]);
}

/** The known fields of a stored idea that parseIdea refuses as a whole. */
function readableIdea(raw: unknown): ProjectIdea | null {
  const stored = (raw ?? {}) as Record<string, unknown>;
  const known = IDEA_FIELDS.filter((field) => typeof stored[field] === "string" && stored[field]);
  return known.length > 0 ? Object.fromEntries(known.map((field) => [field, stored[field]])) : null;
}

/**
 * A stored project (or the last choices) as overrides; missing and malformed parts are left out.
 * With `dicts`, requirements that are still the automatic draft in one of those languages keep following the choices;
 * pass only the language the caller resolves in, or the draft changes language.
 */
export function overridesFromSaved(saved: SavedProjectChoices, dicts: readonly Dictionary[] = []): WizardOverrides {
  const out: WizardOverrides = {};
  if (saved.template) out.template = saved.template;
  if (Array.isArray(saved.features)) out.features = saved.features.filter((f): f is string => typeof f === "string");
  const targets = normalizeTargets(saved.targets);
  if (targets.length > 0) out.targets = targets;

  const theme = saved.theme as { themeId?: unknown; paletteId?: unknown; layoutId?: unknown } | null | undefined;
  const known = themeById(String(theme?.themeId));
  if (known) out.theme = { themeId: known.id, paletteId: typeof theme?.paletteId === "string" ? theme.paletteId : "" };
  if (isLayoutId(theme?.layoutId)) out.layoutId = theme.layoutId;

  const design = safeParse(() => parseDesignPrefs(saved.designPrefs));
  if (design) out.design = design;
  const ux = safeParse(() => parseUxPrefs(saved.uxPrefs));
  if (ux) out.ux = ux;
  const needs = safeParse(() => parseNeeds(saved.needs));
  if (needs) {
    const stack: NeedsOverrides["stack"] = { ...needs.stack };
    delete (stack as { hosting?: string }).hosting;
    out.needs = { ...needs, stack };
  }
  const security = safeParse(() => parseSecurity(saved.security));
  if (security) {
    const { level, auth, data, regulations, ops, retention, aiNotes } = security;
    out.security = { level, auth, data, regulations, ops, retention, controls: savedControls(saved, needs, security), aiNotes };
  }
  const idea = safeParse(() => parseIdea(saved.idea)) ?? readableIdea(saved.idea);
  if (idea) out.idea = idea;

  if (typeof saved.name === "string") out.name = saved.name;
  if (typeof saved.description === "string") out.description = saved.description;
  if (typeof saved.uiPreferences === "string") out.uiPreferences = saved.uiPreferences;
  if (typeof saved.outputLanguage === "string") out.outputLanguage = saved.outputLanguage;
  const { scopeRequirements: stored } = saved;
  const automatic = stored && draftDictionary(stored, { ...saved, template: saved.template ?? null, features: saved.features }, dicts);
  if (typeof stored === "string" && !automatic) out.requirements = stored;
  return out;
}
