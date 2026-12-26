"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleDot,
  Database,
  FileText,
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
import type { AnalysisProposal, ProposalItem } from "@/lib/gap-prompt";
import type { BriefSection } from "@/lib/brief-view";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { aiErrorText, aiReasons } from "@/lib/stage-locked";
import { StageOneEditBrief } from "@/components/studio/stage-one-edit-brief";
import type { EditBriefProject } from "@/lib/brief-edit";
import { cn } from "@/lib/utils";

const STEP_ORDER: AnalysisStepId[] = ["scope", "stack", "security", "data", "recommendations"];
const PROPOSAL_STEPS: ProposalItem["step"][] = ["scope", "stack", "security", "data"];

function StatusIcon({ status }: { status: CoverageStatus }) {
  if (status === "brief") return <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />;
  if (status === "ai") return <Sparkles className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />;
  if (status === "catalog") return <Database className="size-3.5 text-info" aria-hidden="true" />;
  if (status === "partial") return <CircleDot className="size-3.5 text-warning" aria-hidden="true" />;
  return <AlertTriangle className="size-3.5 text-warning" aria-hidden="true" />;
}

function formatProposalValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(formatProposalValue).filter(Boolean).join(", ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${formatProposalValue(v)}`)
      .join(" · ");
  }
  return String(value);
}

