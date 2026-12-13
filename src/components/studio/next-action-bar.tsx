"use client";

import Link from "next/link";
import { m } from "motion/react";
import { ArrowRight, CheckCheck, CheckCircle2, Eye, Loader2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";

interface StepRef {
  id: string;
  label: string;
}

/**
 * The one obvious "what now?" row under the stepper: current sub-step + gaps
 * while working, a Complete button once every requirement is met, and a link
 * to the next stage after completion.
 */
export function NextActionBar({
  dict,
  stageCompleted,
  isHandover,
  gaps,
  currentStep,
  nextStage,
  completing,
  onComplete,
  onAskAi,
  onViewResult,
}: {
  dict: Dictionary;
  stageCompleted: boolean;
  isHandover: boolean;
  gaps: StepRef[];
  currentStep: StepRef | null;
  nextStage: { name: string; href: string } | null;
  completing: boolean;
  onComplete: () => void;
  onAskAi: (stepId: string) => void;
  onViewResult: (stepId: string) => void;
}) {
  const w = dict.workspace;

  if (stageCompleted) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-success/35 bg-success/10 px-3.5 py-1.5 text-xs dark:border-success/35 dark:bg-success/12">
        <span className="flex items-center gap-1.5 font-medium text-success">
          <CheckCircle2 className="size-4" aria-hidden="true" /> {w.nextActionDone}
        </span>
        {nextStage && (
          <Button asChild size="sm" variant="outline" className="h-7 ms-auto border-[#3B507D]/32 dark:border-[#E0C58E]/40">
            <Link href={nextStage.href} transitionTypes={["nav-forward"]}>
              {fmt(w.goToNextStage, { stage: nextStage.name })} <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
      </div>
    );
  }

  if (gaps.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#E0C58E]/60 bg-[#E0C58E]/22 px-3.5 py-1.5 text-xs dark:border-[#E0C58E]/50 dark:bg-[#1C3163]/85">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <CheckCircle2 className="size-4 text-success" aria-hidden="true" /> {w.nextActionReady}
        </span>
        {/* Mounts when the last requirement is met: a one-time pop + ring draws the eye. */}
        <m.div
          className="relative ms-auto"
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-primary animate-[ping_1s_ease-out_1_forwards] motion-reduce:hidden"
          />
          <Button size="sm" className="h-7 bg-[#112250] text-[#FCF9F5] hover:bg-[#1C3163] dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_100%)] dark:text-[#0A1533]" onClick={onComplete} disabled={completing}>
            {completing ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCheck className="size-3.5" />}
            {isHandover ? dict.studio.finishProject : dict.studio.completeStage}
          </Button>
        </m.div>
      </div>
    );
  }

  const shortViewLabel = w.viewStepResult.split(":")[0]?.trim() || w.tabVisual;

  return (
    <div
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-[#3B507D]/22 bg-[linear-gradient(90deg,rgb(224_197_142/0.24)_0%,rgb(245_240_234/0.95)_55%,#FCF9F5_100%)] px-3.5 py-1.5 text-xs lg:flex-nowrap dark:border-[#E0C58E]/30 dark:bg-[linear-gradient(90deg,#1C3163_0%,#112250_58%,#0A1533_100%)]"
      aria-label={w.nextActionLabel}
      role="region"
    >
      <span className="shrink-0 rounded border border-[#7A5A22]/35 bg-[#112250] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E0C58E] dark:border-[#E0C58E]/60 dark:bg-[#E0C58E]/15 dark:text-[#F0DCAD]">
        {w.nextActionLabel}
      </span>
      {currentStep && (
        <span className="min-w-0 shrink-0 font-semibold text-foreground">
          {currentStep.label}
        </span>
      )}
      <span className="shrink-0 rounded-full border border-[#3B507D]/26 bg-[#EAE2D7]/75 px-2 py-0.5 text-[10.5px] font-medium text-[#3B507D] tabular-nums dark:border-[#E0C58E]/35 dark:bg-[#0A1533] dark:text-[#F0DCAD]">
        {fmt(w.gapsRemaining, { count: gaps.length })}
      </span>
      <ul className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none">
        {gaps.map((g) => (
          <li key={g.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onViewResult(g.id)}
              title={fmt(w.viewStepResult, { step: g.label })}
              className="whitespace-nowrap rounded-full border border-[#3B507D]/34 bg-[#FCF9F5] px-2.5 py-0.5 text-[11px] font-medium text-[#112250] transition-colors hover:border-[#112250] hover:bg-[#EAE2D7] dark:border-[#E0C58E]/40 dark:bg-[#0A1533]/88 dark:text-[#F5F0EA] dark:hover:border-[#E0C58E] dark:hover:bg-[#1C3163]"
            >
              {g.label}
            </button>
          </li>
        ))}
      </ul>
      {currentStep && (
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-7 border-[#3B507D]/32 bg-[#FCF9F5]/90 px-2.5 text-[11px] hover:border-[#112250] dark:border-[#E0C58E]/40 dark:bg-[#0A1533]/90 dark:hover:border-[#E0C58E]"
            title={fmt(w.viewStepResult, { step: currentStep.label })}
            aria-label={fmt(w.viewStepResult, { step: currentStep.label })}
            onClick={() => onViewResult(currentStep.id)}
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{shortViewLabel}</span>
          </Button>
          <Button
            size="sm"
            className="h-7 bg-[#112250] px-3 text-[11px] font-semibold text-[#FCF9F5] hover:bg-[#1C3163] dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_100%)] dark:text-[#0A1533] dark:hover:brightness-105"
            onClick={() => onAskAi(currentStep.id)}
          >
            <Wand2 className="size-3.5" aria-hidden="true" /> {w.askAiForStep}
          </Button>
        </div>
      )}
    </div>
  );
}
