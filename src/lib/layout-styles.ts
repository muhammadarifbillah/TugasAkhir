/**
 * Optional layout style picked in wizard step 2 and stored as theme.layoutId. A style maps a
 * pattern onto the flexible roles (home, list, detail); longform, form and dashboard keep their
 * fixed pattern. Pattern texts: wizard.layoutPatterns.<style|fixed>.<role>.
 */
import type { Dictionary } from "@/lib/i18n";
import { FIXED_ROLES, PAGE_ROLES, PAGE_ROLE_ORDER, hasFlexiblePages, type PageRole } from "./page-roles";
import type { CategoryId } from "./site-categories";
import { TEMPLATE_PAGE_IDS } from "./site-templates";

export type LayoutId = "auto" | "visual" | "editorial" | "focused";
export const LAYOUT_IDS: readonly LayoutId[] = ["auto", "visual", "editorial", "focused"];

export const RECOMMENDED_LAYOUT: Record<Exclude<LayoutId, "auto">, readonly CategoryId[]> = {
  visual: ["ecommerce", "marketplace", "portfolio", "hotel", "restaurant"],
  editorial: ["news", "blog", "company", "nonprofit", "community"],
  // SaaS is absent: all its starting pages are fixed (hasFlexiblePages), so no style applies.
  focused: ["lms", "clinic", "api", "docs", "school", "jobs", "event"],
};

export function isLayoutId(value: unknown): value is LayoutId {
  return LAYOUT_IDS.includes(value as LayoutId);
}

/** The style that suits the type; null when all its pages are fixed. */
export function recommendedLayout(category: CategoryId): LayoutId | null {
  if (!hasFlexiblePages(category)) return null;
  return (Object.keys(RECOMMENDED_LAYOUT) as Exclude<LayoutId, "auto">[]).find((l) => RECOMMENDED_LAYOUT[l].includes(category)) ?? "auto";
}

/** The style to store: auto when every page of the type is fixed, so a style picked for another type is dropped. */
export function submittedLayout(category: CategoryId | null, layout: LayoutId): LayoutId {
  return category && !hasFlexiblePages(category) ? "auto" : layout;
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
 * English brief lines: the starting pages grouped by role with their pattern (flexible roles first,
 * every fixed group marked), or per role for Custom, plus the precedence rule; "" for Custom under auto.
 */
export function layoutBrief(category: CategoryId | null, layout: LayoutId, dictEn: Dictionary): string {
  const groups = category
    ? PAGE_ROLE_ORDER.map((role) => [TEMPLATE_PAGE_IDS[category].filter((p) => PAGE_ROLES[category][p] === role).join(", "), role] as const).filter(([p]) => p)
    : PAGE_ROLE_ORDER.map((role) => [`${role} pages`, role] as const);
  if (!category && layout === "auto") return "";
  const part = ([pages, role]: readonly [string, PageRole]) => {
    const key = patternKey(role, layout);
    if (!key) return `${pages}: ${role} role`;
    return `${pages}: ${patternText(dictEn, key)}${key.startsWith("fixed.") ? " (fixed)" : ""}`;
  };
  const body = groups.map(part).join("; ");
  const head = !category
    ? `Layout style ${layout}`
    : !hasFlexiblePages(category)
      ? "Pages (all fixed patterns)"
      : layout === "auto"
        ? "Pages (layout style auto: you pick the patterns; home/list/detail are page roles, not patterns)"
        : `Pages (layout style ${layout})`;
  return `${head}: ${body}.\nLayout precedence: the user's own described look wins over the layout style; fixed patterns always apply, and a described look may restyle a fixed page but never removes its purpose.`;
}
