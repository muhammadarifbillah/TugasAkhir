"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmt } from "@/lib/format";
import { MAX_CUSTOM_ROLES, type ProjectNeeds } from "@/lib/project-needs";
import { stackPresetsFor, type StackPreset } from "@/lib/stack-presets";
import { lockText } from "@/lib/wizard-detail";
import { previewContext, withOverride } from "@/lib/wizard-model";
import { optionCopy, optionsFor } from "@/lib/wizard-options";
import { InfoButton } from "./info-panel";
import { LockedOptions } from "./locked-options";
import { ChoiceCard } from "./option-card";
import { CARD_GRID, OptionFieldset, StepAdjustments, StepSection, TextOverride, focusGroup, keptIn, otherHint, smallButton, stepNamesOf, type WizardStepProps } from "./option-group";
import { OptionPreview } from "./option-preview";

const STACK_FIELDS = ["language", "framework", "database"] as const;

/** Roles in the user's own words, beside the ones on offer. */
function CustomRoles({ step: { dict, resolved, onChange, mode, keep } }: { step: WizardStepProps }) {
  const copy = dict.wizard.needs.roles;
  const { roles, customRoles } = resolved.needs;
  const [typed, setTyped] = useState("");
  const full = customRoles.length >= MAX_CUSTOM_ROLES;

  function add(text: string) {
    const role = text.trim();
    if (!role || full) return;
    setTyped("");
    const same = (other: string) => other.trim().toLowerCase() === role.toLowerCase();
    if (customRoles.some(same)) return;
    // The offered role brings its login and access controls, which a typed one cannot. A locked one is typed instead.
    const offered = optionsFor("roles", previewContext(resolved)).find(
      ({ value, lock }) => (!lock || keep?.roles?.includes(value)) && (same(value) || same(optionCopy(dict, "roles", value).name)),
    )?.value;
    onChange((prev) => {
      if (offered) {
        const ticked = prev.needs?.roles ?? (mode === "brief" ? roles : []);
        return ticked.includes(offered) ? prev : withOverride(prev, "needs.roles", [...ticked, offered]);
      }
      const next = withOverride(prev, "needs.customRoles", [...customRoles, role]);
      // On its own a typed role replaces the suggested ones, which a saved project already counts as its roles.
      return mode === "brief" && !prev.needs?.roles ? withOverride(next, "needs.roles", roles) : next;
    });
  }

  return (
    <div className="grid gap-1.5 border-t border-[var(--border-subtle)] pt-3">
      <Label htmlFor="needs-customRole" className="text-xs">{copy.customLabel}</Label>
      <div className="flex items-center gap-2 @md:max-w-md">
        <Input
          id="needs-customRole"
          type="text"
          maxLength={40}
          value={typed}
          placeholder={copy.customPlaceholder}
          aria-describedby={full ? "needs-customRole-full" : undefined}
          onChange={(e) => setTyped(e.target.value)}
          // Saving with a role typed but not added would lose it.
          onBlur={(e) => !e.relatedTarget?.hasAttribute("data-add-role") && add(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add(e.currentTarget.value);
          }}
        />
        <button
          type="button"
          data-add-role
          disabled={full || !typed.trim()}
          onClick={() => {
            add(typed);
            document.getElementById("needs-customRole")?.focus();
          }}
          className={smallButton}
        >
          {copy.add}
        </button>
      </div>
      {full && <p id="needs-customRole-full" className="text-[11px] text-muted-foreground">{copy.maxReached}</p>}
      {customRoles.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {customRoles.map((role) => (
            <li key={role} className="flex min-w-0 items-center gap-1 rounded-full border border-[var(--accent-mid)] bg-[var(--accent-soft)] py-0.5 pl-2.5 pr-1 text-xs">
              <span className="min-w-0 wrap-anywhere">{role}</span>
              <button
                type="button"
                aria-label={`${copy.remove}: ${role}`}
                onClick={(e) => {
                  focusGroup(e.currentTarget);
                  onChange((prev) => withOverride(prev, "needs.customRoles", customRoles.filter((r) => r !== role)));
                }}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The user's own stack: a ready-made combination fills the three fields, which stay editable. */
function CustomStack({ step, stack }: { step: WizardStepProps; stack: Extract<ProjectNeeds["stack"], { mode: "custom" }> }) {
  const { dict, info, resolved, onChange } = step;
  const copy = dict.wizard.needs.stack;
  const context = previewContext(resolved);
  const presets = stackPresetsFor(resolved.category, resolved.targets);
  // The fields below may hold the same stack, typed or saved before.
  const isStack = (preset: Pick<StackPreset, (typeof STACK_FIELDS)[number]>) => STACK_FIELDS.every((field) => stack[field]?.trim() === preset[field]);
  const reasonOf = ({ lock, targets }: (typeof presets)[number]) =>
    lock!.code === "siteType" ? lockText(dict, lock!, resolved.category) : fmt(copy.presetOnly, { name: optionCopy(dict, "targets", targets[0]).name });
  return (
    <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-3">
      <div role="radiogroup" aria-labelledby="needs-stack-presets" aria-describedby="needs-stack-presets-hint" className="grid gap-2">
        <div className="grid gap-0.5">
          <p id="needs-stack-presets" className="text-xs font-semibold text-foreground">{copy.presetsLabel}</p>
          <p id="needs-stack-presets-hint" className="text-[11.5px] leading-relaxed text-muted-foreground">{copy.presetsHint}</p>
        </div>
        <div className={CARD_GRID}>
          {presets.filter(({ lock, ...p }) => !lock || isStack(p)).map(({ id, language, framework, database }) => {
            const { name, desc } = copy.presets[id as keyof typeof copy.presets];
            const values = { language, framework, database };
            return (
              <ChoiceCard
                key={id}
                dict={dict}
                id={`needs-stack-preset-${id}`}
                name="needs-stack-preset"
                type="radio"
                value={id}
                checked={isStack(values)}
                label={name}
                description={desc}
                compact
                preview={<OptionPreview spec={{ group: "stackPreset", value: id, context }} dict={dict} compact />}
                info={<InfoButton info={info} item={{ kind: "stackPreset", presetId: id }} name={name} />}
                onChange={() => onChange((prev) => withOverride(prev, "needs.stack", { mode: "custom", ...values }))}
                onRelease={
                  step.mode !== "brief" &&
                  (() => {
                    onChange((prev) => withOverride(prev, "needs.stack", { mode: "custom" }));
                    step.onCleared?.("needs.stack.mode", copy.presetsLabel);
                  })
                }
              />
            );
          })}
        </div>
      </div>
      <LockedOptions
        dict={dict}
        stepNames={stepNamesOf(dict)}
        options={presets.filter((p) => p.lock && !isStack(p)).map((p) => ({ value: p.id, name: copy.presets[p.id as keyof typeof copy.presets].name, reason: reasonOf(p) }))}
      />
      <div className="grid gap-2.5 @md:grid-cols-3">
        {STACK_FIELDS.map((field) => (
          <TextOverride
            key={field}
            step={step}
            path={`needs.stack.${field}`}
            label={copy.fields[field].label}
            maxLength={60}
            placeholder={copy.fields[field].placeholder}
          />
        ))}
      </div>
    </div>
  );
}

export function NeedsStep(step: WizardStepProps) {
  const { dict, resolved } = step;
  const { choice, needs: n } = dict.wizard;
  const { stack } = resolved.needs;

  return (
    <div className="grid gap-6">
      <StepAdjustments dict={dict} resolved={resolved} kept={keptIn(step, "needs.")} adjustments={resolved.adjustments.filter((a) => a.path.startsWith("needs."))} />

      <StepSection title={choice.keyTitle} hint={choice.keyHint}>
        <OptionFieldset step={step} group="roles" path="needs.roles" label={n.roles.label} hint={n.roles.hint}>
          <CustomRoles step={step} />
        </OptionFieldset>
        <OptionFieldset step={step} group="stackMode" path="needs.stack.mode" label={n.stack.label} hint={n.stack.hint} warnings={["emptyStack"]}>
          {stack.mode === "custom" && <CustomStack step={step} stack={stack} />}
        </OptionFieldset>
      </StepSection>

      <StepSection title={choice.otherTitle} hint={otherHint(step)}>
        <OptionFieldset step={step} group="integrations" path="needs.integrations" label={n.integrations.label} hint={n.integrations.hint} />
        <OptionFieldset step={step} group="laterFeatures" path="needs.laterFeatures" label={n.later.label} hint={n.later.hint} empty={n.later.none} />
        <OptionFieldset step={step} group="scaleUsers" path="needs.scale.users" label={n.scale.users.label} hint={n.scale.users.hint} />
        <OptionFieldset step={step} group="scaleRelease" path="needs.scale.release" label={n.scale.release.label} hint={n.scale.release.hint} warnings={["bigScopeShortRelease"]} />
      </StepSection>
    </div>
  );
}
