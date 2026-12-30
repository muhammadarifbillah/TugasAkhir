"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Database,
  Loader2,
  Pencil,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { csrfFetch } from "@/lib/csrf-client";
import type { BriefAdditions } from "@/lib/analysis-seed";
import type { AnalysisCoverage, AnalysisStepId, CoverageStatus } from "@/lib/analysis-coverage";
import type { WaitingBrief } from "@/lib/stage-one";
import type { AnalysisProposal } from "@/lib/stage-one-check";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { type ApiError, aiErrorText, stageOneReasons } from "@/lib/stage-locked";
import { contentSwapped, useMultiClickGuard } from "@/components/new-project/multi-click-guard";
import { BriefSheet, STACK_FIELD, briefSays, type BriefSheetState } from "@/components/studio/brief-sheet";
import { StageOneApproval } from "@/components/studio/stage-one-approval";
import { StageOneEditBrief } from "@/components/studio/stage-one-edit-brief";
import { FINDINGS_ID, FINDINGS_NOTICE_ID, PROPOSAL_STEPS, StageOneFindings } from "@/components/studio/stage-one-findings";
import { StageSection } from "@/components/studio/stage-section";
import type { StepResultContent } from "@/components/studio/step-results";
import type { RecommendationRow } from "@/components/studio/studio-views";
import type { StageOneCheck } from "@/components/studio/use-stage-one-check";
import type { EditBriefProject } from "@/lib/brief-edit";
import { briefFindings, type BriefTab } from "@/lib/brief-findings";
import { fmt } from "@/lib/format";
import { safeParse } from "@/lib/safe-parse";
import { parseSecurity } from "@/lib/security-controls";
import { cn } from "@/lib/utils";
import { controlName } from "@/lib/wizard-detail";
import { isSeriousFinding } from "@/lib/recommendation-meta";

/** Where the brief fills a part. */
const STEP_TABS: Record<Exclude<AnalysisStepId, "recommendations">, BriefTab> = { scope: "details", stack: "needs", security: "security", data: "security" };
const CONTENT_ID = "stage-one-content";
const NOTICE_ID = "stage-one-notice";
const ROW_GRID = "grid gap-x-4 gap-y-1 @xl:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1.4fr)_8.5rem]";
const rowId = (step: string) => `stage-one-row-${step}`;

/** Where in Edit brief to start; `field` is a selector on that tab. */
export interface EditPlace {
  tab?: BriefTab;
  field?: string;
}

/** The part of the page a request was made from: it tells how that went, and has focus when the button is gone. */
type Part = "sheet" | "findings";

/** One request about Stage 1. */
interface Job {
  part: Part;
  path: string;
  method: "POST" | "DELETE";
  body?: object;
  /** Of the suggested changes that `accept` and `ignore` are about. */
  proposalId?: string;
  accept?: string[];
  /** Grows with every click until the request goes out. */
  ignore?: string[];
  /** What to tell once it is done; ignored suggestions and removed additions are only counted. */
  done?: (data: Record<string, unknown>) => string;
}

const additionKey = (kind: keyof BriefAdditions, text: string) => `${kind} ${text}`;

