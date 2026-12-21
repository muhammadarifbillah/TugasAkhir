"use client";

import type { Dictionary } from "@/lib/i18n";
import { SITE_THEMES, type ThemeId } from "@/lib/site-themes";
import { cn } from "@/lib/utils";

export type ThemeValue = { themeId: ThemeId; paletteId: string };

const cardClass = (active: boolean) =>
  cn(
    "rounded-xl border p-3 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)]"
      : "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)] hover:bg-secondary/65",
  );

export function ThemePicker({
  dict,
  value,
  onChange,
}: {
  dict: Dictionary;
  value: ThemeValue;
  onChange: (value: ThemeValue) => void;
}) {
  const theme = SITE_THEMES.find((t) => t.id === value.themeId) ?? SITE_THEMES[0];

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SITE_THEMES.map((t) => {
          const active = t.id === theme.id;
          return (
            <button
              key={t.id}
              type="button"
              data-theme-id={t.id}
              aria-pressed={active}
              // Switching theme keeps the palette slot (first or second) the user had.
              onClick={() =>
                onChange({ themeId: t.id, paletteId: t.palettes[Math.max(0, theme.palettes.findIndex((p) => p.id === value.paletteId))].id })
              }
              className={cardClass(active)}
            >
              <span className="block text-[13px] font-semibold text-foreground">{dict.wizard.themes[t.id].name}</span>
              <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.themes[t.id].desc}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-2">
        <p id="palette-label" className="text-xs font-semibold">{dict.wizard.paletteLabel}</p>
        <div role="group" aria-labelledby="palette-label" className="flex flex-wrap gap-2">
          {theme.palettes.map((p) => {
            const active = p.id === value.paletteId;
            return (
              <button
                key={p.id}
                type="button"
                data-palette-id={p.id}
                aria-pressed={active}
                onClick={() => onChange({ themeId: theme.id, paletteId: p.id })}
                className={cn(cardClass(active), "flex items-center gap-2 px-3 py-2")}
              >
                <span aria-hidden="true" className="flex overflow-hidden rounded-md border border-[var(--border-subtle)]">
                  {[p.bg, p.surface, p.accent, p.ink].map((c, i) => (
                    <span key={i} className="block size-4" style={{ background: c }} />
                  ))}
                </span>
                <span className="text-xs font-medium text-foreground">{(dict.wizard.palettes as Record<string, string>)[p.id]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
