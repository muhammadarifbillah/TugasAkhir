import type { Prisma } from "@/generated/prisma/client";
import { getProjectScore, getProjectStack } from "@/lib/project-stats";

type ProjectWithData = Prisma.ProjectGetPayload<{
  include: {
    projectStages: { include: { stage: true; recommendations: { include: { nistControl: true } } } };
  };
}>;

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
    .replaceAll(/\[([^\]]*)\]\((.*?)\)/g, "[$1]&lpar;$2&rpar;");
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
  const files =
    ((project.globalSpec as Record<string, unknown> | null)?.codeArtifacts as
      | Record<string, string>
      | null) ?? {};
  const hasDocker = Object.keys(files).some((f) => /dockerfile|docker-compose/i.test(f));
  const hasVercel = Object.keys(files).some((f) => /vercel\.json/i.test(f));
  const hasNetlify = Object.keys(files).some((f) => /netlify\.toml/i.test(f));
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
    lines.push(
      "### 5.1 Node.js host",
      "",
      "```bash",
      "npm ci",
      "npm run build",
      "npm start",
      "```",
      "",
      "Set the environment variables listed in `.env.example` on your host.",
      "",
    );
  }
  lines.push(
    "### 5.2 Environment Variables",
    "",
    "Environment variables are read from the host environment (never committed):",
    "",
    "```env",
    "DATABASE_URL=postgresql://...",
    "SESSION_SECRET=replace-with-a-long-random-secret",
    "```",
    "",
  );
  return lines;
}

export function buildManualBook(project: ProjectWithData): string {
  const stack = getProjectStack(project);
  const files =
    ((project.globalSpec as Record<string, unknown> | null)?.codeArtifacts as
      | Record<string, string>
      | null) ?? {};
  const fileList = Object.keys(files)
    .map((f) => `  - \`${escapeMd(f)}\``)
    .join("\n");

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
    "## 3. Getting Started",
    "",
    "1. Clone/copy the project files.",
    "2. Copy `.env.example` to `.env` and fill in required values.",
    "3. Install dependencies and start the development server:",
    "",
    "```bash",
    "npm install",
    "npm run dev",
    "```",
    "",
    "## 4. Security Notes",
    "",
    "- Secrets must live in environment variables, never in source code.",
    "- The repository includes a DevSecOps CI/CD pipeline (`.github/workflows/security.yml`).",
    "- For questions, re-open this project in FUSE and chat with the AI.",
    "",
    ...deploymentSection(project),
    "## 6. Approval",
    "",
    ...approval(),
    "## 7. Limitations",
    "",
    "This manual is generated from project data and does not replace a human security review or a formal certification.",
    "",
  ];
  return lines.join("\n");
}

