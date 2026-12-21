import type { Dictionary } from "@/lib/i18n";
import { featureIdsFor } from "./site-features";
import { categoryForTemplate } from "./site-categories";
import { TEMPLATE_PAGE_IDS } from "./site-templates";
import { findTheme, type ThemeId } from "./site-themes";

export type ProjectTheme = { themeId: ThemeId; paletteId: string };

type Choices =
  | { ok: true; features: string[] | null; theme: ProjectTheme | null }
  | { ok: false; error: string };

/** Checks the wizard's feature and theme picks against the catalogs; empty picks become null. */
export function validateProjectChoices(template: string, features: unknown, theme: unknown): Choices {
  const category = categoryForTemplate(template);
  let checkedFeatures: string[] | null = null;
  if (Array.isArray(features) && features.length > 0) {
    if (!category) return { ok: false, error: "Features need a site type." };
    const known = featureIdsFor(category.id);
    if (!features.every((f) => typeof f === "string" && known.has(f))) {
      return { ok: false, error: "Unknown feature." };
    }
    checkedFeatures = [...new Set(features as string[])];
  }

  let checkedTheme: ProjectTheme | null = null;
  if (theme) {
    const t = theme as { themeId?: unknown; paletteId?: unknown };
    const found = typeof t.themeId === "string" && typeof t.paletteId === "string" ? findTheme(t.themeId, t.paletteId) : null;
    if (!found) return { ok: false, error: "Unknown theme or palette." };
    checkedTheme = { themeId: found.theme.id, paletteId: found.palette.id };
  }
  return { ok: true, features: checkedFeatures, theme: checkedTheme };
}

type Names = Record<string, Record<string, { name?: string }>>;

/** English prompt lines for the chosen site type, features and theme; "" when nothing was chosen. */
export function projectBrief(
  p: { template: string | null; features: unknown; theme: unknown },
  dictEn: Dictionary,
): string {
  const category = categoryForTemplate(p.template);
  const wizard = dictEn.wizard as unknown as { features: Names; themes: Record<string, { name: string }>; palettes: Record<string, string> };
  const lines: string[] = [];

  if (category) {
    const valid = featureIdsFor(category.id);
    const ids = (Array.isArray(p.features) ? (p.features as unknown[]) : []).filter(
      (f): f is string => typeof f === "string" && valid.has(f),
    );
    const names = ids.map((id) => wizard.features[category.id]?.[id]?.name ?? id);
    lines.push(`Site type: ${category.id}.`);
    if (names.length > 0) lines.push(`Chosen features: ${names.join(", ")}.`);
    lines.push(`Starting pages: ${TEMPLATE_PAGE_IDS[category.id].join(", ")}.`);
  }

  const t = p.theme as { themeId?: unknown; paletteId?: unknown } | null;
  const found = t && typeof t.themeId === "string" && typeof t.paletteId === "string" ? findTheme(t.themeId, t.paletteId) : null;
  if (found) {
    const { theme, palette } = found;
    const k = theme.tokens;
    lines.push(
      `Visual theme: ${wizard.themes[theme.id]?.name ?? theme.id}, palette ${wizard.palettes[palette.id] ?? palette.id}. Apply it consistently.`,
      `Style rules: border radius ${k.radius}; shadow ${k.shadow}; border ${k.border}; backdrop blur ${k.blur}; font ${k.font}; texture ${k.texture}; motion ${k.motion}.`,
      `Palette: background ${palette.bg}, surface ${palette.surface}, text ${palette.ink}, muted text ${palette.muted}, accent ${palette.accent}, text on accent ${palette.accentInk}.`,
    );
  }
  return lines.join("\n");
}
