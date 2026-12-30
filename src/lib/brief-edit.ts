/**
 * Editing the brief of a stored project, without any UI: what the tabs of the dialog show and what the PATCH sends.
 */
import { storedDraft } from "./brief-view";
import type { Dictionary } from "./i18n";
import { parseNeeds } from "./project-needs";
import { safeParse } from "./safe-parse";
import { parseSecurity } from "./security-controls";
import { previewContext, resolveWizard, withOverride, type ResolvedWizard, type WizardAdjustment, type WizardOverrides } from "./wizard-model";
import { OPTION_GROUPS, OPTION_PATHS, optionSelection, optionsFor, type OptionGroup } from "./wizard-options";
import { misfit, type Keep } from "./wizard-resolve";
import { newlyUnusual } from "./wizard-type";

export interface EditBriefProject {
  template: string | null;
  features: string[];
  theme: unknown;
  targets: string[];
  needs: unknown;
  designPrefs: unknown;
  uxPrefs: unknown;
  security: unknown;
  idea: unknown;
  name: string;
  description: string;
  scopeRequirements: string;
  uiPreferences: string;
  outputLanguage: string;
}

type NullableText = "description" | "scopeRequirements" | "uiPreferences";

/** A project row as the dialog edits it. */
export function storedBrief(
  project: Omit<EditBriefProject, NullableText | "features"> & Record<NullableText, string | null> & { features: unknown },
): EditBriefProject {
  return {
    template: project.template,
    features: Array.isArray(project.features) ? (project.features as string[]) : [],
    theme: project.theme,
    targets: project.targets,
    needs: project.needs,
    designPrefs: project.designPrefs,
    uxPrefs: project.uxPrefs,
    security: project.security,
    idea: project.idea,
    name: project.name,
    description: project.description ?? "",
    scopeRequirements: project.scopeRequirements ?? "",
    uiPreferences: project.uiPreferences ?? "",
    outputLanguage: project.outputLanguage,
  };
}

/** The sections with choices, and the column each is stored in. */
const SECTIONS = { design: "designPrefs", ux: "uxPrefs", needs: "needs", security: "security" } as const;
export type SectionId = keyof typeof SECTIONS;
export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];

export const sameItems = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item) => b.includes(item));
/** A list of options has no order: unticking and ticking again is no change. Only the user's own words are kept in order. */
const canonical = (value: unknown) =>
  JSON.stringify(value, (key, v) =>
    Array.isArray(v) && key !== "references" && key !== "customRoles" && v.every((item) => typeof item === "string") ? [...v].sort() : v,
  );
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
export const inSection = (id: SectionId) => (a: WizardAdjustment) => a.path.startsWith(`${id}.`);

/** Hosting is no longer asked, but what an older project says about it stays. */
function storedHosting(needs: unknown): string | undefined {
  const stack = safeParse(() => parseNeeds(needs))?.stack;
  return stack?.mode === "custom" ? stack.hosting : undefined;
}

type KeptOptions = Partial<Record<OptionGroup, readonly string[]>>;

/** The stored values of every group, where `stays` says so. */
function storedOptions(saved: WizardOverrides, stays: (group: OptionGroup, value: string) => boolean = () => true): KeptOptions {
  const at = (path: string) => path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], saved);
  return Object.fromEntries(
    OPTION_GROUPS.map((group) => [group, [at(OPTION_PATHS[group]) ?? []].flat().filter((value): value is string => stays(group, value as string))]),
  );
}

/**
 * What the tabs show and what the PATCH sends, from the same values. The body holds only what was changed; the rest stays
 * in the database exactly as it is, whatever it is.
 */
