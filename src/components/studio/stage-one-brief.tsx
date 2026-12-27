"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleDot,
  Database,
  Eye,
  ListChecks,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { csrfFetch } from "@/lib/csrf-client";
import type { AnalysisCoverage, AnalysisStepId, CoverageStatus } from "@/lib/analysis-coverage";
import type { WaitingBrief } from "@/lib/stage-one";
import type { AnalysisProposal, ProposalItem } from "@/lib/stage-one-check";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { type ApiError, aiErrorText, aiReasons } from "@/lib/stage-locked";
import { BriefSheet, STACK_FIELD, type BriefSheetState } from "@/components/studio/brief-sheet";
import { StageOneEditBrief } from "@/components/studio/stage-one-edit-brief";
import type { EditBriefProject } from "@/lib/brief-edit";
import type { BriefTab } from "@/lib/brief-findings";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { fieldLabel } from "@/lib/wizard-detail";
import { optionCopy } from "@/lib/wizard-options";

const STEP_ORDER: AnalysisStepId[] = ["scope", "stack", "security", "data", "recommendations"];
/** Where the brief fills a sub-step; recommendations have no place there. */
const STEP_TABS: Partial<Record<AnalysisStepId, BriefTab>> = { scope: "details", stack: "needs", security: "security", data: "security" };
const CONTENT_ID = "stage-one-content";
const NOTICE_ID = "stage-one-notice";

/** Where in Edit brief to start; `field` is a selector on that tab. */
export interface EditPlace {
  tab?: BriefTab;
  field?: string;
}
const PROPOSAL_STEPS: ProposalItem["step"][] = ["scope", "stack", "security", "data"];

function StatusIcon({ status }: { status: CoverageStatus }) {
  if (status === "brief") return <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />;
  if (status === "ai") return <Sparkles className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />;
  if (status === "catalog") return <Database className="size-3.5 text-info" aria-hidden="true" />;
  if (status === "partial") return <CircleDot className="size-3.5 text-warning" aria-hidden="true" />;
  return <AlertTriangle className="size-3.5 text-warning" aria-hidden="true" />;
}

export function proposalText({ target, value }: ProposalItem, dict: Dictionary): string {
  if (typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).map(([field, v]) => `${fieldLabel(dict, `needs.stack.${field}`)}: ${v}`).join(" · ");
  }
  const name = (text: string) =>
    target === "roles" ? optionCopy(dict, "roles", text).name : target === "dataTags" ? optionCopy(dict, "data", text).name : text;
  const text = [value].flat().map(name).join(", ");
  return target.startsWith("idea.") ? `${fieldLabel(dict, target)}: ${text}` : text;
}

