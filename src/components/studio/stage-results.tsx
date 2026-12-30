"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, GitBranch, Layout, Loader2, Maximize2, RotateCcw, Wand2 } from "lucide-react";
import { BpmnViewer } from "@/components/studio/bpmn-viewer";
import { DesignScreen } from "@/components/studio/design-screen";
import { FullscreenViewer } from "@/components/studio/fullscreen-viewer";
import { MermaidDiagram } from "@/components/studio/mermaid-diagram";
import { SecurityScanPanel, type ScanFinding } from "@/components/studio/security-scan-panel";
import { StageSection } from "@/components/studio/stage-section";
import { downloadBpmnProcess } from "@/components/studio/step-results";
import { StudioEmptyChamber } from "@/components/studio/studio-empty-chamber";
import { CodeFileList, FindingsView, NumberedList, ThreatModelView, levelLabel, uxFindingsNote } from "@/components/studio/studio-views";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HelpTip } from "@/components/ui/help-tip";
import { buildBpmnXml, type ProcessPlan } from "@/lib/bpmn";
import type { DesignScreen as DesignScreenType } from "@/lib/design";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { stageBlockedText } from "@/lib/stage-locked";
import { findingHoldsStage } from "@/lib/stages";

export const CODE_ID = "stage-code";
export const FINDINGS_SECTION_ID = "stage-findings";