export function editBrief(
  brief: EditBriefProject,
  saved: WizardOverrides,
  chosen: WizardOverrides,
  dict: Dictionary,
  /** Sections without stored choices whose suggestions the user wants saved. */
  accepted: readonly SectionId[] = [],
) {
  // Ticked and unticked again, where none is stored: that is no other platform than before.
  const overrides = saved.targets || chosen.targets?.length ? chosen : { ...chosen, targets: undefined };
  const stored = storedOptions(saved);
  const parsedSecurity = saved.security && safeParse(() => parseSecurity(brief.security));
  // With `off` its controls are worked out the same way as here.
  const olderSecurity = parsedSecurity && !parsedSecurity.off ? parsedSecurity : undefined;
  const status = new Map(resolveWizard(saved, dict, { keep: stored, asStored: olderSecurity }).profile.controls.map((c) => [c.id, c.status]));
  const controls = Object.entries(saved.security?.controls ?? {});
  const controlsWith = (fits: (id: string, choice: boolean | "waived") => boolean) => controls.filter(([id, choice]) => fits(id, choice)).map(([id]) => id);
  // One that was only recommended comes on when a change makes it required.
  const controlsOff = controlsWith((id, choice) => choice === false && status.get(id) === "required");
  const controlsOn = controlsWith((id, choice) => choice === true && !status.has(id));
  const waived = controlsWith((id, choice) => choice === "waived" && status.get(id) !== "required");
  const before = resolveWizard(saved, dict, { keep: { ...stored, controlsOff, controlsOn, waived }, asStored: olderSecurity });

  const now = resolveWizard(overrides, dict, { keep: stored });
  // These decide the controls, which are worked out anew with them; another level resets them all.
  const sameControls =
    now.security.level === before.security.level &&
    sameItems(now.security.data, before.security.data) &&
    sameItems(now.features, before.features) &&
    sameItems(now.needs.integrations, before.needs.integrations);
  const asStored = sameControls ? olderSecurity : undefined;
  const [then, today] = [previewContext(before), previewContext(now)];
  const sameRoles = sameItems(now.needs.roles, before.needs.roles) && sameItems(now.needs.customRoles, before.needs.customRoles);
  // A stored value stays whatever locks it, unless it did fit and this edit is what locks it. Other roles ask for a login anew.
  const stays = (group: OptionGroup, value: string) => !misfit(group, value, today) || (misfit(group, value, then) !== null && (group !== "auth" || sameRoles));
  const keep: Keep = { ...storedOptions(saved, stays), controlsOff };
  // Pointed out beside the choices: what no longer fits. Not the user's own roles and goal, and a login is never advised away.
  const fitted = resolveWizard(overrides, dict, {
    asStored,
    keep: { targets: keep.targets, roles: keep.roles, primaryGoal: keep.primaryGoal, auth: keep.auth?.filter((method) => method !== "none"), controlsOff },
  });
  const sameFeatures = sameItems(now.features, before.features);
  const sameSite =
    sameFeatures && sameItems(now.needs.roles, before.needs.roles) && sameItems(now.needs.integrations, before.needs.integrations);
  const keepAll: Keep = {
    ...keep,
    // The server refuses to postpone a feature that is not in the list it is sent.
    ...(sameFeatures ? {} : { laterFeatures: [] }),
    ...(sameSite ? { controlsOn } : {}),
    waived,
  };
  const kept = resolveWizard(overrides, dict, { keep: keepAll, asStored });
  const sent = SECTION_IDS.filter((id) => {
    // An older project gets `off` along with a change of its security, never by itself.
    if (id === "security" && olderSecurity) return !same({ ...kept.security, off: undefined }, before.security);
    if (saved[id]) return !same(kept[id], before[id]);
    // Without stored choices, only what differs from the suggestions was chosen.
    if (accepted.includes(id)) return true;
    return overrides[id] !== undefined && !same(kept[id], resolveWizard({ ...overrides, [id]: undefined }, dict, { keep: keepAll })[id]);
  });
  // Both are fine in the database, but the server refuses them in a section that is sent.
  const resolved = resolveWizard(overrides, dict, {
    asStored,
    keep: {
      ...keepAll,
      ...(sent.includes("needs") ? { laterFeatures: keepAll.laterFeatures?.filter((f) => overrides.features?.includes(f)) } : {}),
      ...(sent.includes("security") ? { waived: [] } : {}),
    },
  });

  const adjustments = resolved.adjustments.filter((a) => SECTION_IDS.some((id) => inSection(id)(a)));
  /** Shown and sent as stored, although today's rules would give `to`. */
  const stale = fitted.adjustments
    .filter((a) => a.path === "features" || (SECTION_IDS.some((id) => inSection(id)(a)) && !adjustments.some((b) => b.path === a.path)))
    // Without "No login" the site needs one.
    .map((a) => (a.path === OPTION_PATHS.auth && !a.to ? { ...a, to: optionsFor("auth", today).filter((o) => o.recommended).map((o) => o.value).join() } : a));

  const hosting = storedHosting(brief.needs);
  const { content, ...design } = resolved.design;
  const edited: Record<SectionId, unknown> = {
    // A project stored without content choices does not get them by way of another design choice.
    design: saved.design && !saved.design.content && same(content, before.design.content) ? design : { ...design, content },
    ux: resolved.ux,
    needs: resolved.needs.stack.mode === "custom" && hosting ? { ...resolved.needs, stack: { ...resolved.needs.stack, hosting } } : resolved.needs,
    security: resolved.security,
  };
  const ifSent = (id: SectionId) => (sent.includes(id) ? edited[id] : undefined);
  const name = resolved.name.trim();
  const body = {
    name: name === brief.name.trim() ? undefined : name,
    description: overrides.description === saved.description ? undefined : resolved.description,
    uiPreferences: overrides.uiPreferences === saved.uiPreferences ? undefined : resolved.uiPreferences,
    targets: same(overrides.targets ?? [], saved.targets ?? []) ? undefined : resolved.targets,
    features: same(overrides.features ?? [], saved.features ?? []) ? undefined : resolved.features,
    designPrefs: ifSent("design"),
    uxPrefs: ifSent("ux"),
    needs: ifSent("needs"),
    security: ifSent("security"),
    idea: same(resolved.idea, before.idea) ? undefined : resolved.idea,
  };
  // What was already empty is no reason to hold back a change of something else.
  const roles = ({ needs }: ResolvedWizard) => [...needs.roles, ...needs.customRoles];
  const emptied = (
    [
      ["name", body.name === ""],
      ["targets", body.targets?.length === 0],
      ["ux.contentLanguages", resolved.ux.contentLanguages.length === 0 && before.ux.contentLanguages.length > 0],
      ["needs.roles", roles(resolved).length === 0 && roles(before).length > 0],
      ["security.auth", resolved.security.auth.length === 0 && before.security.auth.length > 0],
    ] as const
  ).flatMap(([path, empty]) => (empty ? [path] : []));
  const written = brief.scopeRequirements ?? "";
  const redrafted = saved.requirements !== undefined || !written || ["features", "targets", "needs", "designPrefs", "uxPrefs", "security"].some((key) => body[key as keyof typeof body] !== undefined);
  // An automatic text describes what is stored after this save, as the server writes it.
  const requirements =
    overrides.requirements ??
    (!redrafted ? written : storedDraft(
      {
        template: brief.template,
        features: body.features ?? brief.features,
        targets: body.targets ?? brief.targets,
        needs: body.needs ?? brief.needs,
        designPrefs: body.designPrefs ?? brief.designPrefs,
        uxPrefs: body.uxPrefs ?? brief.uxPrefs,
        security: body.security ?? brief.security,
        theme: brief.theme,
      },
      dict,
    ));

  const view: ResolvedWizard = {
    ...resolved,
    requirements,
    adjustments,
    // What was stored so is no news; what this edit made unusual is.
    unusual: newlyUnusual(before, resolved),
    // The resolver does not know the stored hosting, which goes back with the stack: with it the stack is not empty.
    warnings: resolved.warnings.filter((w) => w.code !== "emptyStack" || !hosting),
  };
  const reported = (id: string) => adjustments.some((a) => a.path === `security.controls.${id}`);
  const gained = (now: readonly string[], then: readonly string[]) =>
    saved.security && !sameSite ? now.filter((id) => !then.includes(id) && !reported(id)) : [];
  return {
    view,
    stale,
    sent,
    /** Required choices the user emptied, by path. */
    emptied,
    /** Sections with stored data that cannot be read. */
    unreadable: SECTION_IDS.filter((id) => !saved[id] && (brief[SECTIONS[id]] ?? null) !== null),
    /** What the steps offer besides today's options. */
    keep,
    /** Automatic controls that came or went with a change on another tab. */
    followed: { on: gained(resolved.security.controls, before.security.controls), off: gained(before.security.controls, resolved.security.controls) },
    body: {
      ...body,
      // Untouched it is left to the server, which keeps an automatic text up to date itself.
      scopeRequirements: overrides.requirements === saved.requirements ? undefined : requirements,
    },
  };
}

/** The overrides with the suggestion taken for a stored choice that no longer fits. */
export function withSuggestion(overrides: WizardOverrides, { path, to }: WizardAdjustment): WizardOverrides {
  const id = path.startsWith("security.controls.") && path.slice("security.controls.".length);
  if (id) {
    const controls = Object.entries(overrides.security?.controls ?? {}).filter(([key]) => key !== id);
    return withOverride(overrides, "security.controls", Object.fromEntries(controls));
  }
  const single = OPTION_GROUPS.some((group) => OPTION_PATHS[group] === path && optionSelection(group) === "radio");
  return withOverride(overrides, path, single ? to : to.split(",").filter(Boolean));
}
