import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import en from "@/dictionaries/en.json";
import { filterExportFiles, filterSafeArtifacts, sanitizeEnvExample } from "@/lib/artifact-paths";
import { getProjectScore, getProjectStack, scanEvidence, scanIsStale } from "@/lib/project-stats";
import { normalizeRecommendationTitle, recommendationKey } from "@/lib/ai/recommendation-plan";
import { withStackInForce } from "@/lib/stack-in-force";
import { isBriefFirst } from "@/lib/stage-one";
import { STAGE_DEFINITIONS, completionGaps } from "@/lib/stages";

type ProjectWithData = Prisma.ProjectGetPayload<{
  include: {
    projectStages: { include: { stage: true; recommendations: { include: { nistControl: true } } } };
  };
}>;

/** What the compliance report reads besides the project row (loaded by loadExportProject). */
export interface ComplianceData {
  /** Deliverables that count for the Handover "export" sub-step (countHandoverDeliverables). */
  handoverDeliverables: number;
  nistControls: { taskCode: string; title: string; iso27001Mapping: unknown }[];
}

export type ComplianceProject = ProjectWithData & ComplianceData;

/** The source files that leave FUSE: the same filters for the ZIP, the GitHub push and the file lists in the docs. */
export function exportArtifacts(project: { globalSpec: Prisma.JsonValue | null }) {
  const code = asRecord(asRecord(project.globalSpec).codeArtifacts) as Record<string, string>;
  const safe = filterSafeArtifacts(code);
  const { files, secretsDropped } = filterExportFiles(safe.files);
  return { files, rejected: safe.rejected, secretsDropped };
}

export interface RunInfo {
  install: string | null;
  dev: string | null;
  build: string | null;
  start: string | null;
  node: boolean;
  lockfile: string | null;
  staticSite: boolean;
}

const LOCKFILES = [
  { file: "package-lock.json", install: "npm ci", run: "npm run " },
  { file: "pnpm-lock.yaml", install: "pnpm install --frozen-lockfile", run: "pnpm " },
  { file: "yarn.lock", install: "yarn install --frozen-lockfile", run: "yarn " },
];

/** Install/dev/build/start commands from what the project really contains; null means not detected. */
export function detectRun(files: Record<string, string>): RunInfo {
  const has = (path: string) => Object.hasOwn(files, path);
  const none: RunInfo = { install: null, dev: null, build: null, start: null, node: false, lockfile: null, staticSite: false };
  if (has("package.json")) {
    let scripts: Record<string, unknown> = {};
    try {
      scripts = asRecord(asRecord(JSON.parse(files["package.json"])).scripts);
    } catch {
      // An unreadable package.json has no scripts we could name.
    }
    const lock = LOCKFILES.find((l) => has(l.file));
    const run = lock?.run ?? "npm run ";
    const script = (name: string) =>
      typeof scripts[name] !== "string" ? null : name === "start" && run === "npm run " ? "npm start" : `${run}${name}`;
    return {
      ...none,
      node: true,
      install: lock?.install ?? "npm install",
      lockfile: lock?.file ?? null,
      dev: script("dev"),
      build: script("build"),
      start: script("start"),
    };
  }
  if (has("requirements.txt")) return { ...none, install: "pip install -r requirements.txt" };
  if (has("pyproject.toml")) return { ...none, install: "pip install ." };
  if (has("index.html") || has("public/index.html")) return { ...none, staticSite: true };
  return none;
}

const STEP_NAMES = { install: "Install", dev: "Dev", build: "Build", start: "Start" } as const;
type RunStep = keyof typeof STEP_NAMES;

/** The detected commands for these steps, and one note naming what was not detected (shared by Markdown and PDF). */
export function runPlan(run: RunInfo, steps: RunStep[]): { commands: string[]; note: string | null } {
  if (run.staticSite) {
    return {
      commands: [],
      note: "Static site: no install or build step. Serve the folder that contains `index.html` with any static web server.",
    };
  }
  const missing = steps.filter((s) => run[s] === null).map((s, i) => (i === 0 ? STEP_NAMES[s] : STEP_NAMES[s].toLowerCase()));
  const label =
    missing.length === 1 ? `${missing[0]} command` : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)} commands`;
  return {
    commands: steps.map((s) => run[s]).filter((c): c is string => c !== null),
    note: missing.length > 0 ? `${label}: not detected.` : null,
  };
}

export function lockfileNote(run: RunInfo): string | null {
  return run.node && !run.lockfile ? "Lockfile: not detected; the install resolves dependency versions at install time." : null;
}

function runLines(run: RunInfo, steps: RunStep[]): string[] {
  const { commands, note } = runPlan(run, steps);
  return [...(commands.length > 0 ? ["```bash", ...commands, "```", ""] : []), ...(note ? [note, ""] : [])];
}

/** The non-empty lines of the project's `.env.example`, cleaned by sanitizeEnvExample; null when the project has none. */
export function envExampleLines(files: Record<string, string>): string[] | null {
  if (!Object.hasOwn(files, ".env.example")) return null;
  return sanitizeEnvExample(files[".env.example"])
    .split("\n")
    .map((raw) => raw.trim().replaceAll("`", "'"))
    .filter(Boolean);
}

/** One sentence and the `.env.example` lines to show under it (shared by Markdown and PDF). */
export function envPlan(files: Record<string, string>): { intro: string; lines: string[] } {
  const env = envExampleLines(files);
  if (env === null) return { intro: "Environment variables: not detected (the project has no `.env.example`).", lines: [] };
  if (env.every((l) => l.startsWith("#"))) return { intro: "Environment variables: not detected (`.env.example` names none).", lines: [] };
  return {
    intro:
      "Names, comments and example values from the project's `.env.example`; secret-like values are left empty. Set them in `.env` locally or in the host environment; never commit `.env`.",
    lines: env,
  };
}

function envLines(files: Record<string, string>): string[] {
  const { intro, lines } = envPlan(files);
  return [intro, "", ...(lines.length > 0 ? ["```env", ...lines, "```", ""] : [])];
}

/**
 * AI-written Markdown embedded in a FUSE document. Only an unindented fence opens a code
 * block (a fence in a list item or indented is escaped into plain text, so no container
 * rule can disagree with this parser); inside it, the same character at least as long
 * closes it (up to 3 spaces of indent, as CommonMark allows). Outside code, raw HTML is
 * escaped, Markdown links, images and link definitions are inert, and headings move below
 * the host section. An unclosed fence is closed with the same fence. Plain web addresses
 * stay as GitHub shows them.
 */
function safeEmbeddedMarkdown(text: string): string[] {
  let fence: string | null = null;
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (fence !== null) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length) fence = null;
      lines.push(line);
      continue;
    }
    const open = /^(`{3,}|~{3,})(.*)$/.exec(line);
    // A backtick fence whose info string holds a backtick is no fence (it is inline code).
    if (open && !(open[1][0] === "`" && open[2].includes("`"))) {
      fence = open[1];
      lines.push(line);
      continue;
    }
    lines.push(
      line
        .replace(/^(\s*)(`{3,}|~{3,})/, (_, indent: string, run: string) => indent + run.replace(/./g, "\\$&"))
        .replace(/^(#{1,4})(\s)/, "##$1$2")
        // Link definitions, also inside list items and quotes ("- [a]: url", "> [a]: url").
        .replace(/^(\s{0,3})\[/, "$1\\[")
        .replaceAll(/(?<!\\)\[([^\]]*)\]:/g, "\\[$1]:")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("](", "]&lpar;"),
    );
  }
  if (fence !== null) lines.push(fence);
  return lines;
}

