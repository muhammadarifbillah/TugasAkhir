"use client";

import type { Dictionary } from "@/lib/i18n";
import { LAYOUT_IDS, recommendedLayout, type LayoutId } from "@/lib/layout-styles";
import { hasFlexiblePages } from "@/lib/page-roles";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";
import type { InfoPreviewContext } from "@/lib/wizard-info";
import { releasable } from "./double-press";
import { CardName, InfoButton, type InfoControl } from "./info-panel";
import { ClearButton } from "./option-group";
import { OptionPreview } from "./option-preview";

/** Optional layout style under the theme; left open, the AI picks the patterns, as with "auto". */
export function LayoutPicker({
  dict,
  category,
  value,
  onChange,
  onClear,
  info,
  context,
}: {
  dict: Dictionary;
  category: CategoryId | null;
  /** Null until the user picks one. */
  value: LayoutId | null;
  onChange: (value: LayoutId) => void;
  onClear?: () => void;
  info: InfoControl;
  /** The choices the cards are drawn from. */
  context: InfoPreviewContext;
}) {
  if (category && !hasFlexiblePages(category)) {
    return (
      <div className="grid gap-2">
        <p className="text-xs font-semibold">{dict.wizard.layoutLabel}</p>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.layoutAllFixed}</p>
      </div>
    );
  }
  const recommended = category ? recommendedLayout(category) : null;
  return (
    <div
      role="group"
      data-field="layoutId"
      aria-labelledby="layout-label"
      aria-describedby={value === null ? "layout-hint layout-state" : "layout-hint"}
      data-info-fallback="layout"
      tabIndex={-1}
      className="@container grid scroll-mt-3 gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <p id="layout-label" className="text-xs font-semibold">{dict.wizard.layoutLabel}</p>
        {onClear && value !== null && <ClearButton dict={dict} label={dict.wizard.layoutLabel} onClear={onClear} />}
      </div>
      <p id="layout-hint" className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.layoutHint}</p>
      {value === null && <p id="layout-state" className="text-xs font-medium leading-snug text-foreground">{dict.wizard.layoutNotChosen}</p>}
      <div className="grid grid-cols-2 gap-2">
        {LAYOUT_IDS.map((l) => {
          const active = l === value;
          return (
            <div key={l} className="relative">
              <button
                type="button"
                data-layout-id={l}
                aria-pressed={active}
                {...releasable(active, onClear)}
                onClick={() => !active && onChange(l)}
                className={cn(
                  "flex h-full min-h-11 w-full touch-manipulation flex-col gap-2 rounded-xl border p-2 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  active
                    ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)] hover:bg-secondary/65",
                )}
              >
                <span className="block px-1">
                  <CardName>{dict.wizard.layouts[l].name}</CardName>
                  {l === recommended && (
                    <span className="inline-block rounded-full border border-[var(--accent-ring)] px-1.5 text-[10.5px] font-medium text-foreground">
                      {dict.wizard.layoutRecommended}
                    </span>
                  )}
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.layouts[l].desc}</span>
                </span>
                <span className="mt-auto block">
                  <OptionPreview spec={{ group: "layouts", value: l, context }} dict={dict} compact />
                </span>
              </button>
              <InfoButton info={info} item={{ kind: "layout", layoutId: l, category }} name={dict.wizard.layouts[l].name} className="absolute right-2 top-2" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