export function StageOneBrief({
  lang,
  dict,
  help,
  projectId,
  readOnly,
  hasModel,
  briefView,
  coverage,
  proposal,
  analysisReviewed,
  brief,
  onRefresh,
  onSaved,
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
  briefView: BriefSection[];
  coverage: AnalysisCoverage;
  proposal: AnalysisProposal | null;
  analysisReviewed: boolean;
  brief: EditBriefProject;
  onRefresh: () => void;
  onSaved: () => void;
  openEditSignal?: number;
  openProposalSignal?: number;
  externalBusy?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const s = dict.studio;
  const cov = dict.wizard.coverage as Record<string, unknown>;
  const statusText = (dict.wizard.coverage.status as Record<CoverageStatus, string>);
  const stepLabels = s.stageSteps as Record<string, string>;
  const [running, setRunning] = useState<"all" | AnalysisStepId | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogBusy, setCatalogBusy] = useState<"recommendations" | "stack" | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  /** Until the saved brief has arrived the dialog would start from the old one, and saving that would undo the last edit. */
  const [refreshing, startRefresh] = useTransition();
  const [proposalOpen, setProposalOpen] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<{ id: string; ids: Set<string> } | null>(null);
  const [savingProposal, setSavingProposal] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [confirmRerun, setConfirmRerun] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [seenEditSignal, setSeenEditSignal] = useState(openEditSignal ?? 0);
  const [seenProposalSignal, setSeenProposalSignal] = useState(openProposalSignal ?? 0);

  if ((openProposalSignal ?? 0) !== seenProposalSignal) {
    setSeenProposalSignal(openProposalSignal ?? 0);
    if (openProposalSignal) setProposalOpen(true);
  }

  const selected =
    selectedDraft && proposal && selectedDraft.id === proposal.id
      ? selectedDraft.ids
      : new Set(proposal?.items.filter((i) => i.kind === "fill").map((i) => i.id) ?? []);

  if ((openEditSignal ?? 0) !== seenEditSignal) {
    setSeenEditSignal(openEditSignal ?? 0);
    if (openEditSignal) {
      setSavedNotice(false);
      setEditOpen(true);
    }
  }

  async function runAi(step?: AnalysisStepId) {
    if (running || externalBusy || readOnly || !hasModel) return;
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

  async function runCatalog(kind: "recommendations" | "stack") {
    if (catalogBusy || readOnly) return;
    setCatalogBusy(kind);
    setCatalogError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/analysis/catalog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const data = (await res.json().catch(() => null)) as { code?: string } | null;
      if (!res.ok) {
        setCatalogError(data?.code === "RATE_LIMITED" ? dict.studio.rateLimited : s.requestFailed);
        return;
      }
      onRefresh();
    } catch {
      setCatalogError(dict.studio.networkError);
    } finally {
      setCatalogBusy(null);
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

  const missingLabels = coverage.missing.map((id) => stepLabels[id]).filter(Boolean);
  const aiDisabled = readOnly || running !== null || externalBusy || !hasModel;
  const aiBlockedReason = readOnly ? dict.workspace.stageReadOnly : !hasModel ? s.noModel : undefined;

  return (
    <section
      aria-label={s.briefCardTitle}
      aria-busy={running !== null}
      className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card"
    >
      <div className="fuse-card-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <span className="flex items-center gap-2">
          <FileText className="size-4 text-[var(--accent-mid)]" aria-hidden="true" />
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{s.briefCardTitle}</h3>
          <Badge variant={analysisReviewed ? "success" : "warning"}>
            {analysisReviewed ? s.reviewed : s.notReviewed}
          </Badge>
        </span>
        <Button
          size="sm"
          variant="outline"
          className="h-7 border-[var(--border-strong)]"
          onClick={() => {
            setSavedNotice(false);
            setEditOpen(true);
          }}
          disabled={readOnly}
          aria-busy={editOpen && refreshing}
          title={readOnly ? dict.workspace.stageReadOnly : undefined}
        >
          {editOpen && refreshing ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}{" "}
          {s.editBrief}
        </Button>
      </div>

      <div className="space-y-3 p-4">
        {savedNotice && (
          <p role="status" className="rounded-lg border border-success/35 bg-[var(--success-surface)] px-3 py-2 text-xs text-success">
            {s.editBriefSaved}
          </p>
        )}

        {proposal && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent-ring)] bg-[var(--accent-soft)] px-3 py-2 text-xs">
            <span className="font-medium text-[var(--accent-ink)]">{s.pendingProposal}</span>
            <Button size="sm" className="h-7" onClick={() => setProposalOpen(true)}>
              {s.openProposal}
            </Button>
          </div>
        )}

        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          {briefView.map((section) => (
            <div key={section.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{section.title}</dt>
              <dd className="mt-2 space-y-1.5">
                {section.rows.map((row) => (
                  <div key={row.key} className="grid gap-0.5">
                    <span className="text-[11px] text-muted-foreground">{row.label}</span>
                    <span className="whitespace-pre-line break-words text-foreground">{row.value}</span>
                  </div>
                ))}
              </dd>
            </div>
          ))}
        </dl>

        <div className="rounded-lg border border-[var(--border-subtle)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-foreground">{cov.title as string}</h4>
            {missingLabels.length > 0 ? (
              <span className="text-[11px] text-muted-foreground">
                {(cov.missing as string).replace("{items}", missingLabels.join(", "))}
              </span>
            ) : (
              <span className="text-[11px] text-success">{cov.allSet as string}</span>
            )}
          </div>
          <ul className="mt-2 grid gap-1.5">
            {STEP_ORDER.map((step) => {
              const status = coverage[step];
              const isMissing = coverage.missing.includes(step);
              return (
                <li
                  key={step}
                  aria-busy={running === step || running === "all"}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-background px-2.5 py-1.5 text-xs"
                >
                  <StatusIcon status={status} />
                  <span className="font-medium text-foreground">{stepLabels[step]}</span>
                  <span className="text-muted-foreground">{statusText[status]}</span>
                  {isMissing && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="ms-auto h-6 px-2 text-[11px]"
                      onClick={() => void runAi(step)}
                      disabled={aiDisabled}
                      title={aiBlockedReason}
                      aria-label={`${dict.workspace.askAiForStep}: ${stepLabels[step]}`}
                    >
                      <Wand2 className="size-3" aria-hidden="true" /> {dict.workspace.askAiForStep}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {!hasModel && (
          <div className="rounded-lg border border-warning/40 bg-[var(--warning-surface)] px-3 py-2 text-xs text-foreground">
            <p className="font-medium">{s.noModel}</p>
            <Link href={`/${lang}/settings`} className="mt-1 inline-block font-semibold text-[var(--accent-ink)] underline underline-offset-2">
              {s.addApiKey}
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => void runAi()}
            disabled={aiDisabled}
            title={aiBlockedReason}
            aria-describedby={running ? "stage-one-ai-status" : undefined}
          >
            {running === "all" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Wand2 className="size-3.5" aria-hidden="true" />}
            {running ? s.aiGapWorking : s.aiGapButton}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={cn("border-[var(--border-strong)]", !hasModel && "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-[var(--accent-ink)]")}
            onClick={() => void runCatalog("recommendations")}
            disabled={readOnly || catalogBusy !== null}
            title={readOnly ? dict.workspace.stageReadOnly : undefined}
          >
            {catalogBusy === "recommendations" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Database className="size-3.5" aria-hidden="true" />}
            {s.catalogReco}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={cn("border-[var(--border-strong)]", !hasModel && "border-[var(--accent-mid)] bg-[var(--accent-soft)] text-[var(--accent-ink)]")}
            onClick={() => void runCatalog("stack")}
            disabled={readOnly || catalogBusy !== null}
            title={readOnly ? dict.workspace.stageReadOnly : undefined}
          >
            {catalogBusy === "stack" ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Database className="size-3.5" aria-hidden="true" />}
            {s.catalogStack}
          </Button>
        </div>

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
        {catalogError && (
          <p role="alert" className="rounded-lg border border-danger/35 bg-[var(--danger-surface)] px-3 py-2 text-xs text-danger">
            {catalogError}
          </p>
        )}
      </div>

      {editOpen && !refreshing && (
        <StageOneEditBrief
          open={editOpen}
          onOpenChange={setEditOpen}
          lang={lang}
          dict={dict}
          help={help}
          projectId={projectId}
          brief={brief}
          onSaved={() => {
            setSavedNotice(true);
            setConfirmRerun(true);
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
                            <span className="min-w-0 flex-1">
                              {item.kind === "conflict" && (
                                <Badge variant="warning" className="mb-1.5">{s.proposalDifferent}</Badge>
                              )}
                              <span className="block whitespace-pre-line break-words text-foreground">
                                {formatProposalValue(item.value)}
                              </span>
                              {item.kind === "conflict" && item.previous !== undefined && (
                                <span className="mt-2 grid gap-1 sm:grid-cols-2">
                                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2">
                                    <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      {s.fromChoices}
                                    </span>
                                    <span className="mt-0.5 block break-words">{formatProposalValue(item.previous)}</span>
                                  </span>
                                  <span className="rounded border border-[var(--accent-ring)] bg-[var(--accent-soft)] p-2">
                                    <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                                      {s.proposalTitle}
                                    </span>
                                    <span className="mt-0.5 block break-words">{formatProposalValue(item.value)}</span>
                                  </span>
                                </span>
                              )}
                            </span>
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
                <Button onClick={() => void saveProposal(false)} disabled={savingProposal}>
                  {savingProposal && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {s.proposalSave}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