/** The exported source files, sorted, with the security workflow FUSE writes (it replaces a project file at that path). */
export function manualFileList(files: Record<string, string>): { path: string; fuse: boolean }[] {
  const wf = ".github/workflows/security.yml";
  return [...new Set([...Object.keys(files), wf])].sort().map((path) => ({ path, fuse: path === wf }));
}

export function handoverManual(project: { globalSpec: Prisma.JsonValue | null }): string | null {
  const text = asRecord(asRecord(project.globalSpec).handover).manualBook;
  return typeof text === "string" && text.trim() ? text : null;
}

/**
 * Escapes markdown-significant characters for values interpolated into
 * generated .md files (project name/description, AI-generated titles).
 * Pipes, backticks, brackets and angle brackets are the risky ones for
 * tables, code spans, links and HTML injection.
 */
function escapeMd(s: string): string {
  return s
    .replaceAll("|", "\\|")
    .replaceAll("`", "\\`")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    // Every "](": nested brackets cannot form a link either.
    .replaceAll("](", "]&lpar;");
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "")
    .slice(0, 40) || "project";
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function docId(project: ProjectWithData, kind: string): string {
  return `FUSE-${slug(project.name)}-${kind}-${project.currentVersion}`;
}

/** The document-control block every generated file starts with. */
function documentControl(rows: [string, string][]): string[] {
  return [
    "## Document Control",
    "",
    "| Field | Value |",
    "|---|---|",
    ...rows.map(([k, v]) => `| ${k} | ${escapeMd(v)} |`),
    "",
  ];
}

function revisionHistory(version: string, description: string): string[] {
  return [
    "## Revision History",
    "",
    "| Version | Date | Description | Author |",
    "|---|---|---|---|",
    `| ${escapeMd(version)} | ${today()} | ${escapeMd(description)} | FUSE generator |`,
    "",
  ];
}

function listOr(items: string[], empty: string): string[] {
  return items.length > 0 ? items : [empty];
}

function contents(items: string[]): string[] {
  return ["## Contents", "", ...items.map((item, i) => `${i + 1}. ${item}`), ""];
}

/** Signature block for documents that leave the tool and enter a review process. */
function approval(): string[] {
  return [
    "| Role | Name | Signature | Date |",
    "|---|---|---|---|",
    "| Project owner |  |  |  |",
    "| Technical reviewer |  |  |  |",
    "| Security reviewer |  |  |  |",
    "",
    "This document is generated from project data. The signatures above record the human review, not the generator.",
    "",
  ];
}

function deploymentSection(project: ProjectWithData): string[] {
  const { files } = exportArtifacts(project);
  const names = Object.keys(files);
  const run = detectRun(files);
  const hasDocker = names.some((f) => /dockerfile|docker-compose/i.test(f));
  const hasVercel = names.some((f) => /vercel\.json/i.test(f));
  const hasNetlify = names.some((f) => /netlify\.toml/i.test(f));
  const lines: string[] = ["## 5. Deployment", ""];
  if (hasDocker) {
    lines.push("### 5.1 Docker", "", "```bash", "docker build -t my-app .", "docker run -p 3000:3000 my-app", "```", "");
  } else if (hasVercel || hasNetlify) {
    lines.push(
      "### 5.1 Serverless host",
      "",
      "The project includes a platform config file; connect the repository to your platform account and it will build automatically.",
      "",
    );
  } else {
    const lock = lockfileNote(run);
    lines.push(`### 5.1 ${run.node ? "Node.js host" : "Host"}`, "", ...runLines(run, ["install", "build", "start"]));
    if (lock) lines.push(lock, "");
  }
  lines.push("### 5.2 Environment Variables", "", ...envLines(files));
  return lines;
}

export function buildManualBook(project: ProjectWithData): string {
  const stack = getProjectStack(project);
  const { files } = exportArtifacts(project);
  const run = detectRun(files);
  const hasEnv = envExampleLines(files) !== null;
  const aiManual = handoverManual(project);
  const fileList = manualFileList(files)
    .map(({ path, fuse }) => `  - \`${escapeMd(path)}\`${fuse ? " (security pipeline written by FUSE)" : ""}`)
    .join("\n");
  const n = aiManual ? 7 : 6;

  const lines = [
    `# ${escapeMd(project.name)} — Manual Book`,
    "",
    "Technical handbook for installing, running, and maintaining this project.",
    "",
    ...documentControl([
      ["Document ID", docId(project, "MANUAL")],
      ["Document type", "Manual Book"],
      ["Project", project.name],
      ["Project version", project.currentVersion],
      ["Date of issue", today()],
      ["Classification", "Internal"],
      ["Prepared by", "FUSE — NIST SP 800-218 engine"],
      ["Status", "Generated; awaiting owner review"],
    ]),
    ...revisionHistory(project.currentVersion, "Initial generation from project data."),
    ...contents([
      "Overview",
      "Project Structure",
      "Getting Started",
      "Security Notes",
      "Deployment",
      ...(aiManual ? ["Handover Manual (AI-written)"] : []),
      "Approval",
      "Limitations",
    ]),
    "## 1. Overview",
    "",
    "### 1.1 Purpose",
    "",
    "This manual explains how to install, run, and maintain the project described below.",
    "",
    "### 1.2 Scope",
    "",
    escapeMd(project.description ?? "No description provided."),
    "",
    "### 1.3 Project Information",
    "",
    `- **Project version:** ${project.currentVersion}`,
    `- **Recommended stack:** ${escapeMd(stack)}`,
    `- **Output language:** ${project.outputLanguage}`,
    "",
    "## 2. Project Structure",
    "",
    "The generated source bundle contains the following files:",
    "",
    fileList || "  - (no files yet)",
    "",
    "The export also contains the FUSE documents in `docs/`.",
    "",
    "## 3. Getting Started",
    "",
    "1. Copy the project files.",
    ...(hasEnv ? ["2. Copy `.env.example` to `.env` and fill in the values listed in section 5.2."] : []),
    `${hasEnv ? 3 : 2}. Install dependencies and start the app:`,
    "",
    ...runLines(run, ["install", run.dev ? "dev" : "start"]),
    "## 4. Security Notes",
    "",
    "- Secrets must live in environment variables, never in source code.",
    "- The repository includes a DevSecOps CI/CD pipeline (`.github/workflows/security.yml`).",
    "- For questions, re-open this project in FUSE and chat with the AI.",
    "",
    ...deploymentSection(project),
    ...(aiManual
      ? [
          "## 6. Handover Manual (AI-written)",
          "",
          "Written by the AI in the Handover stage and stored with the project. Review it before relying on it.",
          "",
          ...safeEmbeddedMarkdown(aiManual),
          "",
        ]
      : []),
    `## ${n}. Approval`,
    "",
    ...approval(),
    `## ${n + 1}. Limitations`,
    "",
    "This manual is generated from project data and does not replace a human security review or a formal certification.",
    "",
  ];
  return lines.join("\n");
}

/** NIST SSDF tasks linked to at least one stage sub-step, in stage order: the scope of the compliance report. */
export const STAGE_CHECK_TASKS = [
  ...new Set(STAGE_DEFINITIONS.flatMap((stage) => stage.steps.flatMap((step) => step.nistTasks))),
];

const STEP_DICT = en.stages as unknown as Record<string, { steps: Record<string, { label: string }> }>;

/**
 * English sub-step label from the dictionary, without the "(≥3)" hint the PDF font cannot print.
 * `fromBrief`: Stage 1 was made from a wizard brief; without one its last step is still about recommendations.
 */
