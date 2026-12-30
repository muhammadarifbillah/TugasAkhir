"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, BadgeCheck, CheckCheck, CheckCircle2, ChevronDown, Eye, Info, Loader2 } from "lucide-react";
import { SwappedOnMount, contentSwapped } from "@/components/new-project/multi-click-guard";
import { smallButton } from "@/components/new-project/option-group";
import { PROPOSAL_STEPS } from "@/components/studio/stage-one-findings";
import { StageSection } from "@/components/studio/stage-section";
import type { StepResultContent } from "@/components/studio/step-results";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AnalysisCoverage } from "@/lib/analysis-coverage";
import { csrfFetch } from "@/lib/csrf-client";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { type ApiError, aiErrorText, stageOneReasons } from "@/lib/stage-locked";
import { cn } from "@/lib/utils";

/** What is left undecided while Stage 1 is approved. */
export interface StageOneRest {
  findings: number;
  /** Suggested changes that are not ticked. */
  changes: number;
  /** Suggested changes that are ticked but not applied. */
  ticked: number;
  /** Serious findings of the AI that are not ticked. */
  serious: number;
  /** Extra suggestions that are not ticked. */
  extra: number;
}

/** The last word on Stage 1: what is needed before it can be approved, the approval itself, and what comes after. */
export function StageOneApproval({
  dict,
  projectId,
  nextStage,
  approved,
  missing,
  waiting,
  toSee,
  rest,
  fingerprint,
  coverage,
  stepContent,
  switchedOff,
  pending,
  open,
  onOpenChange,
  onRefresh,
  onShowRow,
  onShowFindings,
  onOpenBrief,
  onComplete,
}: {
  dict: Dictionary;
  projectId: string;
  nextStage: string;
  approved: boolean;
  /** Names of the sub-steps that are still empty. */
  missing: string[];
  waiting: boolean;
  /** How many parts still have something to look at. */
  toSee: number;
  rest: StageOneRest;
  /** Names the content that is shown; the server approves no other. */
  fingerprint: string;
  coverage: AnalysisCoverage;
  stepContent: (step: string) => StepResultContent;
  /** Names of the security controls the user left out. */
  switchedOff: string[];
  /** A decision still has to be sent, or the page is being read again: approving and completing wait for it. */
  pending: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefresh: () => void;
  /** Goes to the first of those parts. */
  onShowRow: () => void;
  onShowFindings: () => void;
  onOpenBrief: () => void;
  onComplete: () => void;
}) {
  const { studio: s } = dict;
  const f = s.findings;
  const [saving, setSaving] = useState(false);
  // Closing puts the page back under the pointer.
  useEffect(contentSwapped, [open]);
  const [error, setError] = useState<string | null>(null);
  /** The content the open dialog shows, and the parts that became another one since it was opened. */
  const [seen, setSeen] = useState<{ fingerprint: string; parts: Record<string, string | undefined>; changed: string[] } | null>(null);
  const toFindings = useRef(false);
  const busy = saving || pending;
  const ready = !waiting && missing.length === 0;
  const steps = s.stageSteps as Record<string, string>;
  const ignored = rest.changes + rest.extra;
  const left = rest.ticked + ignored + rest.findings + rest.serious;
  const kinds = [rest.changes > 0 && fmt(f.changeCount, { n: rest.changes }), rest.extra > 0 && fmt(f.extraCount, { n: rest.extra })].filter(Boolean).join(", ");

  if (!open && seen) setSeen(null);
  if (open && seen?.fingerprint !== fingerprint) {
    const parts = Object.fromEntries(PROPOSAL_STEPS.map((step) => [step, stepContent(step).shown]));
    setSeen({ fingerprint, parts, changed: PROPOSAL_STEPS.filter((step) => seen && (seen.changed.includes(step) || seen.parts[step] !== parts[step])) });
    // It changed under the user's eyes, by what another tab or the user did before.
    if (seen) setError(f.errorContent);
  }

  function show(next: boolean) {
    if (busy) return;
    setError(null);
    onOpenChange(next);
  }

  async function approve() {
    if (busy) return;
    setSaving(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisReviewed: true, stageOne: fingerprint }),
      });
      const data = (await res.json().catch(() => null)) as (ApiError & { gaps?: string[] }) | null;
      if (data?.gaps?.length) setError(fmt(f.approveGaps, { items: data.gaps.map((step) => steps[step] ?? step).join(", ") }));
      else if (!res.ok) setError(aiErrorText(data ?? {}, stageOneReasons(dict), s.requestFailed));
      // After a 409 or 422 the server knows another Stage 1 than this page shows.
      if (res.ok || res.status === 409 || res.status === 422) onRefresh();
    } catch {
      setError(s.networkError);
    } finally {
      setSaving(false);
    }
  }

  const spinner = <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />;
  // Not `disabled`: focus would fall away.
  const waits = "aria-disabled:cursor-progress aria-disabled:opacity-70 max-sm:w-full";

  return (
    <StageSection
      id="stage-one-approval"
      number={3}
      title={s.parts.approvalTitle}
      purpose={s.parts.approval}
      bodyClassName={cn("p-4", approved ? "bg-[var(--success-surface)]" : "bg-[var(--accent-soft)]")}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
          {approved ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <BadgeCheck className="mt-0.5 size-4 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />}
          <div className="grid gap-1">
            <p role="status" className="text-[13px] font-semibold leading-relaxed text-foreground">
              {approved ? `${f.approved} ${fmt(f.approvedNext, { stage: nextStage })}` : waiting ? f.approveWaits : missing.length > 0 ? fmt(f.approveGaps, { items: missing.join(", ") }) : f.approveReady}
            </p>
            {approved && <p className="text-xs leading-relaxed text-foreground">{f.approvedLater}</p>}
            {!approved && !waiting && toSee > 0 && (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs leading-relaxed text-foreground">
                {fmt(s.parts.toSee, { n: toSee })}
                <button type="button" onClick={onShowRow} className={smallButton}>
                  {s.parts.showRow} <ArrowRight className="size-3" aria-hidden="true" />
                </button>
              </p>
            )}
          </div>
        </div>
        {approved ? (
          <Button type="button" aria-disabled={busy} aria-busy={busy} onClick={() => !busy && onComplete()} className={waits}>
            {busy ? spinner : <CheckCheck aria-hidden="true" />} {s.completeStage}
          </Button>
        ) : ready ? (
          <Button type="button" aria-disabled={busy} aria-busy={busy} onClick={() => show(true)} className={waits}>
            {busy ? spinner : <BadgeCheck aria-hidden="true" />} {s.markReviewed}
          </Button>
        ) : (
          waiting && (
            <Button type="button" variant="outline" onClick={onOpenBrief} className="max-sm:w-full">
              <Eye aria-hidden="true" /> {s.briefSheet.open}
            </Button>
          )
        )}
      </div>

      <Dialog open={open} onOpenChange={show}>
        <DialogContent
          className="flex max-h-[90dvh] max-w-2xl flex-col"
          closeLabel={dict.common.close}
          onCloseAutoFocus={(e) => {
            if (!toFindings.current) return;
            toFindings.current = false;
            e.preventDefault();
            onShowFindings();
          }}
        >
          <SwappedOnMount />
          <DialogHeader className="shrink-0">
            <DialogTitle className="leading-snug">{s.reviewDialogTitle}</DialogTitle>
            <DialogDescription>{fmt(f.dialogHint, { stage: nextStage })}</DialogDescription>
          </DialogHeader>
          <div className="-mx-1 grid min-h-0 flex-1 grid-cols-1 content-start gap-5 overflow-y-auto px-1 pb-1">
            <section className="grid grid-cols-1 gap-2">
              <h3 className="text-xs font-semibold text-foreground">{f.dialogContent}</h3>
              {PROPOSAL_STEPS.map((step) => {
                const content = stepContent(step);
                return (
                  <details key={step} data-part={step} open={seen?.changed.includes(step) || undefined} className="group/step rounded-lg border border-[var(--border-subtle)] bg-card">
                    <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-foreground">
                          {steps[step]}
                          <Badge variant={coverage[step] === "brief" ? "success" : "info"} className="text-[11px]">{dict.wizard.coverage.status[coverage[step]]}</Badge>
                          {seen?.changed.includes(step) && <Badge variant="warning" className="text-[11px]">{f.dialogChanged}</Badge>}
                        </span>
                        {content.summary && <span className="line-clamp-1 text-xs text-muted-foreground wrap-anywhere">{content.summary}</span>}
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/step:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </summary>
                    <div className="border-t border-[var(--border-subtle)] p-3 wrap-anywhere">{content.visual}</div>
                  </details>
                );
              })}
              {switchedOff.length > 0 && (
                <p data-switched-off className="text-xs leading-relaxed text-foreground wrap-anywhere">{fmt(f.dialogOff, { n: switchedOff.length, names: switchedOff.join(", ") })}</p>
              )}
            </section>

            <section className="grid gap-2">
              <h3 className="text-xs font-semibold text-foreground">{f.dialogRest}</h3>
              <ul className="grid gap-2 text-xs leading-relaxed text-foreground">
                {rest.ticked > 0 && (
                  <li className="flex items-start gap-2 rounded-lg border border-warning/35 bg-[var(--warning-surface)] px-3 py-2 font-medium">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                    {fmt(f.restTicked, { n: rest.ticked })}
                  </li>
                )}
                {rest.serious > 0 && (
                  <li className="flex items-start gap-2">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span className="font-medium">{fmt(f.restSerious, { n: rest.serious })}</span>
                  </li>
                )}
                {ignored > 0 && (
                  <li className="flex items-start gap-2">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span>
                      <span className="font-medium">{fmt(f.restIgnored, { n: ignored })}</span> {fmt(f.restKept, { kinds })}
                    </span>
                  </li>
                )}
                {rest.findings > 0 && (
                  <li className="flex items-start gap-2">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span className="font-medium">{fmt(f.restFindings, { n: rest.findings })}</span>
                  </li>
                )}
                {left === 0 && (
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                    {f.restNone}
                  </li>
                )}
              </ul>
              {left > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    toFindings.current = !busy;
                    show(false);
                  }}
                  className={cn(smallButton, "w-fit")}
                >
                  {f.showFindings} <ArrowRight className="size-3" aria-hidden="true" />
                </button>
              )}
            </section>
            <p className="text-xs leading-relaxed text-muted-foreground">{f.approvedLater}</p>
          </div>
          {error && (
            <p role="alert" className="flex shrink-0 items-start gap-1.5 text-xs font-medium text-danger">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          <DialogFooter className="shrink-0 flex-row gap-2 max-sm:[&>button]:flex-1">
            <Button type="button" variant="outline" aria-disabled={busy} onClick={() => show(false)} className="aria-disabled:opacity-60 max-sm:grow-0">
              {s.cancelEdit}
            </Button>
            <Button type="button" aria-disabled={busy} aria-busy={busy} onClick={() => void approve()} className="aria-disabled:cursor-progress aria-disabled:opacity-70">
              {busy ? spinner : <BadgeCheck aria-hidden="true" />}
              {s.markReviewed}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </StageSection>
  );
}
