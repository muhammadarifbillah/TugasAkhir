import type { Dictionary } from "@/lib/i18n";
import { featureIdsFor, featuresFor, type FeatureDef } from "./site-features";
import { categoryForTemplate, type CategoryId } from "./site-categories";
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

/** Limits sent with any AI feature of these types, shared ones included. */
const AI_LIMITS: Partial<Record<CategoryId, string>> = {
  clinic:
    "Clinic AI limit: AI features handle scheduling and general information only, with no diagnosis or treatment advice; point medical questions to the clinic's staff.",
  jobs: "Jobs AI limit: candidate matching supports the employer's own decision; never reject an applicant automatically.",
  school: "School AI limit: no automated decisions about people; admissions and grades stay with school staff.",
  nonprofit: "Nonprofit AI limit: no automated decisions about people; staff decide about donors, volunteers and aid.",
  marketplace: "Marketplace AI limit: fraud detection may only flag orders or sellers for a person to review, never block or ban on its own.",
};

/** English prompt lines for the chosen site type, features and theme; "" when nothing was chosen. */
export function projectBrief(
  p: { template: string | null; features: unknown; theme: unknown },
  dictEn: Dictionary,
): string {
  const category = categoryForTemplate(p.template);
  const wizard = dictEn.wizard as unknown as { features: Names; themes: Record<string, { name: string }>; palettes: Record<string, string> };
  const lines: string[] = [];

  if (category) {
    const stored = new Set(Array.isArray(p.features) ? (p.features as unknown[]) : []);
    const chosen = featuresFor(category.id).filter((f) => stored.has(f.id));
    const name = (f: FeatureDef) =>
      f.id.startsWith("common.")
        ? `${wizard.features.common?.[f.id.slice(7)]?.name ?? f.id}${f.ai ? " [AI]" : f.external ? " [owner's own account]" : ""}`
        : (wizard.features[category.id]?.[f.id]?.name ?? f.id);
    const groups: [string, FeatureDef[]][] = [
      ["Core", chosen.filter((f) => f.core)],
      ["Additional", chosen.filter((f) => !f.core && !f.ai && !f.id.startsWith("common."))],
      ["AI", chosen.filter((f) => f.ai && !f.id.startsWith("common."))],
      ["Common", chosen.filter((f) => f.id.startsWith("common."))],
    ];
    lines.push(`Site type: ${category.id}.`);
    if (chosen.length > 0) {
      lines.push("Chosen features:");
      for (const [label, list] of groups) if (list.length > 0) lines.push(`- ${label}: ${list.map(name).join(", ")}.`);
    }
    if (chosen.some((f) => f.ai)) {
      lines.push(
        "AI security (OWASP Top 10 for LLM Applications 2026): treat model output as untrusted and validate or escape it before showing or acting on it; resist prompt injection from users and retrieved content; keep secrets and personal data out of prompts and keep the site owner's AI key on the server; rate limit and cap AI usage per user; a human reviews AI drafts and any decision about people.",
      );
      if (AI_LIMITS[category.id]) lines.push(AI_LIMITS[category.id]!);
    }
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
