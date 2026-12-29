/** Readable rows of a resolved wizard for the Detail step, and the wording of its adjustments. */
import { layoutChoiceName } from "./brief-view";
import { cutText, fmt } from "./format";
import type { Dictionary } from "./i18n";
import type { LayoutId } from "./layout-styles";
import type { OptionLock } from "./option-fit";
import { IDEA_FIELDS } from "./project-idea";
import { categoryForTemplate, type CategoryId } from "./site-categories";
import type { DetailRow, DetailSection, ResolvedWizard, UnusualChoice, WizardAdjustment, WizardWarning } from "./wizard-model";
import { optionCopy, ownEntry, type OptionGroup, type ReasonCode } from "./wizard-options";

/** `path` is the key of the value in ResolvedWizard.meta; `group` names its options. */
type Field = [path: string, label: string, group?: OptionGroup];

function detailFields(dict: Dictionary): [section: keyof Dictionary["wizard"]["details"]["sections"], fields: Field[]][] {
  const { wizard: w, dashboard: d } = dict;
  return [
    ["basics", [
      ["name", d.name],
      ["description", d.description],
      ["template", w.summaryType],
      ["features", w.summaryFeatures, "laterFeatures"],
      ["targets", w.targets.label, "targets"],
    ]],
    ["theme", [
      ["theme", w.stepTheme],
      ["theme.palette", w.paletteLabel],
      ["layoutId", w.layoutLabel],
    ]],
    ["design", [
      ["design.colorMode", w.design.colorMode.label, "colorMode"],
      ["design.navigation", w.design.navigation.label, "navigation"],
      ["design.imagery", w.design.imagery.label, "imagery"],
      ["design.iconStyle", w.design.iconStyle.label, "iconStyle"],
      ["design.density", w.design.density.label, "density"],
      ["design.textScale", w.design.textScale.label, "textScale"],
      ["design.motionLevel", w.design.motionLevel.label, "motionLevel"],
      ["design.brand.name", w.design.brand.name.label],
      ["design.brand.tagline", w.design.brand.tagline.label],
      ["design.brand.logo", w.design.brand.logo.label, "logo"],
      ["design.content.source", w.content.label, "contentSource"],
      ["design.content.initialItems", w.content.initialItems.label],
      ["design.content.references", w.content.references.label],
    ]],
    ["ux", [
      ["ux.primaryGoal", w.ux.primaryGoal.label, "primaryGoal"],
      ["ux.devicePriority", w.ux.devicePriority.label, "devicePriority"],
      ["ux.accessibility.level", w.ux.accessibility.level.label, "accessibilityLevel"],
      ["ux.accessibility.extras", `${w.ux.accessibility.label} (${w.ux.accessibility.extras.label})`, "accessibilityExtras"],
      ["ux.contentLanguages", w.ux.contentLanguages.label, "contentLanguages"],
      ["ux.tone", w.ux.tone.label, "tone"],
      ["ux.flows", w.ux.flows.label, "flows"],
      ["ux.help", w.ux.help.label, "help"],
      ["ux.connection", w.ux.connection.label, "connection"],
    ]],
    ["needs", [
      ["needs.roles", w.needs.roles.label, "roles"],
      ["needs.integrations", w.needs.integrations.label, "integrations"],
      ["needs.stack.mode", w.needs.stack.label, "stackMode"],
      ["needs.stack.language", w.needs.stack.fields.language.label],
      ["needs.stack.framework", w.needs.stack.fields.framework.label],
      ["needs.stack.database", w.needs.stack.fields.database.label],
      ["needs.laterFeatures", w.needs.later.label, "laterFeatures"],
      ["needs.scale.users", w.needs.scale.users.label, "scaleUsers"],
      ["needs.scale.release", w.needs.scale.release.label, "scaleRelease"],
    ]],
    ["security", [
      ["security.level", w.security.level.label, "securityLevel"],
      ["security.data", w.security.data.label, "data"],
      ["security.auth", w.security.auth.label, "auth"],
      ["security.regulations", w.security.regulations.label, "regulations"],
      ["security.ops", w.security.ops.label, "ops"],
      ["security.retention", w.security.retention.label, "retention"],
      ["security.controls", w.brief.controls],
      ["security.waived", w.brief.waived],
      ["security.off", w.brief.off],
    ]],
    ["notes", [
      ["requirements", d.requirements],
      ["uiPreferences", d.additionalDisplayNotes],
      ["outputLanguage", d.contentLanguage],
      ...IDEA_FIELDS.map((field): Field => [`idea.${field}`, w.idea[field].label]),
    ]],
  ];
}

const fieldAt = (dict: Dictionary, path: string) => detailFields(dict).flatMap(([, fields]) => fields).find(([p]) => p === path);

/** The label of a value by its path in ResolvedWizard.meta. */
export function fieldLabel(dict: Dictionary, path: string): string {
  return fieldAt(dict, path)?.[1] ?? path;
}

