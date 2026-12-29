import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/format";
import { fieldLabel } from "@/lib/wizard-detail";
import type { WizardOverrides, WizardStep } from "@/lib/wizard-model";
import { acceptSuggestions, openSuggestions } from "@/lib/wizard-suggest";
import { contentSwapped } from "./multi-click-guard";
import type { WizardStepProps } from "./option-group";

/** Fills in what is still open in one step with the suggestions, with the way back until the next choice. */
export function SuggestionBar({ step: { dict, resolved, overrides, onChange }, n }: { step: WizardStepProps; n: WizardStep }) {
  const { suggest, typeResetUndo } = dict.wizard;
  const [used, setUsed] = useState<{ before: WizardOverrides; after: WizardOverrides; names: string } | null>(null);
  const open = openSuggestions(resolved, n);
  const isUsed = used !== null && overrides === used.after;
  // One button takes the place of the other.
  useEffect(contentSwapped, [isUsed]);

  /** The pressed button disappears: focus stays in its place, where the text beside it says what happened. */
  const change = (button: HTMLElement, next: WizardOverrides) => {
    button.closest<HTMLElement>("[data-suggestions]")?.focus();
    onChange(() => next);
  };

  return (
    <div
      data-suggestions
      role="group"
      aria-label={suggest.label}
      tabIndex={-1}
      className={
        isUsed || open.length > 0
          ? "flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          : "sr-only"
      }
    >
      <p id="suggestions-status" role="status" className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-anywhere">
        {isUsed ? fmt(suggest.used, { names: used.names }) : used && overrides === used.before ? suggest.undone : ""}
      </p>
      {isUsed ? (
        <Button type="button" id="suggestions-undo" variant="outline" size="sm" onClick={(e) => change(e.currentTarget, used.before)}>
          {typeResetUndo}
        </Button>
      ) : (
        open.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              const after = acceptSuggestions(overrides, resolved, n);
              setUsed({ before: overrides, after, names: open.map(({ path }) => fieldLabel(dict, path)).join(", ") });
              change(e.currentTarget, after);
            }}
          >
            {suggest.use}
          </Button>
        )
      )}
    </div>
  );
}
