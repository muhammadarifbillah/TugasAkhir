"use client";

import { OptionFieldset, StepAdjustments, StepSection, type WizardStepProps } from "./option-group";

export function UxStep(step: WizardStepProps) {
  const { dict, resolved } = step;
  const { choice, ux: u } = dict.wizard;
  const devices = u.devicePriority.items;
  const unavailable = [
    !resolved.targets.includes("mobile") && `${devices.mobileFirst.name}: ${choice.disabledNeedsMobile}`,
    !resolved.targets.includes("web") && `${devices.desktopFirst.name}: ${choice.disabledNeedsWeb}`,
  ].filter(Boolean);

  return (
    <div className="grid gap-6">
      <StepAdjustments dict={dict} resolved={resolved} adjustments={resolved.adjustments.filter((a) => a.path.startsWith("ux."))} />

      <StepSection title={choice.keyTitle} hint={choice.keyHint}>
        <OptionFieldset step={step} group="primaryGoal" path="ux.primaryGoal" label={u.primaryGoal.label} hint={u.primaryGoal.hint} />
        <OptionFieldset step={step} group="devicePriority" path="ux.devicePriority" label={u.devicePriority.label} hint={u.devicePriority.hint}>
          {unavailable.map((note) => (
            <p key={String(note)} className="text-[11.5px] leading-relaxed text-muted-foreground">{note}</p>
          ))}
        </OptionFieldset>
      </StepSection>

      <StepSection title={choice.otherTitle} hint={choice.otherHint}>
        <div className="grid items-start gap-3 @5xl:grid-cols-2">
          <OptionFieldset
            step={step}
            group="accessibilityLevel"
            path="ux.accessibility.level"
            label={u.accessibility.level.label}
            hint={u.accessibility.hint}
            warnings={["motionVsA11y"]}
          />
          <OptionFieldset
            step={step}
            group="accessibilityExtras"
            path="ux.accessibility.extras"
            label={`${u.accessibility.label} (${u.accessibility.extras.label})`}
          />
          <OptionFieldset
            step={step}
            group="contentLanguages"
            path="ux.contentLanguages"
            label={u.contentLanguages.label}
            hint={u.contentLanguages.hint}
            warnings={["translationEffort"]}
          />
          <OptionFieldset step={step} group="tone" path="ux.tone" label={u.tone.label} hint={u.tone.hint} />
          <OptionFieldset step={step} group="flows" path="ux.flows" label={u.flows.label} hint={u.flows.hint} />
          <OptionFieldset step={step} group="help" path="ux.help" label={u.help.label} hint={u.help.hint} />
          <OptionFieldset
            step={step}
            group="connection"
            path="ux.connection"
            label={u.connection.label}
            hint={u.connection.hint}
            warnings={["heavyImagesSlow"]}
          />
        </div>
      </StepSection>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-3 text-xs">
        <p className="font-medium">{u.baseline.label}</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{u.baseline.text}</p>
      </div>
    </div>
  );
}
