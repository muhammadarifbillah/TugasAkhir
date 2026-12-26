"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import {
  INTEGRATION_IDS,
  MAX_CUSTOM_ROLES,
  ROLE_IDS,
  SCALE_RELEASES,
  SCALE_USERS,
  defaultNeeds,
  type ProjectNeeds,
} from "@/lib/project-needs";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";

const fieldsetClass = "grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3";
const legendClass = "px-1 text-xs font-semibold text-foreground";
const cardClass =
  "flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";
const activeClass = "border-[var(--accent-mid)] bg-[var(--accent-soft)]";
const idleClass = "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]";
const inputClass =
  "h-9 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type NeedsDict = Record<
  string,
  {
    label?: string;
    hint?: string;
    customLabel?: string;
    customPlaceholder?: string;
    add?: string;
    remove?: string;
    maxReached?: string;
    items?: Record<string, { name?: string; desc?: string }>;
    modes?: Record<string, { name?: string; desc?: string }>;
    fields?: Record<string, { label?: string; placeholder?: string }>;
    users?: { label?: string; items?: Record<string, { name?: string }> };
    release?: { label?: string; items?: Record<string, { name?: string }> };
  }
>;

export function NeedsStep({
  dict,
  value,
  onChange,
  category,
  features,
}: {
  dict: Dictionary;
  value: ProjectNeeds;
  onChange: (next: ProjectNeeds) => void;
  category: CategoryId | null;
  features: readonly string[];
}) {
  const n = dict.wizard.needs as unknown as NeedsDict;
  const defaults = defaultNeeds(category, features);
  const recommended = dict.wizard.recommendedBadge;
  const [customRole, setCustomRole] = useState("");
  const atMax = value.customRoles.length >= MAX_CUSTOM_ROLES;

  function toggle<T extends string>(list: readonly T[], id: T, checked: boolean): T[] {
    return checked ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  }

  function addCustomRole() {
    const text = customRole.trim().slice(0, 40);
    if (!text || atMax || value.customRoles.includes(text)) return;
    onChange({ ...value, customRoles: [...value.customRoles, text] });
    setCustomRole("");
  }

  return (
    <div className="grid gap-3">
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{n.roles?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{n.roles?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ROLE_IDS.map((id) => (
            <label key={id} className={cn(cardClass, value.roles.includes(id) ? activeClass : idleClass)}>
              <input
                type="checkbox"
                checked={value.roles.includes(id)}
                onChange={(e) => onChange({ ...value, roles: toggle(value.roles, id, e.target.checked) })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {n.roles?.items?.[id]?.name ?? id}
                {defaults.roles.includes(id) && (
                  <span className="ml-1.5 rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                    {recommended}
                  </span>
                )}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {n.roles?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
        <div className="grid gap-1.5 border-t border-[var(--border-subtle)] pt-2">
          <label htmlFor="custom-role" className="text-xs font-medium">
            {n.roles?.customLabel}
          </label>
          <div className="flex gap-2">
            <input
              id="custom-role"
              type="text"
              maxLength={40}
              value={customRole}
              onChange={(e) => setCustomRole(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomRole();
                }
              }}
              placeholder={n.roles?.customPlaceholder}
              className={inputClass}
            />
            <button
              type="button"
              onClick={addCustomRole}
              disabled={atMax || !customRole.trim()}
              className="shrink-0 rounded-md border border-[var(--border-strong)] px-3 text-xs font-medium disabled:opacity-50"
            >
              {n.roles?.add}
            </button>
          </div>
          {atMax && <p className="text-[11px] text-muted-foreground">{n.roles?.maxReached}</p>}
          {value.customRoles.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {value.customRoles.map((role) => (
                <li
                  key={role}
                  className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[11px]"
                >
                  {role}
                  <button
                    type="button"
                    aria-label={`${n.roles?.remove}: ${role}`}
                    onClick={() => onChange({ ...value, customRoles: value.customRoles.filter((r) => r !== role) })}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{n.integrations?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{n.integrations?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {INTEGRATION_IDS.map((id) => (
            <label key={id} className={cn(cardClass, value.integrations.includes(id) ? activeClass : idleClass)}>
              <input
                type="checkbox"
                checked={value.integrations.includes(id)}
                onChange={(e) => onChange({ ...value, integrations: toggle(value.integrations, id, e.target.checked) })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {n.integrations?.items?.[id]?.name ?? id}
                {defaults.integrations.includes(id) && (
                  <span className="ml-1.5 rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                    {recommended}
                  </span>
                )}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {n.integrations?.items?.[id]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{n.stack?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{n.stack?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["ai", "custom"] as const).map((mode) => (
            <label key={mode} className={cn(cardClass, value.stack.mode === mode ? activeClass : idleClass)}>
              <input
                type="radio"
                name="needs-stack-mode"
                value={mode}
                checked={value.stack.mode === mode}
                onChange={() =>
                  onChange({
                    ...value,
                    stack: mode === "ai" ? { mode: "ai" } : { mode: "custom" },
                  })
                }
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {n.stack?.modes?.[mode]?.name ?? mode}
                {mode === "ai" && (
                  <span className="ml-1.5 rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                    {recommended}
                  </span>
                )}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {n.stack?.modes?.[mode]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
        {value.stack.mode === "custom" && (
          <div className="grid gap-2 sm:grid-cols-2">
            {(["language", "framework", "database", "hosting"] as const).map((field) => (
              <label key={field} className="grid gap-1 text-xs">
                <span className="font-medium">{n.stack?.fields?.[field]?.label ?? field}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={value.stack.mode === "custom" ? (value.stack[field] ?? "") : ""}
                  onChange={(e) => {
                    if (value.stack.mode !== "custom") return;
                    onChange({ ...value, stack: { ...value.stack, [field]: e.target.value } });
                  }}
                  placeholder={n.stack?.fields?.[field]?.placeholder}
                  className={inputClass}
                />
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{n.scale?.label}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <p className="text-xs font-medium">{n.scale?.users?.label}</p>
            <div role="radiogroup" aria-label={n.scale?.users?.label} className="grid gap-1.5">
              {SCALE_USERS.map((id) => (
                <label key={id} className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="radio"
                    name="needs-scale-users"
                    value={id}
                    checked={value.scale.users === id}
                    onChange={() => onChange({ ...value, scale: { ...value.scale, users: id } })}
                    className="size-4 accent-primary"
                  />
                  {n.scale?.users?.items?.[id]?.name ?? id}
                </label>
              ))}
            </div>
          </div>
          <div className="grid gap-1.5">
            <p className="text-xs font-medium">{n.scale?.release?.label}</p>
            <div role="radiogroup" aria-label={n.scale?.release?.label} className="grid gap-1.5">
              {SCALE_RELEASES.map((id) => (
                <label key={id} className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="radio"
                    name="needs-scale-release"
                    value={id}
                    checked={value.scale.release === id}
                    onChange={() => onChange({ ...value, scale: { ...value.scale, release: id } })}
                    className="size-4 accent-primary"
                  />
                  {n.scale?.release?.items?.[id]?.name ?? id}
                </label>
              ))}
            </div>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