function stepLabel(stageCode: string, stepId: string, fromBrief: boolean): string {
  const step = stageCode === "analysis" && stepId === RECOMMENDATIONS_STEP && !fromBrief ? en.studio.stageOneRecommendations : STEP_DICT[stageCode]?.steps[stepId];
  return (step?.label ?? stepId).replace(/\s*\(≥\d+\)$/, "");
}

/** NIST SP 800-218 v1.1 defines 42 tasks (PO.1.1 to RV.3.4); prisma/seed.ts stores the same 42. */
export const SSDF_V11_TASK_COUNT = 42;

/** The sub-step whose check only counts stored AI recommendations (`recsMet` in completionGaps): no evidence for a task. */
const RECOMMENDATIONS_STEP = "recommendations";

/** Tasks a stage lists in its definition that no sub-step of any stage checks. */
const STAGE_ONLY_TASKS = [
  ...new Map(
    STAGE_DEFINITIONS.flatMap((stage) =>
      stage.nistTasks.filter((t) => !STAGE_CHECK_TASKS.includes(t)).map((task) => [task, stage.name] as const),
    ),
  ),
].map(([task, stage]) => ({ task, stage }));

/** covered: every linked check passes; recommendations: linked only to recommendation sub-steps, which all pass. */
export type TaskStatus = "covered" | "recommendations" | "none";

export interface ComplianceFacts {
  stagesCompleted: number;
  stagesTotal: number;
  covered: number;
  recommendationsOnly: number;
  total: number;
  tasks: { task: string; title: string; iso: string[]; status: TaskStatus; failing: string[] }[];
  stageOnly: { task: string; title: string; stage: string }[];
  /** Testing tasks whose checks rest on the AI review because no scanner ran; null when a scan is recorded. */
  aiOnlyTestingTasks: string[] | null;
  evidence: {
    stage: string;
    completed: boolean;
    completedAt: string | null;
    steps: { label: string; tasks: string[]; recommendationsOnly: boolean }[];
  }[];
  recommendations: {
    stage: string;
    title: string;
    task: string | null;
    severity: string;
    applied: boolean;
    /** Set only when another listed entry of the stage has the same title. */
    file: string | null;
  }[];
  applied: number;
  open: number;
  scan: {
    at: string;
    score: number | null;
    counts: Record<string, unknown> | null;
    toolsRun: string[];
    toolsSkipped: string[];
    stale: boolean;
  } | null;
  aiScore: number | null;
}

/**
 * The numbers of the compliance report (Markdown, PDF and the ZIP copy). A task is
 * covered only when every sub-step linked to it, in every stage, belongs to a
 * completed stage and passes `completionGaps` on the data stored now; sub-steps that
 * only count recommendations are no evidence. Recommendations are counted as stored.
 */
export function complianceFacts(project: ComplianceProject): ComplianceFacts {
  const spec = asRecord(project.globalSpec);
  const fromBrief = isBriefFirst(spec.analysis);
  const stages = [...project.projectStages].sort((a, b) => a.stage.orderIndex - b.stage.orderIndex);
  const stageName = (code: string, fallback: string) => STAGE_DEFINITIONS.find((d) => d.code === code)?.name ?? fallback;

  /** "stage/step" ids that pass now: the stage is completed and the sub-step is not a gap. */
  const passed = new Set<string>();
  const evidence = stages.map((ps) => {
    const def = STAGE_DEFINITIONS.find((d) => d.code === ps.stage.code);
    const stage = stageName(ps.stage.code, ps.stage.name);
    if (!def || ps.status !== "completed") return { stage, completed: false, completedAt: null, steps: [] };
    const gaps = completionGaps(def.code, spec, {
      recommendationCount: ps.recommendations.length,
      deliverableCount: project.handoverDeliverables,
    });
    const steps = def.steps.filter((step) => !gaps.includes(step.id));
    for (const step of steps) passed.add(`${def.code}/${step.id}`);
    return {
      stage,
      completed: true,
      completedAt: ps.completedAt ? ps.completedAt.toISOString().slice(0, 10) : null,
      steps: steps.map((step) => ({
        label: stepLabel(def.code, step.id, fromBrief),
        tasks: step.nistTasks,
        recommendationsOnly: step.id === RECOMMENDATIONS_STEP,
      })),
    };
  });

  const links = STAGE_DEFINITIONS.flatMap((def) =>
    def.steps.map((step) => ({
      tasks: step.nistTasks,
      name: `${def.name} / ${stepLabel(def.code, step.id, fromBrief)}`,
      check: step.id !== RECOMMENDATIONS_STEP,
      passed: passed.has(`${def.code}/${step.id}`),
    })),
  );
  const controls = new Map(project.nistControls.map((c) => [c.taskCode, c]));
  const tasks = STAGE_CHECK_TASKS.map((task) => {
    const linked = links.filter((l) => l.tasks.includes(task));
    const checks = linked.filter((l) => l.check);
    const counted = checks.length > 0 ? checks : linked;
    const failing = counted.filter((l) => !l.passed).map((l) => l.name);
    const status: TaskStatus = failing.length > 0 ? "none" : checks.length > 0 ? "covered" : "recommendations";
    return {
      task,
      title: controls.get(task)?.title ?? "—",
      iso: asStrings(controls.get(task)?.iso27001Mapping),
      status,
      failing,
    };
  });
  const testingDef = STAGE_DEFINITIONS.find((d) => d.code === "testing");
  const testingTasks = [
    ...new Set((testingDef?.steps ?? []).filter((s) => s.id !== RECOMMENDATIONS_STEP).flatMap((s) => s.nistTasks)),
  ];

  // Older rows may repeat a recommendation within a stage: one entry per recommendationKey, an applied row wins.
  const recommendations = stages.flatMap((ps) => {
    const byKey = new Map<string, (typeof ps.recommendations)[number]>();
    for (const rec of ps.recommendations) {
      const key = recommendationKey(rec);
      if (!byKey.has(key) || (rec.isApplied && !byKey.get(key)!.isApplied)) byKey.set(key, rec);
    }
    const kept = [...byKey.values()];
    const titleCount = (title: string) =>
      kept.filter((r) => normalizeRecommendationTitle(r.title) === normalizeRecommendationTitle(title)).length;
    return kept.map((rec) => ({
      stage: stageName(ps.stage.code, ps.stage.name),
      title: rec.title,
      task: rec.nistControl?.taskCode ?? null,
      severity: String(rec.severity),
      applied: rec.isApplied,
      // Two entries with one title differ by file: show it so a reader can tell them apart.
      file: titleCount(rec.title) > 1 ? (rec.filePath ?? "none") : null,
    }));
  });
  const applied = recommendations.filter((r) => r.applied).length;

  const testing = asRecord(spec.testing);
  const scanRecord = asRecord(testing.scan);
  const last = scanEvidence(spec);
  const scan = last
    ? {
        at: last.at,
        score: last.score,
        counts: Object.keys(asRecord(scanRecord.counts)).length > 0 ? asRecord(scanRecord.counts) : null,
        toolsRun: asStrings(scanRecord.toolsRun),
        toolsSkipped: Array.isArray(scanRecord.toolsSkipped)
          ? scanRecord.toolsSkipped.map((t) => String(asRecord(t).tool ?? "")).filter(Boolean)
          : [],
        stale: scanIsStale(spec),
      }
    : null;

  return {
    stagesCompleted: stages.filter((ps) => ps.status === "completed").length,
    stagesTotal: stages.length,
    covered: tasks.filter((t) => t.status === "covered").length,
    recommendationsOnly: tasks.filter((t) => t.status === "recommendations").length,
    total: tasks.length,
    tasks,
    stageOnly: STAGE_ONLY_TASKS.map((s) => ({ ...s, title: controls.get(s.task)?.title ?? "—" })),
    aiOnlyTestingTasks: scan ? null : testingTasks,
    evidence,
    recommendations,
    applied,
    open: recommendations.length - applied,
    scan,
    aiScore: typeof testing.securityScore === "number" ? Math.max(0, Math.min(100, Math.round(testing.securityScore))) : null,
  };
}