function Part({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="grid min-w-0 grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="min-w-0 text-[13px] font-semibold text-foreground wrap-anywhere">{title}</h4>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Stage 2: what the site looks like, how it is built, and what can go wrong. */
export function DesignResults({ dict, stageName, screens, uiDesign, architecture, schema, threats, processes, diagrams, locked, loading, generating, onGenerateProcesses, onOpenCanvas, onOpenScreen, onAskThreats }: {
  dict: Dictionary;
  stageName: string;
  screens: DesignScreenType[];
  uiDesign: string[];
  architecture: string[];
  schema: string[];
  threats: Record<string, unknown>[];
  processes: ProcessPlan[];
  diagrams: string[];
  locked: boolean;
  loading: boolean;
  generating: boolean;
  onGenerateProcesses: () => void;
  onOpenCanvas: () => void;
  onOpenScreen: (screen: DesignScreenType) => void;
  onAskThreats: () => void;
}) {
  const { studio: s, workspace: w } = dict;
  const r = s.results;
  const [again, setAgain] = useState(false);
  const [large, setLarge] = useState<ProcessPlan | null>(null);
  const [maximized, setMaximized] = useState(true);
  const askProcesses = processes.length === 0 && (diagrams.length > 0 || architecture.length > 0 || threats.length > 0);
  const structure = architecture.length + schema.length + processes.length + diagrams.length > 0 || askProcesses;
  const noThreats = diagrams.length === 0 && threats.length === 0;
  const some = screens.length > 0 || uiDesign.length > 0 || structure;
  const ask = (
    <StudioEmptyChamber
      icon={Wand2}
      title={some ? undefined : stageName}
      description={s.askThreatModel}
      compact={some}
      action={
        <Button size="sm" variant="outline" className="border-[var(--border-strong)] hover:border-[var(--accent-mid)]" onClick={onAskThreats} disabled={loading}>
          <Wand2 className="size-3.5" aria-hidden="true" /> {s.startStage}
        </Button>
      }
    />
  );
  if (!some && noThreats) return ask;
  return (
    <div className="space-y-4 p-4">
      {screens.length > 0 && (
        <StageSection
          id="stage-mockups"
          title={r.mockups}
          purpose={r.mockupsPurpose}
          action={!locked && (
            <Button size="sm" variant="outline" className="h-7 border-[var(--border-strong)]" onClick={onOpenCanvas}>
              <Layout className="size-3.5" aria-hidden="true" /> {s.designStudioOpen}
            </Button>
          )}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {screens.map((screen) => (
              <div key={screen.id} className="overflow-hidden rounded-lg border border-[var(--border-strong)] bg-card">
                <div className="flex items-center justify-between gap-2 border-b px-2 py-1 text-[11px]">
                  <span className="truncate font-medium">{screen.name}</span>
                  <button
                    type="button"
                    aria-label={`${s.designStudioOpen}: ${screen.name}`}
                    title={s.designStudioOpen}
                    onClick={() => onOpenScreen(screen)}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Maximize2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
                <DesignScreen html={screen.html} title={screen.name} device={screen.device} viewportHeight={180} />
              </div>
            ))}
          </div>
        </StageSection>
      )}
      {uiDesign.length > 0 && (
        <StageSection id="stage-ui-design" title={r.ui} purpose={r.uiPurpose}>
          <NumberedList items={uiDesign} />
        </StageSection>
      )}
      {structure && (
        <StageSection id="stage-architecture" title={r.structure} purpose={r.structurePurpose} bodyClassName="grid grid-cols-1 gap-4 p-4">
          {architecture.length > 0 && (
            <Part title={s.architectureTitle}>
              <NumberedList items={architecture} tone="info" />
            </Part>
          )}
          {schema.length > 0 && (
            <Part title={w.tableDefs}>
              <NumberedList items={schema} />
            </Part>
          )}
          {askProcesses && (
            <Part title={s.bpmnTitle}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 basis-56 text-xs leading-relaxed text-muted-foreground">{s.bpmnEmpty}</p>
                <Button type="button" size="sm" onClick={onGenerateProcesses} disabled={generating} className="shrink-0 gap-1.5">
                  {generating ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <GitBranch className="size-3.5" aria-hidden="true" />}
                  {generating ? s.bpmnGenerating : s.bpmnGenerate}
                </Button>
              </div>
            </Part>
          )}
          {processes.length > 0 && (
            <Part
              title={s.bpmnTitle}
              action={
                <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 gap-1.5 border-[var(--border-strong)] px-2 text-[11px]" onClick={() => setAgain(true)} disabled={generating}>
                  {generating ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCcw className="size-3.5" aria-hidden="true" />}
                  {generating ? s.bpmnGenerating : s.bpmnAgain}
                </Button>
              }
            >
              <p className="text-xs leading-relaxed text-muted-foreground">{s.bpmnHelp}</p>
              <ConfirmDialog
                open={again}
                onOpenChange={setAgain}
                title={s.bpmnAgainTitle}
                description={s.bpmnAgainText}
                confirmLabel={s.bpmnAgain}
                cancelLabel={s.cancelEdit}
                closeLabel={dict.common.close}
                onConfirm={onGenerateProcesses}
              />
            </Part>
          )}
          {processes.map((process, i) => (
            <Part
              key={`bpmn-${i}`}
              title={process.name}
              action={
                <span className="flex flex-wrap gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 gap-1.5 border-[var(--border-strong)] px-2 text-[11px]" aria-label={`${s.bpmnLarge}: ${process.name}`} onClick={() => setLarge(process)}>
                    <Maximize2 className="size-3.5" aria-hidden="true" />
                    {s.bpmnLarge}
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 gap-1.5 border-[var(--border-strong)] px-2 text-[11px]" onClick={() => downloadBpmnProcess(process)}>
                    <Download className="size-3.5" aria-hidden="true" />
                    {s.bpmnDownload}
                  </Button>
                </span>
              }
            >
              {process.description && <p className="text-xs leading-relaxed text-muted-foreground">{process.description}</p>}
              <BpmnViewer xml={buildBpmnXml([process])} label={process.name} />
            </Part>
          ))}
          {diagrams.map((code, i) => (
            <Part key={i} title={`${s.diagram} ${i + 1}`}>
              <MermaidDiagram code={code} id={`design-${i}`} />
            </Part>
          ))}
        </StageSection>
      )}
      {/* On the body: inside the panel it would be as tall as the panel's page. */}
      {large && createPortal(
        <FullscreenViewer title={large.name} onClose={() => setLarge(null)} maximized={maximized} onToggleMaximize={() => setMaximized((on) => !on)}>
          <BpmnViewer xml={buildBpmnXml([large])} label={large.name} />
        </FullscreenViewer>,
        document.body,
      )}
      {(threats.length > 0 || noThreats) && (
        <StageSection id="stage-threats" title={r.threats} purpose={r.threatsPurpose}>
          {threats.length > 0 ? <ThreatModelView threats={threats} dict={dict} /> : ask}
        </StageSection>
      )}
    </div>
  );
}

export interface SnapshotItem {
  id: string;
  version: string;
  diffSummary: string | null;
  fileCount: number;
}

/** The code with its versions below it: Stages 3 and 5, and the end of Stage 4. `before` is what comes first there. */
export function CodeResults<Row extends SnapshotItem>({ dict, editor, snapshots, restoringId, onRestore, before }: {
  dict: Dictionary;
  editor: ReactNode;
  snapshots: Row[];
  restoringId: string | null;
  onRestore: (snapshot: Row) => void;
  before?: ReactNode;
}) {
  const { studio: s } = dict;
  const r = s.results;
  return (
    <div className="space-y-4 p-4">
      {before}
      {/* A height of its own: the editor fills what it gets. */}
      <StageSection id={CODE_ID} title={r.code} purpose={r.codePurpose} bodyClassName="flex h-[clamp(28rem,calc(100dvh-22rem),56rem)] flex-col max-md:h-[70dvh]">
        {editor}
      </StageSection>
      {snapshots.length > 0 && (
        <StageSection id="stage-versions" title={r.versions} purpose={r.versionsPurpose}>
          <ul className="relative max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto pe-2">
            {snapshots.map((snapshot) => (
              <li key={snapshot.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs">
                <span className="font-mono text-foreground">{snapshot.version}</span>
                <span className="line-clamp-2 min-w-0 flex-1 basis-40 text-muted-foreground">{snapshot.diffSummary}</span>
                <span className="text-muted-foreground tabular-nums">
                  {snapshot.fileCount} {s.files}
                </span>
                <Button size="sm" variant="ghost" className="h-7 shrink-0 px-2 text-[11px]" onClick={() => onRestore(snapshot)} disabled={restoringId === snapshot.id}>
                  {restoringId === snapshot.id ? <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCcw className="size-3" aria-hidden="true" />}
                  {s.restore}
                </Button>
              </li>
            ))}
          </ul>
        </StageSection>
      )}
    </div>
  );
}

/** Stage 4 before its code: how the audit stands, every finding, and the fixes that came with it. */
export function TestingResults({ dict, projectId, hasCode, findingsCount, audit, fixed, readOnlyNote, onOpenFile, onFixFinding, onFixAllWithAi, onScanComplete, onFindingsCountChange, onStageLocked }: {
  dict: Dictionary;
  projectId: string;
  hasCode: boolean;
  /** Of the scanner. */
  findingsCount: number;
  /** Findings of the AI audit. */
  audit: Record<string, unknown>[];
  fixed: Record<string, string> | null;
  readOnlyNote: string | null;
  onOpenFile: (file: string, line?: number | null) => void;
  onFixFinding: (finding: ScanFinding) => void;
  onFixAllWithAi: (findings: ScanFinding[]) => void;
  onScanComplete: () => void;
  onFindingsCountChange: (count: number) => void;
  onStageLocked: () => void;
}) {
  const { studio: s, workspace: w } = dict;
  const r = s.results;
  const holding = audit.filter((finding) => findingHoldsStage(finding, fixed)).length;
  const files = Object.entries(fixed ?? {});
  return (
    <>
      <StageSection id="stage-audit" title={r.audit} purpose={r.auditPurpose}>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            [r.fromScanner, findingsCount],
            [r.fromAudit, audit.length],
            [r.holding, holding],
          ].map(([label, count]) => (
            <div key={label} className="flex flex-col-reverse gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2">
              <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums text-foreground">{count}</dd>
            </div>
          ))}
        </dl>
        {holding > 0 && <p className="mt-3 text-xs leading-relaxed text-foreground">{w.findingHolds}</p>}
      </StageSection>
      <StageSection
        id={FINDINGS_SECTION_ID}
        title={r.findings}
        purpose={r.findingsPurpose}
        badge={<HelpTip text={s.scanHelp} label={dict.a11y.help} />}
        bodyClassName="grid grid-cols-1 gap-4 p-4"
      >
        <Part title={r.fromScanner}>
          <SecurityScanPanel
            projectId={projectId}
            stageCode="testing"
            hasCode={hasCode}
            onOpenFile={onOpenFile}
            onFixFinding={onFixFinding}
            onFixAllWithAi={onFixAllWithAi}
            onScanComplete={onScanComplete}
            onFindingsCountChange={onFindingsCountChange}
            readOnlyNote={readOnlyNote}
            onStageLocked={onStageLocked}
            labels={{
              run: s.scanRun,
              running: s.scanRunning,
              empty: s.scanEmpty,
              failed: s.scanFailed,
              unavailable: s.scanUnavailable,
              saveFailed: s.scanSaveFailed,
              needCode: s.scanNeedCode,
              skipped: s.scanSkipped,
              filterSeverity: w.filterSeverity,
              filterTool: w.filterTool,
              filterAll: w.filterAll,
              showingOf: w.showingOf,
              showMore: w.showMore,
              fixWithAi: w.fixWithAi,
              fixAllWithAi: w.fixAllWithAi,
              scanDone: s.scanDone,
              openLocation: w.openLocation,
              dismiss: w.dismiss,
              stageLocked: w.stageReadOnly,
              stageBlocked: stageBlockedText(w.stageBlocked, dict.stages, w.stageBlockedUnknown),
              severityLabel: (severity) => levelLabel(severity, dict),
            }}
          />
        </Part>
        <Part title={r.fromAudit}>
          {audit.length > 0 ? (
            <>
              <p className="text-xs leading-relaxed text-muted-foreground">{[uxFindingsNote(audit, dict), w.modelFindingsNote].filter(Boolean).join(" ")}</p>
              <FindingsView findings={audit} fixed={fixed} dict={dict} />
            </>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">{r.noAudit}</p>
          )}
        </Part>
      </StageSection>
      <StageSection id="stage-fixes" title={r.fixes} purpose={r.fixesPurpose}>
        {files.length > 0 ? (
          <div className="grid gap-2">
            <p className="text-xs text-foreground">{fmt(w.filesFixed, { count: files.length })}</p>
            <CodeFileList files={files} dict={dict} onOpenFile={onOpenFile} />
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">{r.noFixes}</p>
        )}
      </StageSection>
    </>
  );
}
