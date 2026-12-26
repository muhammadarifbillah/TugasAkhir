"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import {
  COLOR_MODES,
  DENSITIES,
  ICON_STYLES,
  IMAGERY,
  LOGO_MODES,
  MOTION_LEVELS,
  NAVIGATIONS,
  TEXT_SCALES,
  defaultDesignPrefs,
  normalizeNavigation,
  parseReferenceLines,
  type DesignPrefs,
} from "@/lib/design-prefs";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";

type DesignGroup = "colorMode" | "navigation" | "imagery" | "iconStyle" | "density" | "textScale" | "motionLevel";
const GROUPS: { key: DesignGroup; items: readonly string[] }[] = [
  { key: "colorMode", items: COLOR_MODES },
  { key: "navigation", items: NAVIGATIONS },
  { key: "imagery", items: IMAGERY },
  { key: "iconStyle", items: ICON_STYLES },
  { key: "density", items: DENSITIES },
  { key: "textScale", items: TEXT_SCALES },
  { key: "motionLevel", items: MOTION_LEVELS },
];

type Group = { label?: string; hint?: string; items?: Record<string, { name?: string; desc?: string }> };
type DesignDict = Record<DesignGroup, Group> & {
  mobileNavOnly?: string;
  brand?: {
    label?: string;
    hint?: string;
    name?: { label?: string };
    tagline?: { label?: string };
    logo?: { label?: string; items?: Record<string, { name?: string; desc?: string }> };
  };
};
type ContentDict = {
  label?: string;
  hint?: string;
  items?: Record<string, { name?: string; desc?: string }>;
  initialItems?: { label?: string };
  references?: { label?: string; hint?: string };
};

const fieldsetClass = "grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3";
const legendClass = "px-1 text-xs font-semibold text-foreground";
const cardClass =
  "flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";
const activeClass = "border-[var(--accent-mid)] bg-[var(--accent-soft)]";
const idleClass = "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]";
const inputClass =
  "h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function DesignStep({
  dict,
  value,
  onChange,
  category,
  theme,
  targets,
}: {
  dict: Dictionary;
  value: DesignPrefs;
  onChange: (next: DesignPrefs) => void;
  category: CategoryId | null;
  theme: { themeId?: string; paletteId?: string } | null;
  targets: readonly string[];
}) {
  const d = dict.wizard.design as unknown as DesignDict;
  const content = dict.wizard.content as unknown as ContentDict;
  const defaults = defaultDesignPrefs(category, theme, targets);
  const mobile = targets.includes("mobile");
  const navigation = normalizeNavigation(value.navigation, targets);
  const [refsText, setRefsText] = useState(() => (value.content?.references ?? []).join("\n"));
  const set = <K extends DesignGroup>(key: K, v: DesignPrefs[K]) => onChange({ ...value, [key]: v });
  const recommended = dict.wizard.recommendedBadge;

  return (
    <div className="grid gap-3">
      {GROUPS.map(({ key, items }) => {
        const group = d[key];
        const label = group?.label ?? key;
        return (
          <fieldset key={key} className={fieldsetClass}>
            <legend className={legendClass}>{label}</legend>
            {group?.hint && <p className="text-[11.5px] leading-relaxed text-muted-foreground">{group.hint}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {items.map((id) => {
                const disabled = key === "navigation" && id === "bottomNav" && !mobile;
                const active = (key === "navigation" ? navigation : value[key]) === id;
                return (
                  <label
                    key={id}
                    className={cn(cardClass, active ? activeClass : idleClass, disabled && "cursor-not-allowed opacity-60")}
                  >
                    <input
                      type="radio"
                      name={`design-${key}`}
                      value={id}
                      checked={active}
                      disabled={disabled}
                      onChange={() => set(key, id as never)}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-foreground">
                        {group?.items?.[id]?.name ?? id}
                        {defaults[key] === id && (
                          <span className="rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                            {recommended}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">
                        {disabled ? d.mobileNavOnly : (group?.items?.[id]?.desc ?? "")}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{d.brand?.label ?? "Brand"}</legend>
        {d.brand?.hint && <p className="text-[11.5px] leading-relaxed text-muted-foreground">{d.brand.hint}</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="font-medium">{d.brand?.name?.label ?? "Brand name"}</span>
            <input
              type="text"
              maxLength={60}
              value={value.brand.name}
              onChange={(e) => onChange({ ...value, brand: { ...value.brand, name: e.target.value } })}
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-medium">{d.brand?.tagline?.label ?? "Tagline"}</span>
            <input
              type="text"
              maxLength={120}
              value={value.brand.tagline}
              onChange={(e) => onChange({ ...value, brand: { ...value.brand, tagline: e.target.value } })}
              className={inputClass}
            />
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {LOGO_MODES.map((logo) => (
            <label key={logo} className={cn(cardClass, value.brand.logo === logo ? activeClass : idleClass)}>
              <input
                type="radio"
                name="design-brand-logo"
                value={logo}
                checked={value.brand.logo === logo}
                onChange={() => onChange({ ...value, brand: { ...value.brand, logo } })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {d.brand?.logo?.items?.[logo]?.name ?? logo}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {d.brand?.logo?.items?.[logo]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{content.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{content.hint}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["mine", "aiSample", "mixed"] as const).map((source) => (
            <label
              key={source}
              className={cn(cardClass, (value.content?.source ?? "aiSample") === source ? activeClass : idleClass)}
            >
              <input
                type="radio"
                name="design-content-source"
                value={source}
                checked={(value.content?.source ?? "aiSample") === source}
                onChange={() =>
                  onChange({
                    ...value,
                    content: {
                      source,
                      ...(value.content?.initialItems !== undefined ? { initialItems: value.content.initialItems } : {}),
                      references: value.content?.references ?? [],
                    },
                  })
                }
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {content.items?.[source]?.name ?? source}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {content.items?.[source]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="font-medium">{content.initialItems?.label}</span>
            <input
              type="number"
              min={0}
              max={500}
              value={value.content?.initialItems ?? ""}
              onChange={(e) => {
                const raw = e.target.value;
                const n = raw === "" ? undefined : Math.max(0, Math.min(500, Math.floor(Number(raw) || 0)));
                onChange({
                  ...value,
                  content: {
                    source: value.content?.source ?? "aiSample",
                    ...(n !== undefined ? { initialItems: n } : {}),
                    references: value.content?.references ?? [],
                  },
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="font-medium">{content.references?.label}</span>
            <textarea
              rows={2}
              value={refsText}
              onChange={(e) => {
                const raw = e.target.value;
                setRefsText(raw);
                onChange({
                  ...value,
                  content: {
                    source: value.content?.source ?? "aiSample",
                    ...(value.content?.initialItems !== undefined ? { initialItems: value.content.initialItems } : {}),
                    references: parseReferenceLines(raw),
                  },
                });
              }}
              placeholder="https://"
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="text-[11px] text-muted-foreground">{content.references?.hint}</span>
          </label>
        </div>
      </fieldset>
    </div>
  );
}
