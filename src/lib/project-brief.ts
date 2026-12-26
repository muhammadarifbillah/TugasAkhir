import type { Dictionary } from "@/lib/i18n";
import { contrastRatio } from "./contrast";
import { normalizeTargets } from "./platform";
import { COMMON_CHECKS, COMMON_FEATURES, SITE_FEATURES, featureIdsFor, type FeatureDef } from "./site-features";
import { categoryForTemplate, type CategoryId, type StageCode } from "./site-categories";
import { isLayoutId, layoutBrief, type LayoutId } from "./layout-styles";
import { findTheme, type ThemeId } from "./site-themes";

export type ProjectTheme = { themeId: ThemeId; paletteId: string; layoutId?: LayoutId };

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
    const t = theme as { themeId?: unknown; paletteId?: unknown; layoutId?: unknown };
    const found = typeof t.themeId === "string" && typeof t.paletteId === "string" ? findTheme(t.themeId, t.paletteId) : null;
    if (!found) return { ok: false, error: "Unknown theme or palette." };
    checkedTheme = { themeId: found.theme.id, paletteId: found.palette.id };
    if (t.layoutId !== undefined) {
      if (!isLayoutId(t.layoutId)) return { ok: false, error: "Unknown layout style." };
      checkedTheme.layoutId = t.layoutId;
    }
  }
  return { ok: true, features: checkedFeatures, theme: checkedTheme };
}

type Names = Record<string, Record<string, { name?: string }>>;

/** Limits sent with any AI feature of these types, shared ones included. */
const AI_LIMITS: Partial<Record<CategoryId, string>> = {
  clinic:
    "Clinic AI limit: Patient-facing AI handles scheduling and general information only, with no diagnosis or treatment advice; point medical questions to the clinic's staff.",
  jobs: "Jobs AI limit: candidate matching supports the employer's own decision; never reject an applicant automatically.",
  school: "School AI limit: no automated decisions about people; admissions and grades stay with school staff.",
  nonprofit: "Nonprofit AI limit: no automated decisions about people; staff decide about donors, volunteers and aid.",
  marketplace: "Marketplace AI limit: fraud detection may only flag orders or sellers for a person to review, never block or ban on its own.",
};

/** Stored picks in catalogue order, including shared ones the picker now hides for this type (`notFor`). */
function storedFeatures(category: CategoryId, features: unknown): FeatureDef[] {
  const stored = new Set(Array.isArray(features) ? (features as unknown[]) : []);
  return [...SITE_FEATURES[category], ...COMMON_FEATURES].filter((f) => stored.has(f.id));
}

const STAGES: [StageCode, string][] = [
  ["analysis", "Analysis"],
  ["design", "Design"],
  ["development", "Development"],
  ["testing", "Testing"],
  ["handover", "Handover"],
];

/** The type's own checks plus those of the stored features, once each, by stage; "" without a type. */
export function securityChecksBrief(p: { template: string | null; features: unknown }, dictEn: Dictionary): string {
  const category = categoryForTemplate(p.template);
  if (!category) return "";
  const texts = {
    ...(dictEn.wizard.commonChecks as Record<string, string>),
    ...(dictEn.categories.items[category.id].checks as Record<string, string>),
  };
  const byId = new Map([...category.checks, ...COMMON_CHECKS].map((k) => [k.id, k]));
  const ids = new Set([...category.checks.map((k) => k.id), ...storedFeatures(category.id, p.features).flatMap((f) => f.checks ?? [])]);
  const checks = [...ids].map((id) => byId.get(id)!);
  const lines = ["Security checks to cover (FUSE also scans the code in the Testing stage):"];
  for (const [stage, label] of STAGES) {
    const list = checks.filter((k) => k.stage === stage);
    if (list.length > 0) lines.push(`- ${label}: ${list.map((k) => `${texts[k.id]} (${k.nist}, ${k.iso})`).join(" ")}`);
  }
  return lines.join("\n");
}

/** English prompt line for the chosen platforms; "" without a valid one. */
export function platformLine(targets: unknown, dictEn: Dictionary): string {
  const platforms = normalizeTargets(targets).map((t) => dictEn.wizard.targets.items[t].name);
  return platforms.length > 0 ? `Platforms: ${platforms.join(", ")}.` : "";
}

/** English prompt lines for the chosen platforms, site type, features and theme; "" when nothing was chosen. */
export function projectBrief(
  p: { template: string | null; features: unknown; theme: unknown; targets?: unknown },
  dictEn: Dictionary,
): string {
  const category = categoryForTemplate(p.template);
  const wizard = dictEn.wizard as unknown as { features: Names; themes: Record<string, { name: string }>; palettes: Record<string, string> };
  const lines: string[] = [];
  const platforms = platformLine(p.targets, dictEn);
  if (platforms) lines.push(platforms);

  if (category) {
    const chosen = storedFeatures(category.id, p.features);
    const name = (f: FeatureDef) => {
      const common = f.id.startsWith("common.");
      const base = (common ? wizard.features.common?.[f.id.slice(7)]?.name : wizard.features[category.id]?.[f.id]?.name) ?? f.id;
      return `${base}${common && f.ai ? " [AI]" : f.external ? " [owner's own account]" : ""}`;
    };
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
    lines.push(securityChecksBrief(p, dictEn));
  }

  const t = p.theme as { themeId?: unknown; paletteId?: unknown; layoutId?: unknown } | null;
  // Saved before layout styles existed (or a stale id): behave as auto.
  const layout = layoutBrief(category?.id ?? null, isLayoutId(t?.layoutId) ? t.layoutId : "auto", dictEn);
  if (layout) lines.push(layout);
  const found = t && typeof t.themeId === "string" && typeof t.paletteId === "string" ? findTheme(t.themeId, t.paletteId) : null;
  if (found) {
    const { theme, palette } = found;
    const k = Object.fromEntries(Object.entries(theme.tokens).map(([key, v]) => [key, v.replaceAll("var(--accent)", palette.accent)]));
    const g = theme.googleFont;
    const font = g
      ? `${k.font} (optional web font from Google Fonts: ${g.family}, for ${g.role === "headings" ? "headings only; body text stays in the stack above" : g.role})`
      : k.font;
    lines.push(
      `Visual theme: ${wizard.themes[theme.id]?.name ?? theme.id}, palette ${wizard.palettes[palette.id] ?? palette.id}. Apply it consistently.`,
      `Style rules: border radius ${k.radius}; shadow ${k.shadow}; border ${k.border}; backdrop blur ${k.blur}; font ${font}; texture ${k.texture}; motion ${k.motion}.`,
      `Palette: background ${palette.bg}, surface ${palette.surface}, text ${palette.ink}, muted text ${palette.muted}, accent ${palette.accent}, text on accent ${palette.accentInk}.`,
    );
    if (theme.note) lines.push(theme.note);
    if (contrastRatio(palette.accent, palette.bg) < 4.5 || contrastRatio(palette.accent, palette.surface) < 4.5)
      lines.push(
        "Links: the accent is under 4.5:1 on the background or surface, so link text uses the text colour with an underline; keep the accent for buttons and decoration.",
      );
  }
  return lines.join("\n");
}