/** Every sentence of the compliance report, shared by the Markdown and the PDF (English for now; kept together for translation). */
export const COMPLIANCE_TEXT = {
  title: "ISO/IEC 27001:2022 Compliance Mapping Report",
  subtitle: "Mapping of NIST SP 800-218 (SSDF v1.1) practices to ISO/IEC 27001:2022 Annex A controls.",
  contents: [
    "Executive Summary",
    "Scope and Method",
    "Last Security Scan",
    "Crosswalk Matrix",
    "Stage-Check Evidence",
    "Recommendations",
    "Gap Analysis",
    "Approval",
    "Disclaimer",
  ],
  summary:
    "This report separates two facts: the NIST SSDF tasks covered by FUSE stage checks that pass on the stored project data, and the security recommendations as recorded in FUSE. The Scope and Method section explains what a stage check does and does not show.",
  method: [
    "Each FUSE stage has sub-steps, and FUSE's stage definitions link every sub-step to one or more NIST SSDF tasks. A task counts as covered only when every sub-step linked to it, in all stages, belongs to a completed stage and passes its check on the project data stored when this document was generated. A check that no longer passes, for example one that needs a scan of the current code, does not count.",
    'A sub-step that only counts the recommendations the AI generated is no evidence for a task. A task linked only to such sub-steps is shown as "Recommendations only" and is not counted as covered.',
    "A stage check is a rule-based test: it confirms that the required stage output exists, for example a threat model, a scan result or a manual. It does not confirm that the output is correct or that a control is effective.",
    "The Testing checks also accept the output of the AI review (findings and a score written by the model). When no scanner ran, the Last Security Scan section says so and names the tasks concerned.",
    `The total counts only the NIST SSDF tasks linked to at least one FUSE sub-step; SSDF v1.1 defines ${SSDF_V11_TASK_COUNT} tasks, and the others are outside this report. ISO/IEC 27001:2022 Annex A controls are listed from FUSE's stored NIST-to-ISO crosswalk; this report does not count or assess them.`,
    "Task titles are FUSE's short forms of the NIST task names, not NIST's wording.",
    "A recommendation counts as applied only when it was marked as applied in FUSE. FUSE does not record dismissed recommendations, so every recommendation not marked as applied is counted as open. Repeated recommendations (the same title for the same file in the same stage) are counted once; if one of them is applied, it counts as applied.",
    "The mapping is a crosswalk for planning and evidence collection. It is not an audit opinion.",
  ],
  denominator: (f: ComplianceFacts) =>
    `${f.total} SSDF tasks are linked to FUSE sub-steps; SSDF v1.1 defines ${SSDF_V11_TASK_COUNT} tasks.`,
  stageOnly: (f: ComplianceFacts) =>
    `Listed for a stage but checked by no sub-step: ${f.stageOnly.map((s) => `${s.task} ${s.title} (${s.stage})`).join(", ")}.`,
  noScan: "No scanner run recorded.",
  aiOnly: (tasks: string[]) => `The Testing checks for ${tasks.join(", ")} rest on the AI review only.`,
  staleScan: "The code changed after this scan, so these results describe earlier code.",
  aiScore: (score: number) => `AI-estimated security score: ${score}/100 (a model estimate, not a scanner result).`,
  matrixHead: ["NIST SSDF Task", "Title (FUSE short form)", "ISO 27001:2022 Annex A", "Stage check"],
  status: { covered: "Check passed", recommendations: "Recommendations only", none: "Not covered" } satisfies Record<TaskStatus, string>,
  stageHeading: (e: ComplianceFacts["evidence"][number]) =>
    e.completed ? `${e.stage} — completed ${e.completedAt ?? "(date not recorded)"}` : `${e.stage} — not completed`,
  stepLine: (s: ComplianceFacts["evidence"][number]["steps"][number]) =>
    `${s.label}${s.recommendationsOnly ? " (recommendations only)" : ""}: ${s.tasks.join(", ")}`,
  noPassedStep: "No sub-step check passes on the current data.",
  notCompleted: "Its checks do not count until the stage is completed.",
  appliedHeading: "Applied",
  noneApplied: "None marked as applied.",
  gapTasksHeading: "NIST SSDF tasks without a passed stage check",
  gapTask: (t: ComplianceFacts["tasks"][number]) =>
    `${t.title}${t.failing.length > 0 ? `; not passing: ${t.failing.join("; ")}` : ""}`,
  recsOnlyHeading: "Supported only by generated recommendations",
  openHeading: "Open recommendations",
  none: "None.",
  disclaimer:
    "This report is auto-generated by FUSE as a conceptual mapping between NIST SP 800-218 tasks and ISO/IEC 27001:2022 Annex A controls. " +
    "It is an implementation-guidance artifact, not a formal certification or a compliance assessment issued by a certification body.",
} as const;

/** Label/value pairs of the executive summary. */
export function complianceHeadline(f: ComplianceFacts): [string, string][] {
  return [
    ["NIST SSDF tasks covered by passed stage checks", `${f.covered} of ${f.total}`],
    ["Supported only by generated recommendations", String(f.recommendationsOnly)],
    ["Recommendations applied", `${f.applied} of ${f.recommendations.length} (${f.open} open)`],
    ["Stages completed", `${f.stagesCompleted} of ${f.stagesTotal}`],
  ];
}

/** Label/value pairs of the last scan, or null when none is recorded. */
export function complianceScanRows(f: ComplianceFacts): [string, string][] | null {
  if (!f.scan) return null;
  const count = (sev: string) => (typeof f.scan?.counts?.[sev] === "number" ? f.scan.counts[sev] : 0);
  return [
    ["Date", `${f.scan.at.slice(0, 10)} ${f.scan.at.slice(11, 16)} UTC`],
    ["Score", f.scan.score != null ? `${f.scan.score}/100` : "not recorded"],
    [
      "Findings reported by the scan",
      f.scan.counts
        ? `critical ${count("critical")}, high ${count("high")}, medium ${count("medium")}, low ${count("low")}`
        : "not recorded",
    ],
    ["Tools run", f.scan.toolsRun.join(", ") || "none recorded"],
    ["Tools skipped", f.scan.toolsSkipped.join(", ") || "none"],
  ];
}

/** "Stage: title (task, severity)" parts of one recommendation. */
export function recommendationDetail(r: ComplianceFacts["recommendations"][number]): string {
  return [r.task, r.severity, r.file !== null ? `file: ${r.file}` : null].filter(Boolean).join(", ");
}

