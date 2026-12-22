/**
 * Optional layout style picked in wizard step 2 and stored as theme.layoutId. A style maps a
 * pattern onto the flexible roles (home, list, detail); longform, form and dashboard keep their
 * fixed pattern. Pattern texts: wizard.layoutPatterns.<style|fixed>.<role>.
 */
import type { Dictionary } from "@/lib/i18n";
import { FIXED_ROLES, PAGE_ROLES, PAGE_ROLE_ORDER, type PageRole } from "./page-roles";
import type { CategoryId } from "./site-categories";
import { TEMPLATE_PAGE_IDS } from "./site-templates";

export type LayoutId = "auto" | "visual" | "editorial" | "focused";
export const LAYOUT_IDS: readonly LayoutId[] = ["auto", "visual", "editorial", "focused"];

export const RECOMMENDED_LAYOUT: Record<Exclude<LayoutId, "auto">, readonly CategoryId[]> = {
  visual: ["ecommerce", "marketplace", "portfolio", "hotel", "restaurant"],
  editorial: ["news", "blog", "company", "nonprofit", "community"],
  focused: ["saas", "lms", "clinic", "api", "docs", "school", "jobs", "event"],
};

export function isLayoutId(value: unknown): value is LayoutId {
  return LAYOUT_IDS.includes(value as LayoutId);
}

export function recommendedLayout(category: CategoryId): LayoutId {
  return (Object.keys(RECOMMENDED_LAYOUT) as Exclude<LayoutId, "auto">[]).find((l) => RECOMMENDED_LAYOUT[l].includes(category)) ?? "auto";
}

/** "<style|fixed>.<role>", or null for a flexible role the AI picks under auto. */
export function patternKey(role: PageRole, layout: LayoutId): string | null {
  if (FIXED_ROLES.includes(role)) return `fixed.${role}`;
  return layout === "auto" ? null : `${layout}.${role}`;
}

export function patternText(dict: Dictionary, key: string): string {
  const [group, role] = key.split(".");
  return (dict.wizard.layoutPatterns as Record<string, Record<string, string>>)[group][role];
}

/**
 * English brief line: the starting pages grouped by role with their pattern (flexible roles first,
 * then the fixed ones), or per role for Custom; "" for Custom under auto.
 */
export function layoutBrief(category: CategoryId | null, layout: LayoutId, dictEn: Dictionary): string {
  const groups = category
    ? PAGE_ROLE_ORDER.map((role) => [TEMPLATE_PAGE_IDS[category].filter((p) => PAGE_ROLES[category][p] === role).join(", "), role] as const).filter(([p]) => p)
    : PAGE_ROLE_ORDER.map((role) => [`${role} pages`, role] as const);
  if (!category && layout === "auto") return "";
  const part = ([pages, role]: readonly [string, PageRole]) => {
    const key = patternKey(role, layout);
    return `${pages}: ${key ? patternText(dictEn, key) : role}`;
  };
  const flexible = groups.filter(([, r]) => !FIXED_ROLES.includes(r)).map(part);
  const fixed = groups.filter(([, r]) => FIXED_ROLES.includes(r)).map(part);
  const body = [...flexible, ...fixed.map((f, i) => (i === 0 ? `fixed: ${f}` : f))].join("; ");
  if (!category) return `Layout style ${layout}: ${body}.`;
  const head = layout === "auto" ? "auto: you pick the home, list and detail patterns" : layout;
  return `Pages (layout style ${head}): ${body}.`;
}
