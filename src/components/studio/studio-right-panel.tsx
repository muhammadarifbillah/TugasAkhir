"use client";

import type { ComponentProps } from "react";
import { m } from "motion/react";
import { ArrowRight, CheckCircle2, Clock, Loader2, ShieldCheck, ShieldQuestion, X } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Progress } from "@/components/ui/progress";
import { BadgePanel } from "@/components/studio/badge-panel";
import { SecurityScanPanel, type ScanFinding } from "@/components/studio/security-scan-panel";
import { TraceabilityPanel } from "@/components/studio/traceability-panel";
import { RecommendationList, levelLabel, type RecommendationEdit, type RecommendationRow } from "@/components/studio/studio-views";
import { tabKeyNav } from "@/components/studio/tab-key-nav";
import { panelTabsFor, type PanelTab } from "@/lib/panel-tabs";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { scoreBadgeVariant, scoreBgClass, type ScoreInfo } from "@/lib/project-stats";
import { stageBlockedText } from "@/lib/stage-locked";
import { cn } from "@/lib/utils";

export type { PanelTab };
export function panelTabLabel(tab: PanelTab, dict: Dictionary): string {
  const w = dict.workspace;
  return {
    score: w.tabScore,
    findings: w.tabFindings,
    recommendations: w.tabRecsShort,
    compliance: w.tabCompliance,
    traceability: w.tabTraceability,
  }[tab];
}

export interface StudioRightPanelProps {
  dict: Dictionary;
  lang: string;
  projectId: string;
  projectStageId: string;
  stage: { code: string; nistGroups: string[]; nistTasks: string[]; isoControls: string[] };
  secureParams: string[];
  scoreInfo: ScoreInfo;
  recommendations: RecommendationRow[];
  /** A brief-based Stage 1 lists them in its findings panel, so they have no tab here. */
  recommendationsInFindings?: boolean;
  findingsCount?: number;
  hasCode: boolean;
  isCodeStage: boolean;
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  error: string | null;
  onDismissError: () => void;
  onToggleApplied: (rec: RecommendationRow) => void;
  onApplyRecommendation: (rec: RecommendationRow) => Promise<boolean>;
  onAutoFix: (rec: RecommendationRow) => void;
  onEditRecommendation: (rec: RecommendationRow, patch: RecommendationEdit) => void;
  onFixAll: () => void;
  fixingAll: boolean;
  /** {done,total} while "fix all" runs, null otherwise. */
  fixProgress: { done: number; total: number } | null;
  onOpenFile: (file: string, line?: number | null) => void;
  onFixFinding: (finding: ScanFinding) => void;
  onFixAllWithAi: (findings: ScanFinding[]) => void;
  onScanComplete: () => void;
  onFindingsCountChange?: (count: number) => void;
  onClose: () => void;
  /** Set on a completed stage: write actions (scan, fix, apply) give way to this note. */
  readOnlyNote: string | null;
  /** Opens the reopen dialog when a nested call still gets STAGE_LOCKED. */
  onStageLocked: () => void;
  /** Level, open monsters and earned badges, all read from the project's real data. */
  game?: Omit<ComponentProps<typeof BadgePanel>, "dict">;
}

