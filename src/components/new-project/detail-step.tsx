"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { briefCoverage } from "@/lib/brief-view";
import { cutText, fmt } from "@/lib/format";
import { IDEA_FIELDS } from "@/lib/project-idea";
import { cn } from "@/lib/utils";
import {
  REQUIRED_CHOICES,
  missingFields,
  wizardDetail,
  withOverride,
  type DetailRow,
  type DetailSection,
  type OptionSource,
  type WizardStep,
} from "@/lib/wizard-model";
import { InfoButton } from "./info-panel";
import { ChoiceBadgeTag } from "./option-card";
import { ResetButton, StepAdjustments, Warnings, smallButton, type WizardStepProps } from "./option-group";
import { SuggestedList } from "./suggested-list";

const STEPS: readonly WizardStep[] = [1, 2, 3, 4, 5, 6, 7];
const SECTION_STEPS: Record<string, WizardStep> = { basics: 1, theme: 2, design: 3, ux: 4, needs: 5, security: 6, notes: 7 };
const SOURCES: readonly OptionSource[] = ["user", "auto", "adjusted"];
const SOURCE_COPY = { user: "sourceUser", auto: "sourceAuto", adjusted: "sourceAdjusted" } as const;
/** Typed on this step: the overview shortens them, the field has all of it. */
const isLongText = (key: string) => ["description", "requirements", "uiPreferences"].includes(key) || key.startsWith("idea.");

function shorten(value: string): string {
  const line = value.replace(/\s*\n\s*/g, " · ");
  return line.length > 140 ? `${cutText(line, 140)}…` : line;
}

const focusId = (id: string) => document.getElementById(id)?.focus();

/** The choices that sum a folded section up: the ones the user has to make, or else its first row. */
function briefRows({ id, rows }: DetailSection): DetailRow[] {
  if (id === "theme") return rows;
  const key = rows.filter((row) => row.key !== "name" && REQUIRED_CHOICES.some((r) => r.path === row.key));
  return key.length > 0 ? key : rows.slice(0, 1);
}

