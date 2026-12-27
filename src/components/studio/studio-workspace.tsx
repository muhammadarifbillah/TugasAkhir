"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal, flushSync } from "react-dom";
import { AnimatePresence, m } from "motion/react";
import { ViewTransition, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Database,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  GitBranch,
  Globe,
  Languages,
  Layout,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Play,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  Wand2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HelpTip } from "@/components/ui/help-tip";
import { Corak } from "@/components/landing/corak";
import { Hallmark } from "@/components/landing/hallmark";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Markdown } from "@/components/ui/markdown";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { MonacoDiff, inferLanguage } from "@/components/studio/code-editor";
import { CodeWorkspace } from "@/components/studio/code-workspace";
import { CommandPalette, type PaletteCommand } from "@/components/studio/command-palette";
import { DeliverablesPanel } from "@/components/studio/deliverables-panel";
import { GithubSyncStatus } from "@/components/studio/github-sync-status";
import type { GithubSync } from "@/lib/github-sync";
import { DesignScreen } from "@/components/studio/design-screen";
import { DesignStudioDialog } from "@/components/studio/design-studio-dialog";
import { FullscreenViewer } from "@/components/studio/fullscreen-viewer";
import { MermaidDiagram } from "@/components/studio/mermaid-diagram";
import { NextActionBar } from "@/components/studio/next-action-bar";
import { ReopenStageDialog } from "@/components/studio/reopen-stage-dialog";
import { reopenErrorText } from "@/components/studio/reopen-error";
import { finishedAction } from "@/components/studio/finished-state";
import { finalizeErrorText } from "@/components/studio/finalize-error";
import type { FinishedGaps, StageRow } from "@/lib/reopen";
import { PlanCard, BuildResultCard, type PlanCardLabels } from "@/components/studio/plan-card";
import { RunWorkspace } from "@/components/studio/run-workspace";
import type { ScanFinding } from "@/components/studio/security-scan-panel";
import { StepResultDialog } from "@/components/studio/step-result-dialog";
import { getStepResultContent, downloadBpmnProcess } from "@/components/studio/step-results";
import { STACK_FIELD } from "@/components/studio/brief-sheet";
import { StageOneBrief, type EditPlace } from "@/components/studio/stage-one-brief";
import type { EditBriefProject } from "@/lib/brief-edit";
import type { AnalysisCoverage, AnalysisStepId } from "@/lib/analysis-coverage";
import type { WaitingBrief } from "@/lib/stage-one";
import type { AnalysisProposal } from "@/lib/stage-one-check";
import { BpmnViewer } from "@/components/studio/bpmn-viewer";
import { StageStepper } from "@/components/studio/stage-stepper";
import { StudioComposer } from "@/components/studio/studio-composer";
import { useResolvedWorkspaceSurface } from "@/components/workspace-surface-provider";
import { setWorkspaceSurfacePref } from "@/lib/workspace-surface";
import {
  StudioRightPanel,
  panelTabLabel,
  type PanelTab,
} from "@/components/studio/studio-right-panel";
import { panelTabsFor } from "@/lib/panel-tabs";
import { displayUserText, isBareJson } from "@/lib/chat-display";
import {
  DataClassificationTable,
  NumberedList,
  ThreatModelView,
  type RecommendationEdit,
  type RecommendationRow,
} from "@/components/studio/studio-views";
import { menuKeyNav, tabKeyNav } from "@/components/studio/tab-key-nav";
import { FixPatchDialog, type FixTarget } from "@/components/studio/fix-patch-dialog";
import { csrfFetch } from "@/lib/csrf-client";
import { type ApiError, aiErrorText, aiReasons, isOwnStageLock, stageBlockedText, stageErrorText } from "@/lib/stage-locked";
import {
  normalizePlan,
  normalizeScreens,
  screenForHref,
  type DesignScreen as DesignScreenType,
} from "@/lib/design";
import { fmt } from "@/lib/format";
import { deriveBadges, levelOf } from "@/lib/gamification";
import { PixelIcon } from "@/components/pixel/pixel-icon";
import type { ProcessPlan } from "@/lib/bpmn";
import { buildBpmnXml } from "@/lib/bpmn";
import { navDirection } from "@/lib/nav-direction";
import type { DesignChoice, PlanResult } from "@/lib/ai/result";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import type { ScoreInfo } from "@/lib/project-stats";
import { stageIsComplete, type StageProgress } from "@/lib/stages";
import {
  DEFAULT_LEFT_PANE_WIDTH,
  DEFAULT_RIGHT_PANE_WIDTH,
  DEFAULT_STUDIO_PANE_WIDTHS,
  MAX_LEFT_PANE_WIDTH,
  MAX_RIGHT_PANE_WIDTH,
  MIN_LEFT_PANE_WIDTH,
  MIN_RIGHT_PANE_WIDTH,
  buildStudioStageLinks,
  clampPaneWidth,
  defaultStudioCenterTab,
  parseStudioPaneWidths,
  studioCenterTabsFor,
  studioPaneStore,
  type StudioCenterTab,
  type StudioPaneWidths,
} from "@/lib/studio-layout";
import { useSyncedState } from "@/lib/use-synced-state";
import { cn } from "@/lib/utils";

interface StudioStage {
  code: string;
  name: string;
  description: string;
  orderIndex: number;
  nistGroups: string[];
  nistTasks: string[];
  isoControls: string[];
  secureParams: string[];
  steps: { id: string; nistTasks: string[]; isoControls: string[] }[];
  projectStageId: string;
}

interface StudioStageDef {
  code: string;
  name: string;
  orderIndex: number;
  status: string;
  /** True only when status is completed AND every sub-step is met. */
  complete: boolean;
  progress?: StageProgress;
  id: number;
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  promptMeta?: unknown;
  /** Live choices returned with this turn (stored ones live in promptMeta). */
  choices?: DesignChoice | null;
  createdAt: string;
}

interface SnapshotRow {
  id: string;
  version: string;
  diffSummary: string | null;
  createdAt: string;
  fileCount: number;
}

interface DatabaseInfo {
  service: string;
  hostPort: number;
  status: string;
}

/** Chat interaction mode: plan first, then execute the approved plan. */
export type ChatMode = "plan" | "build" | "direct";

export interface StudioWorkspaceProps {
  lang: string;
  dict: Dictionary;
  /** Per-request CSP nonce, needed by the sandboxed click-through mockup frame. */
  nonce: string;
  project: {
    id: string;
    name: string;
    version: string;
    outputLanguage: string;
    status: string;
    badgePublic: boolean;
    githubRepo: string | null;
    githubSync: GithubSync;
    finalizedAt: string | null;
    database: DatabaseInfo | null;
    /** Platforms the project needs (web/mobile); unlocks the mockup viewports. */
    targets: string[];
  };
  stage: StudioStage;
  completionGaps: string[];
  /** Earlier stage whose reopen left this stage waiting for a check (globalSpec.reopen), or null. */
  reopenedFrom?: string | null;
  /** A finished project's gaps by the reopen route's rule; null while the project is in progress. */
  finishedGaps?: FinishedGaps | null;
  nextStageCode: string | null;
  stages: StudioStageDef[];
  messages: MessageRow[];
  recommendations: RecommendationRow[];
  codeArtifacts: Record<string, string> | null;
  scoreInfo: ScoreInfo;
  initialFindingsCount?: number;
  /** Open scan findings as monsters; null before the first scan. */
  monsters?: { open: number; boss: number } | null;
  designDiagrams: string[];
  /** Business processes from the design stage, rendered as BPMN when present. */
  designProcesses: ProcessPlan[];
  designArchitecture: string[];
  designThreatModel: Record<string, unknown>[];
  designUiDesign: string[];
  designScreens: unknown;
  designPlan: unknown;
  /** Latest persisted plan for this stage, restored across navigation/reload. */
  initialPlan: PlanResult | null;
  analysisDataClassification: string[];
  snapshots: SnapshotRow[];
  analysisStack: {
    recommendedStack: Record<string, unknown> | null;
    securityRequirements: string[];
    summary: string;
    decidedByUser?: boolean;
    aiStack?: Record<string, unknown> | null;
  } | null;
  /** Stage 1 brief card data (all optional so other callers keep working). */
  briefUsed?: boolean;
  briefWaiting?: WaitingBrief | null;
  analysisCoverage?: AnalysisCoverage;
  analysisProposal?: AnalysisProposal | null;
  analysisReviewed?: boolean;
  hasModel?: boolean;
  wizardHelp?: WizardHelp;
  brief?: EditBriefProject;
  /** Seeded from a wizard brief: Stage 1 AI results become proposals, not direct writes. */
  briefFirst?: boolean;
  designDatabaseSchema: string[];
  designErdDiagram: string;
  designAuthFlowDiagram: string;
  testingFindings: Record<string, unknown>[];
  testingFixedArtifacts: Record<string, string> | null;
  handoverManualBook: string;
  handoverComplianceReport: string;
  handoverReleaseChecklist: string[];
}

/** Structured stage result returned by the chat / build / reparse endpoints. */
interface StageResultPayload {
  summary?: string;
  codeArtifacts?: Record<string, string>;
  mermaid?: string[];
  processes?: ProcessPlan[];
  architecture?: string[];
  recommendedStack?: Record<string, unknown>;
  securityRequirements?: string[];
  securityScore?: number;
}

interface ChatResponse {
  reply?: string;
  result?: StageResultPayload | null;
  plan?: PlanResult | null;
  securityScore?: number | null;
  recommendations?: RecommendationRow[];
  changedSteps?: string[];
  choices?: DesignChoice | null;
  truncated?: boolean;
  error?: string;
  message?: string;
}

interface RecommendationPatch {
  recommendationId: string;
  file: string;
  content: string;
}

type ErrorArea = "chat" | "stage" | "files" | "findings";
type MobileTab = "navigate" | "chat" | "security";

/** Hides the structured JSON block produced by the stage engine from the chat view. */
function displayAssistantText(content: string): string {
  let text = content;
  const fence = text.indexOf("```json");
  if (fence >= 0) {
    const close = text.indexOf("```", fence + 6);
    if (close >= 0) text = `${text.slice(0, fence)}${text.slice(close + 3)}`;
  }
  const jsonStart = text.indexOf("\n{");
  if (jsonStart >= 0) text = text.slice(0, jsonStart);
  const trimmed = text.trim();
  return trimmed.length > 0 ? trimmed : content;
}

/** Reads the clarifying question attached to an assistant message. */
function messageChoices(msg: MessageRow): DesignChoice | null {
  if (msg.choices?.options?.length) return msg.choices;
  const meta = msg.promptMeta;
  if (!meta || typeof meta !== "object") return null;
  const value = (meta as Record<string, unknown>).choices;
  if (!value || typeof value !== "object") return null;
  const options = (value as { options?: unknown }).options;
  return Array.isArray(options) && options.length > 0 ? (value as DesignChoice) : null;
}

/**
 * Tiny localStorage-backed store for the "unseen changes" sub-step ids, read via
 * `useSyncExternalStore`. The server snapshot is always empty, so the initial
 * client render matches the server HTML (no hydration mismatch) and the stored
 * value is applied right after hydration.
 */
function makePendingStepsStore(key: string) {
  let cached = "[]";
  const listeners = new Set<() => void>();
  const read = () => {
    try {
      return window.localStorage.getItem(key) ?? "[]";
    } catch {
      return "[]";
    }
  };
  return {
    subscribe(cb: () => void) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === key) {
          cached = read();
          cb();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot() {
      const value = read();
      if (value !== cached) cached = value;
      return cached;
    },
    getServerSnapshot() {
      return "[]";
    },
    set(ids: string[]) {
      const value = JSON.stringify(ids);
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // storage may be unavailable
      }
      cached = value;
      listeners.forEach((l) => l());
    },
  };
}

/** Focuses a field once `show` has put it on screen; a frame later React may not have drawn it yet. */
function focusAfter(show: () => void, id: string) {
  flushSync(show);
  document.getElementById(id)?.focus();
}

/** Accessible pointer/keyboard resize divider for Studio side panes. */
function PaneResizeHandle({
  side,
  width,
  min,
  max,
  defaultWidth,
  label,
  className,
  onDragStart,
  onDragWidth,
  onCommit,
}: {
  side: "left" | "right";
  width: number;
  min: number;
  max: number;
  defaultWidth: number;
  label: string;
  className?: string;
  onDragStart: () => void;
  onDragWidth: (next: number) => void;
  onCommit: (next: number) => void;
}) {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const direction = side === "left" ? 1 : -1;

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={label}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { startX: e.clientX, startWidth: width };
        onDragStart();
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        const delta = (e.clientX - drag.startX) * direction;
        onDragWidth(clampPaneWidth(drag.startWidth + delta, min, max));
      }}
      onPointerUp={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        const delta = (e.clientX - drag.startX) * direction;
        onCommit(clampPaneWidth(drag.startWidth + delta, min, max));
      }}
      onPointerCancel={() => {
        if (!dragRef.current) return;
        dragRef.current = null;
        onCommit(width);
      }}
      onDoubleClick={() => onCommit(defaultWidth)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          onCommit(clampPaneWidth(width + 16 * direction, min, max));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          onCommit(clampPaneWidth(width - 16 * direction, min, max));
        } else if (e.key === "Home") {
          e.preventDefault();
          onCommit(defaultWidth);
        }
      }}
      className={cn(
        "group absolute inset-y-0 z-20 w-2 touch-none select-none cursor-col-resize focus-visible:outline-none",
        side === "left" ? "end-0" : "start-0",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block h-full w-0.5 bg-transparent transition-colors group-hover:bg-[var(--accent-mid)]/65 group-focus-visible:bg-[var(--ring)]",
          side === "left" ? "ms-auto" : "me-auto",
        )}
      />
    </div>
  );
}

const ANALYSIS_STEPS: readonly AnalysisStepId[] = ["scope", "stack", "security", "data", "recommendations"];
function isAnalysisStepId(id: string): id is AnalysisStepId {
  return (ANALYSIS_STEPS as readonly string[]).includes(id);
}

export function StudioWorkspace(props: StudioWorkspaceProps) {
  return (
    <ToastProvider dismissLabel={props.dict.workspace.dismiss}>
      <StudioWorkspaceInner {...props} />
    </ToastProvider>
  );
}

