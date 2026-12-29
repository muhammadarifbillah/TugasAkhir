"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { CONTROL_GROUPS, type ControlGroup, type ControlReason, type ProfileControl } from "@/lib/security-controls";
import type { CategoryId } from "@/lib/site-categories";
import { cn } from "@/lib/utils";
import { controlName } from "@/lib/wizard-detail";
import { controlState, infoKey, type InfoPreviewContext } from "@/lib/wizard-info";
import { previewContext, withOverride, type WizardOverrides } from "@/lib/wizard-model";
import { optionCopy, recommendedValue, type OptionGroup } from "@/lib/wizard-options";
import { InfoButton } from "./info-panel";
import { ChoiceCard } from "./option-card";
import { OptionFieldset, ResetButton, StepAdjustments, StepSection, Warnings, focusGroup, keptIn, otherHint, smallButton, type WizardStepProps } from "./option-group";
import { OptionPreview } from "./option-preview";

const STATES = ["active", "inactive", "waived"] as const;

/** Reasons that name an option of the wizard. */
const REASON_OPTIONS: Partial<Record<ControlReason["kind"], OptionGroup>> = {
  data: "data",
  feature: "laterFeatures",
  role: "roles",
  integration: "integrations",
  regulation: "regulations",
  login: "auth",
};

function reasonName(dict: Dictionary, category: CategoryId | null, { kind, id }: ControlReason): string {
  const group = REASON_OPTIONS[kind];
  if (group) return optionCopy(dict, group, id, category).name;
  const site = category && dict.categories.items[category];
  if (kind === "category" && site) return site.name;
  return ({ ...dict.wizard.commonChecks, ...site?.checks } as Record<string, string>)[id] ?? id;
}

/** Why a control applies, one part per kind of reason. */
function reasonText(dict: Dictionary, category: CategoryId | null, reasons: readonly ControlReason[]): string {
  // The checks are FUSE's own, so they count only when none of the user's answers explains the control.
  const answers = reasons.filter((r) => r.kind !== "check");
  const names = new Map<ControlReason["kind"], string[]>();
  for (const r of answers.length > 0 ? answers : reasons) names.set(r.kind, [...(names.get(r.kind) ?? []), reasonName(dict, category, r)]);
  return [...names].map(([kind, list]) => fmt(dict.wizard.security.reasons[kind], { name: list.join(", ") })).join(" · ");
}

/** One control. A required one is not switched off by its checkbox: that opens a question, and only accepting the risk does it. */
export function ControlCard({
  step,
  control: { id, status, reasons },
  context,
  asking,
  onAsk,
}: {
  step: WizardStepProps;
  control: ProfileControl;
  context: InfoPreviewContext;
  /** The question is open; the control is still on. */
  asking: boolean;
  onAsk: (open: boolean) => void;
}) {
  const { dict, info, resolved, onChange } = step;
  const { choice, security: s } = dict.wizard;
  const { name, desc } = s.controls[id as keyof typeof s.controls];
  const state = controlState(resolved.security, id);
  const base = `security-controls-${id.replaceAll(".", "-")}`;
  const set = (value: boolean | "waived") =>
    onChange((prev) => {
      const controls = { ...prev.security?.controls, [id]: value };
      // An optional one is off by itself: switching it off is no decision to remember.
      if (value === false && status === "optional") delete controls[id];
      return withOverride(prev, "security.controls", controls);
    });
  // The buttons disappear once pressed: focus goes to the control itself. Without a value nothing changes.
  const decide = (label: string, value?: true | "waived") => (
    <button
      type="button"
      aria-label={`${label}: ${name}`}
      onClick={(e) => {
        e.currentTarget.closest("[data-control]")?.querySelector("input")?.focus();
        onAsk(false);
        if (value) set(value);
      }}
      className={smallButton}
    >
      {label}
    </button>
  );

  const change = (on: boolean) => (on || status !== "required" ? set(on) : onAsk(true));

  return (
    <div data-control={id} className="flex min-w-0 flex-col gap-1.5">
      <ChoiceCard
        dict={dict}
        id={base}
        name={base}
        type="checkbox"
        value={id}
        checked={state === "active"}
        label={name}
        description={desc}
        badge={status}
        reason={fmt(s.why, { reasons: reasonText(dict, resolved.category, reasons) })}
        preview={<OptionPreview spec={{ group: "controls", value: id, context }} dict={dict} className="h-15" />}
        info={<InfoButton info={info} item={{ kind: "control", controlId: id }} name={name} />}
        onChange={change}
        onRelease={step.mode !== "brief" && (() => change(false))}
        className="flex-1"
      />
      {status === "required" && (state !== "active" || asking) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs">
          {state === "active" && <p className="basis-full leading-relaxed">{fmt(s.waive.ask, { name })}</p>}
          {state === "waived" && <span className="font-medium">{choice.status.waived}</span>}
          {state === "active" ? decide(s.waive.keep) : decide(s.waive.turnOn, true)}
          {state !== "waived" && decide(s.waive.label, "waived")}
        </div>
      )}
    </div>
  );
}

