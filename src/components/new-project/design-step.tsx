"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { withOverride } from "@/lib/wizard-model";
import { FieldGroup, OptionFieldset, StepAdjustments, StepSection, TextOverride, otherHint, type WizardStepProps } from "./option-group";

const ITEMS = "design.content.initialItems";
const REFERENCES = "design.content.references";

export function DesignStep(step: WizardStepProps) {
  const { dict, resolved, overrides, onChange } = step;
  const { choice, design: d, content: c } = dict.wizard;
  const content = resolved.design.content!;
  // A number that is set is still sent, so it never disappears with the source.
  const countsItems = content.source !== "aiSample" || content.initialItems !== undefined;
  // The lines as typed; the resolver keeps the valid ones.
  const typed = overrides.design?.content?.references?.join("\n") ?? "";
  const ignored = [...new Set(typed.split(/\s+/))].filter((word) => word && !content.references.includes(word));

  return (
    <div className="grid gap-6">
      <StepAdjustments
        dict={dict}
        resolved={resolved}
        adjustments={resolved.adjustments.filter((a) => a.path.startsWith("design.") && a.path !== REFERENCES)}
      />

      <StepSection title={choice.keyTitle} hint={choice.keyHint}>
        {(["colorMode", "navigation"] as const).map((group) => (
          <OptionFieldset key={group} step={step} group={group} path={`design.${group}`} label={d[group].label} hint={d[group].hint} />
        ))}
      </StepSection>

      <StepSection title={choice.otherTitle} hint={otherHint(step)}>
        <OptionFieldset step={step} group="imagery" path="design.imagery" label={d.imagery.label} hint={d.imagery.hint} warnings={["heavyImagesSlow"]} />
        <OptionFieldset step={step} group="iconStyle" path="design.iconStyle" label={d.iconStyle.label} hint={d.iconStyle.hint} />
        <OptionFieldset step={step} group="density" path="design.density" label={d.density.label} hint={d.density.hint} warnings={["largeTextCompact"]} />
        <OptionFieldset step={step} group="textScale" path="design.textScale" label={d.textScale.label} hint={d.textScale.hint} />
        <OptionFieldset step={step} group="motionLevel" path="design.motionLevel" label={d.motionLevel.label} hint={d.motionLevel.hint} warnings={["motionVsA11y"]} />

        <FieldGroup dict={dict} path="design.brand" label={d.brand.label} hint={d.brand.hint} badge="optional" row={[resolved.design.brand.name, resolved.design.brand.tagline].filter(Boolean).join(" · ") || dict.wizard.notFilled}>
          <div className="grid gap-2.5 @md:grid-cols-2">
            <TextOverride step={step} path="design.brand.name" label={d.brand.name.label} maxLength={60} />
            <TextOverride step={step} path="design.brand.tagline" label={d.brand.tagline.label} maxLength={120} />
          </div>
        </FieldGroup>
        <OptionFieldset step={step} group="logo" path="design.brand.logo" label={d.brand.logo.label} hint={d.brand.logo.hint} />

        <OptionFieldset step={step} group="contentSource" path="design.content.source" label={c.label} hint={c.hint}>
          <div className={cn("grid gap-2.5", countsItems && "@md:grid-cols-[10rem_minmax(0,1fr)]")}>
            {countsItems && (
              <div className="grid content-start gap-1.5">
                <Label htmlFor="design-content-initialItems" className="text-xs">{c.initialItems.label}</Label>
                <Input
                  id="design-content-initialItems"
                  type="number"
                  min={0}
                  max={500}
                  value={content.initialItems ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const items = raw === "" ? undefined : Math.max(0, Math.min(500, Math.floor(Number(raw) || 0)));
                    onChange((prev) => withOverride(prev, ITEMS, items));
                  }}
                />
              </div>
            )}
            <div className="grid content-start gap-1.5">
              <Label htmlFor="design-content-references" className="text-xs">{c.references.label}</Label>
              <Textarea
                id="design-content-references"
                rows={3}
                maxLength={1000}
                aria-describedby="design-content-references-hint"
                value={typed}
                onChange={(e) => onChange((prev) => withOverride(prev, REFERENCES, e.target.value ? e.target.value.split("\n") : undefined))}
                placeholder="https://"
              />
              <p id="design-content-references-hint" className="wrap-anywhere text-[11px] leading-relaxed text-muted-foreground">
                {c.references.hint}
                {ignored.length > 0 && <span className="block font-medium text-warning">{fmt(c.references.ignored, { list: ignored.join(", ") })}</span>}
              </p>
            </div>
          </div>
        </OptionFieldset>
      </StepSection>
    </div>
  );
}
