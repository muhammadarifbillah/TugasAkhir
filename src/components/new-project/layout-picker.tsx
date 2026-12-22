"use client";

import { Fragment, type ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";
import { LAYOUT_IDS, recommendedLayout, type LayoutId } from "@/lib/layout-styles";
import { hasFlexiblePages } from "@/lib/page-roles";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";
import { rowEnd } from "@/lib/wizard-info";
import { InfoButton, type InfoControl } from "./info-panel";

/** Optional layout style under the theme; auto stays selected unless the user picks another. */
export function LayoutPicker({
  dict,
  category,
  value,
  onChange,
  info,
  panel,
}: {
  dict: Dictionary;
  category: CategoryId | null;
  value: LayoutId;
  onChange: (value: LayoutId) => void;
  info: InfoControl;
  /** Info panel shown inline under the style whose info is open (small screens). */
  panel?: ReactNode;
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
  // Two columns: the panel follows the row of the style whose info is open.
  const openIndex = panel ? LAYOUT_IDS.findIndex((l) => info.openKey === `layout:${l}`) : -1;
  const panelAfter = openIndex < 0 ? -1 : rowEnd(openIndex, 2, LAYOUT_IDS.length);
  return (
    <div className="grid gap-2">
      <p id="layout-label" className="text-xs font-semibold">{dict.wizard.layoutLabel}</p>
      <p id="layout-hint" className="text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.layoutHint}</p>
      <div role="group" aria-labelledby="layout-label" aria-describedby="layout-hint" data-info-fallback="layout" className="grid grid-cols-2 gap-2">
        {LAYOUT_IDS.map((l, i) => {
          const active = l === value;
          return (
            <Fragment key={l}>
              <div className="relative">
                <button
                  type="button"
                  data-layout-id={l}
                  aria-pressed={active}
                  onClick={() => onChange(l)}
                  className={cn(
                    "h-full min-h-11 w-full rounded-xl border py-2 pl-3 pr-10 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    active
                      ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)]"
                      : "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)] hover:bg-secondary/65",
                  )}
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-foreground">{dict.wizard.layouts[l].name}</span>
                    {l === recommended && (
                      <span className="rounded-full border border-[var(--accent-ring)] px-1.5 text-[10.5px] font-medium text-foreground">
                        {dict.wizard.layoutRecommended}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">{dict.wizard.layouts[l].desc}</span>
                </button>
                <InfoButton info={info} item={{ kind: "layout", layoutId: l, category }} name={dict.wizard.layouts[l].name} className="absolute right-2 top-2" />
              </div>
              {panelAfter === i && <div className="col-span-full">{panel}</div>}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
