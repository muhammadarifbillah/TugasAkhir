import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WizardStep } from "@/lib/wizard-model";
import { emptyFields, suggestedFields, type OpenField } from "@/lib/wizard-suggest";
import { smallButton, type WizardStepProps } from "./option-group";

/** With more rows than this each step is folded, or the texts below would be out of reach. */
const OPEN_ROWS = 8;

/** The optional questions left open: by step with what is used for each, then those that stay empty, each with the way to it. */
export function SuggestedList({ step: { dict, resolved }, stepNames, onGo }: { step: WizardStepProps; stepNames: readonly string[]; onGo: (step: WizardStep, path: string) => void }) {
  const { details } = dict.wizard;
  const suggested = suggestedFields(resolved, dict);
  const empty = emptyFields(resolved, dict);

  const part = (id: string, title: string, hint: string, children: ReactNode) => (
    <section aria-labelledby={id} className="grid gap-2.5">
      <div className="grid gap-0.5">
        <h3 id={id} className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
  const row = ({ step, path, label }: OpenField, text: ReactNode, mark: object) => (
    <li key={path} {...mark} className="flex items-start justify-between gap-3">
      <span className="min-w-0 py-1 leading-relaxed wrap-anywhere">{text}</span>
      <button type="button" aria-label={`${details.suggestedChange}: ${label}`} onClick={() => onGo(step, path)} className={cn(smallButton, "min-h-8")}>
        {details.suggestedChange}
      </button>
    </li>
  );

  return (
    <>
      {suggested.length > 0 &&
        part(
          "suggested-title",
          `${details.suggestedTitle} (${suggested.length})`,
          details.suggestedHint,
          <div className="grid gap-2">
            {[...new Set(suggested.map(({ step }) => step))].map((step) => {
              const rows = suggested.filter((field) => field.step === step);
              return (
                <details key={step} data-suggested-step={step} open={suggested.length <= OPEN_ROWS} className="group/suggested min-w-0 rounded-xl border border-[var(--border-subtle)]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold text-foreground hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/suggested:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    {`${stepNames[step - 1]} (${rows.length})`}
                  </summary>
                  <ul className="grid gap-1 border-t border-[var(--border-subtle)] p-3 text-xs">
                    {rows.map((field) =>
                      row(
                        field,
                        <>
                          <span className="text-muted-foreground">{field.label}: </span>
                          <span className="font-medium text-foreground">{field.value}</span>
                        </>,
                        { "data-suggested": field.path },
                      ),
                    )}
                  </ul>
                </details>
              );
            })}
          </div>,
        )}
      {empty.length > 0 &&
        part(
          "left-empty-title",
          `${details.emptyTitle} (${empty.length})`,
          details.emptyHint,
          <ul className="grid gap-1 rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-foreground">
            {empty.map((field) => row(field, field.label, { "data-left-empty": field.path }))}
          </ul>,
        )}
    </>
  );
}
