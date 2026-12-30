import { ChevronDown, Lock } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { WizardStep } from "@/lib/wizard-model";
import { smallButton } from "./small-button";

export interface LockedOption {
  value: string;
  name: string;
  reason: string;
  /** Where the option can be opened; absent where that would lead to something locked as well. */
  goTo?: { step: WizardStep; onGo: () => void };
  /** Advice only: the user may take it all the same. */
  onUse?: (button: HTMLElement) => void;
}

/** The options that do not fit the other choices, folded away: each reason once, with the way to open them. */
export function LockedOptions({ dict, stepNames, options }: { dict: Dictionary; stepNames: readonly string[]; options: readonly LockedOption[] }) {
  if (options.length === 0) return null;
  const { choice } = dict.wizard;
  const reasons = [...new Set(options.map(({ reason }) => reason))];
  return (
    <details data-locked className="group/locked min-w-0 rounded-lg border border-dashed border-[var(--border-strong)] text-xs">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-muted-foreground hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <Lock className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">{fmt(choice.lockedTitle, { n: options.length })}</span>
        <ChevronDown className="size-4 shrink-0 transition-transform group-open/locked:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <ul className="grid gap-2.5 px-2.5 pb-2.5 pt-1">
        {reasons.map((reason) => {
          const same = options.filter((o) => o.reason === reason);
          const { goTo } = same[0];
          return (
            <li key={reason} className="grid gap-1.5 border-t border-[var(--border-subtle)] pt-2">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 leading-relaxed text-foreground">{reason}</span>
                {goTo && (
                  <button type="button" onClick={goTo.onGo} className={`${smallButton} min-h-8`}>
                    {fmt(choice.lockedOpen, { step: stepNames[goTo.step - 1] })}
                  </button>
                )}
              </span>
              <ul className="flex flex-wrap gap-1.5">
                {same.map(({ value, name, onUse }) => (
                  <li key={value} data-locked-option={value} className="flex min-w-0 items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 py-1 text-muted-foreground">
                    <span className="min-w-0 wrap-anywhere">{name}</span>
                    {onUse && (
                      <button type="button" aria-label={`${choice.lockedUse}: ${name}`} onClick={(e) => onUse(e.currentTarget)} className={`${smallButton} min-h-8`}>
                        {choice.lockedUse}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
