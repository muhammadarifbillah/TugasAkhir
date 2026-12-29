import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WizardStep } from "@/lib/wizard-model";
import { suggestedFields } from "@/lib/wizard-suggest";
import { smallButton, type WizardStepProps } from "./option-group";

/** With more rows than this each step is folded, or the texts below would be out of reach. */
const OPEN_ROWS = 8;

/** The optional questions left open, by step, with what is used for each and the way to its question. */
export function SuggestedList({ step: { dict, resolved }, stepNames, onGo }: { step: WizardStepProps; stepNames: readonly string[]; onGo: (step: WizardStep, path: string) => void }) {
  const { details } = dict.wizard;
  const fields = suggestedFields(resolved, dict);
  if (fields.length === 0) return null;
  return (
    <section aria-labelledby="suggested-title" className="grid gap-2.5">
      <div className="grid gap-0.5">
        <h3 id="suggested-title" className="text-sm font-semibold text-foreground">{`${details.suggestedTitle} (${fields.length})`}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">{details.suggestedHint}</p>
      </div>
      <div className="grid gap-2">
        {[...new Set(fields.map(({ step }) => step))].map((step) => {
          const rows = fields.filter((field) => field.step === step);
          return (
            <details key={step} data-suggested-step={step} open={fields.length <= OPEN_ROWS} className="group/suggested min-w-0 rounded-xl border border-[var(--border-subtle)]">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold text-foreground hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/suggested:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                {`${stepNames[step - 1]} (${rows.length})`}
              </summary>
              <ul className="grid gap-1 border-t border-[var(--border-subtle)] p-3 text-xs">
                {rows.map(({ path, label, value }) => (
                  <li key={path} data-suggested={path} className="flex items-start justify-between gap-3">
                    <span className="min-w-0 py-1 leading-relaxed wrap-anywhere">
                      <span className="text-muted-foreground">{label}: </span>
                      <span className="font-medium text-foreground">{value}</span>
                    </span>
                    <button type="button" aria-label={`${details.suggestedChange}: ${label}`} onClick={() => onGo(step, path)} className={cn(smallButton, "min-h-8")}>
                      {details.suggestedChange}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}
