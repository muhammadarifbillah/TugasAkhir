"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import {
  AUTH_IDS,
  CONTROL_BY_ID,
  OPS_IDS,
  REGULATION_IDS,
  RETENTION_IDS,
  SECURITY_DATA_TAGS,
  SECURITY_LEVELS,
  defaultSecurity,
  securityProfile,
  securityWarnings,
  type ProjectSecurity,
  type SecurityChoices,
} from "@/lib/security-controls";
import { fmt } from "@/lib/format";
import type { CategoryId } from "@/lib/site-categories";
import type { IntegrationId } from "@/lib/project-needs";
import { cn } from "@/lib/utils";

type Item = { name?: string; desc?: string };
type Field = { label?: string; hint?: string; items?: Record<string, Item> };
type SecurityDict = {
  level?: Field;
  auth?: Field;
  data?: Field;
  regulations?: Field;
  ops?: Field;
  retention?: Field;
  groups?: Record<string, string>;
  status?: Record<string, string>;
  reasons?: Record<string, string>;
  warnings?: Record<string, string>;
  waive?: { label?: string; undo?: string; waived?: string; count?: string };
  controls?: Record<string, Item>;
};

const fieldsetClass = "grid gap-2 rounded-xl border border-[var(--border-subtle)] p-3";
const legendClass = "px-1 text-xs font-semibold text-foreground";
const cardClass =
  "flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";
const activeClass = "border-[var(--accent-mid)] bg-[var(--accent-soft)]";
const idleClass = "border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]";