/** Every effective value per section, folded; the same values as the payload. */
function Overview({ step: { dict, resolved }, onGo, onFeatures }: { step: WizardStepProps; onGo: (step: WizardStep) => void; onFeatures: () => void }) {
  const { details, notFilled, summaryEdit, summaryFeaturesNone, choice } = dict.wizard;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const sections = wizardDetail(resolved, dict);
  const allOpen = sections.every(({ id }) => open[id]);
  const needed = new Set(STEPS.flatMap((n) => missingFields(resolved, n, dict)).map(({ path }) => path));
  // The palette belongs to the theme, so it is only suggested as long as the theme is.
  if (needed.has("theme")) needed.add("theme.palette");
  const edits: Record<string, (() => void) | undefined> = {
    name: () => focusId("name"),
    description: () => focusId("description"),
    features: resolved.category ? onFeatures : undefined,
  };
  // A suggestion for a choice that is still open is not its value.
  const valueOf = ({ key, value }: DetailRow) => {
    if (needed.has(key)) return notFilled;
    if (key === "features" && !resolved.category) return summaryFeaturesNone;
    return isLongText(key) ? shorten(value) : value;
  };

  return (
    <section aria-labelledby="detail-title" className="grid gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="detail-title" className="text-sm font-semibold text-foreground">{details.title}</h3>
        <button type="button" onClick={() => setOpen(Object.fromEntries(sections.map(({ id }) => [id, !allOpen])))} className={smallButton}>
          {allOpen ? details.closeAll : details.openAll}
        </button>
      </div>
      {sections.map((section) => {
        const { id, title, rows } = section;
        const tally = SOURCES.map((source) => [source, rows.filter((row) => row.source === source && !needed.has(row.key)).length] as const)
          .filter(([, n]) => n > 0)
          .map(([source, n]) => `${details[SOURCE_COPY[source]]}: ${n}`)
          .join(" · ");
        return (
          <div key={id} className="relative min-w-0 rounded-xl border border-[var(--border-subtle)]">
            <details
              data-detail-section={id}
              open={open[id] ?? false}
              onToggle={(e) => {
                const { open: now } = e.currentTarget;
                setOpen((prev) => ((prev[id] ?? false) === now ? prev : { ...prev, [id]: now }));
              }}
              className="group/detail"
            >
              <summary className="flex cursor-pointer list-none items-start gap-2 rounded-xl py-2.5 pl-3 pr-20 hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open/detail:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-[13px] font-semibold leading-snug text-foreground">{title}</span>
                  <span data-detail-brief={id} className="truncate text-xs text-foreground">{[...new Set(briefRows(section).map(valueOf))].join(" · ")}</span>
                  <span className="text-[11px] text-muted-foreground">{tally}</span>
                </span>
              </summary>
              <dl className="grid gap-x-6 gap-y-2.5 border-t border-[var(--border-subtle)] p-3 text-xs sm:grid-cols-2">
                {rows.map((row) => {
                  const { key, label, source, reason } = row;
                  const open = needed.has(key);
                  const value = valueOf(row);
                  const edit = edits[key];
                  return (
                    <div key={key} data-detail-row={key} className={cn("grid min-w-0 content-start gap-0.5", value.length > 80 && "sm:col-span-2")}>
                      <dt className="flex min-h-5 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-muted-foreground">
                        {label}
                        <span
                          className={cn(
                            "rounded-full border px-1.5 text-[10.5px] font-medium",
                            open || source === "adjusted"
                              ? "border-warning/40 text-warning"
                              : source === "user"
                                ? "border-[var(--accent-ring)] text-foreground"
                                : "border-[var(--border-subtle)] text-muted-foreground",
                          )}
                        >
                          {!open && <span className="sr-only">{details.source}: </span>}
                          {open ? choice.required : details[SOURCE_COPY[source]]}
                        </span>
                        {edit && (
                          <button
                            type="button"
                            aria-label={`${summaryEdit}: ${label}`}
                            onClick={edit}
                            className="min-h-6 rounded-md px-1.5 font-medium text-foreground underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {summaryEdit}
                          </button>
                        )}
                      </dt>
                      <dd className="grid min-w-0 gap-0.5">
                        <span data-detail-value={key} className="min-w-0 wrap-anywhere font-medium leading-relaxed text-foreground">{value}</span>
                        {/* What was adjusted is explained above, once. */}
                        {reason && !open && source === "auto" && <span className="text-[11px] leading-snug text-muted-foreground">{reason}</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </details>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute right-2 top-2 h-8 px-2 text-xs"
              aria-label={`${summaryEdit}: ${title}`}
              onClick={() => (id === "notes" ? focusId("scopeRequirements") : onGo(SECTION_STEPS[id]))}
            >
              {summaryEdit}
            </Button>
          </div>
        );
      })}
    </section>
  );
}

function Coverage({ step: { dict, resolved }, onGo }: { step: WizardStepProps; onGo: (step: WizardStep) => void }) {
  const { coverage: copy, summaryEdit } = dict.wizard;
  const { stackMode: stackChosen, data: dataChosen } = resolved.keyChoices;
  const { rows, missing } = briefCoverage({ ...resolved, designPrefs: resolved.design, uxPrefs: resolved.ux, stackChosen, dataChosen }, dict);
  const fix = {
    scope: () => (resolved.description.trim() ? onGo(5) : focusId("description")),
    stack: () => onGo(5),
    security: () => onGo(6),
    data: () => onGo(6),
    recommendations: () => onGo(1),
  };
  return (
    <section aria-labelledby="coverage-title" className="grid gap-2">
      <h3 id="coverage-title" className="text-xs font-semibold">{copy.title}</h3>
      <ul className="grid gap-1.5 text-xs">
        {rows.map((row) => (
          <li key={row.step} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5">
            <span className="flex min-w-0 items-center gap-1.5">
              {row.status === "ready" ? (
                <Check className="size-3.5 shrink-0 text-[var(--accent-strong)]" aria-hidden="true" />
              ) : (
                <span aria-hidden="true">!</span>
              )}
              <span className="min-w-0 wrap-anywhere">
                <span className="font-medium">{copy[row.step]}</span> <span className="text-muted-foreground">— {row.detail}</span>
              </span>
            </span>
            {row.status !== "ready" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px]"
                aria-label={`${summaryEdit}: ${copy[row.step]}`}
                onClick={fix[row.step]}
              >
                {summaryEdit}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p className="text-[11.5px] text-muted-foreground">{fmt(copy.missing, { items: missing.join(", ") })}</p>}
    </section>
  );
}

/** A text FUSE fills in until the user writes their own, with the way back. */
export function AutoText({ step, path, id, label, rows, maxLength, placeholder }: {
  step: WizardStepProps;
  path: "description" | "requirements";
  id: string;
  label: string;
  rows: number;
  maxLength: number;
  placeholder: string;
}) {
  const { dict, resolved, overrides, onChange } = step;
  const own = overrides[path];
  // A custom site has no description to suggest.
  const suggests = path === "requirements" || resolved.category !== null;
  const automatic = own === undefined && suggests;
  return (
    <div data-field={path} role="group" aria-label={label} tabIndex={-1} className="grid gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex min-h-7 flex-wrap items-center gap-2">
        <Label htmlFor={id}>{label}</Label>
        {automatic && <ChoiceBadgeTag dict={dict} badge="auto" id={`${id}-source`} />}
        {own !== undefined && suggests && (
          <span className="ml-auto">
            <ResetButton step={step} path={path} label={label} />
          </span>
        )}
      </div>
      <Textarea
        id={id}
        name={id}
        rows={rows}
        maxLength={maxLength}
        className="field-sizing-content"
        value={own ?? resolved[path]}
        onChange={(e) => onChange((prev) => withOverride(prev, path, e.target.value))}
        placeholder={placeholder}
        aria-describedby={automatic ? `${id}-source` : undefined}
      />
    </div>
  );
}

/** The last step: what is missing or was changed, every choice, the texts, and the data as it will be sent. */
export function DetailStep({
  step,
  stepNames,
  onGo,
  onFeatures,
}: {
  step: WizardStepProps;
  stepNames: readonly string[];
  /** With a path, on to that question of the step. */
  onGo: (step: WizardStep, path?: string) => void;
  /** Opens the feature picker. */
  onFeatures: () => void;
}) {
  const { dict, info, resolved, overrides, onChange } = step;
  const { dashboard: d, wizard: w } = dict;
  const { payload } = resolved;
  const missing = STEPS.map((n) => ({ n, fields: missingFields(resolved, n, dict) })).filter(({ fields }) => fields.length > 0);
  const nameEmptied = overrides.name !== undefined && !overrides.name.trim();
  const isAuto = (field: (typeof IDEA_FIELDS)[number]) => resolved.meta[`idea.${field}`]?.source === "auto";
  const set = (path: string, value: string | undefined) => onChange((prev) => withOverride(prev, path, value));

  return (
    <>
      {missing.length > 0 && (
        <div
          data-field="details.missing"
          role="group"
          aria-labelledby="detail-missing"
          tabIndex={-1}
          className="grid gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <p id="detail-missing" className="font-semibold text-foreground">{w.details.missingTitle}</p>
          <ul className="grid gap-1.5">
            {missing.map(({ n, fields }) => (
              <li key={n} className="flex flex-wrap items-center justify-between gap-2">
                <span>{fields.map((f) => f.label).join(", ")}</span>
                <button type="button" onClick={() => (n === 7 ? focusId("name") : onGo(n))} className={smallButton}>
                  {fmt(w.details.missingLink, { step: n === 7 ? d.name : stepNames[n - 1] })}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <StepAdjustments dict={dict} resolved={resolved} adjustments={resolved.adjustments} kept={resolved.unusual} />
      <div
        data-field="details.warnings"
        role="group"
        aria-label={w.details.warnings}
        tabIndex={-1}
        className={cn("grid gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", resolved.warnings.length === 0 && "sr-only")}
      >
        {resolved.warnings.length > 0 && <p className="text-xs font-semibold text-foreground">{w.details.warnings}</p>}
        <Warnings step={step} codes={resolved.warnings.map(({ code }) => code)} />
      </div>

      <div className="grid gap-2">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="name">{d.name}</Label>
          <ChoiceBadgeTag dict={dict} badge="required" id="name-badge" />
        </div>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          value={overrides.name ?? ""}
          onChange={(e) => set("name", e.target.value)}
          placeholder={d.phName}
          aria-invalid={nameEmptied}
          aria-describedby="name-missing"
        />
        <p id="name-missing" role="status" className={nameEmptied ? "text-xs font-medium text-warning" : "sr-only"}>
          {nameEmptied ? `${w.details.missingTitle}: ${d.name}` : ""}
        </p>
      </div>

      <SuggestedList step={step} stepNames={stepNames} onGo={onGo} />
      <Overview step={step} onGo={onGo} onFeatures={onFeatures} />
      <Coverage step={step} onGo={onGo} />

      <div className="grid gap-2 sm:max-w-md">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="outputLanguage">{d.contentLanguage}</Label>
          <InfoButton info={info} item={{ kind: "language" }} name={d.contentLanguage} />
        </div>
        <Select name="outputLanguage" value={resolved.outputLanguage} onValueChange={(code) => set("outputLanguage", code)}>
          <SelectTrigger id="outputLanguage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(d.languages).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs leading-relaxed text-muted-foreground">{d.contentLanguageHint}</p>
      </div>

      <AutoText step={step} path="description" id="description" label={d.description} rows={3} maxLength={2000} placeholder={d.phDescription} />

      <fieldset className="grid gap-3 rounded-xl border border-[var(--border-subtle)] p-3">
        <legend className="px-1 text-xs font-semibold text-foreground">{w.idea.label}</legend>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{w.idea.hint}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {IDEA_FIELDS.map((field) => {
            const copy: { label: string; placeholder: string; placeholders: Record<string, string> } = w.idea[field];
            return (
              <div key={field} data-field={`idea.${field}`} role="group" aria-label={copy.label} tabIndex={-1} className={cn("grid content-start gap-1 rounded-lg text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", field === "mvp" && "sm:col-span-2")}>
                <span className="flex min-h-7 flex-wrap items-center gap-2">
                  <Label htmlFor={`idea-${field}`} className="text-xs">{copy.label}</Label>
                  {isAuto(field) && <ChoiceBadgeTag dict={dict} badge="auto" id={`idea-${field}-source`} />}
                  {overrides.idea?.[field] !== undefined && field !== "value" && resolved.category && (
                    <span className="ml-auto"><ResetButton step={step} path={`idea.${field}`} label={copy.label} /></span>
                  )}
                </span>
                <Textarea
                  id={`idea-${field}`}
                  rows={3}
                  maxLength={500}
                  className="field-sizing-content"
                  value={overrides.idea?.[field] ?? resolved.idea[field] ?? ""}
                  onChange={(e) => set(`idea.${field}`, field === "value" ? e.target.value || undefined : e.target.value)}
                  placeholder={copy.placeholders[resolved.category ?? "default"] ?? copy.placeholder}
                  aria-describedby={isAuto(field) ? `idea-${field}-source` : field === "value" ? "idea-value-hint" : undefined}
                />
                {field === "value" && <span id="idea-value-hint" className="text-[11.5px] leading-relaxed text-muted-foreground">{w.idea.onlyYou}</span>}
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="uiPreferences">{d.additionalDisplayNotes}</Label>
        <Textarea
          id="uiPreferences"
          name="uiPreferences"
          rows={2}
          maxLength={10000}
          value={overrides.uiPreferences ?? ""}
          onChange={(e) => set("uiPreferences", e.target.value || undefined)}
          placeholder={d.phUiPreferences}
        />
      </div>

      <AutoText step={step} path="requirements" id="scopeRequirements" label={d.requirements} rows={14} maxLength={10000} placeholder={d.phRequirements} />

      <details className="min-w-0 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
        <summary className="cursor-pointer rounded-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{w.details.payloadTitle}</summary>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{w.details.payloadHint}</p>
        {payload ? (
          <pre
            data-payload-preview
            role="region"
            aria-label={w.details.payloadTitle}
            tabIndex={0}
            className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap wrap-anywhere rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5 font-mono text-[11px] leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {JSON.stringify(payload, null, 2)}
          </pre>
        ) : (
          <p className="mt-2 text-foreground">{w.details.payloadBlocked}</p>
        )}
      </details>
    </>
  );
}