export function buildComplianceReport(project: ComplianceProject): string {
  const f = complianceFacts(project);
  const T = COMPLIANCE_TEXT;
  const scanRows = complianceScanRows(f);
  const recLine = (r: ComplianceFacts["recommendations"][number]) =>
    `- **${escapeMd(r.stage)}**: ${escapeMd(r.title)} (${escapeMd(recommendationDetail(r))})`;
  const appliedRecs = f.recommendations.filter((r) => r.applied);
  const openRecs = f.recommendations.filter((r) => !r.applied);
  const headline = complianceHeadline(f);
  const recRow = headline[2];
  const task = (t: ComplianceFacts["tasks"][number], text: string) =>
    `- **${escapeMd(t.task)}** (${escapeMd(t.iso.join(", ") || "—")}): ${escapeMd(text)}`;

  const lines = [
    `# ${escapeMd(project.name)} — ${T.title}`,
    "",
    T.subtitle,
    "",
    ...documentControl([
      ["Document ID", docId(project, "ISO27001")],
      ["Document type", "Compliance mapping report"],
      ["Project", project.name],
      ["Project version", project.currentVersion],
      ["Date of issue", today()],
      ["Classification", "Internal"],
      ["Prepared by", "FUSE — NIST SP 800-218 engine"],
      ["Status", "Generated; awaiting owner review"],
      ["Framework", "NIST SP 800-218 (SSDF v1.1) → ISO/IEC 27001:2022 Annex A"],
    ]),
    ...revisionHistory(project.currentVersion, "Initial generation from project data."),
    ...contents([...T.contents]),
    "## Executive Summary",
    "",
    T.summary,
    "",
    ...headline.flatMap(([label, value]) => [`**${label}:** ${value}`, ""]),
    T.denominator(f),
    "",
    "## Scope and Method",
    "",
    ...T.method.flatMap((p) => [p, ""]),
    ...(f.stageOnly.length > 0 ? [escapeMd(T.stageOnly(f)), ""] : []),
    "## Last Security Scan",
    "",
    ...(scanRows
      ? [...scanRows.map(([label, value]) => `- **${label}:** ${escapeMd(value)}`), ""]
      : [T.noScan, "", ...(f.aiScore != null ? [T.aiScore(f.aiScore), ""] : [])]),
    ...(f.aiOnlyTestingTasks ? [T.aiOnly(f.aiOnlyTestingTasks), ""] : []),
    ...(f.scan?.stale ? [T.staleScan, ""] : []),
    "## Crosswalk Matrix",
    "",
    `| ${T.matrixHead.join(" | ")} |`,
    "|---|---|---|---|",
    ...f.tasks.map(
      (t) =>
        `| ${escapeMd(t.task)} | ${escapeMd(t.title)} | ${escapeMd(t.iso.join(", ") || "—")} | ${T.status[t.status]} |`,
    ),
    "",
    "## Stage-Check Evidence",
    "",
    ...f.evidence.flatMap((e) => [
      `### ${escapeMd(T.stageHeading(e))}`,
      "",
      ...(!e.completed
        ? [T.notCompleted]
        : e.steps.length === 0
          ? [T.noPassedStep]
          : e.steps.map((s) => `- ${escapeMd(T.stepLine(s))}`)),
      "",
    ]),
    "## Recommendations",
    "",
    `**${recRow[0]}:** ${recRow[1]}`,
    "",
    `### ${T.appliedHeading}`,
    "",
    ...(appliedRecs.length > 0 ? appliedRecs.map(recLine) : [T.noneApplied]),
    "",
    "## Gap Analysis",
    "",
    `### ${T.gapTasksHeading}`,
    "",
    ...listOr(f.tasks.filter((t) => t.status === "none").map((t) => task(t, T.gapTask(t))), T.none),
    "",
    `### ${T.recsOnlyHeading}`,
    "",
    ...listOr(f.tasks.filter((t) => t.status === "recommendations").map((t) => task(t, t.title)), T.none),
    "",
    `### ${T.openHeading}`,
    "",
    ...(openRecs.length > 0 ? openRecs.map(recLine) : [T.none]),
    "",
    "## Approval",
    "",
    ...approval(),
    "## Disclaimer",
    "",
    T.disclaimer,
    "",
  ];
  return lines.join("\n");
}

export interface TraceRequirementLink {
  filePath: string | null;
  stageCode: string | null;
  status: string;
  recommendation: {
    isApplied: boolean;
    nistControl: { taskCode: string } | null;
  } | null;
}

export interface TraceRequirement {
  reqId: string;
  text: string;
  nistControl: { taskCode: string; title: string; iso27001Mapping: unknown } | null;
  links: TraceRequirementLink[];
}

type RequirementStatus = "Implemented" | "Partial" | "Gap" | "Issue";

function requirementStatus(links: TraceRequirementLink[]): RequirementStatus {
  if (links.some((l) => l.status === "issue")) return "Issue";
  if (links.length === 0) return "Gap";
  // Only a code-level status counts: "mark as applied" is a user claim, not proof.
  if (links.some((l) => l.status === "implemented" || l.status === "verified")) {
    return "Implemented";
  }
  return "Partial";
}

export interface TraceRow {
  reqId: string;
  text: string;
  nist: string;
  iso: string[];
  files: string[];
  status: RequirementStatus;
  /** A link the scan marked "verified": no high/critical finding for the NIST task after an applied change. */
  verified?: boolean;
}

const TRACE_VERIFIED = "Verified by scan (no high/critical)";

/** The status word the exported documents print; "Implemented" (UI) means an AI change was written to a linked file. */
export function traceStatusLabel(row: TraceRow): string {
  if (row.status !== "Implemented") return row.status;
  return row.verified ? TRACE_VERIFIED : "Change applied";
}

const TRACE_STATUS_NOTE = `Statuses: Change applied = an AI change was written to a linked file; ${TRACE_VERIFIED} = after that change, the last scan reported no high or critical finding for the requirement's NIST task; Partial = a recommendation exists but no change was applied; Gap = no linked recommendation; Issue = the scan reported a high or critical finding for the requirement's NIST task.`;

/** Builds structured traceability rows (shared by the Markdown export and the API/UI). */
export function buildTraceabilityRows(requirements: TraceRequirement[]): TraceRow[] {
  return requirements.map((req) => {
    const iso = Array.isArray(req.nistControl?.iso27001Mapping)
      ? (req.nistControl!.iso27001Mapping as unknown[]).filter(
          (v): v is string => typeof v === "string",
        )
      : [];
    const files = [...new Set(req.links.map((l) => l.filePath).filter((f): f is string => Boolean(f)))];
    return {
      reqId: req.reqId,
      text: req.text,
      nist:
        req.nistControl?.taskCode ??
        req.links.find((l) => l.recommendation?.nistControl)?.recommendation?.nistControl?.taskCode ??
        "—",
      iso,
      files,
      status: requirementStatus(req.links),
      verified: req.links.some((l) => l.status === "verified"),
    };
  });
}

/**
 * Builds the requirement → standard → implementation traceability matrix.
 * Every security requirement raised during Analysis is followed through to the
 * NIST/ISO controls and the source files that satisfy it.
 */