export function StudioRightPanel(props: StudioRightPanelProps) {
  const { dict, tab, onTabChange } = props;
  const w = dict.workspace;
  const tabs = panelTabsFor(props.stage.code, props.recommendationsInFindings);
  const unappliedRecs = props.recommendations.filter((r) => !r.isApplied).length;

  return (
    <>
      <div className="flex items-center gap-2 border-b px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] border-[var(--border-subtle)] bg-card text-foreground">
        <ShieldCheck className="size-4 text-[var(--accent-mid)]" aria-hidden="true" />
        <span className="flex-1">{dict.studio.securityPanel}</span>
        <Button
          size="icon"
          variant="ghost"
          className="hidden size-7 md:inline-flex"
          onClick={props.onClose}
          aria-label={w.closePanel}
          title={w.closePanel}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="relative shrink-0 border-b border-[var(--border-subtle)] bg-[var(--surface-inset)]">
        <div
          role="tablist"
          aria-label={w.panelTabs}
          className="flex gap-0.5 overflow-x-auto px-1.5 pr-7 scrollbar-none"
          onKeyDown={(e) => tabKeyNav(e, tabs, tab, onTabChange)}
        >
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`panel-tab-${t}`}
              aria-selected={tab === t}
              aria-controls={`panel-section-${t}`}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => onTabChange(t)}
              title={t === "recommendations" ? dict.studio.recommendations : panelTabLabel(t, dict)}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-1 px-1.5 py-2 text-[11px] font-medium transition-colors",
                tab === t ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab === t && (
                <m.span
                  layoutId="panel-tab-indicator"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  aria-hidden="true"
                />
              )}
              <span>{panelTabLabel(t, dict)}</span>
              {t === "findings" && (props.findingsCount ?? 0) > 0 && (
                <span className="rounded-full bg-[var(--danger-surface)] px-1.5 py-0.2 text-[11px] font-semibold tabular-nums text-danger">
                  {props.findingsCount}
                </span>
              )}
              {t === "recommendations" && unappliedRecs > 0 && (
                <span className="rounded-full bg-secondary px-1.5 py-0.2 text-[11px] font-semibold tabular-nums text-foreground">
                  {unappliedRecs}
                </span>
              )}
            </button>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l to-transparent from-[var(--surface-inset)]"
        />
      </div>
      <div
        role="tabpanel"
        id={`panel-section-${tab}`}
        aria-labelledby={`panel-tab-${tab}`}
        tabIndex={0}
        className="relative min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto p-4 focus-visible:outline-none"
      >
        {tab === "score" && <ScoreSection {...props} />}
        {tab === "findings" && <FindingsSection {...props} />}
        {tab === "recommendations" && <RecommendationsSection {...props} />}
        {tab === "compliance" && <ComplianceSection {...props} />}
        {tab === "traceability" && (
          <TraceabilityPanel
            projectId={props.projectId}
            projectStageId={props.projectStageId}
            dict={props.dict}
            lang={props.lang}
            labels={{
              title: dict.studio.traceTitle,
              empty: dict.studio.traceEmpty,
              verified: dict.studio.traceVerified,
              scan: dict.studio.traceScan,
              stale: dict.studio.traceStale,
              findings: dict.studio.traceFindings,
              rescan: dict.studio.traceRescan,
              fixRequirement: dict.studio.fixRequirement,
              status: {
                Implemented: dict.admin.reqImplemented,
                Partial: dict.studio.overview.partial,
                Gap: dict.admin.reqGap,
                Issue: dict.admin.reqIssue,
              },
            }}
            onOpenFile={(f) => props.onOpenFile(f)}
            readOnly={props.readOnlyNote != null}
            onStageLocked={props.onStageLocked}
          />
        )}
      </div>
    </>
  );
}

