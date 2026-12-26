import type { ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { OptionPreviewSpec } from "@/lib/wizard-info";
import { DESIGN_DRAWINGS } from "./option-preview-design";
import { NEEDS_DRAWINGS } from "./option-preview-needs";
import { NEUTRAL_COLOURS, type Drawings } from "./option-preview-parts";
import { SECURITY_DRAWINGS } from "./option-preview-security";
import { UX_DRAWINGS } from "./option-preview-ux";

const DRAWINGS: Drawings<OptionPreviewSpec["group"]> = { ...DESIGN_DRAWINGS, ...UX_DRAWINGS, ...NEEDS_DRAWINGS, ...SECURITY_DRAWINGS };

/** A small drawing of what one option means, for its card and its explanation. Decorative: it takes no focus and has no state. */
export function OptionPreview({
  spec,
  dict,
  compact,
  className,
}: {
  spec: OptionPreviewSpec;
  dict: Dictionary;
  /** On a compact card (see ChoiceCard) the drawing is made at its usual size and scaled down, so nothing is cut off. */
  compact?: boolean;
  className?: string;
}): ReactNode {
  const { group, value, context } = spec;
  const drawing = DRAWINGS[group]({ value, context, dict });
  return (
    <span
      aria-hidden="true"
      data-preview={`${group}:${value}`}
      className={cn(
        "block w-full select-none overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sub)] text-[var(--pv-muted)]",
        group in DESIGN_DRAWINGS ? "h-24" : "h-20",
        compact && "@max-sm:h-16",
        className,
      )}
      style={NEUTRAL_COLOURS}
    >
      {compact ? <span className="block size-full @max-sm:size-[calc(100%/0.6)] @max-sm:origin-top-left @max-sm:scale-60">{drawing}</span> : drawing}
    </span>
  );
}