/** Every control that applies, folded per group; a group opens by itself when one of its required controls needs a decision. */
function Controls({ step }: { step: WizardStepProps }) {
  const { dict, info, resolved } = step;
  const { choice, security: s } = dict.wizard;
  const [toggled, setToggled] = useState<Partial<Record<ControlGroup, boolean>>>({});
  /** The required control the user wants off, until they accept the risk or keep it on. */
  const [asking, setAsking] = useState<string | null>(null);
  const context = previewContext(resolved);
  const { controls } = resolved.profile;
  const stateOf = (c: ProfileControl) => controlState(resolved.security, c.id);
  const asked = controls.find((c) => c.id === asking && c.status === "required" && stateOf(c) === "active");
  const tally = (list: readonly ProfileControl[]) =>
    STATES.map((state) => [state, list.filter((c) => stateOf(c) === state).length] as const)
      .filter(([state, n]) => n > 0 || state === "active")
      .map(([state, n]) => `${choice.status[state]}: ${n}`)
      .join(" · ");

  return (
    <StepSection title={s.controlsTitle} hint={s.controlsHint}>
      <div
        data-field="security.controls"
        role="group"
        aria-label={s.controlsTitle}
        tabIndex={-1}
        className="grid gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs font-medium text-foreground">{tally(controls)}</p>
          {resolved.meta["security.controls"].source !== "auto" && <ResetButton step={step} path="security.controls" label={s.controlsTitle} />}
        </div>
        <Warnings step={step} codes={["requiredOff"]} />
        {/* Always mounted, so that the question is announced while focus stays on the checkbox. */}
        <p role="status" className="sr-only">{asked ? fmt(s.waive.ask, { name: controlName(dict, asked.id) }) : ""}</p>
        {CONTROL_GROUPS.map((group) => {
          const list = controls.filter((c) => c.group === group);
          if (list.length === 0) return null;
          const undecided = list.some((c) => c.status === "required" && stateOf(c) === "inactive");
          return (
            <details
              key={group}
              data-control-group={group}
              open={toggled[group] ?? undecided}
              onToggle={(e) => {
                const { open } = e.currentTarget;
                setToggled((prev) => (prev[group] === open ? prev : { ...prev, [group]: open }));
                // An explanation cannot stay beside a control that is folded away.
                if (!open && list.some((c) => info.openKey === infoKey({ kind: "control", controlId: c.id }))) {
                  info.close();
                  e.currentTarget.querySelector("summary")?.focus();
                }
              }}
              className="group/controls min-w-0 rounded-xl border border-[var(--border-subtle)]"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-[13px] font-semibold text-foreground">{s.groups[group]}</span>
                  <span className={cn("text-[11.5px]", undecided ? "font-medium text-warning" : "text-muted-foreground")}>{tally(list)}</span>
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open/controls:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <div className="@container p-3 pt-1">
                <div className="grid gap-2.5 @lg:grid-cols-2 @4xl:grid-cols-3">
                  {list.map((control) => (
                    <ControlCard
                      key={control.id}
                      step={step}
                      control={control}
                      context={context}
                      asking={asked === control}
                      onAsk={(open) => setAsking(open ? control.id : null)}
                    />
                  ))}
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </StepSection>
  );
}

/** Level and controls of a saved project before another level reset them; the dialog holds them, as it reports the reset too. */
export interface LevelReset {
  before: WizardOverrides["security"];
  setBefore: (before: WizardOverrides["security"]) => void;
}

/** The controls that another level reset and that were not decided the same way again since. */
export const resetByLevel = (before: WizardOverrides["security"], now: WizardOverrides["security"]): string[] =>
  Object.keys(before?.controls ?? {}).filter((id) => now?.controls?.[id] !== before!.controls![id]);

export function SecurityStep({ levelReset, ...props }: WizardStepProps & { levelReset?: LevelReset }) {
  const { dict, resolved, overrides, onChange, mode } = props;
  const { choice, security: s } = dict.wizard;
  const controls = overrides.security?.controls ?? {};
  const requiredOff = (id: string) => !resolved.security.controls.includes(id) && resolved.profile.controls.some((c) => c.id === id && c.status === "required");
  /**
   * What another level leaves alone: the controls the user switched off, also while this level turns them on. A required one
   * that is off without a decision is none of them.
   */
  const switchedOff = Object.fromEntries(Object.entries(controls).filter(([id, choice]) => choice === false && !requiredOff(id)));
  const own = Object.keys(controls).length - Object.keys(switchedOff).length;
  const reset = resetByLevel(levelReset?.before, overrides.security);
  const before = reset.length > 0 ? levelReset?.before : undefined;
  const otherLevel = (prev: WizardOverrides, next: WizardOverrides) =>
    next.security?.level !== prev.security?.level &&
    // Taken back, the level is the suggested one.
    (next.security?.level ?? recommendedValue("securityLevel", previewContext(resolved))) !== resolved.security.level;
  const step: WizardStepProps = {
    ...props,
    onChange: (update) => {
      // A level that resets nothing leaves the way back to the choices an earlier one reset.
      if (own > 0 && otherLevel(overrides, update(overrides))) levelReset?.setBefore(overrides.security);
      onChange((prev) => {
        let next = update(prev);
        const { auth } = next.security ?? {};
        // Another level has its own required controls, so single decisions start over.
        if (otherLevel(prev, next)) next = withOverride(next, "security.controls", Object.keys(switchedOff).length > 0 ? switchedOff : undefined);
        // "No login" and a login method rule each other out: the one ticked last stays.
        if (auth !== prev.security?.auth && auth && auth.length > 1 && auth.includes("none")) {
          next = withOverride(next, "security.auth", auth.at(-1) === "none" ? ["none"] : auth.filter((a) => a !== "none"));
        }
        return next;
      });
    },
  };
  const resetNote = before
    ? fmt(s.level.wasReset, { names: reset.map((id) => controlName(dict, id)).join(", ") })
    : own > 0
      ? fmt(s.level.resets, { n: own })
      : "";

  return (
    <div className="grid gap-6">
      <StepAdjustments dict={dict} resolved={resolved} kept={keptIn(step, "security.")} adjustments={resolved.adjustments.filter((a) => a.path.startsWith("security."))} />

      <StepSection title={choice.keyTitle} hint={choice.keyHint}>
        <OptionFieldset
          step={step}
          group="securityLevel"
          path="security.level"
          label={s.level.label}
          hint={s.level.hint}
          warnings={["levelBelow"]}
          // Read out where the data are ticked, which is what brings it up.
          silent
          lead={
            mode === "brief" && (
              <div
                role="status"
                className={resetNote ? "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs" : "sr-only"}
              >
                <span>{resetNote}</span>
                {before && (
                  <button
                    type="button"
                    onClick={(e) => {
                      focusGroup(e.currentTarget);
                      levelReset!.setBefore(undefined);
                      onChange((prev) => ({ ...prev, security: { ...prev.security, level: before.level, controls: before.controls } }));
                    }}
                    className={smallButton}
                  >
                    {dict.wizard.typeResetUndo}
                  </button>
                )}
              </div>
            )
          }
        />
        <OptionFieldset step={step} group="data" path="security.data" label={s.data.label} hint={s.data.hint} warnings={["noDataMismatch", "paymentMismatch", "levelBelow"]} />
        <OptionFieldset
          step={step}
          group="auth"
          path="security.auth"
          label={s.auth.label}
          hint={s.auth.hint}
          warnings={["sensitiveNoLogin", "suggestMfa", "mfaAlone"]}
        />
      </StepSection>

      <StepSection title={choice.otherTitle} hint={otherHint(step)}>
        <OptionFieldset step={step} group="regulations" path="security.regulations" label={s.regulations.label} hint={s.regulations.hint} />
        <div className="grid items-start gap-3 @5xl:grid-cols-2">
          <OptionFieldset step={step} group="ops" path="security.ops" label={s.ops.label} hint={s.ops.hint} />
          <OptionFieldset step={step} group="retention" path="security.retention" label={s.retention.label} hint={s.retention.hint} />
        </div>
      </StepSection>

      <Controls step={step} />
    </div>
  );
}
