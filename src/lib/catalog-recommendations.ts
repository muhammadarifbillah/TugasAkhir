import type { Dictionary } from "@/lib/i18n";
import type { CategoryId } from "./site-categories";
import { categoryForTemplate, SITE_CATEGORIES } from "./site-categories";
import { COMMON_CHECKS, COMMON_FEATURES, SITE_FEATURES, type FeatureDef } from "./site-features";

export interface StackChoice {
  language: string;
  framework: string;
  database: string;
  hosting: string;
}

const stack = (framework: string, database: string, hosting: string, language = "TypeScript"): StackChoice => ({
  language,
  framework,
  database,
  hosting,
});

/** Common stacks per site type; every category has one. */
export const DEFAULT_STACKS: Record<CategoryId, StackChoice> = {
  marketplace: stack("Next.js", "PostgreSQL", "Vercel"),
  ecommerce: stack("Next.js", "PostgreSQL", "Vercel"),
  lms: stack("Next.js", "PostgreSQL", "Vercel"),
  saas: stack("Next.js", "PostgreSQL", "Vercel"),
  clinic: stack("Next.js", "PostgreSQL", "Vercel"),
  company: stack("Astro", "SQLite", "Netlify"),
  news: stack("Next.js", "PostgreSQL", "Vercel"),
  api: stack("Hono", "PostgreSQL", "Railway", "TypeScript"),
  portfolio: stack("Astro", "SQLite", "Netlify"),
  blog: stack("Astro", "SQLite", "Netlify"),
  restaurant: stack("Next.js", "PostgreSQL", "Vercel"),
  hotel: stack("Next.js", "PostgreSQL", "Vercel"),
  event: stack("Next.js", "PostgreSQL", "Vercel"),
  nonprofit: stack("Astro", "SQLite", "Netlify"),
  community: stack("Next.js", "PostgreSQL", "Railway"),
  jobs: stack("Next.js", "PostgreSQL", "Vercel"),
  school: stack("Next.js", "PostgreSQL", "Vercel"),
  docs: stack("Docusaurus", "SQLite", "Netlify", "TypeScript"),
};

export function defaultStackFor(template: string | null | undefined): StackChoice {
  const category = categoryForTemplate(template);
  return category ? DEFAULT_STACKS[category.id] : stack("Next.js", "PostgreSQL", "Vercel");
}

function checkTexts(dict: Dictionary, categoryId: CategoryId | null): Record<string, string> {
  const cats = dict.categories.items as unknown as Record<string, { checks?: Record<string, string> }>;
  return {
    ...(dict.wizard.commonChecks as Record<string, string>),
    ...(categoryId ? cats[categoryId]?.checks ?? {} : {}),
  };
}

function storedFeatureDefs(categoryId: CategoryId | null, features: unknown): FeatureDef[] {
  const stored = new Set(Array.isArray(features) ? (features as unknown[]).filter((f): f is string => typeof f === "string") : []);
  const defs = categoryId ? [...SITE_FEATURES[categoryId], ...COMMON_FEATURES] : [...COMMON_FEATURES];
  return defs.filter((f) => stored.has(f.id));
}

export interface CatalogProject {
  template: string | null;
  features: unknown;
  outputLanguage?: string;
}

export interface CatalogRecommendation {
  category: "compliance";
  severity: "medium";
  title: string;
  content: string;
  nistTask: string;
  basis: string[];
}

/** Deterministic recommendations from the category + feature security checks; never fewer than 3. */
export function catalogRecommendations(project: CatalogProject, dict: Dictionary): CatalogRecommendation[] {
  const category = categoryForTemplate(project.template);
  const texts = checkTexts(dict, category?.id ?? null);
  const byId = new Map<string, { id: string; stage: string; nist: string; iso: string }>();
  for (const c of [...(category?.checks ?? []), ...COMMON_CHECKS]) byId.set(c.id, c);
  const featureChecks = storedFeatureDefs(category?.id ?? null, project.features).flatMap((f) => f.checks ?? []);
  const allIds = [
    ...new Set([
      ...(category?.checks ?? []).map((c) => c.id),
      ...COMMON_CHECKS.map((c) => c.id),
      ...featureChecks,
    ]),
  ];
  const resolved = allIds
    .map((id) => byId.get(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const analysis = resolved.filter((c) => c.stage === "analysis");
  const other = resolved.filter((c) => c.stage !== "analysis");
  const unique = [...analysis, ...other];
  const prefix = project.outputLanguage === "id" ? "Langkah:" : "Steps:";
  const suffix =
    project.outputLanguage === "id"
      ? "terapkan kontrol ini, uji ulang setelah perbaikan, dan catat buktinya."
      : "implement this control, retest after the fix, and record the evidence.";
  return unique.slice(0, Math.max(3, analysis.length)).map((c) => {
    const title = texts[c.id] ?? c.id;
    return {
      category: "compliance",
      severity: "medium",
      title,
      content: `${title}: ${prefix} ${suffix}`,
      nistTask: c.nist,
      basis: ["catalog"],
    };
  });
}

export function allCategoryIds(): CategoryId[] {
  return SITE_CATEGORIES.map((c) => c.id);
}
