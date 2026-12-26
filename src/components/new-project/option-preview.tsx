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
export function OptionPreview({ spec, dict, className }: { spec: OptionPreviewSpec; dict: Dictionary; className?: string }): ReactNode {
  const { group, value, context } = spec;
  return (
    <span
      aria-hidden="true"
      data-preview={`${group}:${value}`}
      className={cn(
        "block w-full select-none overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-sub)] text-[var(--pv-muted)]",
        group in DESIGN_DRAWINGS ? "h-24" : "h-20",
        className,
      )}
      style={NEUTRAL_COLOURS}
    >
      {DRAWINGS[group]({ value, context, dict })}
    </span>
  );
}
