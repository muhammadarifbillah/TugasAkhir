"use client";

import { Fragment, useState, type ReactNode } from "react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_THEMES, THEME_GROUPS, recommendedThemes, type ThemeGroup, type ThemeId } from "@/lib/site-themes";
import { cn } from "@/lib/utils";
import { rowEnd } from "@/lib/wizard-info";
import { InfoButton, type InfoControl } from "./info-panel";
import { useMinWidth } from "./use-min-width";
import { ThemeSwatch } from "./theme-preview";

export type ThemeValue = { themeId: ThemeId; paletteId: string };
type Filter = "recommended" | "all" | ThemeGroup;

const cardClass = (active: boolean) =>
  cn(
    "rounded-xl border p-3 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
    active
      ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)]"
      : "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)] hover:bg-secondary/65",
  );

const badge = "rounded-full border border-[var(--accent-ring)] px-1.5 text-[10.5px] font-medium text-foreground";

export function ThemePicker({
  dict,
  category,
  value,
  onChange,
  info,
  panel,
}: {
  dict: Dictionary;
  category: CategoryId | null;
  value: ThemeValue;
  onChange: (value: ThemeValue) => void;
  info: InfoControl;
  /** Info panel shown inline under the theme or palette row whose info is open (small screens). */
  panel?: ReactNode;
}) {
  const panelAt = panel ? info.openKey : null;
  const sm = useMinWidth(640);
  const recommended = recommendedThemes(category);
  const [filter, setFilter] = useState<Filter>(recommended.length > 0 ? "recommended" : "all");
  const theme = SITE_THEMES.find((t) => t.id === value.themeId) ?? SITE_THEMES[0];
  const slot = Math.max(0, theme.palettes.findIndex((p) => p.id === value.paletteId));
  const filters: Filter[] = [...(recommended.length > 0 ? ["recommended" as const] : []), "all", ...THEME_GROUPS];
  const matches = SITE_THEMES.filter((t) =>
    filter === "all" ? true : filter === "recommended" ? recommended.includes(t.id) : t.group === filter,
  );
  // The chosen theme stays on screen even when the filter would hide it.
  const shown = matches.includes(theme) ? matches : [...matches, theme];
  // Below lg (2 columns, 3 from sm) the panel follows the row of the theme whose info is open.
  const openIndex = shown.findIndex((t) => panelAt === `theme:${t.id}`);
  const themeRowEnd = openIndex < 0 ? -1 : rowEnd(openIndex, sm ? 3 : 2, shown.length);

  return (
    <div className="grid gap-4">
      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label={dict.wizard.themeGroupsLabel} data-info-fallback="theme" className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className="min-h-9 rounded-full border border-[var(--border-subtle)] px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[var(--border-strong)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none aria-pressed:border-[var(--accent-mid)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-foreground"
              >
                {dict.wizard.themeGroups[f]}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="text-xs text-muted-foreground">{fmt(dict.wizard.themeCount, { n: shown.length })}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map((t, i) => {
            const active = t.id === theme.id;
            const name = dict.wizard.themes[t.id].name;
            return (
              <Fragment key={t.id}>
                <div className="relative">
                  <button
                    type="button"
                    data-theme-id={t.id}
                    aria-pressed={active}
                    // Switching theme keeps the palette slot (first, second or third) the user had.
                    onClick={() => onChange({ themeId: t.id, paletteId: t.palettes[slot].id })}
                    className={cn(cardClass(active), "flex h-full w-full flex-col gap-2 p-2")}
                  >
                    <ThemeSwatch theme={t} palette={t.palettes[slot]} />
                    <span className="block px-0.5">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold leading-snug text-foreground">{name}</span>
                        {recommended.includes(t.id) && <span className={badge}>{dict.wizard.themeGroups.recommended}</span>}
                        {!matches.includes(t) && <span className={badge}>{dict.wizard.themeYourChoice}</span>}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{dict.wizard.themes[t.id].short}</span>
                    </span>
                  </button>
                  <InfoButton info={info} item={{ kind: "theme", themeId: t.id }} name={name} className="absolute right-3 top-3" />
                </div>
                {themeRowEnd === i && <div className="col-span-full">{panel}</div>}
              </Fragment>
            );
          })}
        </div>
        {/* Its card was filtered out: the panel stays, under the grid. */}
        {panelAt?.startsWith("theme:") && openIndex < 0 && panel}
      </div>

      <div className="grid gap-2">
        <p id="palette-label" className="text-xs font-semibold">{dict.wizard.paletteLabel}</p>
        <div role="group" aria-labelledby="palette-label" className="flex flex-wrap gap-2">
          {theme.palettes.map((p) => {
            const active = p.id === value.paletteId;
            const name = (dict.wizard.palettes as Record<string, string>)[p.id];
            return (
              <div key={p.id} className="flex items-center gap-1">
                <button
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
                  <span className="text-xs font-medium text-foreground">{name}</span>
                </button>
                <InfoButton info={info} item={{ kind: "palette", themeId: theme.id, paletteId: p.id }} name={name} />
              </div>
            );
          })}
        </div>
        {panelAt?.startsWith("palette:") && panel}
      </div>
    </div>
  );
}
