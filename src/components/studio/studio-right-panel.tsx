"use client";

import { m } from "motion/react";
import { ArrowRight, CheckCircle2, Clock, Loader2, ShieldCheck, ShieldQuestion, X } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Progress } from "@/components/ui/progress";
import { SecurityScanPanel, type ScanFinding } from "@/components/studio/security-scan-panel";
import { TraceabilityPanel } from "@/components/studio/traceability-panel";
import { RecommendationList, levelLabel, type RecommendationEdit, type RecommendationRow } from "@/components/studio/studio-views";
import { tabKeyNav } from "@/components/studio/tab-key-nav";
import { panelTabsFor, type PanelTab } from "@/lib/panel-tabs";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { scoreBadgeVariant, scoreBgClass, type ScoreInfo } from "@/lib/project-stats";
import { cn } from "@/lib/utils";

export type { PanelTab };
export function panelTabLabel(tab: PanelTab, dict: Dictionary): string {
  const w = dict.workspace;
  return {
    score: w.tabScore,
    findings: w.tabFindings,
    recommendations: dict.studio.recommendations,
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
  onClose: () => void;
}

export function StudioRightPanel(props: StudioRightPanelProps) {
  const { dict, tab, onTabChange } = props;
  const w = dict.workspace;
  const tabs = panelTabsFor(props.stage.code);

  return (
    <>
      <div className="flex items-center gap-2 border-b border-[#3B507D]/24 bg-[#EAE2D7]/75 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#112250] dark:border-[#E0C58E]/30 dark:bg-[linear-gradient(90deg,#1C3163_0%,#112250_100%)] dark:text-[#F0DCAD]">
        <ShieldCheck className="size-4 text-[#7A5A22] dark:text-[#E0C58E]" aria-hidden="true" />
        <span className="flex-1">{dict.studio.securityPanel}</span>
        <Button
          size="icon"
          variant="ghost"
          className="hidden size-7 md:inline-flex xl:hidden"
          onClick={props.onClose}
          aria-label={w.closePanel}
          title={w.closePanel}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="relative shrink-0 border-b border-[#3B507D]/20 bg-[#FCF9F5]/75 dark:border-[#E0C58E]/22 dark:bg-[#0A1533]/85">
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
              className={cn(
                "relative shrink-0 px-1.5 py-2 text-[10.5px] font-medium transition-colors",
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
              {panelTabLabel(t, dict)}
            </button>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#FCF9F5] to-transparent dark:from-[#0A1533]"
        />
      </div>
      <div
        role="tabpanel"
        id={`panel-section-${tab}`}
        aria-labelledby={`panel-tab-${tab}`}
        tabIndex={0}
        className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto p-4 focus-visible:outline-none"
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
            }}
            onOpenFile={(f) => props.onOpenFile(f)}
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
  const appliedCount = recommendations.filter((r) => r.isApplied).length;
  const quickTabs = panelTabsFor(stage.code).filter((t) => t !== "score");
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
      <div className="fuse-instrument card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/70 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_58%,#0A1533_100%)]">
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-3.5 py-2 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">{dict.studio.score}</span>
          <span className="rounded-md bg-[#FCF9F5] p-0.5 dark:bg-[#0A1533]">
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
          <Corak variant="busa" base={false} className="pointer-events-none absolute inset-0 size-full opacity-35 dark:opacity-25" />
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
                  className="text-[#3B507D]/12 dark:text-[#E0C58E]/14"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-[#3B507D]/15 dark:text-[#E0C58E]/15"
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
                <span className="font-wide text-2xl leading-none tabular-nums text-[#112250] dark:text-[#F0DCAD]">
                  {score == null ? "-" : <AnimatedNumber value={score} />}
                </span>
                {score != null && (
                  <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">/ 100</span>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {stage.code}
                </span>
                {score != null && (
                  <Badge variant={scoreBadgeVariant(score)} className="tabular-nums">
                    {score} / 100
                  </Badge>
                )}
              </div>
              <Progress value={clamped} indicatorClassName={score == null ? "bg-muted" : scoreBgClass(score)} />
            </div>
          </div>
        </div>
        {trust && (
          <div className="space-y-1 border-t border-[#3B507D]/18 bg-[#EAE2D7]/55 px-3.5 py-2.5 dark:border-[#E0C58E]/22 dark:bg-[#0A1533]/75">
            <p className="text-[11px] text-muted-foreground">{trust.hint}</p>
            {scoreInfo.scannedAt && (
              <p className="text-[11px] text-muted-foreground tabular-nums" suppressHydrationWarning>
                {fmt(w.scannedAt, { date: new Date(scoreInfo.scannedAt).toLocaleString(lang) })}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/30 bg-card dark:border-[#E0C58E]/55 dark:bg-[linear-gradient(165deg,#1C3163_0%,#112250_75%,#0A1533_100%)]">
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#3B507D]/20 bg-[#EAE2D7]/70 px-3.5 py-2 dark:border-[#E0C58E]/28 dark:bg-[#0A1533]/80">
          <span className="text-[10px] font-semibold uppercase leading-tight tracking-[0.06em] text-[#112250] dark:text-[#F0DCAD]">
            {dict.studio.stageSecurityParams}
          </span>
          <div className="flex shrink-0 flex-nowrap gap-1">
            {stage.nistGroups.map((g) => (
              <Badge
                key={g}
                variant="outline"
                className="h-5 border-[#3B507D]/38 bg-[#FCF9F5] px-1.5 font-mono text-[10px] text-[#112250] dark:border-[#E0C58E]/45 dark:bg-[#112250] dark:text-[#F0DCAD]"
              >
                {g}
              </Badge>
            ))}
          </div>
        </div>
        <div className="space-y-3 p-3.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-[#3B507D]/20 bg-[#FCF9F5]/85 px-1.5 py-2 text-center dark:border-[#E0C58E]/24 dark:bg-[#0A1533]/65">
              <div className="truncate text-[9px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">NIST</div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-[#112250] dark:text-[#F0DCAD]">
                {stage.nistTasks.length}
              </div>
            </div>
            <div className="rounded-lg border border-[#3B507D]/20 bg-[#FCF9F5]/85 px-1.5 py-2 text-center dark:border-[#E0C58E]/24 dark:bg-[#0A1533]/65">
              <div className="truncate text-[9px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">ISO</div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-[#112250] dark:text-[#F0DCAD]">
                {stage.isoControls.length}
              </div>
            </div>
            <div className="rounded-lg border border-[#3B507D]/20 bg-[#FCF9F5]/85 px-1.5 py-2 text-center dark:border-[#E0C58E]/24 dark:bg-[#0A1533]/65">
              <div className="truncate text-[9px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                {w.applied}
              </div>
              <div className="mt-0.5 font-wide text-base tabular-nums text-[#112250] dark:text-[#F0DCAD]">
                {appliedCount}/{recommendations.length}
              </div>
            </div>
          </div>
          {quickTabs.length > 0 && (
            <div className="space-y-1.5">
              {quickTabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTabChange(t)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#3B507D]/20 bg-[#FCF9F5]/80 px-3 py-2 text-xs font-medium text-[#112250] transition-colors hover:border-[#3B507D]/45 hover:bg-[#EAE2D7]/60 dark:border-[#E0C58E]/24 dark:bg-[#0A1533]/60 dark:text-[#F0DCAD] dark:hover:border-[#E0C58E]/60 dark:hover:bg-[#1C3163]/75"
                >
                  <span>{panelTabLabel(t, dict)}</span>
                  <ArrowRight className="size-3.5 text-[#3B507D] dark:text-[#E0C58E]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FindingsSection(props: StudioRightPanelProps) {
  const { dict } = props;
  const w = dict.workspace;
  return (
    <SecurityScanPanel
      projectId={props.projectId}
      hasCode={props.hasCode}
      onOpenFile={(f, line) => props.onOpenFile(f, line)}
      onFixFinding={props.onFixFinding}
      onFixAllWithAi={props.onFixAllWithAi}
      onScanComplete={props.onScanComplete}
      labels={{
        title: dict.studio.scanTitle,
        run: dict.studio.scanRun,
        running: dict.studio.scanRunning,
        empty: dict.studio.scanEmpty,
        failed: dict.studio.scanFailed,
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
  const fixable = isCodeStage
    ? recommendations.filter((r) => !r.isApplied).length
    : recommendations.filter((r) => r.suggestedCode && r.filePath && !r.isApplied).length;
  return (
    <div className="flex flex-col gap-2">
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
            onToggleApplied={props.onToggleApplied}
            onApply={isCodeStage ? props.onApplyRecommendation : undefined}
            onAutoFix={isCodeStage ? props.onAutoFix : undefined}
            onEdit={props.onEditRecommendation}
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
      <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/70">
        <div className="flex items-center justify-between border-b-2 border-[#E0C58E] bg-[#3B507D] px-3.5 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">{dict.studio.stageSecurityParams}</span>
          <div className="flex gap-1">
            {stage.nistGroups.map((g) => (
              <Badge key={g} variant="outline" className="border-[#E0C58E]/65 bg-[#0A1533]/65 text-[#F0DCAD]">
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
                className="border border-[#3B507D]/28 bg-[#EAE2D7]/70 font-mono text-[11px] text-[#112250] dark:border-[#E0C58E]/34 dark:bg-[#0A1533]/80 dark:text-[#F0DCAD]"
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
                className="border-[#3B507D]/36 font-mono text-[11px] text-[#3B507D] dark:border-[#E0C58E]/45 dark:text-[#E0C58E]"
              >
                {iso}
              </Badge>
            ))}
          </div>
          <div className="mt-3.5 border-t border-[#3B507D]/18 pt-3 dark:border-[#E0C58E]/20">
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
                <div key={group} className="min-w-0 rounded-[10px] border border-[#3B507D]/26 bg-card/85 p-2.5 dark:border-[#E0C58E]/34 dark:bg-[#112250]">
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