export function buildTraceabilityMatrix(input: {
  name: string;
  currentVersion: string;
  requirements: TraceRequirement[];
}): string {
  const rows = buildTraceabilityRows(input.requirements);

  const verified = rows.filter((r) => r.status === "Implemented" && r.verified).length;
  const applied = rows.filter((r) => r.status === "Implemented" && !r.verified).length;
  const partial = rows.filter((r) => r.status === "Partial").length;
  const gaps = rows.filter((r) => r.status === "Gap").length;
  const issues = rows.filter((r) => r.status === "Issue").length;

  return [
    `# ${escapeMd(input.name)} — Security Requirements Traceability Matrix`,
    "",
    "Requirement-to-control-to-source trace for the project's security requirements.",
    "",
    ...documentControl([
      ["Document ID", `FUSE-${slug(input.name)}-TRACE-${input.currentVersion}`],
      ["Document type", "Traceability matrix"],
      ["Project", input.name],
      ["Project version", input.currentVersion],
      ["Date of issue", today()],
      ["Classification", "Internal"],
      ["Prepared by", "FUSE — NIST SP 800-218 engine"],
      ["Status", "Generated; awaiting owner review"],
      ["Framework", "NIST SP 800-218 (SSDF v1.1) · ISO/IEC 27001:2022 Annex A"],
    ]),
    ...revisionHistory(input.currentVersion, "Initial generation from project data."),
    ...contents(["Summary", "Matrix", "Gaps & Issues", "Approval", "Review Note"]),
    "## Summary",
    "",
    `- **Total requirements:** ${rows.length}`,
    `- **${TRACE_VERIFIED}:** ${verified}`,
    `- **Change applied:** ${applied}`,
    `- **Partial (recommended, not yet applied):** ${partial}`,
    `- **Gap (no mapped recommendation):** ${gaps}`,
    `- **Issue (scanner found high/critical findings):** ${issues}`,
    "",
    TRACE_STATUS_NOTE,
    "",
    "## Matrix",
    "",
    "| Requirement | Description | NIST Task | ISO 27001:2022 | Source files | Status |",
    "|---|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        `| ${escapeMd(r.reqId)} | ${escapeMd(r.text)} | ${escapeMd(r.nist)} | ${escapeMd(r.iso.join(", ") || "—")} | ${escapeMd(r.files.join(", ") || "—")} | ${traceStatusLabel(r)} |`,
    ),
    "",
    "## Gaps & Issues",
    "",
    ...(gaps + issues > 0
      ? rows
          .filter((r) => r.status === "Gap" || r.status === "Issue")
          .map((r) =>
            r.status === "Issue"
              ? `- **${escapeMd(r.reqId)}**: ${escapeMd(r.text)} — scanner reported high/critical findings for ${escapeMd(r.nist)}.`
              : `- **${escapeMd(r.reqId)}**: ${escapeMd(r.text)} — no linked recommendation yet.`,
          )
      : ["- None. Every requirement has at least one linked recommendation and no scan issue."]),
    "",
    "## Approval",
    "",
    ...approval(),
    "## Review Note",
    "",
    "Auto-generated by FUSE. Traceability is derived from AI-tagged requirement links and scanner findings, and may require human review.",
    "",
  ].join("\n");
}

// Third-party actions are pinned to full commit SHAs (tag in the trailing comment).
const ACTION_CHECKOUT = "actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683"; // v4.2.2
const ACTION_SETUP_NODE = "actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020"; // v4.4.0
const ACTION_SETUP_PYTHON = "actions/setup-python@a26af69be951a213d495a4c3e4e4022e16d87065"; // v5.6.0
const ACTION_UPLOAD_SARIF = "github/codeql-action/upload-sarif@ce28f5bb42b7a9f2c824e633a3f6ee835bab6858"; // v3.29.0
const ACTION_TRIVY = "aquasecurity/trivy-action@76071ef0d7ec797419534a183b498b4d6366cf37"; // 0.31.0

/** `paths` are the project's exported files: dependency audits run only for ecosystems that are present. */
export function buildSecurityWorkflowYaml(paths: string[]): string {
  const has = (...names: string[]) => paths.some((p) => names.includes(p));
  const node = has("package.json");
  const python = has("requirements.txt", "pyproject.toml");

  return [
    "name: FUSE Security Pipeline",
    "on:",
    "  push:",
    "    branches: [main, master]",
    "  pull_request:",
    "",
    "permissions:",
    "  contents: read",
    "  security-events: write",
    "",
    "jobs:",
    "  security:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    `      - uses: ${ACTION_CHECKOUT} # v4.2.2`,
    ...(node
      ? [
          `      - uses: ${ACTION_SETUP_NODE} # v4.4.0`,
          "        with:",
          "          node-version: 22",
          "      - name: Dependency audit (npm audit)",
          "        run: |",
          "          npm install --package-lock-only --ignore-scripts",
          "          npm audit --omit=dev",
        ]
      : []),
    ...(python
      ? [
          `      - uses: ${ACTION_SETUP_PYTHON} # v5.6.0`,
          "        with:",
          "          python-version: '3.12'",
          "      - name: Dependency audit (pip-audit)",
          "        run: |",
          "          pip install pip-audit",
          has("requirements.txt")
            ? "          pip-audit -r requirements.txt"
            : "          pip-audit .",
        ]
      : []),
    "      - name: Run Semgrep",
    "        if: always()",
    "        run: |",
    '          docker run --rm -v "$PWD:/src" -w /src semgrep/semgrep \\',
    "            semgrep scan --config auto --sarif --output semgrep.sarif",
    "      - name: Run Trivy scanner",
    "        if: always()",
    `        uses: ${ACTION_TRIVY} # 0.31.0`,
    "        with:",
    "          scan-type: 'fs'",
    "          scan-ref: '.'",
    "          format: 'sarif'",
    "          output: 'trivy-results.sarif'",
    "      - name: Upload Trivy SARIF to GitHub Security tab",
    "        if: always() && hashFiles('trivy-results.sarif') != ''",
    `        uses: ${ACTION_UPLOAD_SARIF} # v3.29.0`,
    "        with:",
    "          sarif_file: 'trivy-results.sarif'",
    "          category: trivy",
    "      - name: Upload Semgrep SARIF to GitHub Security tab",
    "        if: always() && hashFiles('semgrep.sarif') != ''",
    `        uses: ${ACTION_UPLOAD_SARIF} # v3.29.0`,
    "        with:",
    "          sarif_file: 'semgrep.sarif'",
    "          category: semgrep",
    "",
  ].join("\n");
}

export function buildReadme(project: ProjectWithData, workflowReplaced = false): string {
  const score = getProjectScore(project);
  const { files } = exportArtifacts(project);
  const run = detectRun(files);
  const has = (...names: string[]) => names.some((n) => Object.hasOwn(files, n));
  // Same ecosystems buildSecurityWorkflowYaml audits.
  const pipeline = [
    ...(has("package.json") ? ["npm audit"] : []),
    ...(has("requirements.txt", "pyproject.toml") ? ["pip-audit"] : []),
    "Semgrep",
    "Trivy",
    "SARIF upload",
  ].join(" + ");
  return fuseReadme([
    `# ${escapeMd(project.name)}`,
    "",
    "Generated by FUSE (NIST SP 800-218 engine) · ISO/IEC 27001:2022 crosswalk.",
    "",
    "## Document Control",
    "",
    "| Field | Value |",
    "|---|---|",
    `| Project | ${escapeMd(project.name)} |`,
    `| Version | ${escapeMd(project.currentVersion)} |`,
    `| Date of issue | ${today()} |`,
    `| Classification | Internal |`,
    `| Security score | ${score != null ? `${score}/100` : "not scored yet"} |`,
    "",
    "## Contents",
    "",
    "1. Project Information",
    "2. Quick Start",
    "3. Documentation",
    "4. Security Pipeline",
    "5. Support",
    "",
    "## 1. Project Information",
    "",
    "| Item | Value |",
    "|---|---|",
    `| Version | ${escapeMd(project.currentVersion)} |`,
    `| Stack | ${escapeMd(getProjectStack(project))} |`,
    `| Output language | ${escapeMd(project.outputLanguage)} |`,
    "",
    "## 2. Quick Start",
    "",
    ...(envExampleLines(files) !== null ? ["Copy `.env.example` to `.env` and set the values first.", ""] : []),
    ...runLines(run, ["install", run.dev ? "dev" : "start"]),
    "## 3. Documentation",
    "",
    "| Document | Path |",
    "|---|---|",
    "| Documentation index | `./docs/README.md` |",
    "| Manual Book | `./docs/MANUAL-BOOK.md` |",
    "| ISO/IEC 27001:2022 compliance mapping | `./docs/ISO-27001-COMPLIANCE.md` |",
    "| Requirements traceability matrix | `./docs/TRACEABILITY-MATRIX.md` |",
    "",
    "## 4. Security Pipeline",
    "",
    `A security pipeline (\`.github/workflows/security.yml\`) runs on pushes to main or master and on pull requests: ${pipeline}.`,
    "",
    ...(workflowReplaced ? [WORKFLOW_REPLACED, ""] : []),
    "## 5. Support",
    "",
    "Re-open the project in FUSE to review the evidence or ask the AI about a change.",
    "",
  ].join("\n"));
}

