import type { ReactNode } from "react";
import { Ban, RotateCcw, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { droppedReason, lockText, unusualText, warningText } from "@/lib/wizard-detail";
import {
  REQUIRED_CHOICES,
  adjustmentText,
  previewContext,
  withOverride,
  type ResolvedWizard,
  type UnusualChoice,
  type WizardAdjustment,
  type WizardDefaults,
  type WizardOverrides,
  type WizardWarningCode,
} from "@/lib/wizard-model";
import {
  OPTION_PATHS,
  optionCopy,
  optionSelection,
  optionsFor,
  ownEntry,
  recommendedValue,
  suggestedValues,
  suggestionReason,
  type OptionGroup,
  type OptionSpec,
} from "@/lib/wizard-options";
import { withoutChoice } from "@/lib/wizard-release";
import { misfit } from "@/lib/wizard-resolve";
import { InfoButton, type InfoControl } from "./info-panel";
import { ChoiceBadgeTag, ChoiceCard, type ChoiceBadge } from "./option-card";
import { OptionPreview } from "./option-preview";

/** What steps 3-6 share. Paths are those of ResolvedWizard.meta, the same as in the overrides. */
export interface WizardStepProps {
  dict: Dictionary;
  help: WizardHelp;
  info: InfoControl;
  resolved: ResolvedWizard;
  overrides: WizardOverrides;
  onChange: (update: (prev: WizardOverrides) => WizardOverrides) => void;
  /** "brief" edits a saved project: its effective values count as chosen, and no choice is taken back by a double click. */
  mode?: "wizard" | "brief";
  /** Says that a group was emptied, and gives it focus. Only in the wizard. */
  onCleared?: (path: string, label: string) => void;
  /** A saved project's own values, as given to the resolver: they stay on offer, also once unticked. */
  keep?: WizardDefaults["keep"];
}

/** What "Apply suggestion" sets; the other warnings leave the decision to the user. */
const FIXES: Partial<Record<WizardWarningCode, (resolved: ResolvedWizard) => [group: OptionGroup, value: string | string[]]>> = {
  motionVsA11y: () => ["motionLevel", "subtle"],
  largeTextCompact: () => ["density", "standard"],
  heavyImagesSlow: () => ["imagery", "illustration"],
  sensitiveNoLogin: () => ["auth", ["emailPassword"]],
  // A second step at login needs a first one.
  suggestMfa: ({ security: { auth } }) => ["auth", [...(auth.some((a) => a !== "none") ? auth : ["emailPassword"]), "mfa"]],
  mfaAlone: () => ["auth", ["emailPassword", "mfa"]],
  noDataMismatch: (resolved) => ["data", [...new Set([...resolved.security.data, ...suggestedValues("data", previewContext(resolved))])]],
  levelBelow: (resolved) => ["securityLevel", recommendedValue("securityLevel", previewContext(resolved))!],
};

function valueAt(node: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], node);
}

const idFor = (path: string) => path.replaceAll(".", "-");

export const focusField = (path: string, options?: FocusOptions) => document.querySelector<HTMLElement>(`[data-field="${path}"]`)?.focus(options);
/** The same on a step that has just opened: a question can be taller than a phone, so its start has to be in view. */
export function startAtField(path: string) {
  const field = document.querySelector<HTMLElement>(`[data-field="${path}"]`);
  field?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: "start" });
}

/** For a button that disappears once pressed: focus stays in its group instead of falling to <body>. */
export const focusGroup = (button: HTMLElement) => button.closest<HTMLElement>("[data-field]")?.focus();

export const smallButton =
  "inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none";

/** A part of a step under its own heading: the key choices, or everything already filled in. */
export function StepSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="@container grid min-w-0 gap-3">
      <div className="grid gap-0.5">
        <h3 className="text-sm font-semibold leading-snug text-foreground">{title}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/** The frame of one question: legend with badge, hint, and the fields. */