function ScoreSection(props: StudioRightPanelProps) {
  const { dict, lang, scoreInfo, stage, recommendations, onTabChange } = props;
  const w = dict.workspace;
  const { score } = scoreInfo;
  const stageLabel =
    (dict.stages as Record<string, { name?: string }>)[stage.code]?.name ?? stage.code;
  const showProjectScoreNote =
    score != null && stage.code !== "testing" && stage.code !== "development";
  const appliedCount = recommendations.filter((r) => r.isApplied).length;
  const unappliedRecs = recommendations.length - appliedCount;
  const quickTabs = panelTabsFor(stage.code, props.recommendationsInFindings).filter((t) => t !== "score");
  const trust =
    score == null
      ? null
      : scoreInfo.stale
        ? { variant: "warning" as const, icon: Clock, label: w.trustStale, hint: w.trustStaleHint }
        : scoreInfo.source === "scanner"
          ? { variant: "success" as const, icon: ShieldCheck, label: w.trustVerified, hint: w.trustVerifiedHint }
          : { variant: "info" as const, icon: ShieldQuestion, label: w.trustAi, hint: w.trustAiHint };

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = score == null ? 0 : Math.max(0, Math.min(100, score));
  const dashOffset = circumference * (1 - clamped / 100);
  const arcColorClass =
    score == null
      ? "text-muted-foreground/30"
      : score >= 85
        ? "text-success"
        : score >= 60
          ? "text-warning"
          : "text-danger";

  return (
    <div className="space-y-4">
      <div className="fuse-instrument card-elevated overflow-hidden rounded-[12px] border border-[var(--border-strong)]/65 bg-card">
        <div className="fuse-card-header flex items-center justify-between gap-2 px-3.5 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">{dict.studio.score}</span>
          <span className="rounded-md p-0.5 bg-background">
            {score == null ? (
              <Badge variant="secondary">{dict.studio.notScored}</Badge>
            ) : trust ? (
              <Badge variant={trust.variant}>
                <trust.icon className="size-3" aria-hidden="true" /> {trust.label}
              </Badge>
            ) : (
              <Badge variant={scoreBadgeVariant(score)} className="tabular-nums">
                <AnimatedNumber value={score} /> / 100
              </Badge>
            )}
          </span>
        </div>
        <div className="relative overflow-hidden p-4">
          <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 size-full opacity-25" />
          <div className="relative z-10 flex items-center gap-4">
            <div className="relative flex size-24 shrink-0 items-center justify-center">
              <svg viewBox="0 0 96 96" className="size-full -rotate-90" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  className="text-border/35"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-border/35"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className={cn("transition-[stroke-dashoffset] duration-700 ease-out", arcColorClass)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-wide text-2xl leading-none tabular-nums text-foreground">
                  {score == null ? "-" : <AnimatedNumber value={score} />}
                </span>
                {score != null && (
                  <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">/ 100</span>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium leading-snug text-foreground">
                  {stageLabel}
                </p>
                {score != null && (
                  <Badge variant={scoreBadgeVariant(score)} className="w-fit tabular-nums">
                    {score} / 100
                  </Badge>
                )}
              </div>
              <Progress value={clamped} indicatorClassName={score == null ? "bg-muted" : scoreBgClass(score)} />
              {showProjectScoreNote && (
                <p className="text-[11px] leading-tight text-muted-foreground">
                  {w.projectScoreHint}
                </p>
              )}
            </div>
          </div>
        </div>
        {trust && (
          <div className="space-y-1 border-t px-3.5 py-2.5 border-[var(--border-subtle)] bg-[var(--surface-inset)]">
            <p className="text-[11px] text-muted-foreground">{trust.hint}</p>
            {scoreInfo.scannedAt && (
              <p className="text-[11px] text-muted-foreground tabular-nums" suppressHydrationWarning>
                {fmt(w.scannedAt, { date: new Date(scoreInfo.scannedAt).toLocaleString(lang) })}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-strong)]/65 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2">
          <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.06em] text-foreground">
            {dict.studio.stageSecurityParams}
          </span>
          <div className="flex shrink-0 flex-nowrap gap-1">
            {stage.nistGroups.map((g) => (
              <Badge
                key={g}
                variant="outline"
                className="h-5 px-1.5 font-mono text-[11px] border-[var(--border-subtle)] bg-card text-foreground"
              >
                {g}
              </Badge>
            ))}
          </div>
        </div>
        <div className="space-y-3 p-3.5">
          {/* The third label ("Diterapkan") is the longest; it gets its width so the word is never cut or broken. */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-1.5 py-2 text-center shadow-[var(--fuse-sheen,none)] transition-colors hover:border-[var(--border-strong)]">
              <div className="truncate text-[10px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">NIST</div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-foreground">
                {stage.nistTasks.length}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-1.5 py-2 text-center shadow-[var(--fuse-sheen,none)] transition-colors hover:border-[var(--border-strong)]">
              <div className="truncate text-[10px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">ISO</div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-foreground">
                {stage.isoControls.length}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-1.5 py-2 text-center shadow-[var(--fuse-sheen,none)] transition-colors hover:border-[var(--border-strong)]">
              <div className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                {w.applied}
              </div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-[var(--accent-ink)]">
                {appliedCount}/{recommendations.length}
              </div>
            </div>
          </div>
          {quickTabs.length > 0 && (
            <div className="space-y-1.5">
              {quickTabs.map((t) => {
                const count =
                  t === "findings"
                    ? (props.findingsCount ?? 0)
                    : t === "recommendations"
                      ? unappliedRecs
                      : 0;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onTabChange(t)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors border-[var(--border-subtle)] bg-[var(--surface-sub)] text-foreground hover:border-[var(--accent-ring)] hover:bg-secondary/75"
                  >
                    <span className="truncate">{panelTabLabel(t, dict)}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {count > 0 && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums",
                            t === "findings"
                              ? "bg-[var(--danger-surface)] text-danger"
                              : "bg-secondary text-foreground",
                          )}
                        >
                          {count}
                        </span>
                      )}
                      <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {props.game && <BadgePanel dict={dict} {...props.game} />}
    </div>
  );
}

function FindingsSection(props: StudioRightPanelProps) {
  const { dict } = props;
  const w = dict.workspace;
  // The scan route only accepts the Testing stage, so other stages get a pointer instead of a dead button.
  if (props.stage.code !== "testing") {
    return (
      <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2.5 text-xs text-muted-foreground">
        {fmt(w.scanOnlyTesting, { stage: dict.stages.testing.name })}
      </p>
    );
  }
  return (
    <SecurityScanPanel
      projectId={props.projectId}
      stageCode={props.stage.code}
      hasCode={props.hasCode}
      onOpenFile={(f, line) => props.onOpenFile(f, line)}
      onFixFinding={props.onFixFinding}
      onFixAllWithAi={props.onFixAllWithAi}
      onScanComplete={props.onScanComplete}
      onFindingsCountChange={props.onFindingsCountChange}
      readOnlyNote={props.readOnlyNote}
      onStageLocked={props.onStageLocked}
      labels={{
        title: dict.studio.scanTitle,
        run: dict.studio.scanRun,
        running: dict.studio.scanRunning,
        empty: dict.studio.scanEmpty,
        failed: dict.studio.scanFailed,
        unavailable: dict.studio.scanUnavailable,
        saveFailed: dict.studio.scanSaveFailed,
        needCode: dict.studio.scanNeedCode,
        skipped: dict.studio.scanSkipped,
        filterSeverity: w.filterSeverity,
        filterTool: w.filterTool,
        filterAll: w.filterAll,
        showingOf: w.showingOf,
        showMore: w.showMore,
        fixWithAi: w.fixWithAi,
        fixAllWithAi: w.fixAllWithAi,
        help: dict.studio.scanHelp,
        helpLabel: dict.a11y.help,
        scanDone: dict.studio.scanDone,
        openLocation: w.openLocation,
        dismiss: w.dismiss,
        stageLocked: w.stageReadOnly,
        stageBlocked: stageBlockedText(w.stageBlocked, dict.stages, w.stageBlockedUnknown),
        severityLabel: (s) => levelLabel(s, dict),
      }}
    />
  );
}

function RecommendationsSection(props: StudioRightPanelProps) {
  const { dict, recommendations, isCodeStage } = props;
  const w = dict.workspace;
  // On a code stage every pending advice can be applied: ones with a stored
  // patch are written as-is, the rest get an AI patch on demand.
  const readOnly = props.readOnlyNote != null;
  const fixable = readOnly
    ? 0
    : isCodeStage
      ? recommendations.filter((r) => !r.isApplied).length
      : recommendations.filter((r) => r.suggestedCode && r.filePath && !r.isApplied).length;
  return (
    <div className="flex flex-col gap-2">
      {readOnly && <p className="text-[11px] text-muted-foreground">{props.readOnlyNote}</p>}
      {props.error && (
        <InlineAlert message={props.error} onDismiss={props.onDismissError} dismissLabel={w.dismiss} />
      )}
      {recommendations.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
          {dict.studio.noRecommendations}
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
            <span>{dict.studio.recommendations}</span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">
                {recommendations.filter((r) => r.isApplied).length}/{recommendations.length} {w.applied}
              </span>
              {fixable > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[11px]"
                  disabled={props.fixingAll}
                  onClick={props.onFixAll}
                >
                  {(props.fixingAll || props.fixProgress) && <Loader2 className="size-3 animate-spin" />}
                  {props.fixProgress
                    ? fmt(w.fixAllProgress, props.fixProgress)
                    : fmt(w.fixAll, { count: fixable })}
                </Button>
              )}
            </div>
          </div>
          <RecommendationList
            recommendations={recommendations}
            dict={dict}
            onToggleApplied={readOnly ? undefined : props.onToggleApplied}
            onApply={isCodeStage && !readOnly ? props.onApplyRecommendation : undefined}
            onAutoFix={isCodeStage && !readOnly ? props.onAutoFix : undefined}
            onEdit={readOnly ? undefined : props.onEditRecommendation}
            showNotApplied={readOnly}
            stageCode={props.stage.code}
            optionalCheck={props.stage.code === "analysis"}
          />
        </>
      )}
    </div>
  );
}

function AppliedMark({ applied, dict }: { applied: boolean; dict: Dictionary }) {
  return applied ? (
    <CheckCircle2 className="size-3.5 text-success" aria-label={dict.workspace.applied} />
  ) : (
    <span className="text-muted-foreground" aria-label={dict.workspace.notApplied}>
      ·
    </span>
  );
}

function ComplianceSection({ dict, stage, secureParams, recommendations }: StudioRightPanelProps) {
  const isoIds = recommendations
    .flatMap((r) => r.nistControl?.iso27001Mapping ?? [])
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 14);
  const taskApplied = (task: string) =>
    recommendations.some((r) => r.isApplied && r.nistControl?.taskCode === task);

  return (
    <>
      <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
        <div className="fuse-card-header flex items-center justify-between px-3.5 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">{dict.studio.stageSecurityParams}</span>
          <div className="flex gap-1">
            {stage.nistGroups.map((g) => (
              <Badge key={g} variant="outline" className="border-[var(--border-subtle)] bg-[var(--surface-sub)] text-foreground">
                {g}
              </Badge>
            ))}
          </div>
        </div>
        <div className="p-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            NIST SSDF → ISO 27001
          </div>
          <div className="flex flex-wrap gap-1.5">
            {stage.nistTasks.map((t) => (
              <Badge
                key={t}
                variant="secondary"
                className="border font-mono text-[11px] border-[var(--border-strong)] bg-[var(--surface-inset)] text-[var(--accent-ink)]"
              >
                {t}
              </Badge>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stage.isoControls.map((iso) => (
              <Badge
                key={iso}
                variant="outline"
                className="font-mono text-[11px] border-[var(--border-strong)] text-primary"
              >
                {iso}
              </Badge>
            ))}
          </div>
          <div className="mt-3.5 border-t pt-3 border-[var(--border-subtle)]">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {dict.studio.secureParams}
            </div>
            <ul className="space-y-1.5">
              {secureParams.map((p) => (
                <li key={p} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-3 shrink-0 text-success" aria-hidden="true" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {recommendations.length > 0 && (
        <>
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold text-muted-foreground">{dict.studio.nistChecks}</div>
            {(["PO", "PW", "PS", "RV"] as const).map((group) => {
              const groupTasks = stage.nistTasks
                .filter((t) => t.startsWith(`${group}.`))
                .filter((task) => recommendations.some((r) => r.nistControl?.taskCode === task));
              if (groupTasks.length === 0) return null;
              return (
                <div key={group} className="min-w-0 rounded-[10px] border p-2.5 border-[var(--border-strong)] bg-card">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold">{group}</span>
                    <AppliedMark applied={groupTasks.every(taskApplied)} dict={dict} />
                  </div>
                  <div className="space-y-0.5">
                    {groupTasks.slice(0, 6).map((task) => (
                      <div key={task} className="flex items-center justify-between text-xs">
                        <span className="font-mono">{task}</span>
                        <AppliedMark applied={taskApplied(task)} dict={dict} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col gap-1">
            <div className="text-xs font-semibold text-muted-foreground">{dict.studio.isoMapping}</div>
            {isoIds.map((iso) => (
              <div key={iso} className="flex items-center justify-between font-mono text-xs">
                <span>{iso}</span>
                <AppliedMark
                  applied={recommendations.some((r) => r.isApplied && r.nistControl?.iso27001Mapping.includes(iso))}
                  dict={dict}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