const README_BEGIN = "<!-- FUSE:BEGIN -->";
const README_END = "<!-- FUSE:END -->";
const README_HEADING = "## Documentation generated by FUSE";
/** Start of the first line of FUSE's own README (written when the project has none). */
export const FUSE_README_MARK = "<!-- FUSE:README";

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** FUSE's own README: the body under a marker line that carries the body's hash, so an owner's edit is detectable. */
export function fuseReadme(body: string): string {
  return `${FUSE_README_MARK} sha256=${sha256(body)} -->\n${body}`;
}

/** True when the text is FUSE's own README exactly as generated (marker hash matches the body). */
export function isUneditedFuseReadme(text: string): boolean {
  const newline = text.indexOf("\n");
  const hash = /^<!-- FUSE:README sha256=([0-9a-f]{64}) -->$/.exec(text.slice(0, newline))?.[1];
  return newline > 0 && hash !== undefined && sha256(text.slice(newline + 1)) === hash;
}

/**
 * Adds the "replaced security.yml" sentence: under the pipeline line of FUSE's own README
 * (re-hashed, so it stays FUSE's), otherwise in the FUSE block.
 */
export function markWorkflowReplaced(readme: string): string {
  if (readme.includes(WORKFLOW_REPLACED)) return readme;
  if (isUneditedFuseReadme(readme)) {
    const body = readme.slice(readme.indexOf("\n") + 1);
    const lines = body.split("\n");
    const at = lines.findIndex((l) => l.startsWith("A security pipeline ("));
    lines.splice(at < 0 ? lines.length : at + 1, 0, "", WORKFLOW_REPLACED);
    return fuseReadme(lines.join("\n"));
  }
  return withFuseReadmeSection(readme, true);
}
const WORKFLOW_PATH = ".github/workflows/security.yml";
export const WORKFLOW_REPLACED = `\`${WORKFLOW_PATH}\` is FUSE's security pipeline (actions pinned to commit SHAs; token permissions limited to \`contents: read\` and \`security-events: write\`). It replaced the project's own file at that path.`;
export const DEFAULT_ENV_EXAMPLE = "# Copy to .env and set your values.\n# FUSE detected no environment variables for this project.\n";

/** The project's own README with one marked FUSE section at the end; an earlier FUSE section is replaced, never repeated. */
export function withFuseReadmeSection(readme: string, workflowReplaced: boolean): string {
  // Outside code samples, only a block FUSE wrote (its heading right after BEGIN, no other
  // marker before END) is removed; any other marker line is dropped and its text kept.
  const lines = readme.split(/\r?\n/);
  const own: string[] = [];
  let fence: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence !== null) {
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length) fence = null;
      own.push(line);
      continue;
    }
    const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (open && !(open[1][0] === "`" && open[2].includes("`"))) {
      fence = open[1];
      own.push(line);
      continue;
    }
    const isMarker = (l: string | undefined) => l?.trim() === README_BEGIN || l?.trim() === README_END;
    if (line.trim() === README_BEGIN && lines[i + 1]?.trim() === README_HEADING) {
      let j = i + 2;
      while (j < lines.length && !isMarker(lines[j])) j++;
      if (lines[j]?.trim() === README_END) {
        i = j;
        continue;
      }
    }
    if (!isMarker(line)) own.push(line);
  }
  // A README ending inside a code sample would swallow the block; close it with the same fence.
  if (fence !== null) {
    while (own.at(-1)?.trim() === "") own.pop();
    own.push(fence);
  }
  return [
    own.join("\n").trimEnd(),
    "",
    README_BEGIN,
    README_HEADING,
    "",
    "FUSE is the secure software development tool this project was built with. It organizes its stages around NIST SP 800-218 (SSDF) and maps the SSDF tasks to ISO/IEC 27001:2022 Annex A. The generated documents are listed in [`docs/README.md`](docs/README.md).",
    ...(workflowReplaced ? ["", WORKFLOW_REPLACED] : []),
    README_END,
    "",
  ].join("\n");
}

/** Every file of the ZIP and the GitHub push: project source plus the FUSE documents and pipeline. */
export function buildExportFiles(project: ComplianceProject & { requirements: TraceRequirement[] }) {
  const { files: artifacts, rejected, secretsDropped } = exportArtifacts(project);
  const workflow = buildSecurityWorkflowYaml(Object.keys(artifacts));
  const ownReadme = Object.hasOwn(artifacts, "README.md") ? artifacts["README.md"] : null;
  const workflowReplaced = Object.hasOwn(artifacts, WORKFLOW_PATH) && artifacts[WORKFLOW_PATH] !== workflow;

  const files: Record<string, string> = { ...artifacts };
  files["README.md"] =
    ownReadme !== null ? withFuseReadmeSection(ownReadme, workflowReplaced) : buildReadme(project, workflowReplaced);
  files["docs/README.md"] = buildDocsIndex(project);
  files["docs/MANUAL-BOOK.md"] = buildManualBook(project);
  files["docs/ISO-27001-COMPLIANCE.md"] = buildComplianceReport(project);
  files["docs/TRACEABILITY-MATRIX.md"] = buildTraceabilityMatrix({
    name: project.name,
    currentVersion: project.currentVersion,
    requirements: project.requirements,
  });
  files["docs/DEVELOPMENT-BOOK.md"] = buildDevelopmentBook(project);
  files[WORKFLOW_PATH] = workflow;
  // Project env templates were already cleaned by filterExportFiles (exportArtifacts).
  files[".env.example"] ??= DEFAULT_ENV_EXAMPLE;
  return { files, rejected, secretsDropped };
}

