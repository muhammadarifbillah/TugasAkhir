"use client";

import Link from "next/link";
import { m } from "motion/react";
import { ArrowRight, BadgeCheck, CheckCheck, CheckCircle2, Eye, FileText, Loader2, Lock, Pencil, ScanSearch, Undo2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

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
  projectCompleted,
  problems,
  lockedText,
  onRescan,
  isHandover,
  gaps,
  currentStep,
  nextStage,
  completing,
  onComplete,
  onReopen,
  onAskAi,
  onViewResult,
  reviewRequired,
  onReview,
  briefStep,
  stepAction,
  aiDisabled,
  aiBusyStep,
}: {
  dict: Dictionary;
  stageCompleted: boolean;
  projectCompleted: boolean;
  /** A warning or error notice shows below: the done line is then neutral, not green. */
  problems?: boolean;
  /** Why the stage cannot be reopened here; defaults to the "project finished" note. */
  lockedText?: string;
  onReopen?: () => void;
  /** A stale scan blocks this stage: the rescan is the main action. */
  onRescan?: () => void;
  isHandover: boolean;
  gaps: StepRef[];
  currentStep: StepRef | null;
  nextStage: { name: string; href: string } | null;
  /** Being completed, or waiting for what still has to be sent. */
  completing: boolean;
  onComplete: () => void;
  onAskAi: (stepId: string) => void;
  onViewResult: (stepId: string) => void;
  /** Stage 1 must be approved before it can be completed. */
  reviewRequired?: boolean;
  onReview?: () => void;
  /** The brief has to be used or applied before anything else in Stage 1. */
  briefStep?: {
    text: string;
    onOpen: () => void;
    /** It came in the place of the line that offers to complete the stage. */
    approved?: boolean;
  };
  /** What to do for the current step where the AI cannot do it. */
  stepAction?: { label: string; onClick: () => void };
  /** Disables the per-step AI buttons (locked stage, no model, or a run in flight). */
  aiDisabled?: boolean;
  /** Step whose AI request is currently running. */
  aiBusyStep?: string | null;
}) {
  const w = dict.workspace;

  if (stageCompleted) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-3.5 py-1.5 short:py-1 text-xs",
          problems ? "border-[var(--border-strong)] bg-secondary/85" : "border-success/35 bg-success/12",
        )}
      >
        <span className={cn("flex items-center gap-1.5 font-medium", problems ? "text-foreground" : "text-success")}>
          <CheckCircle2 className="size-4" aria-hidden="true" /> {w.nextActionDone}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-1.5">
          {onRescan && (
            <Button size="sm" className="h-7" onClick={onRescan}>
              <ScanSearch className="size-3.5" aria-hidden="true" /> {dict.studio.scanRun}
            </Button>
          )}
          {projectCompleted ? (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" /> {lockedText ?? w.projectLocked}
            </span>
          ) : (
            onReopen && (
              <Button size="sm" variant="outline" className="h-7 border-[var(--border-strong)]" onClick={onReopen}>
                <Undo2 className="size-3.5" aria-hidden="true" /> {w.reopenStage}
              </Button>
            )
          )}
          {nextStage && (
            <Button asChild size="sm" variant="outline" className="h-7 border-[var(--border-strong)]">
              <Link href={nextStage.href} transitionTypes={["nav-forward"]}>
                {fmt(w.goToNextStage, { stage: nextStage.name })} <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (briefStep) {
    const line = "col-start-1 row-start-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-1.5 short:py-1";
    return (
      <div role="region" aria-label={w.nextActionLabel} className="grid grid-cols-1 items-center border-t text-xs border-[var(--border-strong)] bg-secondary/85">
        {briefStep.approved && (
          // The line it replaces, unseen: with a bar of another height the page would move under the pointer.
          <div aria-hidden="true" className={cn(line, "invisible")}>
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="size-4" /> {w.nextActionReady}
            </span>
            <Button asChild size="sm" className="ms-auto h-7">
              <span>
                <CheckCheck className="size-3.5" /> {dict.studio.completeStage}
              </span>
            </Button>
          </div>
        )}
        <div className={line}>
          <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
            <FileText className="size-4 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" /> {briefStep.text}
          </span>
          <Button size="sm" variant="outline" className="ms-auto h-7 border-[var(--border-strong)]" onClick={briefStep.onOpen}>
            <Eye className="size-3.5" aria-hidden="true" /> {dict.studio.briefSheet.open}
          </Button>
        </div>
      </div>
    );
  }

  if (gaps.length === 0) {
    if (reviewRequired && onReview) {
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 overflow-x-clip border-t px-3.5 py-1.5 short:py-1 text-xs border-[var(--border-strong)] bg-secondary/85">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" /> {dict.studio.findings.approveBar}
          </span>
          <Button size="sm" className="ms-auto h-7" onClick={onReview} disabled={completing}>
            {completing ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <BadgeCheck className="size-3.5" aria-hidden="true" />} {dict.studio.parts.openApproval}
          </Button>
        </div>
      );
    }
    return (
      // The ping ring keeps its scaled-up end state; clip it so it cannot widen the page.
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 overflow-x-clip border-t px-3.5 py-1.5 short:py-1 text-xs border-[var(--border-strong)] bg-secondary/85">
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
          <Button size="sm" className="h-7" onClick={onComplete} disabled={completing}>
            {completing ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CheckCheck className="size-3.5" aria-hidden="true" />}
            {isHandover ? dict.studio.finishProject : dict.studio.completeStage}
          </Button>
        </m.div>
      </div>
    );
  }

  const shortViewLabel = w.viewStepResult.split(":")[0]?.trim() || w.tabVisual;
  const otherGaps = currentStep ? gaps.filter((g) => g.id !== currentStep.id) : gaps;

  return (
    <div
      className={cn(
        "flex flex-nowrap items-center gap-x-2 gap-y-1 border-t px-3.5 py-1.5 short:py-1 text-xs border-[var(--border-subtle)] bg-[image:var(--surface-bar-gradient)]",
        // Its label is longer than "Ask AI".
        stepAction && "max-sm:flex-wrap",
      )}
      aria-label={w.nextActionLabel}
      role="region"
    >
      <span className="hidden shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] sm:inline-flex border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
        {w.nextActionLabel}
      </span>
      {currentStep && (
        <span className="min-w-0 truncate font-semibold text-foreground sm:shrink-0">
          {currentStep.label}
        </span>
      )}
      <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-medium tabular-nums border-[var(--border-strong)] bg-background text-[var(--accent-ink)]">
        {fmt(w.gapsRemaining, { count: gaps.length })}
      </span>
      {otherGaps.length > 0 && (
        <div className="relative hidden min-w-0 flex-1 items-center sm:flex">
          <ul className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pr-8 scrollbar-none">
            {otherGaps.map((g) => (
              <li key={g.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onAskAi(g.id)}
                  disabled={aiDisabled}
                  aria-busy={aiBusyStep === g.id}
                  title={fmt(w.askStepHint, { step: g.label })}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors border-[var(--border-strong)] bg-[var(--surface-inset)] text-foreground hover:border-[var(--accent-mid)] hover:bg-secondary disabled:pointer-events-none disabled:opacity-50"
                >
                  {aiBusyStep === g.id ? (
                    <Loader2 className="size-3 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Wand2 className="size-3 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                  )}
                  {g.label}
                </button>
              </li>
            ))}
          </ul>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--header-bg)] to-transparent"
          />
        </div>
      )}
      {currentStep && (
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-[11px] border-[var(--border-strong)] bg-[var(--surface-inset)] hover:border-[var(--accent-mid)]"
            title={fmt(w.viewStepResult, { step: currentStep.label })}
            aria-label={fmt(w.viewStepResult, { step: currentStep.label })}
            onClick={() => onViewResult(currentStep.id)}
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{shortViewLabel}</span>
          </Button>
          {stepAction ? (
            <Button size="sm" className="h-7 px-3 text-[11px] font-semibold" onClick={stepAction.onClick}>
              <Pencil className="size-3.5" aria-hidden="true" /> {stepAction.label}
            </Button>
          ) : (
            <Button
              size="sm"
              className="h-7 px-3 text-[11px] font-semibold"
              onClick={() => onAskAi(currentStep.id)}
              disabled={aiDisabled || aiBusyStep === currentStep.id}
              aria-busy={aiBusyStep === currentStep.id}
            >
              {aiBusyStep === currentStep.id ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Wand2 className="size-3.5" aria-hidden="true" />
              )}{" "}
              {w.askAiForStep}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
