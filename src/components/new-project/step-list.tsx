import { Check, CircleAlert } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { WizardStep } from "@/lib/wizard-model";

/** The seven steps, with a way back to each visited one; one that still misses an answer says which. */
export function StepList({
  dict,
  step,
  names,
  visited,
  missingAt,
  onGo,
}: {
  dict: Dictionary;
  step: WizardStep;
  names: readonly string[];
  visited: readonly number[];
  /** What a step still misses, in words; "" for nothing. */
  missingAt: (step: WizardStep) => string;
  onGo: (step: WizardStep) => void;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" aria-label={fmt(dict.wizard.steps, { n: step })}>
      {names.map((label, i) => {
        const n = (i + 1) as WizardStep;
        const current = n === step;
        const canVisit = !current && visited.includes(n);
        const open = missingAt(n);
        return (
          <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
            {i > 0 && <span aria-hidden="true" className="text-muted-foreground">·</span>}
            {canVisit ? (
              <button
                type="button"
                aria-label={[fmt(dict.wizard.backToStep, { n, name: label }), open].filter(Boolean).join(". ")}
                onClick={() => onGo(n)}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-muted-foreground hover:bg-[var(--surface-sub)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {open ? <CircleAlert className="size-3 text-warning" aria-hidden="true" /> : <Check className="size-3" aria-hidden="true" />}
                <span className="font-mono tabular-nums">{n}</span> {label}
              </button>
            ) : (
              <span
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1 font-medium",
                  current ? "bg-[var(--accent-soft)] text-foreground ring-1 ring-inset ring-[var(--accent-ring)]" : "text-muted-foreground",
                )}
              >
                <span className="font-mono tabular-nums">{n}</span> {label}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