/** A site type's text on the dashboard: its name, "Desc" or "Req"; "" when it has none, as Custom has no description. */
export function templateText(dict: Dictionary, template: string | null, part: "" | "Desc" | "Req" = ""): string {
  if (!template) return "";
  // The codes are hyphenated ("e-commerce"), the keys camel-cased ("templateEcommerce").
  const key = `template${template.replaceAll("-", "")}${part}`.toLowerCase();
  const text = Object.entries(dict.dashboard).find(([k]) => k.toLowerCase() === key)?.[1];
  return typeof text === "string" ? text : "";
}

/** How a recommendation's `basis` starts for one value of a list, and the path of that list. */
const BASIS_LISTS: [prefix: string, path: string][] = [
  ["feature.", "features"],
  ["security.control.", "security.controls"],
  ...["targets", "needs.roles", "needs.integrations", "ux.flows", "security.auth", "security.data", "security.regulations", "security.ops"].map((path): [string, string] => [`${path}.`, path]),
];

/** The choices a recommendation is about (see basisValues) as the wizard names them; one that has no name any more is left out. */
export function basisNames(dict: Dictionary, template: string | null, basis: readonly string[]): string[] {
  const { wizard: w } = dict;
  const category = categoryForTemplate(template)?.id ?? null;
  const names = basis.flatMap((value) => {
    const label = value === "stack" ? w.coverage.stack : value === "needs.customRoles" ? w.needs.roles.customLabel : fieldAt(dict, value)?.[1];
    if (label) return [label];
    const list = BASIS_LISTS.find(([prefix]) => value.startsWith(prefix));
    if (!list) return [];
    const id = value.slice(list[0].length);
    const name = fieldValue(dict, category, list[1], id);
    return name === id ? [] : [name];
  });
  return [...new Set(names)];
}

export function controlName(dict: Dictionary, id: string): string {
  return (ownEntry(dict.wizard.security.controls, id) as { name: string } | undefined)?.name ?? id;
}

/** A value of the field with this path, named as the wizard names it; the user's own words stay as they are. */
export function fieldValue(dict: Dictionary, category: CategoryId | null, path: string, id: string): string {
  const field = fieldAt(dict, path);
  return field ? valueName(dict, { category }, field, id) : id;
}

function valueName(dict: Dictionary, resolved: Pick<ResolvedWizard, "category">, [path, , group]: Field, id: string): string {
  if (group) return optionCopy(dict, group, id, resolved.category).name;
  switch (path) {
    case "template":
      return templateText(dict, id) || id;
    case "theme":
      return (ownEntry(dict.wizard.themes, id) as { name: string } | undefined)?.name ?? id;
    case "theme.palette":
      return (ownEntry(dict.wizard.palettes, id) as string | undefined) ?? id;
    case "outputLanguage":
      return (ownEntry(dict.dashboard.languages, id) as string | undefined) ?? id;
    case "security.controls":
    case "security.waived":
    case "security.off":
      return controlName(dict, id);
    default:
      return id.trim();
  }
}

function valueOf(resolved: ResolvedWizard, path: string): unknown {
  switch (path) {
    case "theme":
      return resolved.theme?.themeId;
    case "theme.palette":
      return resolved.theme?.paletteId;
    default:
      return path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], resolved);
  }
}

/** Every effective value, from the same object the payload is built from; a value that is not sent has no row. */
export function wizardDetail(resolved: ResolvedWizard, dict: Dictionary): DetailSection[] {
  const { sections, noValue } = dict.wizard.details;
  const row = (field: Field): DetailRow[] => {
    const [path, label] = field;
    const value = valueOf(resolved, path);
    if (value === undefined) return [];
    const names =
      path === "layoutId"
        ? [layoutChoiceName(dict, resolved.category, resolved.layoutId)]
        : [value ?? ""].flat().map((id) => valueName(dict, resolved, field, String(id)));
    // The palette has its own entry only when it was replaced; otherwise it came with the theme.
    let meta = resolved.meta[path] ?? resolved.meta[path === "theme.palette" ? "theme" : path] ?? { source: "auto" };
    if (path === "needs.roles") {
      // Typed roles share the row but are the user's own words, never option ids.
      names.push(...resolved.needs.customRoles);
      const typed = resolved.meta["needs.customRoles"];
      if (meta.source !== "adjusted" && typed.source === "adjusted") meta = typed;
    }
    const { source, reason } = meta;
    const text = names.join(", ");
    const why = reason && reasonText(dict, resolved, resolved.adjustments.find((a) => a.path === path && a.dropped) ?? { path, reason });
    // An empty list of the user's own is the card for doing without.
    const none = source === "user" && field[2] ? (ownEntry(dict.wizard.choice.none, field[2]) as { name: string } | undefined)?.name : undefined;
    return [{ key: path, label, value: text || none || noValue, source, ...(why ? { reason: why } : {}) }];
  };
  return detailFields(dict).map(([id, fields]) => ({ id, title: sections[id], rows: fields.flatMap(row) }));
}

