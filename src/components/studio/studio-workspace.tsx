"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AnimatePresence, m } from "motion/react";
import { ViewTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCheck,
  CheckCircle2,
  CircleDot,
  Command,
  Database,
  Download,
  Eye,
  FileCode2,
  GitBranch,
  GitPullRequestArrow,
  Globe,
  Languages,
  Layout,
  ListChecks,
  Loader2,
  Lock,
  Maximize2,
  MoreHorizontal,
  PanelRightOpen,
  Play,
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
import { DesignScreen } from "@/components/studio/design-screen";
import { DesignStudioDialog } from "@/components/studio/design-studio-dialog";
import { FullscreenViewer } from "@/components/studio/fullscreen-viewer";
import { MermaidDiagram } from "@/components/studio/mermaid-diagram";
import { NextActionBar } from "@/components/studio/next-action-bar";
import { PlanCard, BuildResultCard, type PlanCardLabels } from "@/components/studio/plan-card";
import { RunWorkspace } from "@/components/studio/run-workspace";
import type { ScanFinding } from "@/components/studio/security-scan-panel";
import { StepResultDialog } from "@/components/studio/step-result-dialog";
import { getStepResultContent, downloadBpmnProcess } from "@/components/studio/step-results";
import { BpmnViewer } from "@/components/studio/bpmn-viewer";
import { StudioComposer } from "@/components/studio/studio-composer";
import {
  StudioRightPanel,
  panelTabLabel,
  type PanelTab,
} from "@/components/studio/studio-right-panel";
import { panelTabsFor } from "@/lib/panel-tabs";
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
import {
  normalizePlan,
  normalizeScreens,
  screenForHref,
  type DesignScreen as DesignScreenType,
} from "@/lib/design";
import { fmt } from "@/lib/format";
import type { ProcessPlan } from "@/lib/bpmn";
import { buildBpmnXml } from "@/lib/bpmn";
import { navDirection } from "@/lib/nav-direction";
import type { DesignChoice, PlanResult } from "@/lib/ai/result";
import type { Dictionary } from "@/lib/i18n";
import type { ScoreInfo } from "@/lib/project-stats";
import { stageIsComplete } from "@/lib/stages";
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
  id: number;
}

interface LatestRevision {
  id: string;
  version: string;
  revisionSummary: string;
  githubPrUrl: string | null;
  status: string;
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
    finalizedAt: string | null;
    database: DatabaseInfo | null;
    /** Platforms the project needs (web/mobile); unlocks the mockup viewports. */
    targets: string[];
  };
  stage: StudioStage;
  completionGaps: string[];
  nextStageCode: string | null;
  stages: StudioStageDef[];
  messages: MessageRow[];
  recommendations: RecommendationRow[];
  codeArtifacts: Record<string, string> | null;
  scoreInfo: ScoreInfo;
  latestRevision: LatestRevision | null;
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
  } | null;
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
type CenterTab = "workspace" | "chat";
const CENTER_TABS: readonly CenterTab[] = ["workspace", "chat"];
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

function focusComposerInput() {
  requestAnimationFrame(() => document.getElementById("chat-input")?.focus());
}

export function StudioWorkspace(props: StudioWorkspaceProps) {
  return (
    <ToastProvider dismissLabel={props.dict.workspace.dismiss}>
      <StudioWorkspaceInner {...props} />
    </ToastProvider>
  );
}