export function FieldGroup({
  dict,
  path,
  label,
  hint,
  badge,
  describedBy,
  action,
  emphasis,
  children,
}: {
  dict: Dictionary;
  path: string;
  label: string;
  hint?: string;
  badge: ChoiceBadge;
  /** Ids of further texts about the whole group. */
  describedBy?: string;
  /** A button beside the hint. */
  action?: ReactNode;
  emphasis?: boolean;
  children: ReactNode;
}) {
  const hintId = `${idFor(path)}-hint`;
  return (
    <fieldset
      data-field={path}
      tabIndex={-1}
      aria-describedby={[hint && hintId, describedBy].filter(Boolean).join(" ") || undefined}
      className={cn(
        "min-w-0 scroll-mt-3 rounded-xl border p-3 pt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        emphasis ? "border-[var(--border-strong)] bg-[var(--surface-sub)]/60 sm:p-4 sm:pt-1.5" : "border-[var(--border-subtle)]",
      )}
    >
      <legend className="px-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className={cn("font-semibold text-foreground", emphasis ? "text-sm" : "text-xs")}>{label}</span>
          <ChoiceBadgeTag dict={dict} badge={badge} />
        </span>
      </legend>
      <div className="@container grid gap-2.5">
        {(hint || action) && (
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
            {hint && <p id={hintId} className="text-[11.5px] leading-relaxed text-muted-foreground">{hint}</p>}
            {action}
          </div>
        )}
        {children}
      </div>
    </fieldset>
  );
}

/** By the width of the group itself, which also sits in a dialog or beside a preview; key choices get larger cards. */
function columnsFor(count: number, key: boolean): string {
  if (key) return cn("gap-2.5 @md:grid-cols-2", count === 4 ? "@5xl:grid-cols-4" : count !== 2 && "@xl:grid-cols-3");
  // Below @sm the cards are compact, two in a row.
  return cn("grid-cols-2 gap-2 @sm:gap-2.5", count === 4 ? "@3xl:grid-cols-4" : count === 2 ? "@2xl:grid-cols-3" : "@lg:grid-cols-3");
}

/** Takes the choice of a group back in the wizard, by its button or a double click. */
export function clearGroup({ onChange, onCleared }: WizardStepProps, path: string, label: string) {
  onChange((prev) => withoutChoice(prev, path));
  onCleared?.(path, label);
}

/** For the keyboard, a screen reader and everyone who does not double-click. */
export function ClearButton({ dict, label, onClear }: { dict: Dictionary; label: string; onClear: () => void }) {
  const { clear } = dict.wizard.choice;
  return (
    <button type="button" data-clear aria-label={`${clear}: ${label}`} onClick={onClear} className={cn(smallButton, "ms-auto min-h-8")}>
      <X className="size-3" aria-hidden="true" /> {clear}
    </button>
  );
}

/** One line per step. By what the visitor has: only fingers, or something finer as well. */
export function ClearHint({ dict }: { dict: Dictionary }) {
  const { clearHint, clearHintTouch } = dict.wizard.choice;
  return (
    <p data-clear-hint className="text-xs leading-relaxed text-muted-foreground">
      <span className="hidden any-pointer-fine:inline">{clearHint}</span>
      <span className="any-pointer-fine:hidden">{clearHintTouch}</span>
    </p>
  );
}

/** Hands a field back to the suggestion. */
export function ResetButton({ step: { dict, onChange }, path, label }: { step: WizardStepProps; path: string; label: string }) {
  const { reset } = dict.wizard.choice;
  return (
    <button
      type="button"
      data-reset
      aria-label={`${reset}: ${label}`}
      onClick={(e) => {
        focusGroup(e.currentTarget);
        onChange((prev) => withOverride(prev, path, undefined));
      }}
      className={smallButton}
    >
      <RotateCcw className="size-3" aria-hidden="true" /> {reset}
    </button>
  );
}

