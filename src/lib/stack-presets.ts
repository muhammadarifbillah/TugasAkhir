import type { Target } from "./platform";
import type { CategoryId } from "./site-categories";

/** Dictionary keys: wizard.needs.stack.presets.<id>. Technology names are proper nouns, not translated. */
export interface StackPreset {
  id: string;
  language: string;
  framework: string;
  database: string;
  targets: readonly Target[];
  /** Site types the preset suits; absent means all of them. */
  categories?: readonly CategoryId[];
}

export const STACK_PRESETS: readonly StackPreset[] = [
  {
    id: "static-web",
    language: "TypeScript",
    framework: "Astro",
    database: "SQLite",
    targets: ["web"],
    categories: ["company", "portfolio", "blog", "nonprofit", "docs"],
  },
  { id: "next-fullstack", language: "TypeScript", framework: "Next.js", database: "PostgreSQL", targets: ["web", "mobile"] },
  { id: "laravel-mysql", language: "PHP", framework: "Laravel", database: "MySQL", targets: ["web", "mobile"] },
  { id: "django-postgres", language: "Python", framework: "Django", database: "PostgreSQL", targets: ["web", "mobile"] },
  { id: "mobile-expo", language: "TypeScript", framework: "Expo (React Native)", database: "PostgreSQL", targets: ["mobile"] },
];

/** Presets that cover every chosen platform (none chosen: none) and suit the site type; a custom site (null) sees all types. */
export function stackPresetsFor(category: CategoryId | null, targets: readonly Target[]): StackPreset[] {
  if (targets.length === 0) return [];
  return STACK_PRESETS.filter(
    (p) => targets.every((t) => p.targets.includes(t)) && (!category || !p.categories || p.categories.includes(category)),
  );
}

export function stackPresetById(id: string): StackPreset | undefined {
  return STACK_PRESETS.find((p) => p.id === id);
}