export function warningText(dict: Dictionary, { code, detail = "", isProtected }: WizardWarning): string {
  const text: Record<string, string> = { ...dict.wizard.warnings, ...dict.wizard.security.warnings };
  return fmt(text[code], { names: detail }) + (isProtected ? ` ${text.noDataControls}` : "");
}

/** Why an option does not fit, naming at most three features. */
export function lockText(dict: Dictionary, { code, soft, features = [] }: OptionLock, category: CategoryId | null): string {
  const { locks } = dict.wizard;
  const [a, b, c] = features.map((id) => optionCopy(dict, "laterFeatures", id, category).name);
  if (code === "loginRole" && a) return fmt(locks.loginFeature, { names: [a, b, c].filter(Boolean).join(", ") });
  const names = c ? fmt(locks.three, { a, b, c }) : b ? fmt(locks.two, { a, b }) : (a ?? "");
  if (soft && code === "feature" && !names) return locks.soft.unused;
  const text = (soft && (ownEntry(locks.soft, code) as string | undefined)) ?? locks[code];
  return fmt(text, { names });
}

/** The name of a value that may have left: a feature of another site type still has its name there. */
function leftName(dict: Dictionary, resolved: Pick<ResolvedWizard, "category">, field: Field, id: string): string {
  const name = valueName(dict, resolved, field, id);
  if (name !== id || field[2] !== "laterFeatures") return name;
  return Object.values(dict.wizard.features).map((features) => ownEntry(features, id) as { name: string } | undefined).find(Boolean)?.name ?? id;
}

/** The reason for an adjustment. When its values left for different ones, each is named with its own. */
function reasonText(dict: Dictionary, resolved: Pick<ResolvedWizard, "category">, { path, reason, dropped }: Pick<WizardAdjustment, "path" | "reason" | "dropped">): string {
  if (!dropped) return dict.wizard.reasons[reason as ReasonCode];
  const field = fieldAt(dict, path);
  const names = new Map<string, string[]>();
  for (const { value, lock } of dropped) {
    // Each postponed feature is locked by itself, for one and the same reason.
    const later = path === "needs.laterFeatures" && dict.wizard.locks.laterFeature;
    const why = !lock ? dict.wizard.reasons.unavailable : later || lockText(dict, lock, resolved.category);
    names.set(why, [...(names.get(why) ?? []), field ? leftName(dict, resolved, field, value) : value]);
  }
  const reasons = [...names];
  return reasons.length === 1 ? reasons[0][0] : reasons.map(([why, values]) => `${values.join(", ")}: ${why}`).join("; ");
}

/** " (reason)" when the choice at this path was taken away by a lock, to go with the question that is asked again; else "". */
export function droppedReason(dict: Dictionary, resolved: ResolvedWizard, path: string): string {
  const adjustment = resolved.adjustments.find((a) => a.path === path && a.dropped);
  return adjustment ? ` (${reasonText(dict, resolved, adjustment)})` : "";
}

/** One sentence naming the choices that stay although the others do not call for them. */
export function unusualText(dict: Dictionary, resolved: Pick<ResolvedWizard, "category">, unusual: readonly UnusualChoice[]): string {
  const names = unusual.flatMap(({ path, values }) => values.map((value) => fieldValue(dict, resolved.category, path, value)));
  return fmt(dict.wizard.adjustments.kept, { names: names.join(", ") });
}

/** One sentence saying what was changed and why, for a list of adjustments. */
export function adjustmentText(adjustment: WizardAdjustment, resolved: ResolvedWizard, dict: Dictionary): string {
  const { path, from, to, dropped } = adjustment;
  const w = dict.wizard;
  // "No login → None" would say nothing.
  const none = path === "security.auth" ? w.notFilled : w.details.noValue;
  // Options that left are all named; only the user's own words can be long.
  const short = (value: string) => (value.length > 80 && !dropped ? `${cutText(value, 79)}…` : value || none);
  const line = (field: string, show: (value: string) => string) =>
    fmt(w.adjustments.line, { field, from: short(show(from)), to: short(show(to)), reason: reasonText(dict, resolved, adjustment) });

  if (path.startsWith("security.controls.")) {
    const name = controlName(dict, path.slice("security.controls.".length));
    if (from === "waived") return fmt(w.adjustments.staleWaiver, { name });
    // Only a control that became required is switched on against the user's choice.
    if (to === "active") return fmt(w.adjustments.nowRequired, { name });
    return line(name, (status) => w.choice.status[status as keyof typeof w.choice.status]);
  }
  if (path === "layoutId") return line(w.layoutLabel, (id) => w.layouts[id as LayoutId]?.name ?? id);
  if (path === "needs.customRoles") return line(w.needs.roles.customLabel, (value) => value.split(",").join(", "));
  const field = fieldAt(dict, path);
  if (!field) return line(path, (value) => value);
  if (!field[2]) return line(field[1], (value) => valueName(dict, resolved, field, value));
  return line(field[1], (value) => value.split(",").filter(Boolean).map((id) => leftName(dict, resolved, field, id)).join(", "));
}