/** Those of the given warnings that apply now, with their fix. Always mounted, so that a new one is announced, unless it is `silent`. */
export function Warnings({ step: { dict, resolved, onChange }, codes, silent }: { step: WizardStepProps; codes: readonly WizardWarningCode[]; silent?: boolean }) {
  const active = resolved.warnings.filter((w) => codes.includes(w.code));
  const context = previewContext(resolved);
  return (
    <div role={silent ? undefined : "status"} className={active.length > 0 ? "grid gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs" : "sr-only"}>
      {active.map((warning) => {
        const [group, value] = FIXES[warning.code]?.(resolved) ?? [];
        // A locked option would be taken away again: the group says how to open it.
        const fixes = group && [value!].flat().every((v) => misfit(group, v, context) === null);
        return (
          <div key={warning.code} className="flex flex-wrap items-center justify-between gap-2">
            <span>{warningText(dict, warning)}</span>
            {fixes && (
              <button
                type="button"
                onClick={(e) => {
                  focusGroup(e.currentTarget);
                  onChange((prev) => withOverride(prev, OPTION_PATHS[group], value));
                }}
                className={smallButton}
              >
                {dict.wizard.warnings.apply}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One group of options as cards, from the resolved wizard: what is checked, suggested, automatic or still missing. */
export function OptionFieldset({
  step,
  group,
  path,
  label,
  hint,
  empty,
  warnings = [],
  silent,
  lead,
  children,
}: {
  step: WizardStepProps;
  group: OptionGroup;
  path: string;
  label: string;
  hint?: string;
  /** Shown instead of the cards when nothing is on offer. */
  empty?: string;
  /** Warnings this group can cause; shown under its cards while they apply. */
  warnings?: readonly WizardWarningCode[];
  /** They are read out beside another group of the step. */
  silent?: boolean;
  /** What to know before choosing, above the cards. */
  lead?: ReactNode;
  /** Notes or fields that belong to the group, under the cards. */
  children?: ReactNode;
}) {
  const { dict, info, resolved, onChange, mode = "wizard", keep } = step;
  const { choice, reasons } = dict.wizard;
  const context = previewContext(resolved);
  const type = optionSelection(group);
  const base = idFor(path);

  const required = REQUIRED_CHOICES.find((r) => r.path === path);
  const key = required !== undefined;
  const { source } = resolved.meta[path];
  // Every choice is the user's to make: until then the suggestion is only pointed out.
  const undecided = source === "auto" && mode === "wizard";
  const automatic = source === "auto" && !undecided;
  const effective = [valueAt(resolved, path)].flat() as string[];
  const chosen = undecided ? [] : effective;
  /** The card for doing without, where that is an answer of its own: an empty list. */
  const none = ownEntry(choice.none, group) as { name: string; desc: string } | undefined;
  const isNone = none !== undefined && effective.length === 0 && (mode === "brief" || source === "user");
  const missing = required !== undefined && resolved.missing.includes(required.id) && (mode === "wizard" || (effective.length === 0 && !isNone));
  const names = effective.map((value) => optionCopy(dict, group, value, resolved.category).name).join(", ");
  /** What an optional question without an answer leads to. */
  const state =
    key || mode === "brief" ? ""
    : undecided ? (names ? fmt(choice.usesSuggestion, { names }) : choice.noSuggestion)
    : source === "adjusted" && effective.length === 0 ? choice.nothingLeft
    : "";

  const offered = optionsFor(group, context);
  // A saved project may keep a choice that does not fit any more.
  const own = keep?.[group] ?? [];
  const kept = [...new Set([...own, ...effective])].filter((value) => !offered.some((o) => o.value === value));
  const options: OptionSpec[] = [...offered, ...kept.map((value) => ({ value, recommended: false }))];

  const reason = reasons[suggestionReason(group, context)];
  // Only a key choice between single options carries the reason on its suggested card; elsewhere the group gives it once.
  const sharedReason = (!key || type === "checkbox") && offered.some((o) => o.recommended);

  // Without a tick the question is open again; a saved project has no such state, there it stores that there are none.
  const cleared = mode === "brief" ? [] : undefined;

  function pick(value: string, on: boolean) {
    onChange((prev) => {
      if (type === "radio") return withOverride(prev, path, value);
      const from = (valueAt(prev, path) as string[] | undefined) ?? chosen;
      const next = on ? [...from, value] : from.filter((v) => v !== value);
      return withOverride(prev, path, next.length === 0 ? cleared : next);
    });
  }
  const clear = () => clearGroup(step, path, label);
  const action =
    source === "auto" ? undefined
    : mode === "wizard" ? <ClearButton dict={dict} label={label} onClear={clear} />
    : !key && <ResetButton step={step} path={path} label={label} />;

  if (empty && options.length === 0)
    return (
      <FieldGroup dict={dict} path={path} label={label} badge="optional">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{empty}</p>
      </FieldGroup>
    );

  return (
    <FieldGroup
      dict={dict}
      path={path}
      label={label}
      hint={hint}
      badge={required ? "required" : "optional"}
      emphasis={key}
      describedBy={[state && `${base}-state`, sharedReason && `${base}-reason`, required && `${base}-missing`].filter(Boolean).join(" ")}
      action={action}
    >
      {state && <p id={`${base}-state`} className="text-xs font-medium leading-snug text-foreground">{state}</p>}
      {sharedReason && (
        <p id={`${base}-reason`} className="text-[11px] leading-snug text-[var(--accent-ink)]">
          {fmt(automatic ? choice.automaticBecause : choice.recommendedBecause, { reason })}
        </p>
      )}
      {/* Always mounted, so that emptying the group is announced. */}
      {required && (
        <p id={`${base}-missing`} role="status" className={missing ? "text-xs font-medium text-warning" : "sr-only"}>
          {missing ? `${choice.missingTitle}: ${label}${droppedReason(dict, resolved, path)}` : ""}
        </p>
      )}
      {lead}
      <div className={cn("grid", columnsFor(options.length + (none ? 1 : 0), key))}>
        {options.map(({ value, recommended, lock }) => {
          const { name, desc } = optionCopy(dict, group, value, resolved.category);
          const checked = chosen.includes(value);
          const locked = lock && !own.includes(value) ? lockText(dict, lock, resolved.category) : undefined;
          return (
            <ChoiceCard
              key={value}
              dict={dict}
              id={`${base}-${value}`}
              name={base}
              type={type}
              value={value}
              checked={checked}
              disabled={locked !== undefined && !lock?.soft}
              required={required !== undefined}
              label={name}
              description={desc}
              badge={automatic && checked ? "auto" : recommended ? "recommended" : undefined}
              reason={!sharedReason && recommended ? reason : undefined}
              note={lock?.soft ? locked : undefined}
              disabledReason={locked}
              compact={!key}
              clamp={group === "laterFeatures"}
              preview={<OptionPreview spec={{ group, value, context }} dict={dict} compact={!key} className={key ? "h-28" : undefined} />}
              info={<InfoButton info={info} item={{ kind: "option", group, value }} name={name} />}
              onChange={(on) => pick(value, on)}
              onRelease={mode === "wizard" && (type === "radio" ? clear : () => pick(value, false))}
            />
          );
        })}
        {none && (
          <ChoiceCard
            dict={dict}
            id={`${base}-not-needed`}
            name={base}
            type="checkbox"
            value="not-needed"
            checked={isNone}
            label={none.name}
            description={none.desc}
            compact={!key}
            preview={
              <span
                aria-hidden="true"
                className={cn("flex h-20 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sub)] text-muted-foreground", key ? "h-28" : "@max-sm:h-16")}
              >
                <Ban className="size-7" />
              </span>
            }
            onChange={(on) => onChange((prev) => withOverride(prev, path, on ? [] : cleared))}
            onRelease={mode === "wizard" && (() => onChange((prev) => withOverride(prev, path, cleared)))}
          />
        )}
      </div>
      {warnings.length > 0 && <Warnings step={step} codes={warnings} silent={silent} />}
      {children}
    </FieldGroup>
  );
}

/** One line of the user's own words; an emptied field counts as not filled in. */
export function TextOverride({
  step: { overrides, onChange },
  path,
  label,
  maxLength,
  placeholder,
}: {
  step: WizardStepProps;
  path: string;
  label: string;
  maxLength: number;
  placeholder?: string;
}) {
  const id = idFor(path);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input
        id={id}
        type="text"
        maxLength={maxLength}
        value={(valueAt(overrides, path) as string | undefined) ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange((prev) => withOverride(prev, path, e.target.value || undefined))}
      />
    </div>
  );
}

/** Says of the optional questions what an open one leads to; in a saved project none is open. */
export const otherHint = ({ dict, mode }: WizardStepProps) => (mode === "brief" ? dict.wizard.choice.otherHint : dict.wizard.choice.otherHintOpen);

/** What an edit elsewhere left without a reason in one step of a saved project. In the wizard it would appear as soon as the user ticks it. */
export const keptIn = ({ resolved, mode }: WizardStepProps, path: string) => (mode === "brief" ? resolved.unusual.filter((u) => u.path.startsWith(path)) : []);

/** Choices of this step that were changed to fit the other steps, and those kept although nothing calls for them. */
export function StepAdjustments({ dict, resolved, adjustments, kept = [] }: {
  dict: Dictionary;
  resolved: ResolvedWizard;
  adjustments: readonly WizardAdjustment[];
  kept?: readonly UnusualChoice[];
}) {
  if (adjustments.length + kept.length === 0) return null;
  return (
    <div role="status" className="grid gap-1 rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] p-3 text-xs leading-relaxed">
      {adjustments.length > 0 && (
        <>
          <p className="font-semibold text-foreground">{dict.wizard.adjustments.title}</p>
          <ul className="grid gap-0.5">
            {adjustments.map((a) => (
              <li key={a.path} className="wrap-anywhere">{adjustmentText(a, resolved, dict)}</li>
            ))}
          </ul>
        </>
      )}
      {kept.length > 0 && <p className="wrap-anywhere">{unusualText(dict, resolved, kept)}</p>}
    </div>
  );
}