export function StageOneBrief({
  lang,
  dict,
  help,
  projectId,
  readOnly,
  hasModel,
  used,
  waiting,
  coverage,
  proposal,
  analysisReviewed,
  brief,
  onRefresh,
  onSaved,
  onOpenStep,
  openEditSignal,
  openProposalSignal,
  externalBusy = false,
  onBusyChange,
}: {
  lang: string;
  dict: Dictionary;
  help: WizardHelp;
  projectId: string;
  readOnly: boolean;
  hasModel: boolean;
  /** Whether the brief fills Stage 1; before that there is nothing but the sheet. */
  used: boolean;
  waiting: WaitingBrief | null;
  coverage: AnalysisCoverage;
  proposal: AnalysisProposal | null;
  analysisReviewed: boolean;
  brief: EditBriefProject;
  onRefresh: () => void;
  onSaved: () => void;
  /** Shows the result of a sub-step. */
  onOpenStep: (step: AnalysisStepId) => void;
  /** Each new object opens Edit brief, at that place. */
  openEditSignal?: EditPlace;
  openProposalSignal?: number;
  externalBusy?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const s = dict.studio;
  const b = s.briefSheet;
  const cov = dict.wizard.coverage as Record<string, unknown>;
  const statusText = (dict.wizard.coverage.status as Record<CoverageStatus, string>);
  const stepLabels = s.stageSteps as Record<string, string>;
  const [running, setRunning] = useState<"all" | AnalysisStepId | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editAt, setEditAt] = useState<EditPlace>({});
  /** Until the saved brief has arrived the dialog would start from the old one, and saving that would undo the last edit. */
  const [refreshing, startRefresh] = useTransition();
  const [filling, setFilling] = useState(false);
  const [fillError, setFillError] = useState<string | null>(null);
  const wasRefreshing = useRef(false);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<{ id: string; ids: Set<string> } | null>(null);
  const [savingProposal, setSavingProposal] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [confirmRerun, setConfirmRerun] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [seenEditSignal, setSeenEditSignal] = useState(openEditSignal);
  const [seenProposalSignal, setSeenProposalSignal] = useState(openProposalSignal ?? 0);

  if ((openProposalSignal ?? 0) !== seenProposalSignal) {
    setSeenProposalSignal(openProposalSignal ?? 0);
    if (openProposalSignal) setProposalOpen(true);
  }

  // Accepted suggestions leave the proposal, whose id stays.
  const selected =
    selectedDraft && proposal && selectedDraft.id === proposal.id
      ? new Set(proposal.items.filter((i) => selectedDraft.ids.has(i.id)).map((i) => i.id))
      : new Set<string>();

  if (openEditSignal !== seenEditSignal) {
    setSeenEditSignal(openEditSignal);
    if (openEditSignal) openEdit(openEditSignal.tab, openEditSignal.field);
  }

  // The button that was pressed can be gone once the page shows the result.
  useEffect(() => {
    if (wasRefreshing.current && !refreshing && document.activeElement === document.body) {
      (document.getElementById(CONTENT_ID) ?? document.getElementById("use-brief"))?.focus();
    }
    wasRefreshing.current = refreshing;
  }, [refreshing]);
  // What the notice tells about is on screen only once the page has the result.
  const announced = refreshing ? null : notice;
  // The button that led to it can be far down the sheet.
  useEffect(() => {
    if (announced) document.getElementById(NOTICE_ID)?.scrollIntoView({ block: "nearest" });
  }, [announced]);

  function openEdit(tab?: BriefTab, field?: string) {
    setNotice(null);
    setFillError(null);
    setEditAt({ tab, field });
    setEditOpen(true);
  }

  /** Fills Stage 1 from the brief, or applies the change that waits. */
  async function fillFromBrief() {
    if (filling || refreshing || readOnly) return;
    setFilling(true);
    onBusyChange?.(true);
    setNotice(null);
    setFillError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/analysis/brief`, { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiError | null;
        const reasons = { ...aiReasons(dict), BRIEF_UNREADABLE: b.unreadableError, STAGE_LOCKED: dict.workspace.stageReadOnly };
        setFillError(aiErrorText(data ?? {}, reasons, s.requestFailed));
        // The project is no longer what this page shows.
        if (res.status === 409) startRefresh(onRefresh);
        return;
      }
      setNotice(used ? b.appliedNotice : b.usedNotice);
      startRefresh(onRefresh);
    } catch {
      setFillError(s.networkError);
    } finally {
      setFilling(false);
      onBusyChange?.(false);
    }
  }

  async function runAi(step?: AnalysisStepId) {
    if (running || filling || externalBusy || readOnly || !hasModel) return;
    setRunning(step ?? "all");
    onBusyChange?.(true);
    setAiError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(step ? { step } : {}),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; message?: string; code?: string } | null;
      if (!res.ok) {
        setAiError(aiErrorText(data ?? {}, aiReasons(dict), s.aiGapFailed));
        return;
      }
      onRefresh();
      setProposalOpen(true);
    } catch {
      setAiError(dict.studio.networkError);
    } finally {
      setRunning(null);
      onBusyChange?.(false);
    }
  }

  async function saveProposal(ignore: boolean) {
    if (!proposal || savingProposal) return;
    setSavingProposal(true);
    setProposalError(null);
    try {
      const res = ignore
        ? await csrfFetch(`/api/projects/${projectId}/analysis/proposal`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
          })
        : await csrfFetch(`/api/projects/${projectId}/analysis/proposal`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ proposalId: proposal.id, accept: [...selected] }),
          });
      const data = (await res.json().catch(() => null)) as { code?: string; error?: string; message?: string } | null;
      if (!res.ok) {
        setProposalError(
          data?.code === "PROPOSAL_STALE"
            ? s.aiGapFailed
            : data?.message ?? data?.error ?? s.requestFailed,
        );
        if (data?.code === "PROPOSAL_STALE") onRefresh();
        return;
      }
      setProposalOpen(false);
      onRefresh();
    } catch {
      setProposalError(dict.studio.networkError);
    } finally {
      setSavingProposal(false);
    }
  }

  function toggleProposal(id: string) {
    if (!proposal) return;
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedDraft({ id: proposal.id, ids: next });
  }

  // Recommendations are extra on a brief: none is a valid result.
  const missingLabels = coverage.missing.filter((id) => id !== "recommendations").map((id) => stepLabels[id]);
  const aiDisabled = readOnly || running !== null || filling || externalBusy || !hasModel;
  const aiBlockedReason = readOnly ? dict.workspace.stageReadOnly : !hasModel ? s.noModel : undefined;
  // While a change waits the gaps are old ones, which the new brief may have filled: applying it comes first.
  const askable = !readOnly && !waiting;
  const state: BriefSheetState = !used ? "unused" : !waiting ? "used" : waiting.approved ? "changed" : "waiting";
  const fromBrief = (["scope", "stack", "security", "data"] as const).every((step) => coverage[step] === "brief");

  return (
    <>
      {/* Always mounted, so that the result is announced. */}
      <div
        id={NOTICE_ID}
        role="status"
        className={announced ? "flex items-start gap-2 rounded-lg border border-success/35 bg-[var(--success-surface)] px-3 py-2 text-xs leading-relaxed text-success max-md:scroll-mt-72" : "sr-only"}
      >
        {announced && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
        {announced}
      </div>

      <BriefSheet
        dict={dict}
        brief={brief}
        state={state}
        changes={waiting?.changes ?? null}
        // Applying a waiting brief takes its old stack away; only one accepted from the AI stays.
        stackChosen={coverage.stack === "ai" || (!waiting && coverage.stack === "brief")}
        busy={filling || (refreshing && !editOpen)}
        editing={editOpen && refreshing}
        error={fillError}
        readOnly={readOnly}
        onUse={() => void fillFromBrief()}
        onEdit={openEdit}
      />

      {used && (
        <section
          aria-labelledby={CONTENT_ID}
          aria-busy={running !== null}
          className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card"
        >
          <div className="fuse-card-header flex flex-wrap items-center gap-2 px-4 py-2.5">
            <ListChecks className="size-4 text-[var(--accent-mid)]" aria-hidden="true" />
            <h3
              id={CONTENT_ID}
              tabIndex={-1}
              className="-mx-1 rounded-sm px-1 text-xs font-semibold uppercase tracking-[0.12em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {!waiting ? b.stageTitle : waiting.approved ? b.stageTitleApproved : b.stageTitleOld}
            </h3>
            {!waiting && <Badge variant={analysisReviewed ? "success" : "warning"}>{analysisReviewed ? s.reviewed : s.notReviewed}</Badge>}
          </div>

          <div className="space-y-3 p-4">
            {proposal && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent-ring)] bg-[var(--accent-soft)] px-3 py-2 text-xs">
                <span className="font-medium text-[var(--accent-ink)]">{s.pendingProposal}</span>
                <Button size="sm" className="h-7" onClick={() => setProposalOpen(true)}>
                  {s.openProposal}
                </Button>
              </div>
            )}

            {waiting ? (
              <p className="text-xs leading-relaxed text-foreground">{b.stageOldHint}</p>
            ) : missingLabels.length > 0 ? (
              <p className="text-xs text-foreground">{(cov.missing as string).replace("{items}", missingLabels.join(", "))}</p>
            ) : (
              <p className="text-xs text-success">{fromBrief ? (cov.allSet as string) : b.allFilled}</p>
            )}
            <ul className="grid gap-1.5">
              {STEP_ORDER.map((step) => {
                const status = coverage[step];
                const isMissing = coverage.missing.includes(step);
                const optional = step === "recommendations" && isMissing;
                const isStack = step === "stack";
                const tab = STEP_TABS[step];
                const askAi = isStack ? b.askStack : dict.workspace.askAiForStep;
                const fillable = isMissing && askable;
                return (
                  <li
                    key={step}
                    aria-busy={running === step || running === "all"}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-background px-2.5 py-1.5 text-xs"
                  >
                    {optional ? <CircleDot className="size-3.5 text-muted-foreground" aria-hidden="true" /> : <StatusIcon status={status} />}
                    <span className="font-medium text-foreground">{stepLabels[step]}</span>
                    <span className="text-muted-foreground">
                      {optional ? dict.wizard.choice.optional : status === "needsAi" ? dict.wizard.notFilled : statusText[status]}
                    </span>
                    {status !== "needsAi" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="ms-auto h-7 px-2 text-[11px]"
                        onClick={() => onOpenStep(step)}
                        aria-label={fmt(dict.workspace.viewStepResult, { step: stepLabels[step] })}
                      >
                        <Eye className="size-3" aria-hidden="true" /> {b.view}
                      </Button>
                    )}
                    {fillable && isStack && <p className="basis-full leading-relaxed text-foreground">{hasModel ? b.stackOpen : b.stackOpenNoAi}</p>}
                    {fillable && (
                      <span className={isStack ? "flex flex-wrap gap-1.5 pb-1" : cn("flex flex-wrap gap-1.5", status === "needsAi" && "ms-auto")}>
                        {tab && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => openEdit(tab, isStack ? STACK_FIELD : undefined)}
                            aria-label={isStack ? undefined : `${s.editBrief}: ${stepLabels[step]}`}
                          >
                            <Pencil className="size-3" aria-hidden="true" /> {isStack ? b.ownStack : s.editBrief}
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => void runAi(step)}
                          disabled={aiDisabled}
                          title={aiBlockedReason}
                          aria-label={`${askAi}: ${stepLabels[step]}`}
                        >
                          <Wand2 className="size-3" aria-hidden="true" /> {askAi}
                        </Button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            {!hasModel && askable && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 text-xs text-foreground">
                <p>
                  <span className="font-medium">{s.noModel}</span> {b.aiOptional}
                </p>
                <Link href={`/${lang}/settings`} className="mt-1 inline-block font-semibold text-[var(--accent-ink)] underline underline-offset-2">
                  {s.addApiKey}
                </Link>
              </div>
            )}

            {askable && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void runAi()}
                disabled={aiDisabled}
                title={aiBlockedReason}
                aria-describedby={running ? "stage-one-ai-status" : undefined}
              >
                {running === "all" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Wand2 className="size-3.5" aria-hidden="true" />}
                {running ? s.aiGapWorking : s.aiGapButton}
              </Button>
            )}

            <div aria-live="polite" className="min-h-0 text-xs text-muted-foreground">
              {running && (
                <p id="stage-one-ai-status" className="flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  {s.aiGapWorking}
                </p>
              )}
            </div>
            {aiError && (
              <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-danger/35 bg-[var(--danger-surface)] px-3 py-2 text-xs text-danger">
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                <span>{aiError}</span>
                <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => void runAi()} disabled={aiDisabled}>
                  <RefreshCw className="size-3" aria-hidden="true" /> {dict.errors.tryAgain}
                </Button>
              </div>
            )}
          </div>
        </section>
      )}

      {editOpen && !refreshing && (
        <StageOneEditBrief
          open={editOpen}
          onOpenChange={setEditOpen}
          lang={lang}
          dict={dict}
          help={help}
          projectId={projectId}
          brief={brief}
          initialTab={editAt.tab}
          initialField={editAt.field}
          onSaved={() => {
            setNotice(s.editBriefSaved);
            // Before the brief is used there is nothing to run again, and after an approval the change has to be applied first.
            setConfirmRerun(hasModel && state === "used" && !analysisReviewed);
            startRefresh(onSaved);
          }}
          onError={setAiError}
        />
      )}

      <Dialog open={confirmRerun} onOpenChange={setConfirmRerun}>
        <DialogContent className="max-w-md" closeLabel={dict.common.close}>
          <DialogHeader>
            <DialogTitle>{s.rerunAsk}</DialogTitle>
            <DialogDescription>{s.editBriefSaved}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRerun(false)}>
              {s.rerunNo}
            </Button>
            <Button
              onClick={() => {
                setConfirmRerun(false);
                void runAi();
              }}
              disabled={!hasModel || running !== null}
              title={!hasModel ? s.noModel : undefined}
            >
              {s.rerunYes}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={proposalOpen} onOpenChange={setProposalOpen}>
        <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto" closeLabel={dict.common.close}>
          <DialogHeader>
            <DialogTitle>{s.proposalTitle}</DialogTitle>
            <DialogDescription>{s.proposalHint}</DialogDescription>
          </DialogHeader>
          {!proposal || proposal.items.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{s.proposalEmpty}</p>
          ) : (
            <div className="mt-2 space-y-4">
              {PROPOSAL_STEPS.map((step) => {
                const items = proposal.items.filter((i) => i.step === step);
                if (items.length === 0) return null;
                const briefStatus = coverage[step];
                const hasBrief = briefStatus === "brief" || briefStatus === "partial";
                return (
                  <fieldset key={step} className="rounded-lg border border-[var(--border-subtle)] p-3">
                    <legend className="px-1 text-xs font-semibold text-foreground">{stepLabels[step]}</legend>
                    {hasBrief && (
                      <div className="mb-2 flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-xs text-muted-foreground">
                        <Check className="size-3.5 text-success" aria-hidden="true" />
                        <span>{s.proposalFromBrief}</span>
                      </div>
                    )}
                    <ul className="space-y-2">
                      {items.map((item) => (
                        <li key={item.id} className="rounded-md border border-[var(--border-subtle)] bg-background p-2.5 text-xs">
                          <label className="flex cursor-pointer items-start gap-2">
                            <input
                              type="checkbox"
                              className="mt-0.5 size-4 accent-primary"
                              checked={selected.has(item.id)}
                              onChange={() => toggleProposal(item.id)}
                            />
                            <span className="min-w-0 flex-1 break-words text-foreground">{proposalText(item, dict)}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                );
              })}
              {proposalError && (
                <p role="alert" className="text-xs text-danger">{proposalError}</p>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => void saveProposal(true)} disabled={savingProposal}>
                  {s.proposalIgnore}
                </Button>
                <Button onClick={() => void saveProposal(false)} disabled={savingProposal || selected.size === 0}>
                  {savingProposal && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {s.proposalSave}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
