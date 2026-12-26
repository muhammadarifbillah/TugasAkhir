"use client";

import type { Dictionary } from "@/lib/i18n";
import {
  A11Y_EXTRAS,
  ACCESSIBILITY_LEVELS,
  CONNECTIONS,
  CONTENT_LANGUAGES,
  DEVICE_PRIORITIES,
  FLOWS,
  HELPS,
  PRIMARY_GOALS,
  TONES,
  defaultUxPrefs,
  hasTransactionFeature,
  type UxPrefs,
} from "@/lib/ux-prefs";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";

const fieldsetClass = "grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3";
const legendClass = "px-1 text-xs font-semibold text-foreground";
const cardClass =
  "flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";
const activeClass = "border-[var(--accent-mid)] bg-[var(--accent-soft)]";
const idleClass = "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]";

type UxGroup = {
  label?: string;
  hint?: string;
  items?: Record<string, { name?: string; desc?: string; example?: string }>;
};
type UxDict = {
  primaryGoal?: UxGroup;
  devicePriority?: UxGroup;
  accessibility?: {
    label?: string;
    hint?: string;
    level?: { label?: string; items?: Record<string, { name?: string; desc?: string }> };
    extras?: { label?: string };
  };
  accessibilityExtras?: { items?: Record<string, { name?: string }> };
  contentLanguages?: UxGroup & { empty?: string; limit?: string };
  tone?: UxGroup;
  flows?: UxGroup;
  help?: UxGroup;
  connection?: UxGroup;
  baseline?: { label?: string; text?: string };
};

export function UxStep({
  dict,
  value,
  onChange,
  category,
  features,
  outputLanguage,
}: {
  dict: Dictionary;
  value: UxPrefs;
  onChange: (next: UxPrefs) => void;
  category: CategoryId | null;
  features: readonly string[];
  outputLanguage: string;
}) {
  const u = dict.wizard.ux as unknown as UxDict;
  const defaults = defaultUxPrefs(category, features, outputLanguage);
  const langItems = u.contentLanguages?.items;
  const recommended = dict.wizard.recommendedBadge;
  const transaction = hasTransactionFeature(features);
  const flows = FLOWS.filter((f) => f !== "guestCheckout" || transaction);

  function toggleList<T extends string>(list: readonly T[], id: T, checked: boolean): T[] {
    return checked ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  }

  return (
    <div className="grid gap-3">
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.primaryGoal?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.primaryGoal?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {PRIMARY_GOALS.map((id) => (
            <label
              key={id}
              className={cn(cardClass, value.primaryGoal === id ? activeClass : idleClass)}
            >
              <input
                type="radio"
                name="ux-primary-goal"
                value={id}
                checked={value.primaryGoal === id}
                onChange={() => onChange({ ...value, primaryGoal: id })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.primaryGoal?.items?.[id]?.name ?? id}
                {defaults.primaryGoal === id && (
                  <span className="ml-1.5 rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                    {recommended}
                  </span>
                )}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.primaryGoal?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.devicePriority?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.devicePriority?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {DEVICE_PRIORITIES.map((id) => (
            <label key={id} className={cn(cardClass, value.devicePriority === id ? activeClass : idleClass)}>
              <input
                type="radio"
                name="ux-device-priority"
                value={id}
                checked={value.devicePriority === id}
                onChange={() => onChange({ ...value, devicePriority: id })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.devicePriority?.items?.[id]?.name ?? id}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.devicePriority?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.accessibility?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.accessibility?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {ACCESSIBILITY_LEVELS.map((level) => (
            <label
              key={level}
              className={cn(cardClass, value.accessibility.level === level ? activeClass : idleClass)}
            >
              <input
                type="radio"
                name="ux-a11y-level"
                value={level}
                checked={value.accessibility.level === level}
                onChange={() => onChange({ ...value, accessibility: { ...value.accessibility, level } })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                WCAG {level} — {u.accessibility?.level?.items?.[level]?.name ?? level}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.accessibility?.level?.items?.[level]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="grid gap-1.5">
          <p className="text-xs font-medium">{u.accessibility?.extras?.label}</p>
          <div className="flex flex-wrap gap-2">
            {A11Y_EXTRAS.map((extra) => (
              <label key={extra} className="flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs">
                <input
                  type="checkbox"
                  checked={value.accessibility.extras.includes(extra)}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      accessibility: {
                        ...value.accessibility,
                        extras: toggleList(value.accessibility.extras, extra, e.target.checked),
                      },
                    })
                  }
                  className="size-4 accent-primary"
                />
                {u.accessibilityExtras?.items?.[extra]?.name ?? extra}
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.contentLanguages?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.contentLanguages?.hint}</p>
        <div className="flex flex-wrap gap-2">
          {CONTENT_LANGUAGES.map((code) => {
            const checked = value.contentLanguages.includes(code);
            const blocked = !checked && value.contentLanguages.length >= 3;
            return (
              <label
                key={code}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
                  checked ? "border-[var(--accent-mid)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)]",
                  blocked && "cursor-not-allowed opacity-60",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={blocked}
                  onChange={(e) => {
                    const next = toggleList(value.contentLanguages, code, e.target.checked);
                    if (next.length <= 3) onChange({ ...value, contentLanguages: next });
                  }}
                  className="size-4 accent-primary"
                />
                {langItems?.[code]?.name ?? code}
              </label>
            );
          })}
        </div>
        {(value.contentLanguages.length === 0 || value.contentLanguages.length >= 3) && (
          <p role="status" className="text-[11.5px] text-muted-foreground">
            {value.contentLanguages.length === 0
              ? u.contentLanguages?.empty
              : u.contentLanguages?.limit}
          </p>
        )}
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.tone?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.tone?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {TONES.map((id) => (
            <label key={id} className={cn(cardClass, value.tone === id ? activeClass : idleClass)}>
              <input
                type="radio"
                name="ux-tone"
                value={id}
                checked={value.tone === id}
                onChange={() => onChange({ ...value, tone: id })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.tone?.items?.[id]?.name ?? id}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.tone?.items?.[id]?.desc ?? ""}
                </span>
                {u.tone?.items?.[id]?.example && (
                  <span className="mt-1 block text-[11.5px] italic text-foreground">
                    “{u.tone.items[id].example}”
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.flows?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.flows?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {flows.map((id) => (
            <label
              key={id}
              className={cn(cardClass, value.flows.includes(id) ? activeClass : idleClass)}
            >
              <input
                type="checkbox"
                checked={value.flows.includes(id)}
                onChange={(e) => onChange({ ...value, flows: toggleList(value.flows, id, e.target.checked) })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.flows?.items?.[id]?.name ?? id}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.flows?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.help?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.help?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {HELPS.map((id) => (
            <label key={id} className={cn(cardClass, value.help.includes(id) ? activeClass : idleClass)}>
              <input
                type="checkbox"
                checked={value.help.includes(id)}
                onChange={(e) => onChange({ ...value, help: toggleList(value.help, id, e.target.checked) })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.help?.items?.[id]?.name ?? id}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.help?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{u.connection?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{u.connection?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {CONNECTIONS.map((id) => (
            <label key={id} className={cn(cardClass, value.connection === id ? activeClass : idleClass)}>
              <input
                type="radio"
                name="ux-connection"
                value={id}
                checked={value.connection === id}
                onChange={() => onChange({ ...value, connection: id })}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {u.connection?.items?.[id]?.name ?? id}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {u.connection?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-3 text-xs">
        <p className="font-medium">{u.baseline?.label}</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{u.baseline?.text}</p>
      </div>
    </div>
  );
}