/** Index page placed in `docs/` so a reader can find every generated document. */
export function buildDocsIndex(project: ProjectWithData): string {
  return [
    `# ${escapeMd(project.name)} — Documentation Index`,
    "",
    ...documentControl([
      ["Document ID", docId(project, "DOCS")],
      ["Project", project.name],
      ["Project version", project.currentVersion],
      ["Date of issue", today()],
      ["Classification", "Internal"],
    ]),
    "## Documents",
    "",
    "| Document | File | Purpose |",
    "|---|---|---|",
    "| Manual Book | `MANUAL-BOOK.md` | Install, run, and maintain the project. |",
    "| ISO/IEC 27001:2022 compliance mapping | `ISO-27001-COMPLIANCE.md` | NIST SSDF task to Annex A control crosswalk and gaps. |",
    "| Requirements traceability matrix | `TRACEABILITY-MATRIX.md` | Requirement to control to source file trace. |",
    "| Development Book | `DEVELOPMENT-BOOK.md` | Brief, analysis, design, code, testing, traceability and handover in one document. |",
    "",
    "## Note",
    "",
    "Generated by FUSE (NIST SP 800-218 engine) from project data. These documents support an audit but are not a certification.",
    "",
  ].join("\n");
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/**
 * Full development book assembled from stored project data: no AI call, every
 * section degrades to a placeholder when its stage has not run yet.
 */
export function buildDevelopmentBook(
  project: ProjectWithData & { requirements?: TraceRequirement[] },
): string {
  const spec = (project.globalSpec as Record<string, unknown> | null) ?? {};
  const analysis = asRecord(spec.analysis);
  const design = asRecord(spec.design);
  const testing = asRecord(spec.testing);
  const scan = asRecord(testing.scan);
  // The same filtered files the ZIP and the manual list (no .env, no key files).
  const { files } = exportArtifacts(project);
  const uiPlan = asRecord(design.uiPlan);
  const roles = Array.isArray(uiPlan.roles) ? uiPlan.roles.map(asRecord) : [];
  const processes = Array.isArray(design.processes) ? design.processes.map(asRecord) : [];
  const threatModel = Array.isArray(design.threatModel) ? design.threatModel : [];
  const traceRows = buildTraceabilityRows(project.requirements ?? []);
  const stack = getProjectStack(project);

  const summary = typeof analysis.summary === "string" ? analysis.summary : null;
  const bulletList = (items: string[]) =>
    items.length > 0 ? items.map((item) => `- ${escapeMd(item)}`) : ["- (none recorded)"];

  const lines: string[] = [
    `# ${escapeMd(project.name)} — Development Book`,
    "",
    "How this project was analysed, designed, built, tested, and handed over. Generated from stored project data.",
    "",
    ...documentControl([
      ["Document ID", docId(project, "DEVELOPMENT")],
      ["Document type", "Development Book"],
      ["Project", project.name],
      ["Project version", project.currentVersion],
      ["Date of issue", today()],
      ["Classification", "Internal"],
      ["Prepared by", "FUSE — NIST SP 800-218 engine"],
      ["Status", "Generated; awaiting owner review"],
    ]),
    ...revisionHistory(project.currentVersion, "Initial generation from project data."),
    ...contents([
      "Project Brief",
      "Analysis",
      "Design",
      "Development",
      "Testing",
      "Traceability",
      "Deployment",
      "Limitations",
    ]),
    "## Project Brief",
    "",
    `- **Project:** ${escapeMd(project.name)}`,
    `- **Version:** ${project.currentVersion}`,
    `- **Template:** ${escapeMd(project.template ?? "custom")}`,
    `- **Output language:** ${project.outputLanguage}`,
    `- **Recommended stack:** ${escapeMd(stack)}`,
    "",
    escapeMd(project.description ?? "No description provided."),
    "",
    "### Scope requirements",
    "",
    escapeMd(withStackInForce(project).scopeRequirements ?? "(not recorded)"),
    "",
    "### UI preferences",
    "",
    escapeMd(project.uiPreferences ?? "(not recorded)"),
    "",
    "## Analysis",
    "",
    `- **Recommended stack:** ${escapeMd(stack)}`,
    "",
    escapeMd(summary ?? "No analysis summary recorded."),
    "",
    "### Security requirements",
    "",
    ...bulletList(asStrings(analysis.securityRequirements)),
    "",
    "### Data classification",
    "",
    ...bulletList(asStrings(analysis.dataClassification)),
    "",
    "### Roles",
    "",
    ...bulletList(asStrings(analysis.roles)),
    "",
    "## Design",
    "",
    "### Pages per role",
    "",
  ];

  if (roles.length === 0) {
    lines.push("- (no design plan recorded)", "");
  } else {
    for (const role of roles) {
      const pages = Array.isArray(role.pages) ? role.pages.map(asRecord) : [];
      lines.push(`#### ${escapeMd(String(role.name ?? "Role"))}`, "");
      lines.push(
        ...(pages.length > 0
          ? pages.map((page) => {
              const route = typeof page.route === "string" && page.route ? ` (${escapeMd(page.route)})` : "";
              return `- ${escapeMd(String(page.name ?? "Page"))}${route}`;
            })
          : ["- (no pages)"]),
        "",
      );
    }
  }

  lines.push("### Business processes", "");
  if (processes.length === 0) {
    lines.push("- (no processes recorded)", "");
  } else {
    for (const process of processes) {
      const steps = Array.isArray(process.steps) ? process.steps.map(asRecord) : [];
      lines.push(`#### ${escapeMd(String(process.name ?? "Process"))}`, "");
      lines.push(
        ...(steps.length > 0
          ? steps.map((step, i) => {
              const actor = typeof step.actor === "string" && step.actor ? ` — ${escapeMd(step.actor)}` : "";
              const ways = (Array.isArray(step.next) ? step.next.map(asRecord) : []).filter((way) => way.label);
              const nameOf = (to: unknown) => String(steps.find((s) => s.id === to)?.name ?? "end");
              const split = ways.length > 1 ? ` (${ways.map((way) => `${escapeMd(String(way.label))}: ${escapeMd(nameOf(way.to))}`).join("; ")})` : "";
              return `${i + 1}. ${escapeMd(String(step.name ?? "Step"))}${actor}${split}`;
            })
          : ["1. (no steps)"]),
        "",
      );
    }
  }

  lines.push("### Threat model", "", `- Threat model entries: ${threatModel.length}`, "");

  lines.push("## Development", "", "Files produced by the development stage:", "");
  const fileEntries = Object.entries(files);
  lines.push(
    ...(fileEntries.length > 0
      ? fileEntries.map(
          ([filePath, content]) =>
            `- \`${escapeMd(filePath)}\` (${typeof content === "string" ? content.split("\n").length : 0} lines)`,
        )
      : ["- (no code files recorded)"]),
    "",
  );

  const skipped = Array.isArray(scan.toolsSkipped) ? scan.toolsSkipped.map(asRecord) : [];
  const score =
    typeof testing.scanScore === "number"
      ? testing.scanScore
      : typeof scan.score === "number"
        ? scan.score
        : null;
  lines.push(
    "## Testing",
    "",
    `- Scan score: ${score ?? "not available"}`,
    `- Findings: ${typeof scan.findingCount === "number" ? scan.findingCount : 0}`,
    `- Tools run: ${asStrings(scan.toolsRun).join(", ") || "(none recorded)"}`,
    "",
    "### Tools skipped",
    "",
    ...(skipped.length > 0
      ? skipped.map(
          (entry) => `- ${escapeMd(String(entry.tool ?? "tool"))}: ${escapeMd(String(entry.reason ?? ""))}`,
        )
      : ["- (none)"]),
    "",
    "## Traceability",
    "",
    "| Requirement | NIST | Status |",
    "|---|---|---|",
    ...(traceRows.length > 0
      ? traceRows.map((row) => `| ${escapeMd(row.reqId)} | ${escapeMd(row.nist || "-")} | ${traceStatusLabel(row)} |`)
      : ["| (none recorded) | - | - |"]),
    "",
    "## Deployment",
    "",
    ...deploymentSection(project)
      .slice(2)
      .map((line) => line.replace(/^### 5\.(\d)/, "### $1")),
    "## Limitations",
    "",
    "- This document is generated from the data recorded by the tool; it is not an audit result.",
    "- Security controls are mapped to ISO/IEC 27001:2022. Mapping is not a certification and does not prove the system is free of vulnerabilities.",
    "- A recorded scan reflects the code at scan time; rescan after changes before trusting the result.",
    "",
  );

  return lines.join("\n");
}
