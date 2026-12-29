"use client";

import { fmt } from "@/lib/format";
import { previewContext, withOverride } from "@/lib/wizard-model";
import { LayoutPicker } from "./layout-picker";
import { ClearButton, FieldGroup, StepAdjustments, clearGroup, type WizardStepProps } from "./option-group";
import { ThemePicker } from "./theme-picker";

/** Step 2: the theme with its palette, and the layout style. */
export function ThemeStep({ step, dropInfo }: {
  step: WizardStepProps;
  /** Closes an explanation without moving focus. */
  dropInfo: () => void;
}) {
  const { dict, info, resolved, onChange } = step;
  const { wizard: w } = dict;
  const { category, theme, keyChoices, meta } = resolved;
  const context = previewContext(resolved);
  const labels = { theme: w.stepTheme, "theme.palette": w.paletteLabel };
  const clear = (path: keyof typeof labels) => clearGroup(step, path, labels[path]);
  return (
    <>
      <StepAdjustments dict={dict} resolved={resolved} adjustments={resolved.adjustments.filter(({ path }) => ["theme", "layoutId"].includes(path.split(".")[0]))} />
      <FieldGroup
        dict={dict}
        path="theme"
        label={labels.theme}
        badge="required"
        describedBy="theme-missing"
        action={keyChoices.theme && <ClearButton dict={dict} label={labels.theme} onClear={() => clear("theme")} />}
        emphasis
      >
        <p id="theme-missing" role="status" className={keyChoices.theme ? "sr-only" : "text-xs font-medium text-warning"}>
          {keyChoices.theme ? "" : fmt(w.themeNotChosen, { theme: w.themes[context.themeDetail.theme.id].name })}
        </p>
        <ThemePicker
          dict={dict}
          category={category}
          value={theme && keyChoices.theme ? { ...theme, ...(meta["theme.palette"]?.source === "auto" && { paletteId: "" }) } : null}
          onChange={(next) => {
            onChange((prev) => ({ ...prev, theme: next }));
            dropInfo();
          }}
          onClear={clear}
          info={info}
        />
      </FieldGroup>
      <LayoutPicker
        dict={dict}
        category={category}
        value={meta.layoutId.source === "auto" ? null : resolved.layoutId}
        onChange={(layoutId) => onChange((prev) => withOverride(prev, "layoutId", layoutId))}
        onClear={() => clearGroup(step, "layoutId", w.layoutLabel)}
        info={info}
        context={context}
      />
    </>
  );
}