function StudioWorkspaceInner(props: StudioWorkspaceProps) {
  const { dict, lang, project, stage, stages, scoreInfo, completionGaps } = props;
  const w = dict.workspace;
  const router = useRouter();
  const { addToast } = useToast();
  const surface = useResolvedWorkspaceSurface();

  const isDesign = stage.code === "design";
  const isAnalysis = stage.code === "analysis";
  const isCodeStage = stage.code === "development" || stage.code === "testing";
  const isHandover = stage.code === "handover";
  // A stage counts as done only when its status AND its checklist agree; the
  // same rule gates the stepper, so locked steps can never sit next to an
  // unlocked next stage.
  const storedStatus = stages.find((s) => s.code === stage.code)?.status ?? "";
  const stageAlreadyCompleted = stageIsComplete(storedStatus, completionGaps);
  const projectCompleted = project.status === "completed";
  // New problems on a completed Testing stage of a project still in progress.
  const testingProblems =
    !projectCompleted && stage.code === "testing" && storedStatus === "completed" && !scoreInfo.stale && completionGaps.length > 0;
  // A finished project with problems: reopen here, go to the stage to reopen, or rescan first (server rule).
  const finished = finishedAction(
    project.status,
    stages.map((s) => ({ id: s.code, code: s.code, orderIndex: s.orderIndex, status: s.status as StageRow["status"] })),
    stage.code,
    props.finishedGaps ?? null,
  );
  const canReopenHere = !projectCompleted || finished.kind === "reopen";
  /** The stage of a finished project that has problems again (reopen it there), or null. */
  const problemStage = finished.kind === "reopen" ? finished.problemStage : finished.kind === "goTo" ? finished.stage : null;
  // A plain value: calling stageName() (defined further down) with it in JSX made the React Compiler skip this component.
  const problemStageName = problemStage ? (dict.stages[problemStage as keyof Dictionary["stages"]]?.name ?? problemStage) : "";
  const staleTesting = stage.code === "testing" && scoreInfo.stale && completionGaps.includes("score");
  // The server refuses every write on a completed stage (STAGE_LOCKED), so nothing may invite one.
  const stageLocked = storedStatus === "completed" || projectCompleted;
  const rescanFirst = finished.kind === "rescan" || (staleTesting && stageLocked);
  const lockedNote =
    finished.kind === "goTo"
      ? fmt(w.reopenEarlierGaps, { stage: problemStageName })
      : finished.kind === "rescan"
        ? w.reopenRescanFirst
        : canReopenHere
          ? w.stageReadOnly
          : w.projectLocked;
  /** Repo whose auto-save status shows under the bar; Handover shows the full version in its panel. */
  const syncRepo = isHandover ? null : project.githubRepo;
  const { level, completed: completedStageCount } = levelOf(stages);
  const monsters = props.monsters ?? null;
  const badges = deriveBadges({
    completedStages: completedStageCount,
    scanned: monsters !== null,
    boss: monsters?.boss ?? 0,
    projectCompleted,
    repoLinked: Boolean(project.githubRepo),
  });

  // Server-derived data that the client also updates optimistically. Each one
  // resets to the fresh prop after `router.refresh()`.
  const [messages, setMessages] = useSyncedState(props.messages);
  const [recommendations, setRecommendations] = useSyncedState(props.recommendations);
  const [codeArtifacts, setCodeArtifacts] = useSyncedState(props.codeArtifacts);
  const [diagrams, setDiagrams] = useSyncedState(props.designDiagrams);
  const [processes, setProcesses] = useSyncedState(props.designProcesses);
  const [generatingProcesses, setGeneratingProcesses] = useState(false);
  const [architecture, setArchitecture] = useSyncedState(props.designArchitecture);
  const [analysisInfo, setAnalysisInfo] = useSyncedState(props.analysisStack);
  const [finalizedAt, setFinalizedAt] = useSyncedState(props.project.finalizedAt);
  const [database, setDatabase] = useSyncedState(props.project.database);
  const threatModel = props.designThreatModel;
  const uiDesign = props.designUiDesign;
  const snapshots = props.snapshots;

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [reparsing, setReparsing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ErrorArea, string>>>({});
  const [structuredWarning, setStructuredWarning] = useState(false);
  const [truncatedWarning, setTruncatedWarning] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [outputLanguage, setOutputLanguage] = useState(props.project.outputLanguage);
  const [targets, setTargets] = useState<string[]>(() =>
    props.project.targets.length > 0 ? props.project.targets : ["web", "mobile"],
  );
  const [savingTargets, setSavingTargets] = useState(false);

  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ file: string; line: number; nonce: number } | null>(null);
  const [activeFix, setActiveFix] = useState<RecommendationRow | null>(null);
  const [fixDraft, setFixDraft] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingFiles, setSavingFiles] = useState(false);
  const [showRun, setShowRun] = useState(false);
  const [showDesignCanvas, setShowDesignCanvas] = useState(false);
  const [designFullscreen, setDesignFullscreen] = useState<DesignScreenType | null>(null);
  const [designFsMax, setDesignFsMax] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<SnapshotRow | null>(null);
  const [confirmDeleteDb, setConfirmDeleteDb] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [editBriefSignal, setEditBriefSignal] = useState<EditPlace>();
  const [openProposalSignal, setOpenProposalSignal] = useState(0);
  const [analysisStepBusy, setAnalysisStepBusy] = useState<AnalysisStepId | null>(null);
  const [briefCardBusy, setBriefCardBusy] = useState(false);
  const analysisStepRef = useRef(false);
  const briefFirst = isAnalysis && props.briefFirst === true;
  const briefUnused = briefFirst && props.briefUsed !== true;
  const briefAiBlocked = briefFirst && (stageLocked || props.hasModel === false || briefUnused);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [dbBusy, setDbBusy] = useState(false);
  const [fixingAll, setFixingAll] = useState(false);
  const [fixProgress, setFixProgress] = useState<{ done: number; total: number } | null>(null);
  const [confirmFixAll, setConfirmFixAll] = useState(false);
  const [fixTarget, setFixTarget] = useState<FixTarget | null>(null);
  const [choiceCustom, setChoiceCustom] = useState<{
    messageId: string;
    index: number;
    text: string;
  } | null>(null);
  const [chatMode, setChatMode] = useState<ChatMode>("plan");
  const [activePlan, setActivePlan] = useState<PlanResult | null>(props.initialPlan);
  const [buildLoading, setBuildLoading] = useState(false);
  const [buildResult, setBuildResult] = useState<{
    actionsExecuted: number;
    filesCreated: string[];
    filesModified: string[];
    recommendationsCount: number;
    securityScore: number | null;
  } | null>(null);

  const designScreens = useMemo(() => normalizeScreens(props.designScreens), [props.designScreens]);
  const designPlan = useMemo(() => normalizePlan(props.designPlan), [props.designPlan]);
  const hasCode = !!codeArtifacts && Object.keys(codeArtifacts).length > 0;
  // Short laptop screens (≤820px tall) keep the code canvas at least 360px tall
  // (center toolbar included). The grid track grows and scrolls inside the shell
  // instead of overflowing #main and sliding under the sticky top bar.
  const codeSurfaceMinHeight = (isCodeStage || isHandover) && hasCode;
  const stageHasResults = isAnalysis
    ? briefFirst || !!props.analysisStack?.recommendedStack
    : isDesign
      ? props.designDiagrams.length > 0 || props.designThreatModel.length > 0 || designScreens.length > 0
      : !!props.codeArtifacts && Object.keys(props.codeArtifacts).length > 0;

  const [centerTab, setCenterTab] = useState<StudioCenterTab>(() =>
    defaultStudioCenterTab(stage.code, stageHasResults),
  );
  const centerTabs = useMemo(() => studioCenterTabsFor(stage.code, hasCode), [stage.code, hasCode]);
  const activeCenterTab: StudioCenterTab =
    centerTab === "editor" && !(isHandover && hasCode) ? "workspace" : centerTab;
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const [panelTab, setPanelTab] = useState<PanelTab>("score");
  const [panelOpen, setPanelOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightDesktopOpen, setRightDesktopOpen] = useState(true);
  const paneWidthsRaw = useSyncExternalStore(
    studioPaneStore.subscribe,
    studioPaneStore.getSnapshot,
    studioPaneStore.getServerSnapshot,
  );
  const savedPaneWidths = useMemo(() => parseStudioPaneWidths(paneWidthsRaw), [paneWidthsRaw]);
  const [dragWidths, setDragWidths] = useState<StudioPaneWidths | null>(null);
  const effectiveLeftWidth = dragWidths?.left ?? savedPaneWidths.left;
  const effectiveRightWidth = dragWidths?.right ?? savedPaneWidths.right;
  const resetPaneWidths = useCallback(() => {
    setDragWidths(null);
    studioPaneStore.set(DEFAULT_STUDIO_PANE_WIDTHS);
  }, []);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const projectMenuRef = useRef<HTMLDivElement>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeStepResult, setActiveStepResult] = useState<string | null>(null);

  // A tab that no longer exists for this stage (e.g. traceability in handover)
  // must not leave the panel blank; fall back without a setState effect.
  const activePanelTab: PanelTab = panelTabsFor(props.stage.code).includes(panelTab)
    ? panelTab
    : "score";

  // Sub-steps with unseen changes (dot on the eye icon). Persisted per project+stage.
  const changesKey = `sf.stepChanges.${props.project.id}.${props.stage.code}`;
  const pendingStore = useMemo(() => makePendingStepsStore(changesKey), [changesKey]);
  const pendingRaw = useSyncExternalStore(
    pendingStore.subscribe,
    pendingStore.getSnapshot,
    pendingStore.getServerSnapshot,
  );
  const pendingSteps = useMemo(() => {
    try {
      const parsed = JSON.parse(pendingRaw) as unknown;
      return new Set(
        Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [],
      );
    } catch {
      return new Set<string>();
    }
  }, [pendingRaw]);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [morePos, setMorePos] = useState<{ top: number; right: number } | null>(null);
  const moreBtnRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const setAreaError = useCallback((area: ErrorArea, message: string | null) => {
    setErrors((prev) => {
      if (!message && !(area in prev)) return prev;
      const next = { ...prev };
      if (message) next[area] = message;
      else delete next[area];
      return next;
    });
  }, []);

  const toggleMoreMenu = useCallback(() => {
    if (moreOpen) {
      setMoreOpen(false);
      return;
    }
    const rect = moreBtnRef.current?.getBoundingClientRect();
    if (rect) setMorePos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    setMoreOpen(true);
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!moreBtnRef.current?.contains(t) && !moreMenuRef.current?.contains(t)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        moreBtnRef.current?.querySelector<HTMLElement>("button")?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!projectMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!projectMenuRef.current?.contains(e.target as Node)) setProjectMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProjectMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [projectMenuOpen]);

  useEffect(() => {
    if (moreOpen && morePos) moreMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
  }, [moreOpen, morePos]);

  // Stable identity: StepResultDialog syncs this in an effect, so an inline
  // callback would re-run it on every render and immediately undo maximize.
  const handleFullscreenChange = useCallback((open: boolean) => {
    setFullscreenOpen(open);
    // Always reset: closing a maximized popup must not leave the underlying
    // step-result dialog fullscreen, and reopening must start minimized.
    setMaximized(false);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const stepperNavRef = useRef<HTMLElement>(null);
  const noticesRef = useRef<HTMLDivElement>(null);
  const topBarRef = useRef<HTMLDivElement>(null);
  const finalizeReasonId = useId();
  const stageTitleRef = useRef<HTMLHeadingElement>(null);
  const reopenedRef = useRef(false);
  /** Aborts the chat turn in flight ("Batalkan"). */
  const turnAbort = useRef<AbortController | null>(null);
  useEffect(() => {
    if (activeCenterTab === "chat") messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, activeCenterTab]);
  // Phones: a failed action in the sticky bar reports below it, possibly off-screen; bring it into view, focus stays.
  useEffect(() => {
    if (!errors.stage) return;
    const el = noticesRef.current;
    if (!el) return;
    // The error is the first notice; a capped list scrolled down would hide it.
    el.scrollTop = 0;
    // The sticky bar wraps to 210-244 px at 375 px, so the margin follows its real height.
    el.style.scrollMarginTop = `${(topBarRef.current?.offsetHeight ?? 0) + 8}px`;
    el.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [errors.stage]);
  // A tab stop only while the capped list really scrolls (md up, many notices).
  useEffect(() => {
    const el = noticesRef.current;
    if (el) el.tabIndex = el.scrollHeight > el.clientHeight ? 0 : -1;
  });
  useEffect(() => {
    stepperNavRef.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "auto",
    });
  }, [stage.code]);

  const stageDict = dict.stages[stage.code as keyof Dictionary["stages"]];
  const stepMeta = (id: string) => {
    const steps =
      stageDict && typeof stageDict === "object" && "steps" in stageDict
        ? (stageDict as { steps: Record<string, { label: string; detail: string }> }).steps
        : null;
    return steps?.[id] ?? { label: id, detail: "" };
  };
  const stageName = (code: string) => dict.stages[code as keyof Dictionary["stages"]]?.name ?? code;
  const stageSecureParams: string[] =
    stageDict && "secureParams" in stageDict ? (stageDict.secureParams as string[]) : [];

  // Sub-step checklist: met steps are done, the first unmet one is current and
  // every later unmet step stays locked until it is reached.
  const gapSet = new Set(completionGaps);
  const firstUnmetIndex = stage.steps.findIndex((s) => gapSet.has(s.id));
  const stepRows = stage.steps.map((s, i) => {
    const met = !gapSet.has(s.id);
    if (met) return { ...s, met: true, locked: false, current: false };
    const current = i === firstUnmetIndex;
    return { ...s, met: false, locked: !current, current };
  });
  const currentStep = firstUnmetIndex >= 0 ? stage.steps[firstUnmetIndex] : null;
  const [findingsCount, setFindingsCount] = useSyncedState(props.initialFindingsCount ?? 0);
  const flaggedFiles = useMemo(() => {
    const set = new Set<string>();
    for (const r of recommendations) {
      if (!r.isApplied && r.filePath) set.add(r.filePath);
    }
    return set;
  }, [recommendations]);
  const composerCompact =
    activeCenterTab !== "chat" && !composerExpanded && !loading && input.trim().length === 0;
  const isFocusCanvas = !leftOpen && !rightDesktopOpen;
  const quickStartSteps = useMemo(() => {
    const pending = stepRows.filter((s) => !s.met && !s.locked);
    return (pending.length > 0 ? pending : stepRows).slice(0, 3);
  }, [stepRows]);

  const stageLinks = buildStudioStageLinks(stages, stage.code, lang, project.id);

  const fileKeys = codeArtifacts ? Object.keys(codeArtifacts) : [];
  const currentFile =
    activeFile && codeArtifacts && Object.hasOwn(codeArtifacts, activeFile) ? activeFile : fileKeys[0] ?? null;

  // ---- navigation helpers -------------------------------------------------

  function markStepsChanged(steps: string[]) {
    if (steps.length === 0) return;
    const next = new Set(pendingSteps);
    steps.forEach((s) => next.add(s));
    pendingStore.set([...next]);
  }

  function openStepResult(id: string) {
    setActiveStepResult(id);
    if (pendingSteps.has(id)) {
      const next = new Set(pendingSteps);
      next.delete(id);
      pendingStore.set([...next]);
    }
  }

  /** Tell the user the AI finished and where to look; flag those sub-steps. */
  function notifyChangedSteps(steps?: string[]) {
    if (!steps || steps.length === 0) return;
    markStepsChanged(steps);
    const labels = steps.map((s) => stepMeta(s).label).join(", ");
    addToast("success", dict.studio.aiFinished.replace("{steps}", labels), 9000, {
      label: dict.studio.aiFinishedView,
      onClick: () => openStepResult(steps[0]),
    });
  }

  /** Opens a file (optionally at a line) in the center editor from anywhere. */
  function openFile(file: string, line?: number | null) {
    setActiveFile(file);
    setActiveFix(null);
    setCenterTab(isHandover ? "editor" : "workspace");
    setMobileTab("chat");
    setPanelOpen(false);
    setActiveStepResult(null);
    setReveal((r) => (line != null && line > 0 ? { file, line, nonce: (r?.nonce ?? 0) + 1 } : null));
  }

  function focusComposer() {
    focusAfter(() => {
      setComposerExpanded(true);
      setCenterTab("chat");
      setMobileTab("chat");
      setPanelOpen(false);
    }, "chat-input");
  }

  async function runBriefAnalysis(stepId: AnalysisStepId) {
    if (analysisStepRef.current || briefAiBlocked || briefCardBusy) return;
    analysisStepRef.current = true;
    setAnalysisStepBusy(stepId);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: stepId }),
      });
      const data = (await res.json().catch(() => null)) as ApiError | null;
      if (!res.ok) {
        addToast("error", aiErrorText(data ?? {}, aiReasons(dict), dict.studio.aiGapFailed));
        return;
      }
      setOpenProposalSignal((n) => n + 1);
      router.refresh();
    } catch {
      addToast("error", dict.studio.networkError);
    } finally {
      analysisStepRef.current = false;
      setAnalysisStepBusy(null);
    }
  }

  function openBrief() {
    focusAfter(() => {
      setCenterTab("workspace");
      setMobileTab("chat");
    }, "use-brief");
  }

  function openStackChoice() {
    setCenterTab("workspace");
    setMobileTab("chat");
    setEditBriefSignal({ tab: "needs", field: STACK_FIELD });
  }

  function askAiForStep(stepId: string) {
    // Wizard briefs fill Stage 1 through the proposal endpoint instead of the free chat.
    if (briefFirst && !briefAiBlocked && isAnalysisStepId(stepId)) {
      void runBriefAnalysis(stepId);
      return;
    }
    const meta = stepMeta(stepId);
    setInput(fmt(w.stepPrompt, { step: meta.label, detail: meta.detail }).trim());
    setChatMode("plan");
    focusComposer();
  }

  function fixFinding(f: ScanFinding) {
    setFixTarget({ kind: "finding", id: f.id, title: f.title });
  }

  function startAutoFix(rec: RecommendationRow) {
    setActiveFix(rec);
    setFixDraft(rec.suggestedCode ?? "");
    if (rec.filePath) setActiveFile(rec.filePath);
    setCenterTab(isHandover ? "editor" : "workspace");
    setMobileTab("chat");
    setPanelOpen(false);
  }

  function showPanelTab(tab: PanelTab) {
    setPanelTab(tab);
    setRightDesktopOpen(true);
    setMobileTab("security");
    setPanelOpen(true);
  }

  // ---- data actions -------------------------------------------------------

  /** Merges a structured stage result into local state (build / direct / reparse). */
  function applyStageResult(result: StageResultPayload | null | undefined) {
    if (!result) return;
    const artifacts = result.codeArtifacts;
    if (artifacts) setCodeArtifacts((prev) => ({ ...(prev ?? {}), ...artifacts }));
    if (result.mermaid?.length) setDiagrams(result.mermaid);
    if (result.processes?.length) setProcesses(result.processes);
    if (result.architecture?.length) setArchitecture(result.architecture);
    // For a project made from a brief these are only a proposal until the user accepts them.
    if (props.briefFirst !== true && (result.recommendedStack || result.securityRequirements)) {
      setAnalysisInfo((prev) => ({
        recommendedStack: result.recommendedStack ?? prev?.recommendedStack ?? null,
        securityRequirements: result.securityRequirements ?? prev?.securityRequirements ?? [],
        summary: result.summary ?? prev?.summary ?? "",
      }));
    }
  }

  /**
   * Sends a prompt. `mode` MUST be passed explicitly by any programmatic caller
   * (e.g. the Approve & Build button): reading `chatMode` from state inside this
   * function would capture the value from the render that created the callback,
   * so approving a plan would re-run plan mode instead of build mode.
   */
  async function sendPrompt(text?: string, mode?: ChatMode) {
    const activeMode = mode ?? chatMode;
    const prompt = (text ?? input).trim();
    if (!prompt || loading) return;
    setAreaError("chat", null);
    setStructuredWarning(false);
    setTruncatedWarning(false);
    // Build mode needs an approved plan; don't silently fall back to a plain chat turn.
    if (activeMode === "build" && !activePlan) {
      setAreaError("chat", dict.studio.noApprovedPlan);
      return;
    }

    const plan = activeMode === "build" ? activePlan : null;
    setInput("");
    setLoading(true);
    setBuildLoading(!!plan);
    setBuildResult(null);
    setCenterTab("chat");

    const userMsg: MessageRow = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, userMsg]);
    // On failure the prompt goes back into the composer unless the user already typed a new one.
    const fail = (message: string) => {
      setAreaError("chat", message);
      setMessages((m) => m.filter((x) => x.id !== userMsg.id));
      setInput((cur) => (cur.trim() ? cur : prompt));
    };

    const controller = new AbortController();
    turnAbort.current = controller;
    try {
      const endpoint = activeMode === "plan" ? "/api/chat/plan" : plan ? "/api/chat/build" : "/api/chat";
      const res = await stageFetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          projectStageId: stage.projectStageId,
          prompt,
          ...(plan ? { approvedPlan: plan } : {}),
        }),
      });
      const data = (await res.json()) as ChatResponse;
      if (!res.ok) {
        // The stage or the project changed meanwhile (also finished): show the server's state.
        if (res.status === 409) router.refresh();
        // STAGE_LOCKED already opened the reopen dialog; only hand the prompt back.
        if (data.error === "STAGE_LOCKED" && canReopenHere) {
          setMessages((m) => m.filter((x) => x.id !== userMsg.id));
          setInput((cur) => (cur.trim() ? cur : prompt));
        } else {
          fail(aiErrorText(data, aiReasons(dict), dict.studio.requestFailed));
        }
        return;
      }

      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply ?? "",
          choices: data.choices ?? null,
          createdAt: new Date().toISOString(),
        },
      ]);
      if (data.truncated) setTruncatedWarning(true);

      if (activeMode === "plan") {
        if (data.plan) {
          setActivePlan(data.plan);
          addToast("info", fmt(w.planGenerated, { count: data.plan.actions.length }));
        } else {
          setStructuredWarning(true);
        }
        return;
      }

      applyStageResult(data.result);
      if (data.recommendations?.length) setRecommendations(data.recommendations);

      if (plan) {
        if (!data.result) {
          setStructuredWarning(true);
        } else {
          const changed = Object.keys(data.result.codeArtifacts ?? {});
          const before = codeArtifacts ?? {};
          const filesCreated = changed.filter((f) => !Object.hasOwn(before, f));
          const filesModified = changed.filter((f) => Object.hasOwn(before, f));
          setBuildResult({
            actionsExecuted: plan.actions.length,
            filesCreated,
            filesModified,
            recommendationsCount: data.recommendations?.length ?? 0,
            securityScore: data.securityScore ?? null,
          });
          addToast(
            "success",
            fmt(w.buildComplete, { created: filesCreated.length, modified: filesModified.length }),
          );
          setActivePlan(null);
        }
        setChatMode("plan");
      } else {
        setStructuredWarning(!data.result);
      }
      notifyChangedSteps(data.changedSteps);
      router.refresh();
    } catch {
      if (controller.signal.aborted) {
        setMessages((m) => m.filter((x) => x.id !== userMsg.id));
        setInput((cur) => (cur.trim() ? cur : prompt));
      } else {
        fail(dict.studio.networkError);
      }
    } finally {
      turnAbort.current = null;
      setLoading(false);
      setBuildLoading(false);
    }
  }

  function approvePlan() {
    if (!activePlan || loading) return;
    setChatMode("build");
    void sendPrompt(`Execute the approved plan: ${activePlan.summary}`, "build");
  }

  async function reparse() {
    setReparsing(true);
    setAreaError("chat", null);
    try {
      const res = await stageFetch("/api/chat/reparse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId }),
      });
      const data = (await res.json()) as ChatResponse & { ok?: boolean };
      if (!res.ok || !data.ok) {
        setAreaError("chat", data.message ?? data.error ?? dict.studio.requestFailed);
        return;
      }
      applyStageResult(data.result);
      if (data.plan) setActivePlan(data.plan);
      if (data.recommendations?.length) setRecommendations(data.recommendations);
      setStructuredWarning(false);
      router.refresh();
    } catch {
      setAreaError("chat", dict.studio.networkError);
    } finally {
      setReparsing(false);
    }
  }

  async function completeStage() {
    setCompleting(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch("/api/stages/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId }),
      });
      const data = (await res.json()) as { error?: string; message?: string; gaps?: string[]; code?: string };
      if (!res.ok) {
        if (data.code === "REVIEW_REQUIRED") {
          setReviewOpen(true);
          return;
        }
        // A 409 STAGE_BLOCKED message was localized by stageFetch (stale scan: "scan again").
        setAreaError(
          "stage",
          data.gaps?.length
            ? fmt(w.completeFailedGaps, { gaps: data.gaps.map((g) => stepMeta(g).label).join(", ") })
            : data.message ?? data.error ?? dict.studio.requestFailed,
        );
        return;
      }
      addToast("success", fmt(w.stageCompletedToast, { stage: stageName(stage.code) }));
      if (props.nextStageCode && !isHandover) router.push(`/${lang}/studio/${project.id}/${props.nextStageCode}`, { transitionTypes: ["nav-forward"] });
      else router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setCompleting(false);
    }
  }

  async function markStageOneReviewed() {
    if (reviewBusy) return;
    setReviewBusy(true);
    try {
      const res = await csrfFetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisReviewed: true }),
      });
      const data = (await res.json().catch(() => null)) as (ApiError & { ok?: boolean }) | null;
      if (!res.ok || !data?.ok) {
        addToast("error", aiErrorText(data ?? {}, aiReasons(dict), dict.studio.requestFailed));
        return;
      }
      setReviewOpen(false);
      addToast("success", dict.studio.reviewedToast);
      router.refresh();
    } catch {
      addToast("error", dict.studio.networkError);
    } finally {
      setReviewBusy(false);
    }
  }

  async function reopenStage() {
    setReopening(true);
    setAreaError("stage", null);
    try {
      const res = await csrfFetch("/api/stages/reopen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId }),
      });
      const data = (await res.json().catch(() => null)) as ({ ok?: boolean } & ApiError) | null;
      if (!res.ok || !data?.ok) {
        setAreaError("stage", reopenErrorText(res.status, data, dict));
        return;
      }
      // The reopened stage is the one on screen, so a refresh is the navigation.
      router.refresh();
      reopenedRef.current = true;
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setReopening(false);
      // Closing on failure too, so the error under the action bar is visible.
      setConfirmReopen(false);
    }
  }

  function openReopenDialog() {
    reopenedRef.current = false;
    setConfirmReopen(true);
  }

  function handleStageLocked() {
    if (canReopenHere) openReopenDialog();
    router.refresh();
  }

  /**
   * csrfFetch that turns a STAGE_LOCKED answer for this stage into the reopen dialog instead of a
   * dead end, and swaps the server's English STAGE_LOCKED/STAGE_BLOCKED message for a localized one.
   */
  async function stageFetch(url: string, options?: RequestInit) {
    const res = await csrfFetch(url, options);
    if (res.status !== 409) return res;
    const body = (await res.clone().json().catch(() => null)) as { error?: string; stage?: string } | null;
    const message = stageErrorText(body, stage.code, projectCompleted, {
      readOnly: w.stageReadOnly,
      projectLocked: w.projectLocked,
      otherReadOnly: w.stageReadOnlyOther,
      blocked: w.stageBlocked,
      blockedUnknown: w.stageBlockedUnknown,
      staleScan: w.scanStaleBlocked,
      stageNames: dict.stages,
    });
    if (message === null) return res;
    if (isOwnStageLock(body, stage.code)) handleStageLocked();
    return new Response(JSON.stringify({ ...body, message }), {
      status: res.status,
      headers: res.headers,
    });
  }

  function downloadArtifacts() {
    const link = document.createElement("a");
    link.href = `/api/export/artifacts?projectId=${project.id}`;
    link.click();
  }

  async function toggleApplied(rec: RecommendationRow) {
    const next = !rec.isApplied;
    setAreaError("findings", null);
    try {
      const res = await stageFetch(`/api/recommendations/${rec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isApplied: next }),
      });
      if (!res.ok) {
        setAreaError("findings", dict.studio.requestFailed);
        return;
      }
      setRecommendations((rs) => rs.map((r) => (r.id === rec.id ? { ...r, isApplied: next } : r)));
    } catch {
      setAreaError("findings", dict.studio.networkError);
    }
  }

  /** Fills the business processes (BPMN) for a design stage that ran before they existed. */
  async function generateProcesses() {
    setGeneratingProcesses(true);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/processes`, { method: "POST" });
      const data = (await res.json()) as { processes?: ProcessPlan[]; error?: string; message?: string };
      if (!res.ok || !data.processes) {
        addToast(
          "error",
          data.error === "NO_MODEL_CONFIGURED"
            ? dict.settings.noModels
            : aiErrorText(data, aiReasons(dict), dict.studio.requestFailed),
        );
        return;
      }
      setProcesses(data.processes);
      addToast("success", dict.studio.bpmnGenerated);
    } catch {
      addToast("error", dict.studio.networkError);
    } finally {
      setGeneratingProcesses(false);
    }
  }

  async function saveRecommendationEdit(rec: RecommendationRow, patch: RecommendationEdit) {
    setAreaError("findings", null);
    try {
      const res = await stageFetch(`/api/recommendations/${rec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        setAreaError("findings", dict.studio.requestFailed);
        return;
      }
      setRecommendations((rs) => rs.map((r) => (r.id === rec.id ? { ...r, ...patch } : r)));
    } catch {
      setAreaError("findings", dict.studio.networkError);
    }
  }

  async function applyFix(rec: RecommendationRow) {
    if (!rec.filePath) return;
    const file = rec.filePath;
    // An empty draft falls back to the suggested patch: an accidental wipe is worse than a no-op.
    const content = fixDraft || rec.suggestedCode;
    if (!content) return;
    setAreaError("files", null);
    try {
      const res = await stageFetch("/api/artifacts/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId, file, content }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setAreaError("files", data.message ?? data.error ?? dict.studio.requestFailed);
        return;
      }
      setCodeArtifacts((prev) => ({ ...(prev ?? {}), [file]: content }));
      // Keep the recommendation in step with what was actually applied.
      if (content !== rec.suggestedCode) {
        void stageFetch(`/api/recommendations/${rec.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suggestedCode: content }),
        })
          .then((saved) => {
            if (saved.ok) {
              setRecommendations((rs) =>
                rs.map((r) => (r.id === rec.id ? { ...r, suggestedCode: content } : r)),
              );
            }
          })
          .catch(() => {});
      }
      setActiveFile(file);
      setActiveFix(null);
      if (!rec.isApplied) await toggleApplied({ ...rec, isApplied: false });
      router.refresh();
    } catch {
      setAreaError("files", dict.studio.networkError);
    }
  }

  /** Finds a recommendation's patch: the stored one, or one the AI writes now. */
  async function resolvePatch(rec: RecommendationRow): Promise<RecommendationPatch | null> {
    if (rec.filePath && rec.suggestedCode) {
      return { recommendationId: rec.id, file: rec.filePath, content: rec.suggestedCode };
    }
    try {
      const res = await stageFetch(`/api/projects/${project.id}/fix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectStageId: stage.projectStageId,
          kind: "recommendation",
          targetId: rec.id,
        }),
      });
      const data = (await res.json()) as {
        file?: string;
        content?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.file || typeof data.content !== "string") {
        setAreaError(
          "findings",
          data.error === "NO_MODEL_CONFIGURED"
            ? dict.settings.noModels
            : res.status === 429
              ? dict.studio.rateLimited
              : aiErrorText(data, aiReasons(dict), dict.studio.fixNoPatch),
        );
        return null;
      }
      return { recommendationId: rec.id, file: data.file, content: data.content };
    } catch {
      setAreaError("findings", dict.studio.networkError);
      return null;
    }
  }

  /** Writes the patches and marks those recommendations applied in one request. */
  async function applyPatches(patches: RecommendationPatch[]): Promise<boolean> {
    if (patches.length === 0) return true;
    try {
      const res = await stageFetch(`/api/projects/${project.id}/recommendations/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId, items: patches }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setAreaError(
          "findings",
          res.status === 429
            ? dict.studio.rateLimited
            : data.message ?? data.error ?? dict.studio.requestFailed,
        );
        return false;
      }
    } catch {
      setAreaError("findings", dict.studio.networkError);
      return false;
    }

    const byId = new Map(patches.map((p) => [p.recommendationId, p]));
    setCodeArtifacts((prev) => {
      const next = { ...(prev ?? {}) };
      for (const p of patches) next[p.file] = p.content;
      return next;
    });
    setRecommendations((rs) =>
      rs.map((r) => {
        const p = byId.get(r.id);
        return p ? { ...r, isApplied: true, suggestedCode: p.content, filePath: p.file } : r;
      }),
    );
    return true;
  }

  /** Applies one recommendation for real; the card only claims "applied" once stored. */
  async function applyRecommendation(
    rec: RecommendationRow,
    opts?: { refresh?: boolean },
  ): Promise<boolean> {
    setAreaError("findings", null);
    const patch = await resolvePatch(rec);
    if (!patch) return false;
    const ok = await applyPatches([patch]);
    if (ok && opts?.refresh !== false) router.refresh();
    return ok;
  }

  /** Applies every pending recommendation in the stage, asking for AI patches where needed. */
  async function applyAllFixes() {
    const pending = isCodeStage
      ? recommendations.filter((r) => !r.isApplied)
      : recommendations.filter((r) => r.suggestedCode && r.filePath && !r.isApplied);
    if (pending.length === 0) return;
    setFixingAll(true);
    setAreaError("findings", null);
    setFixProgress({ done: 0, total: pending.length });
    const patches: RecommendationPatch[] = [];
    let failed = 0;
    for (const rec of pending) {
      const patch = await resolvePatch(rec);
      if (patch) patches.push(patch);
      else failed += 1;
      setFixProgress({ done: patches.length + failed, total: pending.length });
    }
    const saved = await applyPatches(patches);
    if (!saved) failed += patches.length;
    setFixingAll(false);
    setFixProgress(null);
    setConfirmFixAll(false);
    if (failed === 0) addToast("success", fmt(w.fixAllDone, { count: patches.length }));
    else if (saved) setAreaError("findings", fmt(w.fixAllFailed, { count: failed }));
    router.refresh();
  }

  /** Sends every open scan finding to the AI in one plan turn (capped at 10). */
  function fixAllWithAi(findings: ScanFinding[]) {
    const capped = findings.slice(0, 10);
    const lines = capped
      .map(
        (f, i) =>
          `${i + 1}. [${f.severity}] ${f.title} (${f.tool}) - ${f.filePath ?? "-"}${f.line != null ? `:${f.line}` : ""}`,
      )
      .join("\n");
    setInput(fmt(w.fixAllPrompt, { count: capped.length, findings: lines }));
    setChatMode("plan");
    focusComposer();
    addToast("info", w.fixAllDraft);
  }

  const dirtyFiles = useMemo(
    () => new Set(Object.keys(drafts).filter((f) => drafts[f] !== codeArtifacts?.[f])),
    [drafts, codeArtifacts],
  );
  const mergedCodeArtifacts = useMemo(
    () => (codeArtifacts ? { ...codeArtifacts, ...drafts } : null),
    [codeArtifacts, drafts],
  );
  const allStagesComplete = stages.every((s) => s.complete);
  // The server locks for the database only a finished project without open problems.
  const canFinalize = projectCompleted && allStagesComplete;
  const finalizeReason =
    projectCompleted && problemStage ? fmt(dict.studio.finalizeNeedsFixing, { stage: problemStageName }) : dict.studio.finalizeNeedsFinish;

  function handleFileChange(file: string, value: string) {
    setDrafts((prev) => ({ ...prev, [file]: value }));
  }

  async function saveFiles(files: string[]) {
    if (files.length === 0) return;
    const payload: Record<string, string> = {};
    for (const file of files) payload[file] = drafts[file] ?? codeArtifacts?.[file] ?? "";
    setSavingFiles(true);
    setAreaError("files", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/artifacts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId, files: payload }),
      });
      const data = (await res.json()) as { error?: string; message?: string; problems?: string[] };
      if (!res.ok) {
        setAreaError("files", data.problems?.join("; ") ?? data.message ?? data.error ?? dict.studio.requestFailed);
        return;
      }
      setCodeArtifacts((prev) => ({ ...(prev ?? {}), ...payload }));
      setDrafts((prev) => {
        const next = { ...prev };
        for (const file of files) delete next[file];
        return next;
      });
      addToast("success", dict.studio.filesSaved);
      router.refresh();
    } catch {
      setAreaError("files", dict.studio.networkError);
    } finally {
      setSavingFiles(false);
    }
  }

  async function restoreSnapshot(snapshotId: string) {
    setRestoringId(snapshotId);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/snapshots/${snapshotId}/restore`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setAreaError("stage", data.message ?? data.error ?? dict.studio.requestFailed);
        return;
      }
      setDrafts({});
      addToast("success", dict.studio.snapshotRestored);
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setRestoringId(null);
    }
  }

  async function toggleFinalize() {
    setDbBusy(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/finalize`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalized: !finalizedAt }),
      });
      const data = (await res.json().catch(() => ({}))) as { finalizedAt?: string | null };
      if (!res.ok) {
        setAreaError("stage", finalizeErrorText(res.status, dict));
        return;
      }
      setFinalizedAt(data.finalizedAt ?? null);
      addToast(
        "success",
        data.finalizedAt ? dict.studio.projectFinalized : dict.studio.projectUnfinalized,
      );
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setDbBusy(false);
    }
  }

  async function createDatabase() {
    setDbBusy(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/database`, { method: "POST" });
      const data = (await res.json()) as { error?: string; database?: DatabaseInfo };
      if (!res.ok) {
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
        return;
      }
      const db = data.database;
      setDatabase(db ? { service: db.service, hostPort: db.hostPort, status: db.status } : null);
      addToast("success", dict.studio.databaseCreated);
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setDbBusy(false);
    }
  }

  async function deleteDatabase() {
    setDbBusy(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}/database`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
        return;
      }
      setDatabase(null);
      addToast("success", dict.studio.databaseDeleted);
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
    } finally {
      setDbBusy(false);
    }
  }

  async function changeOutputLanguage(next: string) {
    setOutputLanguage(next);
    setSavingLanguage(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outputLanguage: next }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
        setOutputLanguage(props.project.outputLanguage);
        return;
      }
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
      setOutputLanguage(props.project.outputLanguage);
    } finally {
      setSavingLanguage(false);
    }
  }

  async function toggleTarget(value: "web" | "mobile") {
    const next = targets.includes(value)
      ? targets.filter((t) => t !== value)
      : [...targets, value];
    // At least one platform must stay selected: the mockup stage needs a target.
    if (next.length === 0) {
      addToast("info", dict.studio.targetsMin);
      return;
    }
    const previous = targets;
    setTargets(next);
    setSavingTargets(true);
    setAreaError("stage", null);
    try {
      const res = await stageFetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targets: next }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
        setTargets(previous);
        return;
      }
      addToast("success", dict.studio.targetsSaved);
      router.refresh();
    } catch {
      setAreaError("stage", dict.studio.networkError);
      setTargets(previous);
    } finally {
      setSavingTargets(false);
    }
  }

  // ---- keyboard shortcuts & command palette ------------------------------

  // Re-registered every render so the handler always sees the latest state.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (mod && e.shiftKey && e.key === "Enter") {
        if (activePlan && !loading) {
          e.preventDefault();
          approvePlan();
        }
        return;
      }
      // `code` (not `key`) so Alt+digit works on macOS, where Option changes the character.
      if (e.altKey && !mod && /^Digit[1-9]$/.test(e.code)) {
        const target = stageLinks[Number(e.code.slice(5)) - 1];
        if (target && !target.locked && !target.active) {
          e.preventDefault();
          router.push(target.href, { transitionTypes: [navDirection(stage.orderIndex, target.orderIndex)] });
        }
        return;
      }
      if (e.key === "Escape" && panelOpen) setPanelOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const panelTabs = panelTabsFor(stage.code);
  const canComplete = completionGaps.length === 0 && !stageAlreadyCompleted;
  const analysisReviewNeeded = isAnalysis && props.analysisReviewed === false && !stageLocked;
  const completeLabel = isHandover ? dict.studio.finishProject : dict.studio.completeStage;
  const commands: PaletteCommand[] = [
    ...stageLinks
      .filter((s) => !s.locked && !s.active)
      .map((s) => ({
        id: `stage-${s.code}`,
        group: w.groupNavigation,
        label: fmt(w.cmdGoStage, { stage: stageName(s.code) }),
        hint: `Alt+${s.orderIndex + 1}`,
        run: () => router.push(s.href, { transitionTypes: [navDirection(stage.orderIndex, s.orderIndex)] }),
      })),
    ...stage.steps.map((s) => ({
      id: `step-${s.id}`,
      group: w.groupSteps,
      label: fmt(w.viewStepResult, { step: stepMeta(s.id).label }),
      run: () => openStepResult(s.id),
    })),
    { id: "focus-chat", group: w.groupActions, label: w.cmdFocusChat, run: focusComposer },
    {
      id: "toggle-surface",
      group: w.groupActions,
      label: dict.settings.themeSwitchCommand,
      run: () => setWorkspaceSurfacePref(surface === "light" ? "dark" : "light"),
    },
    {
      id: "toggle-steps",
      group: w.groupNavigation,
      label: w.cmdToggleSteps,
      run: () => setLeftOpen((o) => !o),
    },
    {
      id: "toggle-security",
      group: w.groupNavigation,
      label: w.cmdToggleSecurity,
      run: () => setRightDesktopOpen((o) => !o),
    },
    {
      id: "reset-panes",
      group: w.groupNavigation,
      label: w.cmdResetPanes,
      run: resetPaneWidths,
    },
    {
      id: "focus-canvas",
      group: w.groupActions,
      label: isFocusCanvas ? w.restorePanels : w.cmdFocusCanvas,
      run: () => {
        if (!leftOpen && !rightDesktopOpen) {
          setLeftOpen(true);
          setRightDesktopOpen(true);
        } else {
          setLeftOpen(false);
          setRightDesktopOpen(false);
        }
      },
    },
    {
      id: "show-workspace",
      group: w.groupActions,
      label: w.cmdShowWorkspace,
      run: () => {
        setCenterTab("workspace");
        setMobileTab("chat");
      },
    },
    {
      id: "show-chat",
      group: w.groupActions,
      label: w.cmdShowChat,
      run: () => {
        setCenterTab("chat");
        setMobileTab("chat");
      },
    },
    ...panelTabs.map((t) => ({
      id: `panel-${t}`,
      group: w.groupActions,
      label: fmt(w.cmdPanel, { tab: panelTabLabel(t, dict) }),
      run: () => showPanelTab(t),
    })),
    ...(canComplete
      ? [{ id: "complete", group: w.groupActions, label: completeLabel, run: () => setConfirmComplete(true) }]
      : []),
    ...(activePlan
      ? [{ id: "approve", group: w.groupActions, label: w.approveBuild, hint: w.approveShortcut, run: approvePlan }]
      : []),
  ];

  const planLabels: PlanCardLabels = {
    planTitle: w.planTitle,
    planMeta: w.planMeta,
    approveBuild: w.approveBuild,
    approveShortcut: w.approveShortcut,
    building: w.building,
    discardPlan: w.discardPlan,
    buildDone: w.buildDone,
    actionsExecuted: w.actionsExecuted,
    filesCreated: w.filesCreated,
    filesModified: w.filesModified,
    newRecommendations: w.newRecommendations,
    viewChanges: w.viewChanges,
    scoreLabel: dict.studio.score,
  };

  const stepResult = activeStepResult
    ? getStepResultContent(activeStepResult, {
        dict,
        stageCode: stage.code,
        label: stepMeta(activeStepResult).label || activeStepResult,
        analysisInfo,
        dataClassification: props.analysisDataClassification,
        recommendations,
        designScreens,
        uiDesign,
        architecture,
        threatModel,
        diagrams,
        processes,
        databaseSchema: props.designDatabaseSchema,
        erdDiagram: props.designErdDiagram,
        authFlowDiagram: props.designAuthFlowDiagram,
        codeArtifacts,
        testingFindings: props.testingFindings,
        testingFixedArtifacts: props.testingFixedArtifacts,
        score: scoreInfo.score,
        handoverManualBook: props.handoverManualBook,
        handoverComplianceReport: props.handoverComplianceReport,
        handoverReleaseChecklist: props.handoverReleaseChecklist,
        onOpenFile: (p) => openFile(p),
        // Its own stack is known already, but Stage 1 has nothing until the brief is used.
        ...(briefUnused ? { analysisInfo: null, emptyText: dict.studio.briefSheet.noResult } : {}),
      })
    : null;

  const reviewContents =
    reviewOpen && isAnalysis
      ? stage.steps.map((s) => {
          const status = props.analysisCoverage?.[s.id as AnalysisStepId];
          const origin =
            status === "catalog"
              ? dict.studio.catalogBasis
              : status === "ai" || status === "needsAi"
                ? dict.studio.aiMade
                : dict.studio.fromChoices;
          return {
            id: s.id,
            label: stepMeta(s.id).label || s.id,
            origin,
            content: getStepResultContent(s.id, {
              dict,
              stageCode: stage.code,
              label: stepMeta(s.id).label || s.id,
              analysisInfo,
              dataClassification: props.analysisDataClassification,
              recommendations,
              designScreens,
              uiDesign,
              architecture,
              threatModel,
              diagrams,
              processes,
              databaseSchema: props.designDatabaseSchema,
              erdDiagram: props.designErdDiagram,
              authFlowDiagram: props.designAuthFlowDiagram,
              codeArtifacts,
              testingFindings: props.testingFindings,
              testingFixedArtifacts: props.testingFixedArtifacts,
              score: scoreInfo.score,
              handoverManualBook: props.handoverManualBook,
              handoverComplianceReport: props.handoverComplianceReport,
              handoverReleaseChecklist: props.handoverReleaseChecklist,
              onOpenFile: (p) => openFile(p),
            }),
          };
        })
      : [];

  const mobileTabs: readonly MobileTab[] = ["navigate", "chat", "security"];
  const mobilePanelId: Record<MobileTab, string> = {
    navigate: "studio-steps",
    chat: "studio-center",
    security: "studio-security-panel",
  };
  const nextStage = props.nextStageCode
    ? { name: stageName(props.nextStageCode), href: `/${lang}/studio/${project.id}/${props.nextStageCode}` }
    : null;
  const showMoreMenu = (stage.code === "development" && designScreens.length > 0) || (isCodeStage && hasCode);

  const codeEditorContent = codeArtifacts ? (
    <>
      {errors.files && (
        <InlineAlert
          className="m-2"
          message={errors.files}
          onDismiss={() => setAreaError("files", null)}
          dismissLabel={w.dismiss}
        />
      )}
      {snapshots.length > 0 && (
        <details className="shrink-0 border-b px-4 py-2">
          <summary className="cursor-pointer select-none text-xs font-medium text-muted-foreground">
            {dict.studio.snapshots} ({snapshots.length})
          </summary>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto pe-2">
            {snapshots.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 border-b py-1 text-[11px] last:border-0"
              >
                <span className="font-mono text-muted-foreground">{s.version}</span>
                <span className="line-clamp-1 flex-1 text-muted-foreground">{s.diffSummary}</span>
                <span className="text-muted-foreground tabular-nums">
                  {s.fileCount} {dict.studio.files}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 shrink-0 px-2 text-[11px]"
                  onClick={() => setConfirmRestore(s)}
                  disabled={restoringId === s.id}
                >
                  {restoringId === s.id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <RotateCcw className="size-3" />
                  )}
                  {dict.studio.restore}
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="min-h-0 flex-1">
        <CodeWorkspace
          files={mergedCodeArtifacts ?? codeArtifacts}
          activeFile={currentFile}
          onSelectFile={(f) => {
            setActiveFile(f);
            setActiveFix(null);
          }}
          dirty={dirtyFiles}
          flaggedFiles={flaggedFiles}
          onChange={handleFileChange}
          onSave={(f) => saveFiles([f])}
          onSaveAll={() => saveFiles([...dirtyFiles])}
          saving={savingFiles}
          variant="studio"
          emptyLabel={dict.studio.emptyFiller}
          loadingLabel={dict.studio.loadingEditor}
          revealLine={reveal && reveal.file === currentFile ? reveal.line : null}
          revealKey={reveal?.nonce}
          editorOverride={
            activeFix?.suggestedCode && activeFix.filePath ? (
              <div className="flex h-full flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-success/5 px-4 py-2">
                  <span className="text-xs font-semibold text-success">
                    {dict.studio.suggestedFixTitle}
                    {activeFix.nistControl?.taskCode ?? "NIST"} · {activeFix.filePath}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setActiveFix(null)}>
                      <X className="size-3" /> {dict.studio.rejectFix}
                    </Button>
                    <Button size="sm" onClick={() => applyFix(activeFix)}>
                      <CheckCheck className="size-3" /> {dict.studio.applyFix}
                    </Button>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <MonacoDiff
                    original={codeArtifacts[activeFix.filePath] ?? ""}
                    modified={fixDraft}
                    language={inferLanguage(activeFix.filePath)}
                    onChangeModified={setFixDraft}
                  />
                </div>
              </div>
            ) : undefined
          }
          labels={{
            unsaved: dict.studio.unsavedFiles,
            save: dict.studio.save,
            saveAll: dict.studio.saveAll,
            terminal: dict.studio.terminal,
            explorer: dict.studio.explorer,
            preview: dict.studio.preview,
            saved: dict.studio.allSaved,
            filterFiles: w.filterFiles,
            filesCount: w.filesCount,
          }}
        />
      </div>
    </>
  ) : null;

  return (
    <div className="flex h-auto min-h-0 flex-col md:h-[calc(100dvh-3.5rem)]">
      <h1 ref={stageTitleRef} tabIndex={-1} className="sr-only">
        {project.name} - {stageName(stage.code)}
      </h1>
      {/* Top bar + stepper + next action */}
      <div
        ref={topBarRef}
        className="sticky top-0 z-30 border-b backdrop-blur-md border-[var(--border-subtle)] bg-[var(--header-bg)] shadow-[var(--fuse-topbar-shadow)]"
        style={{ viewTransitionName: "studio-topbar" }}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 px-3 py-1.5 short:py-1 min-[1200px]:flex min-[1200px]:items-center min-[1200px]:justify-between min-[1200px]:gap-2 min-[1360px]:grid min-[1360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[1360px]:gap-3">
          <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-1.5 text-sm min-[1200px]:shrink-0 min-[1360px]:justify-self-start">
            <Link
              href={`/${lang}/dashboard`}
              transitionTypes={["nav-back"]}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground border-[var(--border-strong)] bg-[var(--surface-inset)] hover:border-[var(--accent-mid)]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {dict.studio.back}
            </Link>
            <span aria-hidden="true" className="select-none text-muted-foreground/50">/</span>
            <ViewTransition name={`project-title-${project.id}`} share="morph" default="none">
              <Link href={`/${lang}/studio/${project.id}`} transitionTypes={["nav-back"]} className="max-w-[10rem] min-[1360px]:max-w-[11rem] 2xl:max-w-[14rem] truncate font-semibold text-foreground hover:text-primary">{project.name}</Link>
            </ViewTransition>
            <div className="relative shrink-0" ref={projectMenuRef}>
              <button
                type="button"
                aria-label={w.projectMenu}
                aria-haspopup="menu"
                aria-expanded={projectMenuOpen}
                title={w.projectMenu}
                onClick={() => setProjectMenuOpen((o) => !o)}
                className="inline-flex size-6 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground transition-colors hover:border-[var(--accent-mid)] hover:text-foreground"
              >
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </button>
              {projectMenuOpen && (
                <div
                  role="menu"
                  aria-label={w.projectMenu}
                  className="card-elevated absolute start-0 top-[calc(100%+4px)] z-50 w-52 rounded-xl border border-[var(--border-strong)] bg-popover p-1 text-xs text-popover-foreground shadow-lg"
                >
                  <Link
                    href={`/${lang}/studio/${project.id}`}
                    role="menuitem"
                    onClick={() => setProjectMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition-colors hover:bg-muted"
                  >
                    <FolderOpen className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span>{w.projectOverview}</span>
                  </Link>
                  <Link
                    href={`/${lang}/studio/${project.id}/controls`}
                    role="menuitem"
                    onClick={() => setProjectMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition-colors hover:bg-muted"
                  >
                    <ShieldCheck className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span>{w.projectControls}</span>
                  </Link>
                  <Link
                    href={`/${lang}/studio/${project.id}/activity`}
                    role="menuitem"
                    onClick={() => setProjectMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition-colors hover:bg-muted"
                  >
                    <Activity className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span>{w.projectActivity}</span>
                  </Link>
                  <Link
                    href={`/${lang}/guide`}
                    role="menuitem"
                    onClick={() => setProjectMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition-colors hover:bg-muted"
                  >
                    <BookOpen className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" />
                    <span>{dict.nav.guide}</span>
                  </Link>
                </div>
              )}
            </div>
            <Badge variant="secondary" className="border border-[var(--border-strong)] bg-background text-[var(--accent-ink)]">{project.version}</Badge>
            {project.outputLanguage !== "en" && <Badge variant="outline">{project.outputLanguage.toUpperCase()}</Badge>}
          </div>

          <div className="col-span-2 row-start-2 flex min-w-0 justify-center min-[1200px]:mx-auto min-[1200px]:flex-1 min-[1360px]:col-span-1 min-[1360px]:col-start-2 min-[1360px]:row-start-1">
            <StageStepper dict={dict} links={stageLinks} currentOrderIndex={stage.orderIndex} navRef={stepperNavRef} />
          </div>

          <Button
            size="sm"
            variant="ghost"
            className={cn(
              "col-start-2 row-start-1 hidden h-8 shrink-0 gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:ring-1 focus-visible:ring-offset-0 md:inline-flex min-[1360px]:col-start-3 min-[1360px]:justify-self-end",
              panelOpen || rightDesktopOpen
                ? "border-[var(--accent-mid)]/55 bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:border-[var(--accent-mid)] hover:bg-[var(--accent-soft)]"
                : "border-[var(--border-strong)] bg-[var(--surface-inset)] text-foreground hover:border-[var(--accent-mid)] hover:bg-secondary/80",
            )}
            onClick={() => {
              if (typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches) {
                setRightDesktopOpen((o) => !o);
              } else {
                setPanelOpen((o) => !o);
              }
            }}
            aria-controls="studio-security-panel"
            aria-expanded={panelOpen || rightDesktopOpen}
          >
            {rightDesktopOpen ? (
              <PanelRightOpen className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
            )}
            <span>{dict.studio.securityPanel}</span>
          </Button>
        </div>

        <NextActionBar
          dict={dict}
          stageCompleted={stageLocked}
          projectCompleted={!canReopenHere}
          lockedText={lockedNote}
          onReopen={openReopenDialog}
          onRescan={rescanFirst && stage.code === "testing" ? () => showPanelTab("findings") : undefined}
          isHandover={isHandover}
          gaps={completionGaps.map((g) => ({ id: g, label: stepMeta(g).label }))}
          currentStep={currentStep ? { id: currentStep.id, label: stepMeta(currentStep.id).label } : null}
          // A stage blocked by a stale scan would only bounce the user back here.
          nextStage={stageAlreadyCompleted || projectCompleted ? nextStage : null}
          completing={completing}
          onComplete={() => setConfirmComplete(true)}
          onAskAi={askAiForStep}
          onViewResult={openStepResult}
          reviewRequired={analysisReviewNeeded}
          onReview={() => setReviewOpen(true)}
          briefStep={
            briefUnused || (briefFirst && props.briefWaiting)
              ? { text: briefUnused ? dict.studio.briefSheet.nextUse : dict.studio.briefSheet.nextPending, onOpen: openBrief }
              : undefined
          }
          aiDisabled={briefFirst && (briefAiBlocked || analysisStepBusy !== null || briefCardBusy)}
          aiBusyStep={analysisStepBusy}
          problems={
            Boolean(errors.stage) ||
            testingProblems ||
            rescanFirst ||
            finished.kind !== "none" ||
            (Boolean(syncRepo) && project.githubSync.last?.ok === false)
          }
          stepAction={
            briefFirst && props.hasModel === false && currentStep?.id === "stack"
              ? { label: dict.studio.briefSheet.ownStack, onClick: openStackChoice }
              : undefined
          }
        />

        {/* Mobile tab bar */}
        <div
          role="tablist"
          aria-label={w.studioPanels}
          className="flex border-t md:hidden"
          onKeyDown={(e) => tabKeyNav(e, mobileTabs, mobileTab, setMobileTab)}
        >
          {mobileTabs.map((tab) => {
            const Icon = tab === "navigate" ? ListChecks : tab === "chat" ? Bot : ShieldCheck;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mobileTab === tab}
                aria-controls={mobilePanelId[tab]}
                tabIndex={mobileTab === tab ? 0 : -1}
                onClick={() => setMobileTab(tab)}
                className={cn(
                  "relative flex min-h-10 flex-1 items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium transition-colors",
                  mobileTab === tab ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {mobileTab === tab && (
                  <m.span
                    layoutId="mobile-tab-indicator"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    aria-hidden="true"
                  />
                )}
                <Icon className="size-3.5" aria-hidden="true" />
                {tab === "navigate"
                  ? dict.studio.subSteps
                  : tab === "chat"
                    ? dict.studio.chatTitle
                    : dict.studio.securityPanel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notices: not sticky, most important first; from md up capped with their own scroll so the panes keep their room. */}
      <div
        ref={noticesRef}
        role="region"
        aria-label={w.noticesLabel}
        className="shrink-0 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:max-h-[30dvh] md:overflow-y-auto md:short:max-h-[20dvh] empty:hidden"
      >
        {errors.stage && (
          <InlineAlert
            className="mx-4 mb-2"
            message={errors.stage}
            onDismiss={() => setAreaError("stage", null)}
            dismissLabel={w.dismiss}
          />
        )}
        {testingProblems && (
          <InlineAlert className="mx-4 mb-2" tone="warning" message={w.testingReopenToFix}>
            <Button size="sm" variant="outline" className="ms-2 h-7" onClick={openReopenDialog}>
              {w.reopenStage}
            </Button>
          </InlineAlert>
        )}
        {problemStage && (
          <InlineAlert
            className="mx-4 mb-2"
            tone="warning"
            message={
              problemStage !== stage.code
                ? fmt(w.finishedProblemsAt, { stage: problemStageName })
                : stage.code === "testing"
                  ? w.testingFinishedProblems
                  : w.finishedProblemsHere
            }
          >
            {finished.kind === "reopen" && problemStage === stage.code && (
              <Button size="sm" variant="outline" className="ms-2 h-7" onClick={openReopenDialog}>
                {w.reopenStage}
              </Button>
            )}
            {problemStage !== stage.code && (
              <Button asChild size="sm" variant="outline" className="ms-2 h-7">
                <Link href={`/${lang}/studio/${project.id}/${problemStage}`}>{fmt(w.goToStage, { stage: problemStageName })}</Link>
              </Button>
            )}
          </InlineAlert>
        )}
        {staleTesting && (
          <InlineAlert className="mx-4 mb-2" tone="warning" message={w.scanStaleGap}>
            <Button size="sm" variant="outline" className="ms-2 h-7" onClick={() => showPanelTab("findings")}>
              {dict.studio.scanRun}
            </Button>
          </InlineAlert>
        )}
        {finished.kind === "rescan" && !staleTesting && (
          <InlineAlert className="mx-4 mb-2" tone="warning" message={w.reopenRescanFirst}>
            <Button asChild size="sm" variant="outline" className="ms-2 h-7">
              <Link href={`/${lang}/studio/${project.id}/testing`}>{fmt(w.goToStage, { stage: dict.stages.testing.name })}</Link>
            </Button>
          </InlineAlert>
        )}
        {props.reopenedFrom && !stageAlreadyCompleted && (
          <InlineAlert className="mx-4 mb-2" tone="info" message={fmt(w.reopenPendingNotice, { stage: stageName(props.reopenedFrom) })} />
        )}
        {/* Every stage but Handover: the offer or the switch plus failures. */}
        {syncRepo && (
          <GithubSyncStatus
            key={`${syncRepo}|${String(project.githubSync.auto)}`}
            className="mx-4 mb-2"
            projectId={project.id}
            repo={syncRepo}
            sync={project.githubSync}
            stageLabel={stageName}
            dict={dict}
            compact
          />
        )}
      </div>

      {/* Body: collapsible & resizable panes on md/xl, drawer for security on md..xl, stacked tabs on phones */}
      <div
        style={
          {
            "--studio-left-w": `${effectiveLeftWidth}px`,
            "--studio-right-w": `${effectiveRightWidth}px`,
          } as React.CSSProperties
        }
        className={cn(
          "grid min-h-0 flex-1 grid-cols-1",
          codeSurfaceMinHeight && "md:[@media(max-height:820px)]:overflow-y-auto",
          dragWidths !== null && "select-none",
          leftOpen && "md:grid-cols-[var(--studio-left-w)_minmax(0,1fr)]",
          leftOpen && rightDesktopOpen && "xl:grid-cols-[var(--studio-left-w)_minmax(0,1fr)_var(--studio-right-w)]",
          !leftOpen && rightDesktopOpen && "xl:grid-cols-[minmax(0,1fr)_var(--studio-right-w)]",
        )}
      >
        {/* Left: sub-steps & deliverables */}
        <aside
          id="studio-steps"
          className={cn(
            "relative flex min-h-0 min-w-0 flex-col border-b border-[var(--border-subtle)] bg-background md:overflow-hidden md:border-b-0 md:border-e",
            mobileTab !== "navigate" && "max-md:hidden",
            !leftOpen && "md:hidden",
          )}
        >
          <PaneResizeHandle
            side="left"
            width={effectiveLeftWidth}
            min={MIN_LEFT_PANE_WIDTH}
            max={MAX_LEFT_PANE_WIDTH}
            defaultWidth={DEFAULT_LEFT_PANE_WIDTH}
            label={w.resizeStepsPanel}
            className="hidden md:block"
            onDragStart={() => setDragWidths({ left: effectiveLeftWidth, right: effectiveRightWidth })}
            onDragWidth={(next) =>
              setDragWidths((prev) => ({ left: next, right: prev?.right ?? effectiveRightWidth }))
            }
            onCommit={(next) => {
              setDragWidths(null);
              studioPaneStore.set({ left: next, right: savedPaneWidths.right });
            }}
          />
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] border-[var(--border-subtle)] bg-card text-muted-foreground">
            <span className="flex min-w-0 items-center gap-2">
              <Hallmark stage={((stage.orderIndex % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
              <span className="truncate font-mono">
                {fmt(dict.game.level, { n: stage.orderIndex + 1 })} · {dict.game.quests}
              </span>
            </span>
            <Badge variant="secondary" className="shrink-0 text-[11px] font-semibold tabular-nums bg-secondary text-foreground border border-[var(--border-subtle)]">
              {stepRows.filter((s) => s.met).length}/{stepRows.length}
            </Badge>
          </div>
          <div className="h-[3px] w-full shrink-0 bg-background" aria-hidden="true">
            <div
              className="h-full transition-[width] duration-300 bg-[linear-gradient(90deg,var(--primary)_0%,var(--accent-mid)_100%)]"
              style={{
                width: `${Math.round((stepRows.filter((s) => s.met).length / Math.max(1, stepRows.length)) * 100)}%`,
              }}
            />
          </div>
          <p className="border-b px-3.5 py-1.5 text-[11px] text-muted-foreground border-[var(--border-subtle)] bg-[var(--surface-inset)]">{dict.studio.subStepsHint}</p>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 max-md:flex-none max-md:overflow-visible">
            <ol aria-label={dict.studio.subSteps} className="space-y-2">
              {stepRows.map((s, idx) => {
                const meta = stepMeta(s.id);
                const changed = pendingSteps.has(s.id);
                return (
                  <li
                    key={s.id}
                    className={cn(
                      "rounded-[10px] border p-2.5 transition-[border-color,background-color,box-shadow] duration-150",
                      s.current
                        ? "border-l-[3px] bg-card shadow-[var(--fuse-sheen,none),var(--fuse-shadow-soft)] border-[var(--accent-ring)] border-l-[var(--accent-mid)] bg-[image:var(--surface-active-gradient)]"
                        : s.met
                          ? "border-success/35 bg-card/85 shadow-[var(--fuse-sheen,none)] hover:border-success/55 hover:bg-card"
                          : s.locked
                            ? "border-[var(--border-subtle)] bg-[var(--surface-inset)]"
                            : "border-[var(--border-subtle)] bg-card/70 shadow-[var(--fuse-sheen,none)] hover:border-[var(--border-strong)] hover:bg-card",
                    )}
                    aria-current={s.current ? "step" : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {/* Pops only when the status changes; the loaded checklist stays still. */}
                        <AnimatePresence initial={false}>
                          <m.span
                            key={s.met ? "met" : s.locked ? "locked" : "open"}
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 500, damping: 25 }}
                            className="flex size-5 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-background"
                          >
                            {s.met ? (
                              <PixelIcon name="check" className="text-success" />
                            ) : s.locked ? (
                              <PixelIcon name="lock" className="text-muted-foreground" />
                            ) : (
                              <CircleDot className="size-3.5 text-primary" aria-hidden="true" />
                            )}
                          </m.span>
                        </AnimatePresence>
                        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openStepResult(s.id)}
                        className={cn(
                          "relative inline-flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                          s.met
                            ? "border-success/40 bg-success/10 text-success hover:border-success/70"
                            : s.current
                              ? "border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:border-[var(--accent-mid)]"
                              : s.locked
                                ? "border-[var(--border-subtle)] bg-[var(--surface-sub)] text-muted-foreground hover:text-foreground"
                                : "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground hover:border-[var(--accent-mid)] hover:text-[var(--accent-ink)]",
                        )}
                        title={
                          changed
                            ? `${dict.studio.stepChanged}: ${meta.label}`
                            : fmt(w.viewStepResult, { step: meta.label })
                        }
                        aria-label={
                          changed
                            ? `${dict.studio.stepChanged}: ${meta.label}`
                            : fmt(w.viewStepResult, { step: meta.label })
                        }
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        {changed && (
                          <span
                            className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                    <p
                      className={cn(
                        "mt-1.5 text-xs font-semibold leading-snug",
                        s.locked ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {meta.label}
                      {s.locked && <span className="sr-only"> ({dict.studio.overview.locked})</span>}
                    </p>
                    {s.current && (
                      <span className="mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                        {dict.studio.advanceCriteria}
                      </span>
                    )}
                    {meta.detail && (
                      <p className="mt-1 hidden text-[11px] leading-relaxed text-muted-foreground md:block">{meta.detail}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {s.nistTasks.map((t) => (
                        <Badge key={t} variant="secondary" className="border font-mono text-[11px] border-[var(--border-subtle)] bg-card text-foreground">
                          {t}
                        </Badge>
                      ))}
                      {s.isoControls.map((iso) => (
                        <Badge key={iso} variant="outline" className="font-mono text-[11px] border-border/55 text-muted-foreground">
                          {iso}
                        </Badge>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        {/* Center: results & editor / chat, composer always visible */}
        <section
          id="studio-center"
          className={cn(
            "relative flex min-h-0 min-w-0 flex-col bg-background",
            codeSurfaceMinHeight && "md:[@media(max-height:820px)]:min-h-[360px]",
            mobileTab !== "chat" && "max-md:hidden",
          )}
        >
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-1.5 border-[var(--border-subtle)] bg-[var(--surface-inset)]">
            <div className="hidden items-center gap-1 md:inline-flex">
              <Button
                size="icon"
                variant="ghost"
                className="size-7 border border-[var(--border-subtle)] bg-card"
                onClick={() => setLeftOpen((o) => !o)}
                aria-expanded={leftOpen}
                aria-label={w.toggleStepsPanel}
                title={w.toggleStepsPanel}
              >
                {leftOpen ? <PanelLeftClose className="size-3.5" /> : <PanelLeftOpen className="size-3.5" />}
              </Button>
              <Button
                size={isFocusCanvas ? "sm" : "icon"}
                variant={isFocusCanvas ? "secondary" : "ghost"}
                className={cn(
                  "hidden border border-[var(--border-subtle)] bg-card xl:inline-flex",
                  isFocusCanvas ? "h-7 gap-1.5 px-2.5 text-xs" : "size-7",
                )}
                onClick={() => {
                  if (isFocusCanvas) {
                    setLeftOpen(true);
                    setRightDesktopOpen(true);
                  } else {
                    setLeftOpen(false);
                    setRightDesktopOpen(false);
                  }
                }}
                aria-pressed={isFocusCanvas}
                aria-label={isFocusCanvas ? w.restorePanels : w.focusCanvas}
                title={isFocusCanvas ? w.restorePanels : w.focusCanvas}
              >
                {isFocusCanvas ? (
                  <>
                    <Minimize2 className="size-3.5" aria-hidden="true" />
                    <span>{w.exitFocusCanvas}</span>
                  </>
                ) : (
                  <Maximize2 className="size-3.5" aria-hidden="true" />
                )}
              </Button>
            </div>
            <div
              role="tablist"
              aria-label={w.centerTabs}
              className="flex rounded-lg border p-0.5 border-[var(--border-strong)] bg-card"
              onKeyDown={(e) => tabKeyNav(e, centerTabs, activeCenterTab, setCenterTab)}
            >
              {centerTabs.map((t) => {
                const selected = activeCenterTab === t;
                const Icon = t === "workspace" ? (isHandover ? Rocket : FileCode2) : t === "editor" ? FileCode2 : Bot;
                const tabLabel =
                  t === "workspace"
                    ? isHandover
                      ? w.tabDeliverables
                      : isCodeStage
                        ? w.tabWorkspace
                        : w.tabResultsOnly
                    : t === "editor"
                      ? w.tabCode
                      : w.tabChat;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    id={`center-tab-${t}`}
                    aria-selected={selected}
                    aria-controls={`center-panel-${t}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setCenterTab(t)}
                    className={cn(
                      "relative isolate flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      selected ? "text-[var(--accent-ink)]" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {selected && (
                      <m.span
                        layoutId="center-tab-indicator"
                        className="absolute inset-0 -z-10 rounded-md bg-secondary ring-1 ring-inset ring-[var(--accent-ring)]"
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="size-3.5" aria-hidden="true" />
                    {tabLabel}
                    {t === "chat" && messages.length > 0 && (
                      <span className="text-[11px] tabular-nums opacity-70">{messages.length}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="ms-auto flex flex-wrap items-center gap-2">
              {stage.code === "development" && hasCode && (
                <Button size="sm" onClick={() => setShowRun(true)}>
                  <Play className="size-3.5" /> {dict.studio.runApp}
                </Button>
              )}
              {(stage.code === "development" || isHandover) && (
                <>
                  {finalizedAt && <Badge variant="secondary">{dict.studio.finalizedLabel}</Badge>}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={toggleFinalize}
                    disabled={dbBusy || (!finalizedAt && !canFinalize)}
                    aria-describedby={!finalizedAt && !canFinalize ? finalizeReasonId : undefined}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {finalizedAt ? dict.studio.unfinalizeProject : dict.studio.finalizeProject}
                  </Button>
                  {!finalizedAt && !canFinalize && (
                    <span id={finalizeReasonId} className="text-[11px] text-muted-foreground">{finalizeReason}</span>
                  )}
                  {finalizedAt && !database && (
                    <Button size="sm" onClick={createDatabase} disabled={dbBusy}>
                      {dbBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Database className="size-3.5" />}
                      {dict.studio.createDatabase}
                    </Button>
                  )}
                  {database && (
                    <span className="flex items-center gap-1">
                      <Badge variant="success" className="tabular-nums">
                        <Database className="size-3" aria-hidden="true" /> {database.service} :{database.hostPort}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        onClick={() => setConfirmDeleteDb(true)}
                        disabled={dbBusy}
                        title={dict.studio.deleteDatabase}
                        aria-label={dict.studio.deleteDatabase}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </span>
                  )}
                </>
              )}
              {isDesign && !stageLocked && (
                <Button size="sm" variant="outline" onClick={() => setShowDesignCanvas(true)}>
                  <Layout className="size-3.5" /> {dict.studio.designStudioOpen}
                  {designScreens.length > 0 && (
                    <Badge variant="secondary" className="ms-1 tabular-nums">
                      {designScreens.length}
                    </Badge>
                  )}
                </Button>
              )}
              {showMoreMenu && (
                <div className="relative" ref={moreBtnRef}>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    aria-label={w.moreActions}
                    aria-haspopup="menu"
                    aria-expanded={moreOpen}
                    title={w.moreActions}
                    onClick={toggleMoreMenu}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                  {moreOpen &&
                    morePos &&
                    createPortal(
                      <div
                        ref={moreMenuRef}
                        role="menu"
                        onKeyDown={menuKeyNav}
                        style={{ top: morePos.top, right: morePos.right }}
                        className="fixed z-[90] w-64 rounded-md border bg-card p-1 text-xs shadow-lg"
                      >
                        {stage.code === "development" && designScreens.length > 0 && (
                          <button
                            type="button"
                            role="menuitem"
                            disabled={loading}
                            onClick={() => {
                              setMoreOpen(false);
                              void sendPrompt(
                                "Implement the approved Design Studio designs as real pages/routes in the generated source code. Create one page/component per approved screen and match its layout, sections, colors, typography, and visible copy exactly. Return the full structured stage_result JSON with codeArtifacts.",
                                "direct",
                              );
                            }}
                            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start hover:bg-muted disabled:opacity-50"
                          >
                            <Layout className="size-3.5 shrink-0" />
                            <span className="flex-1">{dict.studio.implementDesigns}</span>
                            <Badge variant="secondary" className="tabular-nums">
                              {designScreens.length}
                            </Badge>
                          </button>
                        )}
                        {isCodeStage && hasCode && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoreOpen(false);
                              downloadArtifacts();
                            }}
                            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start hover:bg-muted"
                          >
                            <Download className="size-3.5 shrink-0" />
                            <span className="flex-1">{dict.studio.downloadArtifacts}</span>
                          </button>
                        )}
                      </div>,
                      document.body,
                    )}
                </div>
              )}
            </div>
          </div>

          {/* Results & deliverables panel */}
          <div
            role="tabpanel"
            id="center-panel-workspace"
            aria-labelledby="center-tab-workspace"
            className={cn(
              "min-h-0 min-w-0 flex-1",
              isCodeStage && hasCode
                ? "flex flex-col max-md:h-[70dvh] max-md:flex-none"
                : "overflow-y-auto",
              activeCenterTab !== "workspace" && "hidden",
            )}
          >
            {isAnalysis && (
              <div className="space-y-4 p-4">
                {briefFirst && props.analysisCoverage && props.wizardHelp && props.brief && (
                  <StageOneBrief
                    lang={lang}
                    dict={dict}
                    help={props.wizardHelp}
                    projectId={project.id}
                    readOnly={stageLocked}
                    hasModel={props.hasModel !== false}
                    used={!briefUnused}
                    waiting={props.briefWaiting ?? null}
                    coverage={props.analysisCoverage}
                    proposal={props.analysisProposal ?? null}
                    analysisReviewed={props.analysisReviewed !== false}
                    brief={props.brief}
                    openEditSignal={editBriefSignal}
                    openProposalSignal={openProposalSignal}
                    externalBusy={analysisStepBusy !== null}
                    onBusyChange={setBriefCardBusy}
                    onRefresh={() => router.refresh()}
                    onSaved={() => router.refresh()}
                    onOpenStep={openStepResult}
                  />
                )}
                <div className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-[12px] border bg-card px-4 py-3 border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2.5 text-xs font-semibold">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-foreground border border-[var(--border-subtle)]">
                      <Languages className="size-4" aria-hidden="true" />
                    </span>
                    {dict.studio.outputLanguage}
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      name="outputLanguage"
                      value={outputLanguage}
                      onValueChange={changeOutputLanguage}
                      disabled={savingLanguage}
                    >
                      <SelectTrigger
                        id="studioOutputLanguage"
                        aria-label={dict.studio.outputLanguage}
                        className="h-8 w-full max-w-[160px] text-xs border-[var(--border-strong)] bg-background"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(dict.dashboard.languages).map(([code, label]) => (
                          <SelectItem key={code} value={code}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {savingLanguage && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
                  </div>
                </div>
                {/* On a brief-based project the platforms are part of the brief. */}
                {!briefFirst && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex items-center justify-between gap-2 px-4 py-2.5">
                      <span className="flex items-center gap-1.5">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.targetsTitle}</h3>
                        <HelpTip
                          text={dict.studio.targetsHint}
                          label={dict.a11y.help}
                          className="[&_button]:text-[var(--accent-ink)] [&_button:hover]:text-foreground"
                        />
                      </span>
                      {savingTargets && <Loader2 className="size-3.5 animate-spin text-[var(--accent-ink)]" />}
                    </div>
                    <div className="p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(
                          [
                            { value: "web", icon: Globe, label: dict.studio.targetWeb, detail: dict.studio.targetWebDetail },
                            { value: "mobile", icon: Smartphone, label: dict.studio.targetMobile, detail: dict.studio.targetMobileDetail },
                          ] as const
                        ).map(({ value, icon: Icon, label, detail }) => {
                          const active = targets.includes(value);
                          return (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={active}
                              disabled={savingTargets}
                              onClick={() => toggleTarget(value)}
                              className={`flex items-start gap-3 rounded-[10px] border p-3.5 text-left transition-all ${
                                active
                                  ? "ring-1 ring-inset ring-[var(--accent-ring)] border-[var(--accent-mid)] bg-secondary"
                                  : "hover:bg-muted/50 border-[var(--border-subtle)] bg-[var(--surface-sub)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                                  active
                                    ? "bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)]"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <Icon className="size-4" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-foreground">{label}</span>
                                  {active && (
                                    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                                      <CheckCircle2 className="size-3" aria-hidden="true" />
                                      {dict.studio.targetActive}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2.5 text-xs text-muted-foreground">{dict.studio.targetsHint}</p>
                    </div>
                  </div>
                )}
                {/* Without a stack its sub-step in the card above offers the ways to one. */}
                {(!briefFirst || (!briefUnused && analysisInfo?.recommendedStack)) && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.stackTitle}</h3>
                      {analysisInfo?.recommendedStack && (
                        <Badge variant={analysisInfo.decidedByUser ? "success" : "info"}>
                          {analysisInfo.decidedByUser
                            ? dict.studio.userStackLabel
                            : props.analysisCoverage?.stack === "brief" || props.analysisCoverage?.stack === "catalog"
                              ? dict.studio.fromChoices
                              : dict.studio.aiMade}
                        </Badge>
                      )}
                    </div>
                    <div className="p-4">
                      {analysisInfo?.recommendedStack ? (
                        <div className="space-y-3">
                          <dl className="grid gap-2 font-mono text-xs sm:grid-cols-2">
                            {Object.entries(analysisInfo.recommendedStack).map(([k, v]) => (
                              <div key={k} className="rounded-lg border px-3 py-2 border-[var(--border-subtle)] bg-[var(--surface-inset)]">
                                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                                <dd className="mt-0.5 font-semibold text-foreground">{Array.isArray(v) ? v.join(", ") : String(v)}</dd>
                              </div>
                            ))}
                          </dl>
                          {analysisInfo.decidedByUser && analysisInfo.aiStack && (
                            <div className="rounded-lg border border-[var(--border-subtle)] bg-background p-3">
                              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                {dict.studio.aiStackLabel}
                              </p>
                              <dl className="grid gap-2 font-mono text-xs sm:grid-cols-2">
                                {Object.entries(analysisInfo.aiStack).map(([k, v]) => (
                                  <div key={k} className="rounded-lg border px-3 py-2 border-[var(--border-subtle)] bg-[var(--surface-inset)]">
                                    <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                                    <dd className="mt-0.5 font-semibold text-foreground">{Array.isArray(v) ? v.join(", ") : String(v)}</dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">{dict.studio.askAnalyze}</p>
                      )}
                    </div>
                  </div>
                )}
                {analysisInfo?.securityRequirements && analysisInfo.securityRequirements.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.securityRequirementsTitle}</h3>
                      <Badge variant={props.analysisCoverage?.security === "ai" ? "info" : "success"}>
                        {props.analysisCoverage?.security === "ai" ? dict.studio.aiMade : dict.studio.fromChoices}
                      </Badge>
                    </div>
                    <div className="p-4">
                      <NumberedList items={analysisInfo.securityRequirements} tone="success" />
                    </div>
                  </div>
                )}
                {props.analysisDataClassification.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{w.dataTitle}</h3>
                      <Badge variant={props.analysisCoverage?.data === "ai" ? "info" : "success"}>
                        {props.analysisCoverage?.data === "ai" ? dict.studio.aiMade : dict.studio.fromChoices}
                      </Badge>
                    </div>
                    <div className="p-4">
                      <DataClassificationTable items={props.analysisDataClassification} dict={dict} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {isDesign && (
              <div className="space-y-4 p-4">
                {designScreens.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex items-center justify-between gap-2 px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.designStudioTitle}</h3>
                      {!stageLocked && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 border-[var(--accent-ring)] bg-[var(--surface-inset)] text-[var(--accent-ink)] hover:bg-secondary hover:text-foreground"
                          onClick={() => setShowDesignCanvas(true)}
                        >
                          <Layout className="size-3.5" /> {dict.studio.designStudioOpen}
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                      {designScreens.map((s) => (
                        <div key={s.id} className="overflow-hidden rounded-lg border bg-card border-[var(--border-strong)]">
                          <div className="flex items-center justify-between gap-2 border-b px-2 py-1 text-[11px]">
                            <span className="truncate font-medium">{s.name}</span>
                            <button
                              type="button"
                              aria-label={`${dict.studio.designStudioOpen}: ${s.name}`}
                              title={dict.studio.designStudioOpen}
                              onClick={() => {
                                setDesignFsMax(false);
                                setDesignFullscreen(s);
                              }}
                              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Maximize2 className="size-3.5" />
                            </button>
                          </div>
                          <DesignScreen html={s.html} title={s.name} device={s.device} viewportHeight={180} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {uiDesign.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.uiDesignTitle}</h3>
                    </div>
                    <ul className="list-inside list-disc space-y-1 p-4 text-xs text-muted-foreground">
                      {uiDesign.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {architecture.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.architectureTitle}</h3>
                    </div>
                    <ul className="list-inside list-disc space-y-1 p-4 text-xs text-muted-foreground">
                      {architecture.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {threatModel.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.threatModelTitle}</h3>
                    </div>
                    <div className="p-4">
                      <ThreatModelView threats={threatModel} dict={dict} />
                    </div>
                  </div>
                )}
                {processes.length === 0 && (diagrams.length > 0 || architecture.length > 0 || threatModel.length > 0) && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.bpmnTitle}</h3>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <p className="min-w-0 flex-1 text-xs text-muted-foreground">{dict.studio.bpmnEmpty}</p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={generateProcesses}
                        disabled={generatingProcesses}
                        className="shrink-0 gap-1.5"
                      >
                        {generatingProcesses ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <GitBranch className="size-3.5" aria-hidden="true" />
                        )}
                        {generatingProcesses ? dict.studio.bpmnGenerating : dict.studio.bpmnGenerate}
                      </Button>
                    </div>
                  </div>
                )}
                {processes.map((process, i) => (
                  <div key={`bpmn-${i}`} className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header flex items-center justify-between gap-2 px-4 py-2">
                      <h3 className="min-w-0 truncate text-xs font-semibold uppercase tracking-[0.12em]">
                        {dict.studio.bpmnTitle} · {process.name}
                      </h3>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 gap-1.5 border-[var(--accent-ring)] bg-transparent px-2 text-[11px] text-foreground hover:bg-secondary hover:text-foreground"
                        onClick={() => downloadBpmnProcess(process)}
                      >
                        <Download className="size-3.5" />
                        {dict.studio.bpmnDownload}
                      </Button>
                    </div>
                    <div className="p-4">
                      <BpmnViewer xml={buildBpmnXml([process])} />
                    </div>
                  </div>
                ))}
                {diagrams.map((d, i) => (
                  <div key={i} className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
                    <div className="fuse-card-header px-4 py-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">
                        {dict.studio.diagram} {i + 1}
                      </h3>
                    </div>
                    <div className="p-4">
                      <MermaidDiagram code={d} id={`${stage.code}-${i}`} />
                    </div>
                  </div>
                ))}
                {diagrams.length === 0 && threatModel.length === 0 && (
                  <StudioEmptyChamber
                    icon={Wand2}
                    title={stageName(stage.code)}
                    description={dict.studio.askThreatModel}
                    compact={designScreens.length > 0 || uiDesign.length > 0 || architecture.length > 0}
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-[var(--border-strong)] hover:border-[var(--accent-mid)]"
                        onClick={() =>
                          sendPrompt(
                            "Produce the STRIDE threat model and architecture design with Mermaid diagrams, and output the full structured JSON result (architecture, threatModel, mermaid, recommendations).",
                          )
                        }
                        disabled={loading}
                      >
                        <Wand2 className="size-3.5" /> {dict.studio.startStage}
                      </Button>
                    }
                  />
                )}
              </div>
            )}

            {isHandover && (
              <div className="p-4">
                <DeliverablesPanel
                  projectId={project.id}
                  version={project.version}
                  codeArtifacts={codeArtifacts}
                  badgePublic={project.badgePublic}
                  githubRepo={project.githubRepo}
                  githubSync={project.githubSync}
                  stageLabel={stageName}
                  projectStatus={project.status}
                  completedStages={stages.filter((s) => s.complete).length}
                  totalStages={stages.length}
                  dict={dict}
                  lang={lang}
                />
              </div>
            )}

            {isCodeStage &&
              (codeArtifacts && hasCode ? (
                codeEditorContent
              ) : (
                <StudioEmptyChamber
                  icon={FileCode2}
                  title={stageName(stage.code)}
                  description={stage.code === "testing" ? dict.studio.testingEmpty : dict.studio.codeEmpty}
                  action={
                    <Button size="sm" variant="outline" className="border-[var(--border-strong)]" onClick={focusComposer}>
                      <Wand2 className="size-3.5" /> {dict.studio.startStage}
                    </Button>
                  }
                />
              ))}
          </div>

          {isHandover && hasCode && (
            <div
              role="tabpanel"
              id="center-panel-editor"
              aria-labelledby="center-tab-editor"
              className={cn(
                "flex min-h-0 min-w-0 flex-1 flex-col max-md:h-[70dvh] max-md:flex-none",
                activeCenterTab !== "editor" && "hidden",
              )}
            >
              {codeEditorContent}
            </div>
          )}

          {/* Chat panel */}
          <div
            role="tabpanel"
            id="center-panel-chat"
            aria-labelledby="center-tab-chat"
            className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto", activeCenterTab !== "chat" && "hidden")}
          >
            <div className={cn("min-w-0 p-4", messages.length === 0 ? "flex min-h-full flex-col justify-center" : "space-y-3")}>
              {messages.length === 0 && (
                <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4">
                  <StudioEmptyChamber
                    icon={Wand2}
                    title={stageName(stage.code)}
                    description={
                      isAnalysis
                        ? dict.studio.analysisEmpty
                        : isDesign
                          ? dict.studio.designChatEmpty
                          : stage.code === "testing"
                            ? dict.studio.testingEmpty
                            : isCodeStage
                              ? dict.studio.codeEmpty
                              : dict.studio.handoverEmpty
                    }
                    compact
                  />
                  {quickStartSteps.length > 0 && (
                    <div className="w-full space-y-2 text-center">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {w.quickStartTitle}
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {quickStartSteps.map((s) => {
                          const meta = stepMeta(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => askAiForStep(s.id)}
                              disabled={briefFirst && (briefAiBlocked || analysisStepBusy !== null || briefCardBusy)}
                              aria-busy={analysisStepBusy === s.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--accent-mid)] hover:bg-secondary hover:text-[var(--accent-ink)] disabled:pointer-events-none disabled:opacity-50"
                            >
                              {analysisStepBusy === s.id ? (
                                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                              ) : (
                                <Wand2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                              )}
                              <span>{meta.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {/* Index keys: router.refresh() swaps client ids for server ids, which must not re-run the
                  enter animation. initial={false} keeps the loaded history static. */}
              <AnimatePresence initial={false}>
                {messages.map((msg, i) => {
                  const choices = msg.role === "assistant" ? messageChoices(msg) : null;
                  const showChoices = Boolean(choices) && i === messages.length - 1 && !loading;
                  const prose = msg.role === "assistant" ? displayAssistantText(msg.content) : "";
                  // A question-only reply can be pure JSON; the choices block shows
                  // it, so don't dump the raw object above it.
                  const proseIsJson = isBareJson(prose);
                  return (
                    <m.div
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={cn("flex min-w-0 gap-2", msg.role === "user" && "justify-end")}
                    >
                      {msg.role === "assistant" && (
                        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground border border-[var(--border-subtle)]">
                          <Bot className="size-3.5" aria-hidden="true" />
                        </span>
                      )}
                      {msg.role === "assistant" ? (
                        <div className="min-w-0 rounded-xl border px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] border-[var(--border-strong)] bg-card">
                          {!proseIsJson ? (
                            <Markdown source={prose} />
                          ) : (
                            !showChoices && <p className="text-xs text-muted-foreground">{w.structuredReplyNote}</p>
                          )}
                          {showChoices && choices && (
                            <div className="mt-2.5 border-t pt-2.5 border-[var(--border-subtle)]">
                              <p className="mb-1.5 text-xs font-semibold">{choices.question}</p>
                              <div className="flex flex-col gap-1.5">
                                {choices.options.map((opt, oi) => {
                                  const customizing =
                                    choiceCustom?.messageId === msg.id && choiceCustom.index === oi;
                                  return (
                                    <div
                                      key={`${msg.id}-${oi}`}
                                      className={cn(
                                        "rounded-lg border p-2.5 transition-colors",
                                        opt.recommended
                                          ? "border-[var(--accent-ring)] bg-secondary/85"
                                          : "border-[var(--border-subtle)] bg-[var(--surface-sub)]",
                                      )}
                                    >
                                      <div className="flex flex-wrap items-start gap-2">
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium">
                                            {opt.label}
                                            {opt.recommended && (
                                              <Badge
                                                variant="secondary"
                                                className="ms-1.5 border-0 bg-[var(--accent-soft)] text-[var(--accent-mid)] ring-1 ring-inset ring-[var(--accent-ring)]"
                                              >
                                                {dict.studio.choiceRecommended}
                                              </Badge>
                                            )}
                                          </p>
                                          {opt.description && (
                                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                              {opt.description}
                                            </p>
                                          )}
                                        </div>
                                        <div className="flex gap-1">
                                          <Button
                                            size="sm"
                                            variant={opt.recommended ? "default" : "outline"}
                                            className="h-7 text-[11px]"
                                            aria-label={`${dict.studio.choicePick}: ${opt.label}`}
                                            onClick={() => {
                                              setChoiceCustom(null);
                                              void sendPrompt(opt.value ?? opt.label);
                                            }}
                                          >
                                            {dict.studio.choicePick}
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-7 text-[11px]"
                                            aria-expanded={customizing}
                                            aria-label={`${dict.studio.choiceCustomize}: ${opt.label}`}
                                            onClick={() =>
                                              setChoiceCustom(
                                                customizing
                                                  ? null
                                                  : { messageId: msg.id, index: oi, text: "" },
                                              )
                                            }
                                          >
                                            {dict.studio.choiceCustomize}
                                          </Button>
                                        </div>
                                      </div>
                                      {customizing && (
                                        <div className="mt-1.5 flex gap-1.5">
                                          <Input
                                            value={choiceCustom.text}
                                            onChange={(e) =>
                                              setChoiceCustom((cur) =>
                                                cur ? { ...cur, text: e.target.value } : cur,
                                              )
                                            }
                                            onKeyDown={(e) => {
                                              if (e.key !== "Enter" || !choiceCustom.text.trim()) return;
                                              e.preventDefault();
                                              const value = `${opt.label} - ${choiceCustom.text.trim()}`;
                                              setChoiceCustom(null);
                                              void sendPrompt(value);
                                            }}
                                            placeholder={dict.studio.choiceCustomPlaceholder}
                                            aria-label={dict.studio.choiceCustomPlaceholder}
                                            className="h-7 text-xs border-[var(--border-strong)] bg-background"
                                          />
                                          <Button
                                            size="sm"
                                            className="h-7 shrink-0 text-[11px]"
                                            disabled={!choiceCustom.text.trim()}
                                            onClick={() => {
                                              const value = `${opt.label} - ${choiceCustom.text.trim()}`;
                                              setChoiceCustom(null);
                                              void sendPrompt(value);
                                            }}
                                          >
                                            {dict.studio.choiceSend}
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                              <button
                                type="button"
                                className="mt-2 text-[11px] font-medium hover:underline text-[var(--accent-mid)] hover:text-[var(--accent-ink)]"
                                onClick={() => focusAfter(() => setComposerExpanded(true), "chat-input")}
                              >
                                {dict.studio.choiceOwn}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="min-w-0 whitespace-pre-wrap break-words rounded-xl border px-3.5 py-2 text-sm [overflow-wrap:anywhere] border-[var(--border-strong)] bg-secondary text-foreground">
                          {displayUserText(msg.content, w.buildPromptShown)}
                        </div>
                      )}
                      {msg.role === "user" && (
                        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-secondary text-[var(--accent-ink)]">
                          <User className="size-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </m.div>
                  );
                })}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {activePlan && (
                  <m.div key="plan" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <PlanCard
                      plan={activePlan}
                      labels={planLabels}
                      onApprove={approvePlan}
                      onCancel={() => {
                        setActivePlan(null);
                        setChatMode("plan");
                      }}
                      loading={buildLoading}
                    />
                  </m.div>
                )}
                {buildResult && (
                  <m.div key="build" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <BuildResultCard result={buildResult} labels={planLabels} onOpenFile={(f) => openFile(f)} />
                  </m.div>
                )}
                {loading && (
                  <m.div
                    key="thinking"
                    role="status"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                    </span>
                    <Bot className="size-4" aria-hidden="true" /> {dict.studio.thinking}
                    <Button
                      size="sm"
                      variant="outline"
                      className="ms-1 h-7"
                      aria-label={w.cancelTurnLabel}
                      onClick={() => turnAbort.current?.abort()}
                    >
                      {w.cancelTurn}
                    </Button>
                  </m.div>
                )}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>
          </div>

          <div className="shrink-0 space-y-2 px-4 empty:hidden [&>*:last-child]:mb-2">
            {errors.chat && (
              <InlineAlert
                message={errors.chat}
                onDismiss={() => setAreaError("chat", null)}
                dismissLabel={w.dismiss}
              />
            )}
            {structuredWarning && (
              <InlineAlert
                tone="warning"
                message={dict.studio.structuredFailed}
                onDismiss={() => setStructuredWarning(false)}
                dismissLabel={w.dismiss}
              >
                <Button size="sm" variant="outline" className="mt-2 h-7 text-xs" onClick={reparse} disabled={reparsing}>
                  {reparsing ? <Loader2 className="animate-spin" /> : <RotateCcw className="size-3" />}
                  {dict.studio.reparse}
                </Button>
              </InlineAlert>
            )}
            {truncatedWarning && (
              <InlineAlert
                tone="warning"
                message={dict.studio.truncatedWarning}
                onDismiss={() => setTruncatedWarning(false)}
                dismissLabel={w.dismiss}
              />
            )}
          </div>

          {stageLocked ? (
            <p className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-inset)] px-4 py-2.5 text-xs text-muted-foreground">
              {lockedNote}
            </p>
          ) : (
            <StudioComposer
              dict={dict}
              value={input}
              onChange={(next) => {
                if (next.length > 0 && !composerExpanded) setComposerExpanded(true);
                setInput(next);
              }}
              onSend={() => void sendPrompt()}
              loading={loading}
              mode={chatMode === "build" ? "build" : "plan"}
              onModeChange={setChatMode}
              planActions={activePlan ? activePlan.actions.length : null}
              compact={composerCompact}
              onExpand={() => {
                focusAfter(() => setComposerExpanded(true), "chat-input");
              }}
              onCollapse={activeCenterTab !== "chat" ? () => setComposerExpanded(false) : undefined}
            />
          )}
        </section>

        {/* Right: security & compliance (column on lg, drawer on md, tab on mobile) */}
        {panelOpen && (
          <div
            className="fixed inset-0 z-40 hidden bg-black/55 backdrop-blur-xs animate-in fade-in-0 md:block xl:hidden"
            onClick={() => setPanelOpen(false)}
            aria-hidden="true"
          />
        )}
        <aside
          id="studio-security-panel"
          data-open={panelOpen}
          aria-label={dict.studio.securityPanel}
          className={cn(
            "max-md:relative xl:relative flex min-h-0 min-w-0 flex-col border-[var(--border-subtle)] bg-background xl:border-s",
            mobileTab !== "security" && "max-md:hidden",
            "md:max-xl:fixed md:max-xl:inset-y-0 md:max-xl:end-0 md:max-xl:z-50 md:max-xl:w-[min(380px,90vw)] md:max-xl:border-s md:max-xl:bg-card md:max-xl:shadow-[var(--fuse-shadow-soft)] md:max-xl:data-[open=true]:animate-in md:max-xl:data-[open=true]:slide-in-from-right md:max-xl:data-[open=true]:duration-200",
            !panelOpen && "md:max-xl:hidden",
            !rightDesktopOpen && "xl:hidden",
          )}
        >
          <PaneResizeHandle
            side="right"
            width={effectiveRightWidth}
            min={MIN_RIGHT_PANE_WIDTH}
            max={MAX_RIGHT_PANE_WIDTH}
            defaultWidth={DEFAULT_RIGHT_PANE_WIDTH}
            label={w.resizeSecurityPanel}
            className="hidden xl:block"
            onDragStart={() => setDragWidths({ left: effectiveLeftWidth, right: effectiveRightWidth })}
            onDragWidth={(next) =>
              setDragWidths((prev) => ({ left: prev?.left ?? effectiveLeftWidth, right: next }))
            }
            onCommit={(next) => {
              setDragWidths(null);
              studioPaneStore.set({ left: savedPaneWidths.left, right: next });
            }}
          />
          <StudioRightPanel
            dict={dict}
            lang={lang}
            projectId={project.id}
            projectStageId={stage.projectStageId}
            stage={stage}
            secureParams={stageSecureParams}
            scoreInfo={scoreInfo}
            recommendations={recommendations}
            findingsCount={findingsCount}
            hasCode={hasCode}
            isCodeStage={isCodeStage}
            tab={activePanelTab}
            onTabChange={setPanelTab}
            error={errors.findings ?? null}
            onDismissError={() => setAreaError("findings", null)}
            onToggleApplied={toggleApplied}
            onApplyRecommendation={(rec) => applyRecommendation(rec)}
            onAutoFix={startAutoFix}
            onEditRecommendation={saveRecommendationEdit}
            onFixAll={() => setConfirmFixAll(true)}
            fixingAll={fixingAll}
            fixProgress={fixProgress}
            onOpenFile={openFile}
            onFixFinding={fixFinding}
            onFixAllWithAi={fixAllWithAi}
            onScanComplete={() => router.refresh()}
            onFindingsCountChange={setFindingsCount}
            readOnlyNote={stageLocked ? lockedNote : null}
            onStageLocked={handleStageLocked}
            game={{ level, monsters, badges }}
            onClose={() => {
              setPanelOpen(false);
              if (typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches) {
                setRightDesktopOpen(false);
              }
            }}
          />
        </aside>
      </div>

      {fixTarget && (
        <FixPatchDialog
          projectId={project.id}
          projectStageId={stage.projectStageId}
          target={fixTarget}
          dict={dict}
          onClose={() => setFixTarget(null)}
          onStageLocked={() => {
            setFixTarget(null);
            handleStageLocked();
          }}
          onApplied={() => {
            setFixTarget(null);
            addToast("success", dict.studio.fixApplied);
            router.refresh();
          }}
        />
      )}

      <Dialog
        open={activeStepResult !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActiveStepResult(null);
            setMaximized(false);
          }
        }}
      >
        <DialogContent
          hideClose={fullscreenOpen}
          closeLabel={dict.common.close}
          className={
            maximized
              ? "inset-0 left-0 top-0 h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-0 p-0 sm:rounded-none"
              : "max-h-[90vh] overflow-y-auto sm:max-w-5xl"
          }
          onEscapeKeyDown={(e) => {
            if (fullscreenOpen) e.preventDefault();
          }}
        >
          {!fullscreenOpen && (
            <DialogHeader>
              <DialogTitle>{stepResult?.title ?? ""}</DialogTitle>
              <DialogDescription>
                {stageName(stage.code)} / {dict.studio.subSteps}
              </DialogDescription>
            </DialogHeader>
          )}
          <div className={fullscreenOpen ? "h-full min-h-0" : "mt-2"}>
            {stepResult && (
              <StepResultDialog
                title={stepResult.title}
                stageName={stageName(stage.code)}
                overview={stepResult.overview}
                visual={stepResult.visual}
                visualCards={stepResult.visualCards}
                raw={stepResult.raw}
                maximized={maximized}
                onToggleMaximize={() => setMaximized((v) => !v)}
                onFullscreenStateChange={handleFullscreenChange}
                labels={{ overview: w.tabOverview, visual: w.tabVisual, raw: w.tabRaw }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto" closeLabel={dict.common.close}>
          <DialogHeader>
            <DialogTitle>{dict.studio.reviewDialogTitle}</DialogTitle>
            <DialogDescription>{dict.studio.editBriefHint}</DialogDescription>
          </DialogHeader>
          <div className="mt-2 space-y-3">
            {reviewContents.map(({ id, label, origin, content }) => (
              <section key={id} className="rounded-lg border border-[var(--border-subtle)] bg-card p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.12em]">{label}</h4>
                  <Badge variant={origin === dict.studio.fromChoices ? "success" : "info"}>{origin}</Badge>
                </div>
                <div className="space-y-2">
                  {content.overview}
                  {content.visual}
                </div>
              </section>
            ))}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => {
                  setReviewOpen(false);
                  setCenterTab("workspace");
                  setEditBriefSignal({});
                }}
                disabled={reviewBusy}
              >
                {dict.studio.editBrief}
              </Button>
              <Button onClick={() => void markStageOneReviewed()} disabled={reviewBusy}>
                {reviewBusy && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {dict.studio.markReviewed}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmComplete}
        onOpenChange={setConfirmComplete}
        title={fmt(w.confirmCompleteTitle, { stage: stageName(stage.code) })}
        description={
          isHandover || !nextStage ? w.confirmFinishDesc : fmt(w.confirmCompleteDesc, { next: nextStage.name })
        }
        confirmLabel={completeLabel}
        cancelLabel={w.cancel}
        closeLabel={dict.common.close}
        busy={completing}
        onConfirm={completeStage}
      />
      <ReopenStageDialog
        dict={dict}
        stageName={stageName(stage.code)}
        laterStageNames={stages.filter((s) => s.orderIndex > stage.orderIndex).map((s) => stageName(s.code))}
        version={project.version}
        projectFinished={projectCompleted}
        needsRescan={stage.code === "testing"}
        // The full-screen design studio sits above dialogs; reopen shows once it is closed.
        open={confirmReopen && canReopenHere && !showDesignCanvas}
        onOpenChange={setConfirmReopen}
        onConfirm={() => void reopenStage()}
        // Radix would return focus to the (now gone) "Kembali ke tahap" button; send it to the stage title instead.
        onCloseAutoFocus={(e) => {
          if (!reopenedRef.current) return;
          reopenedRef.current = false;
          e.preventDefault();
          stageTitleRef.current?.focus();
        }}
        busy={reopening}
      />
      <ConfirmDialog
        open={confirmFixAll}
        onOpenChange={setConfirmFixAll}
        title={w.fixAllConfirmTitle}
        description={fmt(w.fixAllConfirmDesc, {
          count: isCodeStage
            ? recommendations.filter((r) => !r.isApplied).length
            : recommendations.filter((r) => r.suggestedCode && r.filePath && !r.isApplied).length,
        })}
        confirmLabel={w.fixAllConfirm}
        cancelLabel={w.cancel}
        closeLabel={dict.common.close}
        busy={fixingAll}
        onConfirm={applyAllFixes}
      />
      <ConfirmDialog
        open={confirmDeleteDb}
        onOpenChange={setConfirmDeleteDb}
        title={w.confirmDeleteDbTitle}
        description={w.confirmDeleteDbDesc}
        confirmLabel={w.delete}
        cancelLabel={w.cancel}
        closeLabel={dict.common.close}
        variant="destructive"
        busy={dbBusy}
        onConfirm={deleteDatabase}
      />
      <ConfirmDialog
        open={confirmRestore !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmRestore(null);
        }}
        title={fmt(w.confirmRestoreTitle, { version: confirmRestore?.version ?? "" })}
        description={w.confirmRestoreDesc}
        confirmLabel={dict.studio.restore}
        cancelLabel={w.cancel}
        closeLabel={dict.common.close}
        busy={restoringId !== null}
        onConfirm={async () => {
          if (confirmRestore) await restoreSnapshot(confirmRestore.id);
        }}
      />

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        commands={commands}
        labels={{
          title: w.paletteTitle,
          placeholder: w.palettePlaceholder,
          empty: w.paletteEmpty,
          footer: w.shortcutsHint,
        }}
      />

      {/* Stays mounted if the stage locks while open, so unsaved drafts survive; the open buttons are hidden. */}
      {showDesignCanvas && (
        <DesignStudioDialog
          projectId={project.id}
          savedScreens={designScreens}
          designPlan={props.designPlan}
          targets={targets}
          nonce={props.nonce}
          onClose={() => setShowDesignCanvas(false)}
          onSaved={() => router.refresh()}
          onAiFinished={notifyChangedSteps}
          onStageLocked={handleStageLocked}
          labels={{
            title: dict.studio.designStudioTitle,
            promptPlaceholder: dict.studio.designPromptPlaceholder,
            generate: dict.studio.designGenerate,
            generating: dict.studio.designGenerating,
            refine: dict.studio.designRefine,
            refinePlaceholder: dict.studio.designRefinePlaceholder,
            refineHint: dict.studio.designRefineHint,
            refineBusy: dict.studio.designRefineBusy,
            roleLabel: dict.studio.designRole,
            general: dict.studio.designGeneral,
            generateAll: dict.studio.designGenerateAll,
            generateAllBusy: dict.studio.designGenerateAllBusy,
            planTitle: dict.studio.designPlanTitle,
            planEdit: dict.studio.designPlanEdit,
            planDone: dict.studio.designPlanDone,
            planSave: dict.studio.designPlanSave,
            planRegenerate: dict.studio.designPlanRegenerate,
            addRole: dict.studio.designAddRole,
            addPage: dict.studio.designAddPage,
            stale: dict.studio.designStale,
            revise: dict.studio.designRevise,
            keep: dict.studio.designKeep,
            keepAll: dict.studio.designKeepAll,
            discard: dict.studio.designDiscard,
            draft: dict.studio.designDraft,
            empty: dict.studio.designEmpty,
            savedCount: dict.studio.designPages,
            error: dict.studio.designError,
            retry: dict.studio.designRetry,
            confirmDiscard: dict.studio.confirmDiscard,
            targetsLocked: dict.studio.targetsLocked,
            outsideTargets: dict.studio.outsideTargets,
            startInteractive: dict.studio.startInteractive,
            stopInteractive: dict.studio.stopInteractive,
            noMockupForLink: dict.studio.noMockupForLink,
            help: dict.studio.designHelp,
            helpLabel: dict.a11y.help,
            saveDone: dict.studio.designSaved,
            generateDone: dict.studio.designGenerated,
            planSaved: dict.studio.designPlanSaved,
            hifiDone: dict.studio.designHifiDone,
            hifiMissing: dict.studio.designHifiMissing,
            generatePage: dict.studio.designGeneratePage,
            pageNoDescription: dict.studio.designPageNoDescription,
            planPageHelp: dict.studio.designPageHelp,
            stageLocked: w.stageReadOnly,
            stageBlocked: stageBlockedText(w.stageBlocked, dict.stages, w.stageBlockedUnknown),
            aiReasons: aiReasons(dict),
          }}
        />
      )}

      {designFullscreen && (
        <FullscreenViewer
          key={designFullscreen.id}
          title={designFullscreen.name}
          onClose={() => setDesignFullscreen(null)}
          maximized={designFsMax}
          onToggleMaximize={() => setDesignFsMax((v) => !v)}
        >
          <DesignScreen
            html={designFullscreen.html}
            title={designFullscreen.name}
            device={designFullscreen.device}
            scaleToFit={false}
            allowInteractive
            nonce={props.nonce}
            labels={{
              start: dict.studio.startInteractive,
              stop: dict.studio.stopInteractive,
            }}
            onNavigate={(href) => {
              const target = screenForHref(href, designScreens, designPlan);
              if (target) setDesignFullscreen(target);
              else addToast("info", dict.studio.noMockupForLink);
            }}
          />
        </FullscreenViewer>
      )}

      {showRun && mergedCodeArtifacts && (
        <RunWorkspace
          projectId={project.id}
          projectName={project.name}
          files={mergedCodeArtifacts}
          activeFile={currentFile}
          onSelectFile={(f) => {
            setActiveFile(f);
            setActiveFix(null);
          }}
          dirty={dirtyFiles}
          onChange={handleFileChange}
          onSave={(f) => saveFiles([f])}
          onSaveAll={() => saveFiles([...dirtyFiles])}
          saving={savingFiles}
          onClose={() => setShowRun(false)}
          labels={{
            run: dict.studio.runApp,
            stop: dict.studio.stopApp,
            starting: dict.studio.runStarting,
            running: dict.studio.runRunning,
            error: dict.studio.runError,
            stopped: dict.studio.runStopped,
            notRunning: dict.studio.runNotRunning,
            noLogs: dict.studio.runNoLogs,
            logs: dict.studio.runLogs,
            demoAccount: dict.studio.runDemoAccount,
            openInNewTab: dict.studio.runOpenInNewTab,
            edgeRuntimeHint: dict.studio.runEdgeRuntimeHint,
            codeErrorHint: dict.studio.runCodeErrorHint,
            terminal: dict.studio.terminal,
            explorer: dict.studio.explorer,
            preview: dict.studio.preview,
            save: dict.studio.save,
            saveAll: dict.studio.saveAll,
            saved: dict.studio.allSaved,
            unsaved: dict.studio.unsavedFiles,
            confirmDiscard: dict.studio.confirmDiscard,
            phaseLabel: w.phaseLabel,
            phaseContainer: w.phaseContainer,
            phaseInstall: w.phaseInstall,
            phaseStart: w.phaseStart,
            phaseReady: w.phaseReady,
            logSearch: w.logSearch,
            logPause: w.logPause,
            logResume: w.logResume,
            logClear: w.logClear,
            logMatches: w.logMatches,
            copy: w.copy,
            copied: w.copied,
            reload: w.reload,
            deviceDesktop: w.deviceDesktop,
            deviceTablet: w.deviceTablet,
            deviceMobile: w.deviceMobile,
            appPreview: w.appPreview,
            close: dict.studio.close,
            loadingEditor: dict.studio.loadingEditor,
          }}
        />
      )}
    </div>
  );
}

function StudioEmptyChamber({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: typeof Wand2;
  title?: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex w-full items-center justify-center p-4", !compact && "h-full min-h-[260px]")}>
      <div
        className="relative flex w-full max-w-lg flex-col items-center gap-3 overflow-hidden rounded-[14px] border bg-card p-7 text-center shadow-[var(--fuse-shadow-soft)] border-[var(--border-subtle)]"
        style={{ "--corak-foil": "var(--accent-mid)", "--corak-mist": "var(--border)" } as React.CSSProperties}
      >
        <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-55" />
        <span className="relative flex size-11 items-center justify-center rounded-xl border bg-primary shadow-[var(--fuse-shadow-soft)] border-[var(--accent-ring)] bg-[linear-gradient(135deg,var(--primary)_0%,var(--primary-hover)_100%)] text-primary-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {title && <h3 className="relative font-wide text-base text-foreground">{title}</h3>}
        <p className="relative max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
        {action && <div className="relative mt-1">{action}</div>}
      </div>
    </div>
  );
}
