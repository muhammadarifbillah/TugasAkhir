import { SITE_TYPE_LOCK, platformLock, platformsOf, type OptionLock } from "./option-fit";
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
  { id: "nuxt-postgres", language: "TypeScript", framework: "Nuxt", database: "PostgreSQL", targets: ["web", "mobile"] },
  { id: "sveltekit-sqlite", language: "TypeScript", framework: "SvelteKit", database: "SQLite", targets: ["web", "mobile"] },
  { id: "nestjs-postgres", language: "TypeScript", framework: "NestJS", database: "PostgreSQL", targets: ["web"], categories: ["api", "saas", "marketplace"] },
  { id: "fastapi-postgres", language: "Python", framework: "FastAPI", database: "PostgreSQL", targets: ["web"], categories: ["api", "saas"] },
  { id: "flutter-postgres", language: "Dart", framework: "Flutter", database: "PostgreSQL", targets: ["mobile"] },
  { id: "mobile-expo", language: "TypeScript", framework: "Expo (React Native)", database: "PostgreSQL", targets: ["mobile"] },
];

/** Every preset, with the lock of one that does not cover each chosen platform or suit the site type; a custom site (null) suits all. */
export function stackPresetsFor(category: CategoryId | null, targets: readonly Target[]): (StackPreset & { lock?: OptionLock })[] {
  const platforms = platformsOf(targets);
  return STACK_PRESETS.map((preset) => {
    if (category && preset.categories && !preset.categories.includes(category)) return { ...preset, lock: SITE_TYPE_LOCK };
    return platforms.every((target) => preset.targets.includes(target)) ? preset : { ...preset, lock: platformLock(preset.targets[0]) };
  });
}

export function stackPresetById(id: string): StackPreset | undefined {
  return STACK_PRESETS.find((p) => p.id === id);
}