export function buildComplianceReport(project: ProjectWithData): string {
  const score = getProjectScore(project);
  const rows: { task: string; title: string; iso: string; status: string }[] = [];
  const appliedTasks = new Set<string>();
  const appliedIso = new Set<string>();
  const implementedByTask = new Map<string, boolean>();

  for (const ps of project.projectStages) {
    for (const rec of ps.recommendations) {
      const isoMapping = rec.nistControl && Array.isArray(rec.nistControl.iso27001Mapping)
        ? rec.nistControl.iso27001Mapping.filter((value): value is string => typeof value === "string")
        : [];
      if (rec.isApplied && rec.nistControl) {
        appliedTasks.add(rec.nistControl.taskCode);
        for (const iso of isoMapping) appliedIso.add(iso);
      }
      const task = rec.nistControl?.taskCode ?? "—";
      if (task !== "—") {
        // A task is "Implemented" if any recommendation for it is applied.
        const current = implementedByTask.get(task) ?? false;
        implementedByTask.set(task, current || rec.isApplied);
      }
      rows.push({
        task,
        title: rec.nistControl?.title ?? rec.title,
        iso: isoMapping.join(", ") || "—",
        status: rec.isApplied ? "Implemented" : "Recommended",
      });
    }
  }

  // Dedupe by task; prefer the "Implemented" row when statuses differ.
  const byTask = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (r.task === "—") continue; // drop unmapped noise rows
    const existing = byTask.get(r.task);
    if (!existing) {
      byTask.set(r.task, r);
    } else if (existing.status !== "Implemented" && r.status === "Implemented") {
      byTask.set(r.task, r);
    }
  }
  const uniqueRows = [...byTask.values()];

  const lines = [
    `# ${escapeMd(project.name)} — ISO/IEC 27001:2022 Compliance Mapping Report`,
    "",
    "Mapping of NIST SP 800-218 (SSDF v1.1) practices to ISO/IEC 27001:2022 Annex A controls.",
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
    ...contents([
      "Executive Summary",
      "Scope and Method",
      "Crosswalk Matrix",
      "Gap Analysis",
      "Approval",
      "Disclaimer",
    ]),
    "## Executive Summary",
    "",
    "The website was produced through a 5-stage AI-guided secure SDLC. " +
      "Security controls are grounded in NIST SSDF tasks and mapped to ISO/IEC 27001:2022 Annex A controls.",
    "",
    `**Security Score:** ${score != null ? `${score}/100` : "not scored yet"}`,
    "",
    `**Controls implemented:** ${appliedTasks.size} NIST task${appliedTasks.size === 1 ? "" : "s"} → ${appliedIso.size} ISO Annex A control${appliedIso.size === 1 ? "" : "s"}.`,
    "",
    "## Scope and Method",
    "",
    "This report covers the security controls exercised by the five FUSE stages: Analysis, Design, Development, Testing, and Handover. " +
      "Each recommendation carries a NIST SSDF task code and, where available, the ISO/IEC 27001:2022 Annex A control it supports.",
    "",
    "The mapping is a crosswalk for planning and evidence collection. It is not an audit opinion.",
    "",
    "## Crosswalk Matrix",
    "",
    "| NIST SSDF Task | Title | ISO 27001:2022 Annex A | Status |",
    "|---|---|---|---|",
    ...uniqueRows.map(
      (r) => `| ${escapeMd(r.task)} | ${escapeMd(r.title)} | ${escapeMd(r.iso)} | ${r.status} |`,
    ),
    "",
    "## Gap Analysis",
    "",
    ...(uniqueRows.length
      ? uniqueRows
          .filter((r) => r.status !== "Implemented")
          .map(
            (r) =>
              `- **${escapeMd(r.task)}** (${escapeMd(r.iso)}): ${escapeMd(r.title)} — not yet implemented.`,
          )
      : ["- No recommendations were mapped to NIST tasks yet."]),
    "",
    "## Approval",
    "",
    ...approval(),
    "## Disclaimer",
    "",
    "This report is auto-generated by FUSE as a conceptual mapping between NIST SP 800-218 tasks and ISO/IEC 27001:2022 Annex A controls. " +
      "It is an implementation-guidance artifact, not a formal certification or a compliance assessment issued by a certification body.",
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
}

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

  const implemented = rows.filter((r) => r.status === "Implemented").length;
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
    `- **Implemented:** ${implemented}`,
    `- **Partial (recommended, not yet applied):** ${partial}`,
    `- **Gap (no mapped recommendation):** ${gaps}`,
    `- **Issue (scanner found high/critical findings):** ${issues}`,
    "",
    "## Matrix",
    "",
    "| Requirement | Description | NIST Task | ISO 27001:2022 | Source files | Status |",
    "|---|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        `| ${escapeMd(r.reqId)} | ${escapeMd(r.text)} | ${escapeMd(r.nist)} | ${escapeMd(r.iso.join(", ") || "—")} | ${escapeMd(r.files.join(", ") || "—")} | ${r.status} |`,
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
      : ["- None. Every requirement is mapped to at least one implementation."]),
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

export function buildReadme(project: ProjectWithData): string {
  const score = getProjectScore(project);
  return [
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
    "```bash",
    "npm install",
    "cp .env.example .env",
    "npm run dev",
    "```",
    "",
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
    "A security pipeline runs on every push (`.github/workflows/security.yml`): npm audit + Trivy + SARIF upload.",
    "",
    "## 5. Support",
    "",
    "Re-open the project in FUSE to review the evidence or ask the AI about a change.",
    "",
  ].join("\n");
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
  const files = asRecord(spec.codeArtifacts) as Record<string, string>;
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
    escapeMd(project.scopeRequirements ?? "(not recorded)"),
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
              return `${i + 1}. ${escapeMd(String(step.name ?? "Step"))}${actor}`;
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
      ? traceRows.map((row) => `| ${escapeMd(row.reqId)} | ${escapeMd(row.nist || "-")} | ${row.status} |`)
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