function StudioWorkspaceInner(props: StudioWorkspaceProps) {
  const { dict, lang, project, stage, stages, latestRevision, scoreInfo, completionGaps } = props;
  const w = dict.workspace;
  const router = useRouter();
  const { addToast } = useToast();

  const isDesign = stage.code === "design";
  const isAnalysis = stage.code === "analysis";
  const isCodeStage = stage.code === "development" || stage.code === "testing";
  const isHandover = stage.code === "handover";
  // A stage counts as done only when its status AND its checklist agree; the
  // same rule gates the stepper, so locked steps can never sit next to an
  // unlocked next stage.
  const stageAlreadyCompleted = stageIsComplete(
    stages.find((s) => s.code === stage.code)?.status ?? "",
    completionGaps,
  );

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
  const stageHasResults = isAnalysis
    ? !!props.analysisStack?.recommendedStack
    : isDesign
      ? props.designDiagrams.length > 0 || props.designThreatModel.length > 0 || designScreens.length > 0
      : !!props.codeArtifacts && Object.keys(props.codeArtifacts).length > 0;

  const [centerTab, setCenterTab] = useState<CenterTab>(stageHasResults ? "workspace" : "chat");
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const [panelTab, setPanelTab] = useState<PanelTab>("score");
  const [panelOpen, setPanelOpen] = useState(false);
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
  useEffect(() => {
    if (centerTab === "chat") messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, centerTab]);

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
  const stageDesc = stageDict && "desc" in stageDict ? (stageDict.desc as string) : stage.description;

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

  const stageLinks = stages.map((s) => {
    const active = s.code === stage.code;
    // Stored-completed stages are history and stay browsable; a stage that is
    // not finished is reachable only when every earlier stage is complete by
    // rule (status + no gaps), so locked steps can never unlock a new stage.
    const completed = s.status === "completed";
    const reachable =
      completed ||
      stages.filter((x) => x.orderIndex < s.orderIndex).every((x) => x.complete);
    return {
      ...s,
      active,
      completed,
      locked: !completed && !active && !reachable,
      href: `/${lang}/studio/${project.id}/${s.code}`,
    };
  });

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
    setCenterTab("workspace");
    setMobileTab("chat");
    setPanelOpen(false);
    setActiveStepResult(null);
    setReveal((r) => (line != null && line > 0 ? { file, line, nonce: (r?.nonce ?? 0) + 1 } : null));
  }

  function focusComposer() {
    setCenterTab("chat");
    setMobileTab("chat");
    setPanelOpen(false);
    focusComposerInput();
  }

  function askAiForStep(stepId: string) {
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
    setCenterTab("workspace");
    setMobileTab("chat");
    setPanelOpen(false);
  }

  function showPanelTab(tab: PanelTab) {
    setPanelTab(tab);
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
    if (result.recommendedStack || result.securityRequirements) {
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

    try {
      const endpoint = activeMode === "plan" ? "/api/chat/plan" : plan ? "/api/chat/build" : "/api/chat";
      const res = await csrfFetch(endpoint, {
        method: "POST",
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
        fail(data.message ?? data.error ?? dict.studio.requestFailed);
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
        const changed = Object.keys(data.result?.codeArtifacts ?? {});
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
        setChatMode("plan");
      } else {
        setStructuredWarning(!data.result);
      }
      notifyChangedSteps(data.changedSteps);
      router.refresh();
    } catch {
      fail(dict.studio.networkError);
    } finally {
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
      const res = await csrfFetch("/api/chat/reparse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId }),
      });
      const data = (await res.json()) as ChatResponse & { ok?: boolean };
      if (!res.ok || !data.ok) {
        setAreaError("chat", data.error ?? dict.studio.requestFailed);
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
      const res = await csrfFetch("/api/stages/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId }),
      });
      const data = (await res.json()) as { error?: string; gaps?: string[] };
      if (!res.ok) {
        setAreaError(
          "stage",
          data.gaps?.length
            ? fmt(w.completeFailedGaps, { gaps: data.gaps.map((g) => stepMeta(g).label).join(", ") })
            : data.error ?? dict.studio.requestFailed,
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

  function downloadArtifacts() {
    const link = document.createElement("a");
    link.href = `/api/export/artifacts?projectId=${project.id}`;
    link.click();
  }

  async function toggleApplied(rec: RecommendationRow) {
    const next = !rec.isApplied;
    setAreaError("findings", null);
    try {
      const res = await csrfFetch(`/api/recommendations/${rec.id}`, {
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
      const res = await csrfFetch(`/api/projects/${project.id}/processes`, { method: "POST" });
      const data = (await res.json()) as { processes?: ProcessPlan[]; error?: string; message?: string };
      if (!res.ok || !data.processes) {
        addToast(
          "error",
          data.error === "NO_MODEL_CONFIGURED"
            ? dict.settings.noModels
            : data.message ?? data.error ?? dict.studio.requestFailed,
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
      const res = await csrfFetch(`/api/recommendations/${rec.id}`, {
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
      const res = await csrfFetch("/api/artifacts/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId, file, content }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAreaError("files", data.error ?? dict.studio.requestFailed);
        return;
      }
      setCodeArtifacts((prev) => ({ ...(prev ?? {}), [file]: content }));
      // Keep the recommendation in step with what was actually applied.
      if (content !== rec.suggestedCode) {
        void csrfFetch(`/api/recommendations/${rec.id}`, {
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
      const res = await csrfFetch(`/api/projects/${project.id}/fix`, {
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
              : data.message ?? data.error ?? dict.studio.fixNoPatch,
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
      const res = await csrfFetch(`/api/projects/${project.id}/recommendations/apply`, {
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
          `${i + 1}. [${f.severity}] ${f.title} (${f.tool}) — ${f.filePath ?? "-"}${f.line != null ? `:${f.line}` : ""}`,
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
      const res = await csrfFetch(`/api/projects/${project.id}/artifacts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectStageId: stage.projectStageId, files: payload }),
      });
      const data = (await res.json()) as { error?: string; problems?: string[] };
      if (!res.ok) {
        setAreaError("files", data.problems?.join("; ") ?? data.error ?? dict.studio.requestFailed);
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
      const res = await csrfFetch(`/api/projects/${project.id}/snapshots/${snapshotId}/restore`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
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
      const res = await csrfFetch(`/api/projects/${project.id}/finalize`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalized: !finalizedAt }),
      });
      const data = (await res.json()) as { error?: string; finalizedAt?: string | null };
      if (!res.ok) {
        setAreaError("stage", data.error ?? dict.studio.requestFailed);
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
      const res = await csrfFetch(`/api/projects/${project.id}/database`, { method: "POST" });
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
      const res = await csrfFetch(`/api/projects/${project.id}/database`, { method: "DELETE" });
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
      const res = await csrfFetch(`/api/projects/${project.id}`, {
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
      const res = await csrfFetch(`/api/projects/${project.id}`, {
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
      })
    : null;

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

  return (
    <div className="flex h-auto min-h-0 flex-col md:h-[calc(100dvh-3.5rem)]">
      {/* Top bar + stepper + next action */}
      <div
        className="sticky top-0 z-30 border-b border-[#3B507D]/28 bg-[#FCF9F5]/96 shadow-[0_6px_18px_-14px_rgb(17_34_80/0.22)] backdrop-blur-md dark:border-[#E0C58E]/36 dark:bg-[#112250]/96 dark:shadow-[0_10px_24px_-16px_rgb(10_21_51/0.92)]"
        style={{ viewTransitionName: "studio-topbar" }}
      >
        <div
          className="h-[2px] w-full bg-[linear-gradient(90deg,#3B507D_0%,#E0C58E_50%,#3B507D_100%)]"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-2 px-3.5 py-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Link
              href={`/${lang}/dashboard`}
              transitionTypes={["nav-back"]}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#3B507D]/24 bg-[#F5F0EA]/85 px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-[#112250]/45 hover:text-foreground dark:border-[#E0C58E]/30 dark:bg-[#0A1533]/85 dark:hover:border-[#E0C58E]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {dict.studio.back}
            </Link>
            <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            <ViewTransition name={`project-title-${project.id}`} share="morph" default="none">
              <Link href={`/${lang}/studio/${project.id}`} transitionTypes={["nav-back"]} className="truncate font-semibold text-foreground hover:text-primary">{project.name}</Link>
            </ViewTransition>
            <Badge variant="secondary" className="border border-[#3B507D]/24 dark:border-[#E0C58E]/40 dark:bg-[#0A1533] dark:text-[#F0DCAD]">{project.version}</Badge>
            <ArrowRight className="size-3 shrink-0 text-muted-foreground lg:hidden" aria-hidden="true" />
            <span className="truncate font-medium text-[#3B507D] dark:text-[#E0C58E] lg:hidden" title={stageDesc}>
              {stageName(stage.code)}
            </span>
            {project.outputLanguage !== "en" && <Badge variant="outline">{project.outputLanguage.toUpperCase()}</Badge>}
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <nav aria-label={w.stepperLabel} className="min-w-0 overflow-x-auto scrollbar-none">
              <ol className="flex items-center gap-1 rounded-lg border border-[#3B507D]/28 bg-[#EAE2D7]/70 p-0.5 dark:border-[#E0C58E]/38 dark:bg-[#0A1533]/92">
                {stageLinks.map((s) => {
                  const linkClass = cn(
                    "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                    s.active
                      ? "bg-[#112250] font-semibold text-[#FCF9F5] ring-1 ring-inset ring-[#E0C58E]/55 shadow-[0_4px_12px_-6px_rgb(17_34_80/0.6)] dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_100%)] dark:text-[#0A1533] dark:ring-0"
                      : s.completed
                        ? "text-success hover:bg-[#FCF9F5]/80 dark:hover:bg-[#1C3163]"
                        : s.locked
                          ? "cursor-not-allowed text-muted-foreground/50"
                          : "text-muted-foreground hover:bg-[#FCF9F5]/80 hover:text-foreground dark:hover:bg-[#1C3163]",
                  );
                  return (
                    <li key={s.code}>
                      {s.locked ? (
                        <span className={linkClass} title={dict.studio.lockHint} aria-disabled="true">
                          <Lock className="size-3.5" aria-hidden="true" />
                          <span className="sr-only">{dict.studio.lockHint}: </span>
                          {s.orderIndex + 1}. {stageName(s.code)}
                        </span>
                      ) : (
                        <Link
                          href={s.href}
                          transitionTypes={[navDirection(stage.orderIndex, s.orderIndex)]}
                          className={linkClass}
                          aria-current={s.active ? "step" : undefined}
                          aria-keyshortcuts={`Alt+${s.orderIndex + 1}`}
                        >
                          {s.completed && !s.active && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
                          {s.orderIndex + 1}. {stageName(s.code)}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
            <Button
              size="sm"
              variant="ghost"
              className="shrink-0 border border-[#3B507D]/28 bg-[#F5F0EA]/85 px-2 hover:border-[#112250]/50 dark:border-[#E0C58E]/35 dark:bg-[#0A1533]/85 dark:hover:border-[#E0C58E]"
              onClick={() => setPaletteOpen(true)}
              title={`${w.paletteTitle} (${w.paletteHint})`}
              aria-keyshortcuts="Control+K Meta+K"
            >
              <Command className="size-4" aria-hidden="true" />
              <span className="sr-only">{w.paletteTitle}</span>
              <kbd className="hidden font-sans text-[11px] text-muted-foreground xl:inline">{w.paletteHint}</kbd>
            </Button>
            <Button
              size="sm"
              variant={panelOpen ? "secondary" : "outline"}
              className="hidden shrink-0 md:inline-flex xl:hidden"
              onClick={() => setPanelOpen((o) => !o)}
              aria-controls="studio-security-panel"
              aria-expanded={panelOpen}
            >
              <PanelRightOpen className="size-4" aria-hidden="true" />
              {w.openSecurityPanel}
            </Button>
          </div>
        </div>

        <NextActionBar
          dict={dict}
          stageCompleted={stageAlreadyCompleted}
          isHandover={isHandover}
          gaps={completionGaps.map((g) => ({ id: g, label: stepMeta(g).label }))}
          currentStep={currentStep ? { id: currentStep.id, label: stepMeta(currentStep.id).label } : null}
          nextStage={nextStage}
          completing={completing}
          onComplete={() => setConfirmComplete(true)}
          onAskAi={askAiForStep}
          onViewResult={openStepResult}
        />
        {errors.stage && (
          <InlineAlert
            className="mx-4 mb-2"
            message={errors.stage}
            onDismiss={() => setAreaError("stage", null)}
            dismissLabel={w.dismiss}
          />
        )}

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
                  "relative flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3 py-3 text-xs font-medium transition-colors",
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

      {/* Body: 3 panes from xl up, 2 panes (security as a drawer) from md, stacked on phones */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(18rem,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(19rem,20rem)_minmax(0,1fr)_minmax(18rem,20rem)]">
        {/* Left: sub-steps & deliverables */}
        <aside
          id="studio-steps"
          className={cn(
            "flex min-h-0 min-w-0 flex-col border-b border-[#3B507D]/26 bg-[#F5F0EA] dark:border-[#E0C58E]/24 dark:bg-[#0A1533] md:overflow-hidden md:border-b-0 md:border-e",
            mobileTab !== "navigate" && "max-md:hidden",
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#3B507D]/24 bg-[#EAE2D7]/75 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#112250] dark:border-[#E0C58E]/30 dark:bg-[linear-gradient(90deg,#1C3163_0%,#112250_100%)] dark:text-[#F0DCAD]">
            <span className="flex min-w-0 items-center gap-2">
              <Hallmark stage={((stage.orderIndex % 5) + 1) as 1 | 2 | 3 | 4 | 5} className="size-4 shrink-0" />
              <span className="truncate">{dict.studio.subSteps}</span>
            </span>
            <Badge variant="secondary" className="shrink-0 bg-[#112250] text-[11px] font-semibold text-[#E0C58E] tabular-nums dark:bg-[#E0C58E] dark:text-[#0A1533]">
              {stepRows.filter((s) => s.met).length}/{stepRows.length}
            </Badge>
          </div>
          <div className="h-[3px] w-full shrink-0 bg-[#EAE2D7] dark:bg-[#0A1533]" aria-hidden="true">
            <div
              className="h-full bg-[linear-gradient(90deg,#3B507D_0%,#145C43_100%)] transition-[width] duration-300 dark:bg-[linear-gradient(90deg,#E0C58E_0%,#5BD19F_100%)]"
              style={{
                width: `${Math.round((stepRows.filter((s) => s.met).length / Math.max(1, stepRows.length)) * 100)}%`,
              }}
            />
          </div>
          <p className="border-b border-[#3B507D]/16 bg-[#FCF9F5]/60 px-3.5 py-1.5 text-[11px] text-muted-foreground dark:border-[#E0C58E]/16 dark:bg-[#0A1533]/90">{dict.studio.subStepsHint}</p>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 max-md:flex-none max-md:overflow-visible">
            <ol className="space-y-2">
              {stepRows.map((s, idx) => {
                const meta = stepMeta(s.id);
                const changed = pendingSteps.has(s.id);
                return (
                  <li
                    key={s.id}
                    className={cn(
                      "rounded-[10px] border p-2.5 transition-colors",
                      s.current
                        ? "border-[#E0C58E] border-l-[3px] border-l-[#112250] bg-[#FCF9F5] shadow-[var(--fuse-shadow-soft)] dark:border-[#E0C58E]/75 dark:border-l-[#E0C58E] dark:bg-[linear-gradient(155deg,#1C3163_0%,#112250_75%,#0A1533_100%)] dark:shadow-[inset_0_1px_0_rgb(240_220_173/0.18)]"
                        : s.met
                          ? "border-success/30 bg-[#FCF9F5]/85 hover:border-success/50 dark:border-success/28 dark:bg-[#112250]/65 dark:hover:border-success/45"
                          : s.locked
                            ? "border-[#3B507D]/16 bg-[#EAE2D7]/35 opacity-80 dark:border-[#67779B]/22 dark:bg-[#0A1533]/55"
                            : "border-[#3B507D]/22 bg-[#FCF9F5]/70 hover:border-[#3B507D]/45 dark:border-[#E0C58E]/22 dark:bg-[#112250]/45 dark:hover:border-[#E0C58E]/45",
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
                            className="flex size-5 shrink-0 items-center justify-center rounded-full border border-[#3B507D]/20 bg-[#EAE2D7]/70 dark:border-[#E0C58E]/25 dark:bg-[#0A1533]"
                          >
                            {s.met ? (
                              <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                            ) : s.locked ? (
                              <Lock className="size-3 text-muted-foreground/60" aria-hidden="true" />
                            ) : (
                              <CircleDot className="size-3.5 text-primary" aria-hidden="true" />
                            )}
                          </m.span>
                        </AnimatePresence>
                        <span className="font-mono text-[10.5px] font-semibold tabular-nums text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openStepResult(s.id)}
                        className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-[#3B507D]/24 bg-[#F5F0EA]/90 text-muted-foreground transition-colors hover:border-[#112250]/45 hover:text-foreground dark:border-[#E0C58E]/28 dark:bg-[#0A1533]/80 dark:hover:border-[#E0C58E] dark:hover:text-[#F0DCAD]"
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
                        s.locked ? "text-muted-foreground/75" : "text-foreground",
                      )}
                    >
                      {meta.label}
                    </p>
                    {s.current && (
                      <span className="mt-1 inline-flex items-center rounded-full border border-[#7A5A22]/35 bg-[#E0C58E]/28 px-2 py-0.5 text-[10px] font-semibold text-[#112250] dark:border-[#E0C58E]/55 dark:bg-[#E0C58E]/18 dark:text-[#F0DCAD]">
                        {dict.studio.advanceCriteria}
                      </span>
                    )}
                    {meta.detail && (
                      <p className="mt-1 hidden text-[11px] leading-relaxed text-muted-foreground md:block">{meta.detail}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {s.nistTasks.map((t) => (
                        <Badge key={t} variant="secondary" className="border border-[#3B507D]/25 bg-[#EAE2D7]/85 font-mono text-[10.5px] text-[#112250] dark:border-[#E0C58E]/35 dark:bg-[#112250] dark:text-[#F0DCAD]">
                          {t}
                        </Badge>
                      ))}
                      {s.isoControls.map((iso) => (
                        <Badge key={iso} variant="outline" className="border-[#3B507D]/32 font-mono text-[10.5px] text-[#3B507D] dark:border-[#67779B]/55 dark:text-[#B9C3D8]">
                          {iso}
                        </Badge>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
            {isHandover && (
              <div className="mt-4 border-t pt-4">
                <DeliverablesPanel
                  projectId={project.id}
                  version={project.version}
                  codeArtifacts={codeArtifacts}
                  latestRevision={latestRevision}
                  badgePublic={project.badgePublic}
                  projectStatus={project.status}
                  completedStages={stages.filter((s) => s.complete).length}
                  totalStages={stages.length}
                  dict={dict}
                  lang={lang}
                />
              </div>
            )}
          </div>
        </aside>

        {/* Center: results & editor / chat, composer always visible */}
        <section
          id="studio-center"
          className={cn(
            "relative flex min-h-0 min-w-0 flex-col bg-[#F5F0EA]/65 dark:bg-[#0A1533]",
            mobileTab !== "chat" && "max-md:hidden",
          )}
        >
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#3B507D]/24 bg-[#EAE2D7]/60 px-3 py-1.5 dark:border-[#E0C58E]/28 dark:bg-[#0A1533]/90">
            <div
              role="tablist"
              aria-label={w.centerTabs}
              className="flex rounded-lg border border-[#3B507D]/28 bg-[#F5F0EA] p-0.5 dark:border-[#E0C58E]/34 dark:bg-[#112250]"
              onKeyDown={(e) => tabKeyNav(e, CENTER_TABS, centerTab, setCenterTab)}
            >
              {CENTER_TABS.map((t) => {
                const selected = centerTab === t;
                const Icon = t === "workspace" ? FileCode2 : Bot;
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
                      selected ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {selected && (
                      <m.span
                        layoutId="center-tab-indicator"
                        className="absolute inset-0 -z-10 rounded-md bg-primary shadow-[inset_0_1px_0_rgb(240_220_173/0.25)]"
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t === "workspace" ? w.tabWorkspace : w.tabChat}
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
              {stage.code === "development" && (
                <>
                  <Button
                    size="sm"
                    variant={finalizedAt ? "secondary" : "outline"}
                    onClick={toggleFinalize}
                    disabled={dbBusy}
                    title={finalizedAt ? dict.studio.unfinalizeProject : dict.studio.finalizeProject}
                    aria-pressed={!!finalizedAt}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {finalizedAt ? dict.studio.finalizedLabel : dict.studio.finalizeProject}
                  </Button>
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
              {isDesign && (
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
              {project.status === "in_revision" && (
                <Badge variant="warning">
                  <GitPullRequestArrow className="size-3" /> {dict.studio.revisionBadge}
                </Badge>
              )}
            </div>
          </div>

          {/* Results & editor panel (kept mounted so the editor keeps its state) */}
          <div
            role="tabpanel"
            id="center-panel-workspace"
            aria-labelledby="center-tab-workspace"
            className={cn(
              "min-h-0 min-w-0 flex-1",
              (isCodeStage || isHandover) && hasCode
                ? // Short laptop screens (≤820px tall) left the editor ~70px high; keep a usable minimum.
                  "flex flex-col max-md:h-[70dvh] max-md:flex-none md:[@media(max-height:820px)]:min-h-[360px]"
                : "overflow-y-auto",
              centerTab !== "workspace" && "hidden",
            )}
          >
            {isAnalysis && (
              <div className="space-y-4 p-4">
                <div className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#3B507D]/36 bg-card px-4 py-3 dark:border-[#E0C58E]/65 dark:bg-[linear-gradient(168deg,#1C3163_0%,#112250_100%)]">
                  <div className="flex items-center gap-2.5 text-xs font-semibold">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]">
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
                        className="h-8 w-full max-w-[160px] border-[#3B507D]/35 bg-[#FCF9F5] text-xs dark:border-[#E0C58E]/40 dark:bg-[#0A1533]"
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
                <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                  <div className="flex items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                    <span className="flex items-center gap-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.targetsTitle}</h3>
                      <HelpTip
                        text={dict.studio.targetsHint}
                        label={dict.a11y.help}
                        className="[&_button]:text-[#F0DCAD] [&_button:hover]:text-[#FCF9F5]"
                      />
                    </span>
                    {savingTargets && <Loader2 className="size-3.5 animate-spin text-[#F0DCAD]" />}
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
                                ? "border-[#E0C58E] bg-[#E0C58E]/16 ring-1 ring-inset ring-[#E0C58E]/40 dark:border-[#E0C58E] dark:bg-[#1C3163]"
                                : "border-[#3B507D]/24 hover:border-[#3B507D]/45 hover:bg-muted/50 dark:border-[#E0C58E]/22 dark:bg-[#0A1533]/55 dark:hover:border-[#E0C58E]/45"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? "bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-foreground">{label}</span>
                                {active && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[#7A5A22]/35 bg-[#E0C58E]/35 px-2 py-0.5 text-[10px] font-semibold text-[#112250] dark:border-[#E0C58E]/55 dark:bg-[#E0C58E]/20 dark:text-[#F0DCAD]">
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
                <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                  <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.stackTitle}</h3>
                  </div>
                  <div className="p-4">
                    {analysisInfo?.recommendedStack ? (
                      <dl className="grid gap-2 font-mono text-xs sm:grid-cols-2">
                        {Object.entries(analysisInfo.recommendedStack).map(([k, v]) => (
                          <div key={k} className="rounded-lg border border-[#3B507D]/20 bg-[#F5F0EA]/70 px-3 py-2 dark:border-[#E0C58E]/25 dark:bg-[#0A1533]/75">
                            <dt className="text-[10.5px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                            <dd className="mt-0.5 font-semibold text-foreground">{Array.isArray(v) ? v.join(", ") : String(v)}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        <p className="text-xs text-muted-foreground">{dict.studio.askAnalyze}</p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="self-start border-[#3B507D]/36 dark:border-[#E0C58E]/45 dark:hover:border-[#E0C58E]"
                          onClick={() =>
                            sendPrompt(
                              "Run the stage analysis for this project and output the full structured JSON result (recommendedStack, securityRequirements, recommendations).",
                            )
                          }
                          disabled={loading}
                        >
                          <Wand2 className="size-3.5" /> {dict.studio.startStage}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                {analysisInfo?.securityRequirements && analysisInfo.securityRequirements.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.securityRequirementsTitle}</h3>
                    </div>
                    <div className="p-4">
                      <NumberedList items={analysisInfo.securityRequirements} tone="success" />
                    </div>
                  </div>
                )}
                {props.analysisDataClassification.length > 0 && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{w.dataTitle}</h3>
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
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="flex items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.designStudioTitle}</h3>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 border-[#E0C58E]/65 bg-[#0A1533]/80 text-[#F0DCAD] hover:bg-[#0A1533] hover:text-[#FCF9F5]"
                        onClick={() => setShowDesignCanvas(true)}
                      >
                        <Layout className="size-3.5" /> {dict.studio.designStudioOpen}
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                      {designScreens.map((s) => (
                        <div key={s.id} className="overflow-hidden rounded-lg border border-[#3B507D]/28 bg-card dark:border-[#E0C58E]/35">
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
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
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
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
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
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em]">{dict.studio.threatModelTitle}</h3>
                    </div>
                    <div className="p-4">
                      <ThreatModelView threats={threatModel} dict={dict} />
                    </div>
                  </div>
                )}
                {processes.length === 0 && (diagrams.length > 0 || architecture.length > 0 || threatModel.length > 0) && (
                  <div className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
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
                  <div key={`bpmn-${i}`} className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="flex items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                      <h3 className="min-w-0 truncate text-xs font-semibold uppercase tracking-[0.12em]">
                        {dict.studio.bpmnTitle} · {process.name}
                      </h3>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 gap-1.5 border-[#E0C58E]/60 bg-transparent px-2 text-[11px] text-[#FCF9F5] hover:bg-[#1C3163] hover:text-[#FCF9F5]"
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
                  <div key={i} className="card-elevated overflow-hidden rounded-[12px] border border-[#3B507D]/36 bg-card dark:border-[#E0C58E]/65">
                    <div className="border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 text-[#FCF9F5] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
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
                        className="border-[#3B507D]/36 dark:border-[#E0C58E]/45 dark:hover:border-[#E0C58E]"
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

            {(isCodeStage || isHandover) &&
              (codeArtifacts && hasCode ? (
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
                      files={codeArtifacts}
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
                      }}
                    />
                  </div>
                </>
              ) : (
                <StudioEmptyChamber
                  icon={FileCode2}
                  title={stageName(stage.code)}
                  description={isHandover ? dict.studio.handoverEmpty : dict.studio.codeEmpty}
                  action={
                    <Button size="sm" variant="outline" className="border-[#3B507D]/36 dark:border-[#E0C58E]/45" onClick={focusComposer}>
                      <Wand2 className="size-3.5" /> {dict.studio.startStage}
                    </Button>
                  }
                />
              ))}
          </div>

          {/* Chat panel */}
          <div
            role="tabpanel"
            id="center-panel-chat"
            aria-labelledby="center-tab-chat"
            className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto", centerTab !== "chat" && "hidden")}
          >
            <div className={cn("min-w-0 p-4", messages.length === 0 ? "flex min-h-full flex-col justify-center" : "space-y-3")}>
              {messages.length === 0 && (
                <StudioEmptyChamber
                  icon={Wand2}
                  title={stageName(stage.code)}
                  description={
                    isAnalysis
                      ? dict.studio.analysisEmpty
                      : isDesign
                        ? dict.studio.designEmpty
                        : isCodeStage
                          ? dict.studio.codeEmpty
                          : dict.studio.handoverEmpty
                  }
                  compact
                />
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
                  const proseIsJson = /^[{[][\s\S]*[}\]]$/.test(prose.trim());
                  return (
                    <m.div
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={cn("flex min-w-0 gap-2", msg.role === "user" && "justify-end")}
                    >
                      {msg.role === "assistant" && (
                        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]">
                          <Bot className="size-3.5" aria-hidden="true" />
                        </span>
                      )}
                      {msg.role === "assistant" ? (
                        <div className="min-w-0 rounded-xl border border-[#3B507D]/28 bg-[#FCF9F5] px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] dark:border-[#E0C58E]/30 dark:bg-[#112250]">
                          {!(showChoices && proseIsJson) && <Markdown source={prose} />}
                          {showChoices && choices && (
                            <div className="mt-2.5 border-t border-[#3B507D]/20 pt-2.5 dark:border-[#E0C58E]/25">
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
                                          ? "border-[#E0C58E] bg-[#EAE2D7]/60 dark:border-[#E0C58E]/75 dark:bg-[#1C3163]/85"
                                          : "border-[#3B507D]/24 bg-[#FCF9F5]/80 dark:border-[#E0C58E]/26 dark:bg-[#0A1533]/65",
                                      )}
                                    >
                                      <div className="flex flex-wrap items-start gap-2">
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium">
                                            {opt.recommended && (
                                              <span className="me-1 text-[#7A5A22] dark:text-[#E0C58E]" aria-hidden="true">★</span>
                                            )}
                                            {opt.label}
                                            {opt.recommended && (
                                              <Badge
                                                variant="secondary"
                                                className="ms-1.5 border border-[#7A5A22]/30 bg-[#112250] text-[#E0C58E] dark:border-[#F0DCAD]/45 dark:bg-[#E0C58E] dark:text-[#0A1533]"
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
                                              const value = `${opt.label} — ${choiceCustom.text.trim()}`;
                                              setChoiceCustom(null);
                                              void sendPrompt(value);
                                            }}
                                            placeholder={dict.studio.choiceCustomPlaceholder}
                                            aria-label={dict.studio.choiceCustomPlaceholder}
                                            className="h-7 border-[#3B507D]/32 bg-[#FCF9F5] text-xs dark:border-[#E0C58E]/36 dark:bg-[#0A1533]"
                                          />
                                          <Button
                                            size="sm"
                                            className="h-7 shrink-0 text-[11px]"
                                            disabled={!choiceCustom.text.trim()}
                                            onClick={() => {
                                              const value = `${opt.label} — ${choiceCustom.text.trim()}`;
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
                                className="mt-2 text-[11px] font-medium text-[#3B507D] hover:text-[#112250] hover:underline dark:text-[#E0C58E] dark:hover:text-[#F0DCAD]"
                                onClick={focusComposerInput}
                              >
                                {dict.studio.choiceOwn}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="min-w-0 whitespace-pre-wrap break-words rounded-xl border border-[#3B507D]/35 bg-[#EAE2D7]/85 px-3.5 py-2 text-sm text-foreground [overflow-wrap:anywhere] dark:border-[#E0C58E]/45 dark:bg-[#1C3163] dark:text-[#F5F0EA]">
                          {msg.content}
                        </div>
                      )}
                      {msg.role === "user" && (
                        <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md border border-[#3B507D]/30 bg-[#EAE2D7] text-[#112250] dark:border-[#E0C58E]/40 dark:bg-[#1C3163] dark:text-[#F0DCAD]">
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

          <StudioComposer
            dict={dict}
            value={input}
            onChange={setInput}
            onSend={() => void sendPrompt()}
            loading={loading}
            mode={chatMode === "build" ? "build" : "plan"}
            onModeChange={setChatMode}
            planActions={activePlan ? activePlan.actions.length : null}
          />
        </section>

        {/* Right: security & compliance (column on lg, drawer on md, tab on mobile) */}
        {panelOpen && (
          <div
            className="fixed inset-0 z-40 hidden bg-[#0A1533]/60 backdrop-blur-xs animate-in fade-in-0 md:block xl:hidden"
            onClick={() => setPanelOpen(false)}
            aria-hidden="true"
          />
        )}
        <aside
          id="studio-security-panel"
          data-open={panelOpen}
          aria-label={dict.studio.securityPanel}
          className={cn(
            "flex min-h-0 min-w-0 flex-col border-[#3B507D]/26 bg-[#F5F0EA] dark:border-[#E0C58E]/24 dark:bg-[#0A1533] xl:border-s",
            mobileTab !== "security" && "max-md:hidden",
            "md:max-xl:fixed md:max-xl:inset-y-0 md:max-xl:end-0 md:max-xl:z-50 md:max-xl:w-[min(380px,90vw)] md:max-xl:border-s md:max-xl:bg-card md:max-xl:shadow-[var(--fuse-shadow-soft)] md:max-xl:data-[open=true]:animate-in md:max-xl:data-[open=true]:slide-in-from-right md:max-xl:data-[open=true]:duration-200",
            !panelOpen && "md:max-xl:hidden",
          )}
        >
          <StudioRightPanel
            dict={dict}
            lang={lang}
            projectId={project.id}
            projectStageId={stage.projectStageId}
            stage={stage}
            secureParams={stageSecureParams}
            scoreInfo={scoreInfo}
            recommendations={recommendations}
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
            onClose={() => setPanelOpen(false)}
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
                {stageName(stage.code)} — {dict.studio.subSteps}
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

      <ConfirmDialog
        open={confirmComplete}
        onOpenChange={setConfirmComplete}
        title={fmt(w.confirmCompleteTitle, { stage: stageName(stage.code) })}
        description={
          isHandover || !nextStage ? w.confirmFinishDesc : fmt(w.confirmCompleteDesc, { next: nextStage.name })
        }
        confirmLabel={completeLabel}
        cancelLabel={w.cancel}
        busy={completing}
        onConfirm={completeStage}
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

      {showRun && codeArtifacts && (
        <RunWorkspace
          projectId={project.id}
          projectName={project.name}
          files={codeArtifacts}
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
        className="relative flex w-full max-w-lg flex-col items-center gap-3 overflow-hidden rounded-[14px] border border-[#3B507D]/34 bg-[#FCF9F5] p-7 text-center shadow-[var(--fuse-shadow-soft)] dark:border-[#E0C58E]/55 dark:bg-[linear-gradient(160deg,#1C3163_0%,#112250_58%,#0A1533_100%)]"
        style={{ "--corak-foil": "#E0C58E", "--corak-mist": "#3B507D" } as React.CSSProperties}
      >
        <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-55" />
        <span className="relative flex size-11 items-center justify-center rounded-xl border border-[#7A5A22]/35 bg-[#112250] text-[#E0C58E] shadow-[0_8px_18px_-10px_rgb(10_21_51/0.6)] dark:border-[#F0DCAD]/60 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_100%)] dark:text-[#0A1533]">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {title && <h3 className="relative font-wide text-base text-foreground">{title}</h3>}
        <p className="relative max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
        {action && <div className="relative mt-1">{action}</div>}
      </div>
    </div>
  );
}