function StatusIcon({ status }: { status: CoverageStatus }) {
  if (status === "brief") return <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />;
  if (status === "ai") return <Sparkles className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />;
  if (status === "catalog") return <Database className="size-3.5 text-info" aria-hidden="true" />;
  if (status === "partial") return <CircleDot className="size-3.5 text-warning" aria-hidden="true" />;
  return <AlertTriangle className="size-3.5 text-warning" aria-hidden="true" />;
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
  canFill = false,
  coverage,
  proposal,
  additions,
  recommendations,
  recommendationError,
  checkedAt,
  fingerprint,
  check,
  analysisReviewed,
  brief,
  nextStage,
  stepContent,
  settings,
  onRefresh,
  onSaved,
  onOpenStep,
  onToggleRecommendation,
  onComplete,
  openEditSignal,
  approveSignal,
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
  /** The used brief can fill parts that are still empty. */
  canFill?: boolean;
  coverage: AnalysisCoverage;
  proposal: AnalysisProposal | null;
  additions: BriefAdditions;
  recommendations: RecommendationRow[];
  /** Why a tick at an extra suggestion was not saved. */
  recommendationError: string | null;
  /** When the AI last checked the whole brief as it is now. */
  checkedAt: string | null;
  /** Names the Stage 1 content on this page (stageOneFingerprint); only that can be approved from it. */
  fingerprint: string;
  check: StageOneCheck;
  analysisReviewed: boolean;
  brief: EditBriefProject;
  /** Name of the stage after this one. */
  nextStage: string;
  stepContent: (step: string) => StepResultContent;
  /** Settings of the project that go with the brief. */
  settings?: ReactNode;
  onRefresh: () => void;
  onSaved: () => void;
  /** Shows the result of a sub-step. */
  onOpenStep: (step: AnalysisStepId) => void;
  onToggleRecommendation: (rec: RecommendationRow) => void;
  onComplete: () => void;
  /** Each new object opens Edit brief, at that place. */
  openEditSignal?: EditPlace;
  /** Each new object opens the approval. */
  approveSignal?: object;
  onBusyChange?: (busy: boolean) => void;
}) {
  const s = dict.studio;
  const b = s.briefSheet;
  const f = s.findings;
  const cov = dict.wizard.coverage as Record<string, unknown>;
  const statusText = (dict.wizard.coverage.status as Record<CoverageStatus, string>);
  const stepLabels = s.stageSteps as Record<string, string>;
  const [editOpen, setEditOpen] = useState(false);
  const [editAt, setEditAt] = useState<EditPlace & { part: Part }>({ part: "sheet" });
  /** Until the saved brief has arrived the dialog would start from the old one, and saving that would undo the last edit. */
  const [refreshing, startRefresh] = useTransition();
  const [sending, setSending] = useState<Part | null>(null);
  const [notice, setNotice] = useState<{ part: Part; text: string; saved?: boolean; quiet?: boolean } | null>(null);
  const [error, setError] = useState<{ part: Part; text: string } | null>(null);
  const jobs = useRef<Job[]>([]);
  const working = useRef(false);
  /** What was ignored or removed, until the page itself no longer has it. */
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const wasRefreshing = useRef(false);
  /** Null after a request of the approval dialog, which gives focus back itself. */
  const lastPart = useRef<Part | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [tickedDraft, setTickedDraft] = useState<ReadonlySet<string>>(new Set());
  const [seenEditSignal, setSeenEditSignal] = useState(openEditSignal);
  const [seenApproveSignal, setSeenApproveSignal] = useState(approveSignal);
  /** A check stands only until the brief changes; that there was one is known as long as the page is open. */
  const [wasChecked, setWasChecked] = useState(checkedAt !== null);
  /** What the last change was made to, for saying why the check no longer stands. */
  const [changed, setChanged] = useState<"brief" | "additions">("brief");

  // Here and not in the dialog: the second click of the one that closes it falls on this page.
  useMultiClickGuard();
  useEffect(contentSwapped, [editOpen]);

  if (checkedAt !== null && !wasChecked) setWasChecked(true);
  if (gone.size > 0 && !sending && !refreshing) setGone(new Set());
  if (approveOpen && analysisReviewed) setApproveOpen(false);
  if (approveSignal !== seenApproveSignal) {
    setSeenApproveSignal(approveSignal);
    if (approveSignal) setApproveOpen(true);
  }
  if (openEditSignal !== seenEditSignal) {
    setSeenEditSignal(openEditSignal);
    if (openEditSignal) openEdit(openEditSignal.tab, openEditSignal.field);
  }

  const items = (proposal?.items ?? []).filter((item) => !gone.has(item.id));
  const shownAdditions: BriefAdditions = {
    requirements: additions.requirements.filter((text) => !gone.has(additionKey("requirements", text))),
    data: additions.data.filter((text) => !gone.has(additionKey("data", text))),
  };
  // What is decided leaves the list, also when another tab decided it.
  const ticked = new Set(items.filter((item) => tickedDraft.has(item.id)).map((item) => item.id));

  const pending = sending !== null || refreshing;
  useEffect(() => {
    if (!pending) return;
    onBusyChange?.(true);
    return () => onBusyChange?.(false);
  }, [pending, onBusyChange]);
  // Leaving the page would lose what still waits to be sent.
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  // The button that was pressed can be gone once the page shows the result.
  useEffect(() => {
    if (wasRefreshing.current && !refreshing && lastPart.current && document.activeElement === document.body) {
      const start = lastPart.current === "findings" ? FINDINGS_ID : CONTENT_ID;
      (document.getElementById(start) ?? document.getElementById("use-brief"))?.focus();
    }
    wasRefreshing.current = refreshing;
  }, [refreshing]);
  // What the notice tells about is on screen only once the page has the result.
  const announced = refreshing ? null : notice;
  const announcedText = announced && (announced.saved && waiting?.approved ? `${announced.text} ${f.savedWaiting}` : announced.text);
  // The button that led to it can be far down the page.
  useEffect(() => {
    if (announced && !announced.quiet) document.getElementById(announced.part === "findings" ? FINDINGS_NOTICE_ID : NOTICE_ID)?.scrollIntoView({ block: "nearest" });
  }, [announced]);

  function openEdit(tab?: BriefTab, field?: string, part: Part = "sheet") {
    setNotice(null);
    setError(null);
    setEditAt({ tab, field, part });
    setEditOpen(true);
  }

  /** Sends the requests about Stage 1 one after the other, and tells how they went where they were made. */
  async function send(job: Job) {
    if (readOnly) return;
    const last = jobs.current.at(-1);
    if (job.ignore && last?.ignore && last.proposalId === job.proposalId) last.ignore.push(...job.ignore);
    else jobs.current.push(job);
    if (working.current) return;
    working.current = true;
    setNotice(null);
    setError(null);
    check.clear();
    let { part } = job;
    let changedPage = false;
    const said: string[] = [];
    let ignored = 0;
    let removed = 0;
    for (let next = jobs.current.shift(); next; next = jobs.current.shift()) {
      ({ part } = next);
      lastPart.current = part;
      setSending(part);
      const body = next.proposalId ? { proposalId: next.proposalId, accept: next.accept, ignore: next.ignore } : next.body;
      try {
        const res = await csrfFetch(`/api/projects/${projectId}/analysis/${next.path}`, {
          method: next.method,
          ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
        });
        const data = (await res.json().catch(() => null)) as (ApiError & Record<string, unknown>) | null;
        if (!res.ok) setError({ part, text: aiErrorText(data ?? {}, stageOneReasons(dict), s.requestFailed) });
        else if (next.done) said.push(next.done(data ?? {}));
        else if (next.ignore) ignored += next.ignore.length;
        else removed++;
        // After a 409 or 404 the project is no longer what this page shows.
        changedPage ||= res.ok || res.status === 409 || res.status === 404;
      } catch {
        // No refresh: without a connection Next turns it into a page load, which ends at an error page of the browser.
        setError({ part, text: s.networkError });
      }
    }
    working.current = false;
    setSending(null);
    if (removed > 0) {
      setChanged("additions");
      said.push(removed > 1 ? fmt(f.removedCount, { n: removed }) : f.removed);
    }
    // Focus is at the next suggestion: the page stays there.
    const quiet = said.length === 0;
    if (ignored > 0) said.push(ignored > 1 ? fmt(f.ignoredCount, { n: ignored }) : f.ignored);
    if (said.length > 0) setNotice({ part, text: said.join(" "), quiet });
    if (changedPage) startRefresh(onRefresh);
  }

  /** For what builds on the page as it is: not while something else is still to appear on it. */
  function sendNow(job: Job) {
    if (!working.current && !refreshing) void send(job);
  }

  const accept = (ids: string[]) =>
    sendNow({
      part: "findings", path: "proposal", method: "POST", proposalId: proposal?.id, accept: ids,
      done: (data) => {
        const [accepted, skipped, released] = ["accepted", "skipped", "releasedRisks"].map((key) => (data[key] as string[] | undefined) ?? []);
        return [
          accepted.length > 0 && fmt(f.applied, { n: accepted.length }),
          skipped.length > 0 && fmt(f.skipped, { n: skipped.length }),
          released.length > 0 && fmt(f.released, { names: released.map((control) => controlName(dict, control)).join(", ") }),
        ].filter(Boolean).join(" ");
      },
    });

  /** These two never wait for the page: what they are about leaves it at once, and comes back if that fails. */
  function ignore(ids: string[]) {
    setGone((prev) => new Set([...prev, ...ids]));
    void send({ part: "findings", path: "proposal", method: "POST", proposalId: proposal?.id, ignore: ids });
  }
  function remove(kind: keyof BriefAdditions, text: string) {
    setGone((prev) => new Set([...prev, additionKey(kind, text)]));
    void send({ part: "findings", path: "additions", method: "DELETE", body: { kind, text } });
  }

  const state: BriefSheetState = !used ? "unused" : !waiting ? "used" : waiting.approved ? "changed" : "waiting";
  // Applying a waiting brief takes its old stack away; only one accepted from the AI stays.
  const stackChosen = coverage.stack === "ai" || (!waiting && coverage.stack === "brief");
  const findings = used ? briefFindings(brief, dict).filter(({ id }) => id !== "stack" || !stackChosen) : [];
  // Recommendations are extra on a brief: none is a valid result.
  const missingLabels = coverage.missing.filter((id) => id !== "recommendations").map((id) => stepLabels[id]);
  const serious = recommendations.filter(isSeriousFinding);
  const open = (rec: RecommendationRow) => !rec.isApplied;
  const says = briefSays(brief, dict);
  const about = new Set(findings.map(({ id, tab }) => (id === "stack" ? "stack" : tab === "security" ? "security" : "scope")));
  /** The parts to look at before approving. */
  const toSee = PROPOSAL_STEPS.filter((step) => waiting || coverage[step] === "needsAi" || coverage[step] === "partial" || about.has(step as "scope"));

  function showRow(step: string) {
    const row = document.getElementById(rowId(step));
    row?.closest("details")?.setAttribute("open", "");
    row?.focus();
    row?.scrollIntoView({ block: "center" });
  }
  const { running } = check;
  const aiDisabled = readOnly || running !== null || sending !== null || !hasModel;
  const aiBlockedReason = readOnly ? dict.workspace.stageReadOnly : !hasModel ? s.noModel : undefined;
  // While a change waits the gaps are old ones, which the new brief may have filled: applying it comes first.
  const askable = !readOnly && !waiting;
  const fromBrief = (["scope", "stack", "security", "data"] as const).every((step) => coverage[step] === "brief");

  return (
    <>
      <BriefSheet
        dict={dict}
        brief={brief}
        state={state}
        canFill={canFill}
        notice={
          // Always mounted, so that the result is announced.
          <div
            id={NOTICE_ID}
            role="status"
            className={announced?.part === "sheet" ? "flex items-start gap-2 border-b border-success/35 bg-[var(--success-surface)] px-4 py-2.5 text-xs leading-relaxed text-success" : "sr-only"}
          >
            {announced?.part === "sheet" && (
              <>
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {announcedText}
              </>
            )}
          </div>
        }
        changes={waiting?.changes ?? null}
        stackChosen={stackChosen}
        busy={sending === "sheet" || (refreshing && !editOpen)}
        editing={editOpen && pending}
        error={error?.part === "sheet" ? error.text : null}
        readOnly={readOnly}
        extra={settings}
        onUse={() => sendNow({ part: "sheet", path: "brief", method: "POST", done: () => (waiting ? b.appliedNotice : b.usedNotice) })}
        onEdit={openEdit}
      />

      {used && (
        <>
          <StageSection
            id={CONTENT_ID}
            number={2}
            title={s.parts.checkTitle}
            purpose={s.parts.check}
            bodyClassName=""
            badge={!waiting && <Badge variant={analysisReviewed ? "success" : "warning"}>{analysisReviewed ? s.reviewed : s.notReviewed}</Badge>}
          >
            <div className="@container space-y-3 p-4">
              <h4 className="text-sm font-semibold text-foreground">{!waiting ? b.stageTitle : waiting.approved ? b.stageTitleApproved : b.stageTitleOld}</h4>
              {waiting ? (
                <p className="text-xs leading-relaxed text-foreground">{b.stageOldHint}</p>
              ) : missingLabels.length > 0 ? (
                <p className="text-xs text-foreground">{(cov.missing as string).replace("{items}", missingLabels.join(", "))}</p>
              ) : (
                <p className="text-xs text-success">{fromBrief ? (cov.allSet as string) : b.allFilled}</p>
              )}
              <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                {/* The arrow of the rows takes the room at the end. */}
                <div aria-hidden="true" className={cn(ROW_GRID, "hidden border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] py-2 pe-10 ps-3 text-[11px] font-semibold text-muted-foreground @xl:grid")}>
                  <span>{s.parts.part}</span>
                  <span>{s.parts.fromBrief}</span>
                  <span>{s.parts.checked}</span>
                  <span>{s.parts.status}</span>
                </div>
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {PROPOSAL_STEPS.map((step) => {
                    const status = coverage[step];
                    const isStack = step === "stack";
                    const askAi = isStack ? b.askStack : dict.workspace.askAiForStep;
                    const fillable = coverage.missing.includes(step) && askable;
                    const content = stepContent(step);
                    const state = status === "needsAi" ? "empty" : toSee.includes(step) ? "look" : "fits";
                    return (
                      <li key={step} aria-busy={running === step || running === "all"} className="bg-background">
                        <details data-row={step} data-state={state} open={fillable || undefined} className="group/row">
                          <summary
                            id={rowId(step)}
                            className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 text-xs hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
                          >
                            <span className={cn(ROW_GRID, "min-w-0 flex-1")}>
                              <span className="font-semibold text-foreground">{stepLabels[step]}</span>
                              <span className="min-w-0 text-foreground wrap-anywhere">
                                <span className="text-muted-foreground @xl:sr-only">{s.parts.fromBrief}: </span>
                                {says[step]}
                              </span>
                              <span className="line-clamp-2 min-w-0 text-foreground wrap-anywhere">
                                <span className="text-muted-foreground @xl:sr-only">{s.parts.checked}: </span>
                                {content.summary ?? dict.wizard.notFilled}
                              </span>
                              <span className="grid content-start gap-0.5">
                                <span className="flex items-center gap-1.5 font-medium text-foreground">
                                  {state === "fits" ? <StatusIcon status={status} /> : <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden="true" />}
                                  {s.parts[state]}
                                </span>
                                {status !== "needsAi" && <span className="text-[11px] text-muted-foreground">{statusText[status]}</span>}
                              </span>
                            </span>
                            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/row:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                          </summary>
                          <div className="grid gap-3 border-t border-[var(--border-subtle)] p-3">
                            {fillable && isStack && <p className="text-xs leading-relaxed text-foreground">{hasModel ? b.stackOpen : b.stackOpenNoAi}</p>}
                            {fillable && (
                              <span className="flex flex-wrap gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px]"
                                  onClick={() => openEdit(STEP_TABS[step], isStack ? STACK_FIELD : undefined)}
                                  aria-label={isStack ? undefined : `${s.editBrief}: ${stepLabels[step]}`}
                                >
                                  <Pencil className="size-3" aria-hidden="true" /> {isStack ? b.ownStack : s.editBrief}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-[11px]"
                                  onClick={() => {
                                    // The panel below tells how it goes.
                                    document.getElementById(FINDINGS_ID)?.focus();
                                    void check.run(step);
                                  }}
                                  disabled={aiDisabled}
                                  title={aiBlockedReason}
                                  aria-label={`${askAi}: ${stepLabels[step]}`}
                                >
                                  {running === step ? <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Wand2 className="size-3" aria-hidden="true" />} {askAi}
                                </Button>
                              </span>
                            )}
                            {(status !== "needsAi" || !fillable) && <div className="min-w-0 wrap-anywhere">{content.visual}</div>}
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

          <StageOneFindings
            lang={lang}
            dict={dict}
            findings={findings}
            items={items}
            recommendations={recommendations}
            additions={shownAdditions}
            checkedAt={checkedAt}
            outdated={wasChecked && checkedAt === null ? changed : null}
            check={check}
            hasModel={hasModel}
            busy={pending}
            readOnly={readOnly}
            approved={analysisReviewed}
            waiting={waiting}
            blocked={missingLabels.length > 0}
            notice={announced?.part === "findings" ? announcedText : null}
            error={error?.part === "findings" ? error.text : null}
            extraError={recommendationError}
            ticked={ticked}
            onTick={setTickedDraft}
            onAccept={accept}
            onIgnore={ignore}
            onFix={(tab, field) => openEdit(tab, field, "findings")}
            onToggleExtra={onToggleRecommendation}
            onRemove={remove}
          />
          </StageSection>

          {!readOnly && (
            <StageOneApproval
              dict={dict}
              projectId={projectId}
              nextStage={nextStage}
              approved={analysisReviewed}
              missing={missingLabels}
              waiting={waiting !== null}
              toSee={toSee.length}
              onShowRow={() => showRow(toSee[0])}
              rest={{ findings: findings.length, serious: serious.filter(open).length, changes: items.length - ticked.size, ticked: ticked.size, extra: recommendations.filter(open).length - serious.filter(open).length }}
              fingerprint={fingerprint}
              coverage={coverage}
              stepContent={stepContent}
              switchedOff={(safeParse(() => parseSecurity(brief.security))?.off ?? []).map((control) => controlName(dict, control))}
              pending={pending}
              open={approveOpen}
              onOpenChange={setApproveOpen}
              onRefresh={() => {
                lastPart.current = null;
                // It tells about something from before the approval, such as that it is still needed.
                setNotice(null);
                startRefresh(onRefresh);
              }}
              onShowFindings={() => onOpenStep("recommendations")}
              onOpenBrief={() => document.getElementById("use-brief")?.focus()}
              onComplete={onComplete}
            />
          )}
        </>
      )}

      {/* Not before a request on its way is done: the page it brings would replace what was typed. */}
      {editOpen && !pending && (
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
            lastPart.current = editAt.part;
            setChanged("brief");
            // From the sheet's own button the notice appears right under it: the page stays there.
            setNotice({ part: editAt.part, text: s.editBriefSaved, saved: true, quiet: editAt.part === "sheet" && !editAt.tab });
            check.clear();
            startRefresh(onSaved);
          }}
        />
      )}
    </>
  );
}
