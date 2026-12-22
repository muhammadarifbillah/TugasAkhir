import type { Dictionary } from "@/lib/i18n";
import { SITE_THEMES } from "@/lib/site-themes";

/** Name and full description of the chosen theme, beside the preview (the cards carry a short text). */
export function ThemeInfo({ dict, themeId }: { dict: Dictionary; themeId: string }) {
  const theme = SITE_THEMES.find((t) => t.id === themeId) ?? SITE_THEMES[0];
  return (
    <div className="grid gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2.5">
      <p className="text-[13px] font-semibold text-foreground">{dict.wizard.themes[theme.id].name}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">{dict.wizard.themes[theme.id].desc}</p>
    </div>
  );
}