export function SecurityStep({
  dict,
  value,
  onChange,
  category,
  features,
  roles,
  integrations,
}: {
  dict: Dictionary;
  value: ProjectSecurity;
  onChange: (next: ProjectSecurity) => void;
  category: CategoryId | null;
  features: readonly string[];
  roles: readonly string[];
  integrations: readonly IntegrationId[];
}) {
  const s = dict.wizard.security as unknown as SecurityDict;
  const recommended = dict.wizard.recommendedBadge;
  const choices: SecurityChoices = {
    category,
    features,
    roles,
    integrations,
    security: { level: value.level, auth: value.auth, data: value.data, regulations: value.regulations },
  };
  const profile = securityProfile(choices);
  const defaults = defaultSecurity({ category, features, roles, integrations });
  const warnings = securityWarnings(value, profile, choices);
  const visible = new Set(profile.controls.map((c) => c.id));
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  function clean(next: ProjectSecurity): ProjectSecurity {
    const visible = new Set(securityProfile({ ...choices, security: next }).controls.map((c) => c.id));
    return {
      ...next,
      auth: [...new Set(next.auth)],
      data: [...new Set(next.data)],
      regulations: [...new Set(next.regulations)],
      ops: [...new Set(next.ops)],
      controls: [...new Set(next.controls.filter((id) => visible.has(id)))],
      waived: [...new Set(next.waived.filter((id) => visible.has(id) && !next.controls.includes(id)))],
    };
  }

  function changeLevel(level: ProjectSecurity["level"]) {
    const nextProfile = securityProfile({
      ...choices,
      security: { ...choices.security, level },
    });
    const nextVisible = new Set(nextProfile.controls.map((c) => c.id));
    const controls = nextProfile.controls
      .filter((c) => (c.id in touched ? touched[c.id] : c.status === "required" || c.status === "recommended"))
      .map((c) => c.id);
    const waived = value.waived.filter((id) => nextVisible.has(id) && !controls.includes(id));
    onChange(clean({ ...value, level, controls, waived }));
  }

  function toggleList<T extends string>(list: readonly T[], id: T, checked: boolean): T[] {
    return checked ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  }

  function setControl(id: string, checked: boolean) {
    const pc = profile.controls.find((c) => c.id === id);
    setTouched((t) => ({ ...t, [id]: checked }));
    if (checked) {
      setPending((p) => {
        const n = new Set(p);
        n.delete(id);
        return n;
      });
      onChange(clean({ ...value, controls: [...new Set([...value.controls, id])], waived: value.waived.filter((w) => w !== id) }));
    } else if (pc?.status === "required") {
      setPending((p) => new Set(p).add(id));
    } else {
      onChange(clean({ ...value, controls: value.controls.filter((c) => c !== id) }));
    }
  }

  function confirmWaive(id: string, accept: boolean) {
    setPending((p) => {
      const n = new Set(p);
      n.delete(id);
      return n;
    });
    if (accept) {
      setTouched((t) => ({ ...t, [id]: false }));
      onChange(clean({ ...value, controls: value.controls.filter((c) => c !== id), waived: [...new Set([...value.waived, id])] }));
    } else {
      onChange(clean({ ...value, controls: [...new Set([...value.controls, id])], waived: value.waived.filter((w) => w !== id) }));
    }
  }

  const featureLabel = (id: string): string => {
    const raw = id.startsWith("common.") ? id.slice(7) : id;
    if (id.startsWith("common.")) {
      const common = dict.wizard.features.common as Record<string, Item>;
      return common[raw]?.name ?? id;
    }
    if (category) {
      const byCat = dict.wizard.features[category] as unknown as Record<string, Item>;
      if (byCat?.[raw]?.name) return byCat[raw].name as string;
    }
    return id;
  };

  function reasonText(reason: { kind: string; id: string }): string {
    if (reason.kind === "baseline") return s.reasons?.baseline ?? "Baseline protection";
    let name = reason.id;
    if (reason.kind === "data") name = s.data?.items?.[reason.id]?.name ?? reason.id;
    else if (reason.kind === "regulation") name = s.regulations?.items?.[reason.id]?.name ?? reason.id;
    else if (reason.kind === "login") name = s.auth?.items?.[reason.id]?.name ?? reason.id;
    else if (reason.kind === "role") {
      const rolesDict = (dict.wizard.needs as unknown as { roles?: Field }).roles;
      name = rolesDict?.items?.[reason.id]?.name ?? reason.id;
    } else if (reason.kind === "integration") {
      const intDict = (dict.wizard.needs as unknown as { integrations?: Field }).integrations;
      name = intDict?.items?.[reason.id]?.name ?? reason.id;
    } else if (reason.kind === "category") {
      const cats = dict.categories.items as Record<string, { name?: string }>;
      name = cats[reason.id]?.name ?? reason.id;
    } else if (reason.kind === "feature") {
      name = featureLabel(reason.id);
    } else if (reason.kind === "check") {
      const cats = dict.categories.items as unknown as Record<string, { checks?: Record<string, string> }>;
      name = cats[category ?? ""]?.checks?.[reason.id] ?? (dict.wizard.commonChecks as Record<string, string>)[reason.id] ?? reason.id;
    }
    return fmt(s.reasons?.[reason.kind] ?? "{name}", { name });
  }

  const groups = new Map<string, typeof profile.controls>();
  for (const c of profile.controls) {
    const list = groups.get(c.group) ?? [];
    list.push(c);
    groups.set(c.group, list);
  }

  const activeCount = value.controls.filter((c) => visible.has(c)).length;
  const waivedCount = value.waived.filter((c) => visible.has(c)).length;
  const controlName = (id: string) => s.controls?.[id]?.name ?? id;

  return (
    <div className="grid gap-3">
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{s.level?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.level?.hint}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {SECURITY_LEVELS.map((level) => (
            <label key={level} className={cn(cardClass, value.level === level ? activeClass : idleClass)}>
              <input
                type="radio"
                name="security-level"
                value={level}
                checked={value.level === level}
                onChange={() => changeLevel(level)}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0 text-[13px] font-medium">
                {s.level?.items?.[level]?.name ?? level}
                {defaults.level === level && (
                  <span className="ml-1.5 rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                    {recommended}
                  </span>
                )}
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted-foreground">
                  {s.level?.items?.[level]?.desc ?? ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{s.auth?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.auth?.hint}</p>
        <div className="flex flex-wrap gap-2">
          {AUTH_IDS.map((id) => (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
                value.auth.includes(id) ? "border-[var(--accent-mid)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)]",
              )}
            >
              <input
                type="checkbox"
                checked={value.auth.includes(id)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  let auth: ProjectSecurity["auth"] = toggleList(value.auth, id, checked);
                  if (id === "none" && checked) auth = ["none"];
                  else if (id !== "none" && checked) auth = auth.filter((a) => a !== "none");
                  onChange(clean({ ...value, auth }));
                }}
                className="size-4 accent-primary"
              />
              {s.auth?.items?.[id]?.name ?? id}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{s.data?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.data?.hint}</p>
        <div className="flex flex-wrap gap-2">
          {SECURITY_DATA_TAGS.map((id) => (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
                value.data.includes(id) ? "border-[var(--accent-mid)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)]",
              )}
            >
              <input
                type="checkbox"
                checked={value.data.includes(id)}
                onChange={(e) => onChange(clean({ ...value, data: toggleList(value.data, id, e.target.checked) }))}
                className="size-4 accent-primary"
              />
              {s.data?.items?.[id]?.name ?? id}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{s.regulations?.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.regulations?.hint}</p>
        <div className="flex flex-wrap gap-2">
          {REGULATION_IDS.map((id) => (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
                value.regulations.includes(id) ? "border-[var(--accent-mid)] bg-[var(--accent-soft)]" : "border-[var(--border-subtle)]",
              )}
            >
              <input
                type="checkbox"
                checked={value.regulations.includes(id)}
                onChange={(e) => onChange(clean({ ...value, regulations: toggleList(value.regulations, id, e.target.checked) }))}
                className="size-4 accent-primary"
              />
              {s.regulations?.items?.[id]?.name ?? id}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <fieldset className={fieldsetClass}>
          <legend className={legendClass}>{s.ops?.label}</legend>
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.ops?.hint}</p>
          <div className="grid gap-1.5">
            {OPS_IDS.map((id) => (
              <label key={id} className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={value.ops.includes(id)}
                  onChange={(e) => onChange(clean({ ...value, ops: toggleList(value.ops, id, e.target.checked) }))}
                  className="size-4 accent-primary"
                />
                {s.ops?.items?.[id]?.name ?? id}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={fieldsetClass}>
          <legend className={legendClass}>{s.retention?.label}</legend>
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">{s.retention?.hint}</p>
          <div className="grid gap-1.5">
            {RETENTION_IDS.map((id) => (
              <label key={id} className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="radio"
                  name="security-retention"
                  value={id}
                  checked={value.retention === id}
                  onChange={() => onChange(clean({ ...value, retention: id }))}
                  className="size-4 accent-primary"
                />
                {s.retention?.items?.[id]?.name ?? id}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {(warnings.sensitiveNoLogin || warnings.suggestMfa || warnings.paymentMismatch || warnings.requiredOff.length > 0) && (
        <div role="status" className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
          {warnings.requiredOff.length > 0 && (
            <p>{fmt(s.warnings?.requiredOff ?? "", { names: warnings.requiredOff.map(controlName).join(", ") })}</p>
          )}
          {warnings.sensitiveNoLogin && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{s.warnings?.sensitiveNoLogin}</span>
              <button
                type="button"
                className="rounded-md border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium"
                onClick={() =>
                  onChange(
                    clean({
                      ...value,
                      auth: [...new Set([...value.auth.filter((a) => a !== "none"), "emailPassword"])] as ProjectSecurity["auth"],
                    }),
                  )
                }
              >
                {dict.wizard.warnings.apply}
              </button>
            </div>
          )}
          {warnings.suggestMfa && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{s.warnings?.suggestMfa}</span>
              <button
                type="button"
                className="rounded-md border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium"
                onClick={() =>
                  onChange(
                    clean({
                      ...value,
                      auth: [...new Set([...value.auth.filter((a) => a !== "none"), "mfa"])] as ProjectSecurity["auth"],
                      controls: [...new Set([...value.controls, "auth.mfaAdmin"])],
                    }),
                  )
                }
              >
                {dict.wizard.warnings.apply}
              </button>
            </div>
          )}
          {warnings.paymentMismatch && <p>{s.warnings?.paymentMismatch}</p>}
        </div>
      )}

      <p className="text-xs font-medium">
        {fmt(s.waive?.count ?? "{n} active controls · {m} accepted risks", { n: activeCount, m: waivedCount })}
      </p>

      {[...groups.entries()].map(([group, controls]) => {
        const hasRequired = controls.some((c) => c.status === "required");
        return (
          <details key={group} open={hasRequired} className="rounded-xl border border-[var(--border-subtle)] p-3">
            <summary className="cursor-pointer text-xs font-semibold text-foreground">
              {s.groups?.[group] ?? group}{" "}
              <span className="font-normal text-muted-foreground">
                ({controls.filter((c) => value.controls.includes(c.id)).length}/{controls.length})
              </span>
            </summary>
            <div className="mt-2 grid gap-2">
              {controls.map((c) => {
                const def = CONTROL_BY_ID.get(c.id);
                const copy = s.controls?.[c.id];
                const checked = value.controls.includes(c.id);
                const waived = value.waived.includes(c.id);
                const pendingThis = pending.has(c.id);
                return (
                  <div key={c.id} className="grid gap-1.5 rounded-lg border border-[var(--border-subtle)] p-2.5">
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setControl(c.id, e.target.checked)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-foreground">
                          {copy?.name ?? c.id}
                          <span className="rounded-full border border-[var(--border-subtle)] px-1.5 text-[10px] font-medium text-muted-foreground">
                            {s.status?.[c.status] ?? c.status}
                          </span>
                          {waived && (
                            <span className="rounded-full border border-warning/50 px-1.5 text-[10px] font-medium text-warning">
                              {s.waive?.waived}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted-foreground">{copy?.desc}</span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          {c.reasons.map(reasonText).join(" · ")}
                          {def ? ` — NIST ${def.nist} · ISO ${def.iso}${def.ref ? ` · ${def.ref}` : ""}` : ""}
                        </span>
                      </span>
                    </label>
                    {pendingThis && (
                      <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-2 py-1.5 text-[11.5px]">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={(e) => confirmWaive(c.id, e.target.checked)}
                            className="size-4 accent-primary"
                          />
                          {s.waive?.label}
                        </label>
                        <button
                          type="button"
                          className="rounded-md border border-[var(--border-strong)] px-2 py-0.5 text-[11px]"
                          onClick={() => confirmWaive(c.id, false)}
                        >
                          {s.waive?.undo}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
