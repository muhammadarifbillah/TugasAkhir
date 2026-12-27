import React from "react";
import { renderToBuffer, Document, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import {
  FUSE_ACCENT_DARK,
  FUSE_LENS_BOTTOM,
  FUSE_LENS_CORE,
  FUSE_LENS_LEFT,
  FUSE_LENS_RIGHT,
  FUSE_LENS_TOP,
} from "@/components/brand/fuse-geometry";
import type { Prisma } from "@/generated/prisma/client";
import { getProjectStack } from "@/lib/project-stats";
import { withStackInForce } from "@/lib/stack-in-force";
import {
  COMPLIANCE_TEXT,
  buildTraceabilityRows,
  complianceFacts,
  complianceHeadline,
  complianceScanRows,
  detectRun,
  envExampleLines,
  envPlan,
  exportArtifacts,
  handoverManual,
  lockfileNote,
  manualFileList,
  recommendationDetail,
  runPlan,
  traceStatusLabel,
  type ComplianceFacts,
  type ComplianceProject,
  type TraceRequirement,
} from "@/lib/docs";

type PdfDocument = React.ReactElement<React.ComponentProps<typeof Document>>;

type ProjectWithData = Prisma.ProjectGetPayload<{
  include: {
    projectStages: { include: { stage: true; recommendations: { include: { nistControl: true } } } };
  };
}>;

const styles = StyleSheet.create({
  page: {
    paddingTop: 40,
    paddingBottom: 48,
    paddingHorizontal: 44,
    fontSize: 10,
    lineHeight: 1.5,
    color: "#111723",
  },
  kicker: { fontSize: 8, letterSpacing: 2, color: "#3B4C6B", marginBottom: 10 },
  coverBanner: {
    backgroundColor: "#12284C",
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: "#6AA8FF",
  },
  coverBrandRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  coverBannerKicker: { fontSize: 8.5, letterSpacing: 2, color: "#6AA8FF" },
  coverTitle: { fontSize: 22, lineHeight: 1.3, fontWeight: 700, color: "#F4F7FC", marginBottom: 3 },
  coverSubtitle: { fontSize: 12, color: "#93C0FF" },
  title: { fontSize: 20, lineHeight: 1.3, fontWeight: 700, color: "#111723", marginBottom: 4 },
  subtitle: { fontSize: 10, color: "#3B4C6B", marginBottom: 10 },
  ramp: { flexDirection: "row", height: 3, marginBottom: 14 },
  rampCell: { flex: 1 },
  h2: { fontSize: 13, fontWeight: 700, color: "#111723", marginTop: 14, marginBottom: 6 },
  h3: { fontSize: 11, fontWeight: 700, color: "#3B4C6B", marginTop: 8, marginBottom: 3 },
  paragraph: { marginBottom: 6 },
  muted: { color: "#3B4C6B" },
  bullet: { marginBottom: 2 },
  table: { marginTop: 8 },
  metaTable: { borderTopWidth: 1, borderTopColor: "#ECEEF3" },
  metaRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#ECEEF3", paddingVertical: 3 },
  metaKey: { width: "32%", color: "#3B4C6B" },
  metaValue: { width: "68%" },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#ECEEF3", paddingVertical: 4 },
  head: { flexDirection: "row", borderBottomWidth: 1.5, borderBottomColor: "#6E7C94", backgroundColor: "#F7F8FA", paddingVertical: 5, fontWeight: 700 },
  colTask: { width: "14%", paddingRight: 6 },
  colTitle: { width: "40%", paddingRight: 6 },
  colIso: { width: "26%", paddingRight: 6 },
  colStatus: { width: "20%" },
  colRole: { width: "28%", paddingRight: 6 },
  colName: { width: "32%", paddingRight: 6 },
  colSign: { width: "24%", paddingRight: 6 },
  colDate: { width: "16%" },
  colRevVersion: { width: "20%", paddingRight: 6 },
  colRevDate: { width: "24%", paddingRight: 6 },
  colRevDesc: { width: "56%" },
  colTraceReq: { width: "22%", paddingRight: 6 },
  colTraceNist: { width: "56%", paddingRight: 6 },
  colTraceStatus: { width: "22%" },
  contentsItem: { marginBottom: 2 },
  note: { marginTop: 14, fontSize: 8.5, color: "#3B4C6B", fontStyle: "italic" },
});

const RAMP = ["#5A76A3", "#3D5478", "#163A82", "#1D4ED8", "#6AA8FF"];

const PDF_CHAR: Record<string, string> = {
  "→": "->",
  "←": "<-",
  "⇒": "=>",
  "≥": ">=",
  "≤": "<=",
  "≠": "!=",
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "▪": "-",
  "◦": "-",
  "‣": "-",
  "●": "-",
  "■": "-",
  "✓": "v",
  "✔": "v",
};

/** The built-in Helvetica draws Latin-1 plus a few WinAnsi signs; everything else is replaced by a readable stand-in or "?". */
export function pdfSafe(text: string): string {
  return text.replace(/[^\x00-\xff•–—…€™]/gu, (ch) => PDF_CHAR[ch] ?? "?");
}

/** Applies pdfSafe to every string of a PDF tree, expanding this file's own function components. */
function pdfSafeTree(node: React.ReactNode): React.ReactNode {
  if (typeof node === "string") return pdfSafe(node);
  if (Array.isArray(node)) return node.map(pdfSafeTree);
  if (!React.isValidElement(node)) return node;
  const el = node as React.ReactElement<{ children?: React.ReactNode }>;
  if (typeof el.type === "function") return pdfSafeTree((el.type as (p: unknown) => React.ReactNode)(el.props));
  return el.props.children === undefined ? el : React.cloneElement(el, undefined, pdfSafeTree(el.props.children));
}

const safeDocument = (doc: PdfDocument) => pdfSafeTree(doc) as PdfDocument;

/** The five-stage forge ramp, the same mark the web header carries. */
function StageRamp() {
  return (
    <View style={styles.ramp}>
      {RAMP.map((color) => (
        <View key={color} style={[styles.rampCell, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

function docId(name: string, kind: string, version: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "project";
  return `FUSE-${slug}-${kind}-${version}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Cover page shared by every generated PDF: who issued it, for what, and at which version. */
function Cover({
  project,
  kind,
  id,
  framework,
  entries,
}: {
  project: ProjectWithData;
  kind: string;
  id: string;
  framework: string;
  entries: string[];
}) {
  const rows: [string, string][] = [
    ["Document ID", id],
    ["Document type", kind],
    ["Project", project.name],
    ["Project version", project.currentVersion],
    ["Date of issue", today()],
    ["Classification", "Internal"],
    ["Prepared by", "FUSE — NIST SP 800-218 engine"],
    ["Status", "Generated; awaiting owner review"],
    ["Framework", framework],
  ];
  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.coverBanner}>
        <View style={styles.coverBrandRow}>
          <Svg width={28} height={28} viewBox="0 0 100 100">
            <Path d={FUSE_LENS_TOP} fill="#F4F7FC" />
            <Path d={FUSE_LENS_BOTTOM} fill="#F4F7FC" />
            <Path d={FUSE_LENS_LEFT} fill="#F4F7FC" />
            <Path d={FUSE_LENS_RIGHT} fill="#F4F7FC" />
            <Path d={FUSE_LENS_CORE} fill={FUSE_ACCENT_DARK} />
          </Svg>
          <Text style={styles.coverBannerKicker}>FUSE · SECURE SDLC EVIDENCE REPORT</Text>
        </View>
        <Text style={styles.coverTitle}>{project.name}</Text>
        <Text style={styles.coverSubtitle}>{kind}</Text>
      </View>
      <StageRamp />

      <Text style={styles.h2}>Document Control</Text>
      <View style={styles.metaTable}>
        {rows.map(([k, v]) => (
          <View key={k} style={styles.metaRow}>
            <Text style={styles.metaKey}>{k}</Text>
            <Text style={styles.metaValue}>{v}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h2}>Revision History</Text>
      <View style={styles.table}>
        <View style={styles.head}>
          <Text style={styles.colRevVersion}>Version</Text>
          <Text style={styles.colRevDate}>Date</Text>
          <Text style={styles.colRevDesc}>Description</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.colRevVersion}>{project.currentVersion}</Text>
          <Text style={styles.colRevDate}>{today()}</Text>
          <Text style={styles.colRevDesc}>Initial generation from project data</Text>
        </View>
      </View>

      <Text style={styles.h2}>Contents</Text>
      {entries.map((entry, i) => (
        <Text key={entry} style={styles.contentsItem}>{`${i + 1}. ${entry}`}</Text>
      ))}

      <Text style={styles.note}>
        Generated by FUSE (NIST SP 800-218 engine). This document is generated from project data;
        human review and signature are recorded on the approval page.
      </Text>
    </Page>
  );
}

/** Signature block for documents that leave the tool and enter a review process. */
function Approval() {
  return (
    <>
      <Text style={styles.paragraph}>
        This document is generated from project data. The signatures below record the human review,
        not the generator.
      </Text>
      <View style={styles.table}>
        <View style={styles.head}>
          <Text style={styles.colRole}>Role</Text>
          <Text style={styles.colName}>Name</Text>
          <Text style={styles.colSign}>Signature</Text>
          <Text style={styles.colDate}>Date</Text>
        </View>
        {["Project owner", "Technical reviewer", "Security reviewer"].map((role) => (
          <View key={role} style={styles.row}>
            <Text style={styles.colRole}>{role}</Text>
            <Text style={styles.colName}> </Text>
            <Text style={styles.colSign}> </Text>
            <Text style={styles.colDate}> </Text>
          </View>
        ))}
      </View>
    </>
  );
}

/** Commands as monospace-free lines plus the "not detected" note, from the same plan as the Markdown. */
function RunBlock({ plan }: { plan: { commands: string[]; note: string | null } }) {
  return (
    <>
      {plan.commands.map((c) => (
        <Text key={c} style={styles.bullet}>{`    ${c}`}</Text>
      ))}
      {plan.note ? <Text style={styles.paragraph}>{plan.note.replaceAll("`", "")}</Text> : null}
    </>
  );
}

export function buildManualBookPdf(project: ProjectWithData): PdfDocument {
  const stack = getProjectStack(project);
  const { files } = exportArtifacts(project);
  const fileList = manualFileList(files);
  const run = detectRun(files);
  const env = envPlan(files);
  const hasEnv = envExampleLines(files) !== null;
  const lock = lockfileNote(run);
  const aiManual = handoverManual(project);
  const n = aiManual ? 7 : 6;

  return safeDocument(
    <Document>
      <Cover
        project={project}
        kind="Manual Book"
        id={docId(project.name, "MANUAL", project.currentVersion)}
        framework="NIST SP 800-218 (SSDF v1.1) · ISO/IEC 27001:2022 Annex A"
        entries={[
          "Overview",
          "Project Structure",
          "Getting Started",
          "Security Notes",
          "Deployment",
          ...(aiManual ? ["Handover Manual (AI-written)"] : []),
          "Approval",
          "Limitations",
        ]}
      />
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{project.name} — Manual Book</Text>
        <Text style={styles.subtitle}>Generated by FUSE (NIST SP 800-218 engine).</Text>
        <StageRamp />

        <Text style={styles.h2}>1. Overview</Text>
        <Text style={styles.h3}>1.1 Purpose</Text>
        <Text style={styles.paragraph}>
          This manual explains how to install, run, and maintain the project described below.
        </Text>
        <Text style={styles.h3}>1.2 Scope</Text>
        <Text style={styles.paragraph}>{project.description ?? "No description provided."}</Text>
        <Text style={styles.h3}>1.3 Project Information</Text>
        <Text style={styles.paragraph}>
          {`Version: ${project.currentVersion}  ·  Recommended stack: ${stack}  ·  Output language: ${project.outputLanguage}`}
        </Text>

        <Text style={styles.h2}>2. Project Structure</Text>
        {fileList.map(({ path, fuse }) => (
          <Text key={path} style={styles.bullet}>
            {`• /${path}${fuse ? " (security pipeline written by FUSE)" : ""}`}
          </Text>
        ))}
        <Text style={styles.paragraph}>The export also contains the FUSE documents in docs/.</Text>

        <Text style={styles.h2}>3. Getting Started</Text>
        <Text style={styles.paragraph}>1. Copy the project files.</Text>
        {hasEnv ? (
          <Text style={styles.paragraph}>2. Copy .env.example to .env and fill in the values listed in section 5.</Text>
        ) : null}
        <Text style={styles.paragraph}>{`${hasEnv ? 3 : 2}. Install dependencies and start the app:`}</Text>
        <RunBlock plan={runPlan(run, ["install", run.dev ? "dev" : "start"])} />

        <Text style={styles.h2}>4. Security Notes</Text>
        <Text style={styles.paragraph}>• Secrets must live in environment variables, never in source code.</Text>
        <Text style={styles.paragraph}>
          • The repository includes a DevSecOps CI/CD pipeline (.github/workflows/security.yml).
        </Text>
        <Text style={styles.paragraph}>
          • For questions, re-open this project in FUSE and chat with the AI.
        </Text>

        <Text style={styles.h2}>5. Deployment</Text>
        <RunBlock plan={runPlan(run, ["install", "build", "start"])} />
        {lock ? <Text style={styles.paragraph}>{lock}</Text> : null}
        <Text style={styles.h3}>Environment Variables</Text>
        <Text style={styles.paragraph}>{env.intro.replaceAll("`", "")}</Text>
        {env.lines.map((line, i) => (
          <Text key={`env-${i}`} style={styles.bullet}>{`    ${line}`}</Text>
        ))}

        {aiManual ? (
          <>
            <Text style={styles.h2}>6. Handover Manual (AI-written)</Text>
            <Text style={styles.paragraph}>
              Written by the AI in the Handover stage and stored with the project. Review it before relying on it.
            </Text>
            {aiManual.split(/\r?\n/).map((line, i) => (
              <Text key={`ai-${i}`} style={styles.bullet}>{line || " "}</Text>
            ))}
          </>
        ) : null}

        <Text style={styles.h2}>{`${n}. Approval`}</Text>
        <Approval />
        <Text style={styles.h2}>{`${n + 1}. Limitations`}</Text>
        <Text style={styles.note}>
          This manual is generated from project data and does not replace a human security review or
          a formal certification.
        </Text>
      </Page>
    </Document>
  );
}

export function buildComplianceReportPdf(project: ComplianceProject): PdfDocument {
  const f = complianceFacts(project);
  const T = COMPLIANCE_TEXT;
  const scanRows = complianceScanRows(f);
  const headline = complianceHeadline(f);
  const recLine = (r: ComplianceFacts["recommendations"][number], i: number) => (
    <Text key={`rec-${i}`} style={styles.bullet}>
      {`• ${r.stage}: ${r.title} (${recommendationDetail(r)})`}
    </Text>
  );
  const appliedRecs = f.recommendations.filter((r) => r.applied);
  const openRecs = f.recommendations.filter((r) => !r.applied);
  const recRow = headline[2];
  const taskLine = (t: ComplianceFacts["tasks"][number], text: string) => (
    <Text key={t.task} style={styles.bullet}>{`• ${t.task} (${t.iso.join(", ") || "—"}): ${text}`}</Text>
  );
  const gapTasks = f.tasks.filter((t) => t.status === "none");
  const recsOnlyTasks = f.tasks.filter((t) => t.status === "recommendations");

  return safeDocument(
    <Document>
      <Cover
        project={project}
        kind={T.title}
        id={docId(project.name, "ISO27001", project.currentVersion)}
        framework="NIST SP 800-218 (SSDF v1.1) to ISO/IEC 27001:2022 Annex A crosswalk"
        entries={[...T.contents]}
      />
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{T.title}</Text>
        <Text style={styles.subtitle}>
          {`Project: ${project.name}  ·  Version: ${project.currentVersion}`}
        </Text>
        <StageRamp />
        <Text style={styles.paragraph}>{T.subtitle}</Text>

        <Text style={styles.h2}>Executive Summary</Text>
        <Text style={styles.paragraph}>{T.summary}</Text>
        {headline.map(([label, value]) => (
          <Text key={label} style={styles.bullet}>{`${label}: ${value}`}</Text>
        ))}
        <Text style={styles.paragraph}>{T.denominator(f)}</Text>

        <Text style={styles.h2}>Scope and Method</Text>
        {T.method.map((p) => (
          <Text key={p} style={styles.paragraph}>{p}</Text>
        ))}
        {f.stageOnly.length > 0 ? <Text style={styles.paragraph}>{T.stageOnly(f)}</Text> : null}

        <Text style={styles.h2}>Last Security Scan</Text>
        {scanRows ? (
          scanRows.map(([label, value]) => (
            <Text key={label} style={styles.bullet}>{`${label}: ${value}`}</Text>
          ))
        ) : (
          <>
            <Text style={styles.paragraph}>{T.noScan}</Text>
            {f.aiScore != null ? <Text style={styles.paragraph}>{T.aiScore(f.aiScore)}</Text> : null}
          </>
        )}
        {f.aiOnlyTestingTasks ? <Text style={styles.paragraph}>{T.aiOnly(f.aiOnlyTestingTasks)}</Text> : null}
        {f.scan?.stale ? <Text style={styles.paragraph}>{T.staleScan}</Text> : null}

        <Text style={styles.h2}>Crosswalk Matrix</Text>
        <View style={styles.table}>
          <View style={styles.head}>
            <Text style={styles.colTask}>{T.matrixHead[0]}</Text>
            <Text style={styles.colTitle}>{T.matrixHead[1]}</Text>
            <Text style={styles.colIso}>{T.matrixHead[2]}</Text>
            <Text style={styles.colStatus}>{T.matrixHead[3]}</Text>
          </View>
          {f.tasks.map((t) => (
            <View key={t.task} style={styles.row} wrap={false}>
              <Text style={styles.colTask}>{t.task}</Text>
              <Text style={styles.colTitle}>{t.title}</Text>
              <Text style={styles.colIso}>{t.iso.join(", ") || "—"}</Text>
              <Text style={styles.colStatus}>{T.status[t.status]}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.h2}>Stage-Check Evidence</Text>
        {f.evidence.map((e) => (
          <View key={e.stage}>
            <Text style={styles.h3}>{T.stageHeading(e)}</Text>
            {!e.completed ? (
              <Text style={styles.paragraph}>{T.notCompleted}</Text>
            ) : e.steps.length === 0 ? (
              <Text style={styles.paragraph}>{T.noPassedStep}</Text>
            ) : (
              e.steps.map((s) => (
                <Text key={s.label} style={styles.bullet}>{`• ${T.stepLine(s)}`}</Text>
              ))
            )}
          </View>
        ))}

        <Text style={styles.h2}>Recommendations</Text>
        <Text style={styles.paragraph}>{`${recRow[0]}: ${recRow[1]}`}</Text>
        <Text style={styles.h3}>{T.appliedHeading}</Text>
        {appliedRecs.length > 0 ? appliedRecs.map(recLine) : <Text style={styles.paragraph}>{T.noneApplied}</Text>}

        <Text style={styles.h2}>Gap Analysis</Text>
        <Text style={styles.h3}>{T.gapTasksHeading}</Text>
        {gapTasks.length > 0 ? gapTasks.map((t) => taskLine(t, T.gapTask(t))) : <Text style={styles.paragraph}>{T.none}</Text>}
        <Text style={styles.h3}>{T.recsOnlyHeading}</Text>
        {recsOnlyTasks.length > 0 ? (
          recsOnlyTasks.map((t) => taskLine(t, t.title))
        ) : (
          <Text style={styles.paragraph}>{T.none}</Text>
        )}
        <Text style={styles.h3}>{T.openHeading}</Text>
        {openRecs.length > 0 ? openRecs.map(recLine) : <Text style={styles.paragraph}>{T.none}</Text>}

        <Text style={styles.h2}>Approval</Text>
        <Approval />
        <Text style={styles.h2}>Disclaimer</Text>
        <Text style={styles.note}>{T.disclaimer}</Text>
      </Page>
    </Document>
  );
}

export async function manualBookPdfBuffer(project: ProjectWithData): Promise<Buffer> {
  return renderToBuffer(buildManualBookPdf(project));
}

const rec = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/** Development Book: same eight sections as the Markdown file, built from data. */
export function buildDevelopmentBookPdf(
  project: ProjectWithData & { requirements?: TraceRequirement[] },
): PdfDocument {
  const spec = rec(project.globalSpec);
  const analysis = rec(spec.analysis);
  const design = rec(spec.design);
  const testing = rec(spec.testing);
  const scan = rec(testing.scan);
  // The same filtered files the ZIP and the manual list (no .env, no key files).
  const { files } = exportArtifacts(project);
  const traceRows = buildTraceabilityRows(project.requirements ?? []);
  const uiPlan = rec(design.uiPlan);
  const roles = Array.isArray(uiPlan.roles) ? uiPlan.roles.map(rec) : [];
  const processes = Array.isArray(design.processes) ? design.processes.map(rec) : [];
  const threatCount = Array.isArray(design.threatModel) ? design.threatModel.length : 0;
  const stack = getProjectStack(project);
  const bullets = (items: string[]) => (items.length > 0 ? items : ["(none recorded)"]);
  const score =
    typeof testing.scanScore === "number"
      ? testing.scanScore
      : typeof scan.score === "number"
        ? scan.score
        : null;
  const skipped = Array.isArray(scan.toolsSkipped) ? scan.toolsSkipped.map(rec) : [];

  return safeDocument(
    <Document>
      <Cover
        project={project}
        kind="Development Book"
        id={docId(project.name, "DEVELOPMENT", project.currentVersion)}
        framework="NIST SP 800-218 (SSDF v1.1) · ISO/IEC 27001:2022 Annex A"
        entries={[
          "Project Brief",
          "Analysis",
          "Design",
          "Development",
          "Testing",
          "Traceability",
          "Deployment",
          "Limitations",
        ]}
      />
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{project.name} — Development Book</Text>
        <Text style={styles.subtitle}>
          {`Version ${project.currentVersion} · Generated by FUSE (NIST SP 800-218 engine).`}
        </Text>
        <StageRamp />

        <Text style={styles.h2}>1. Project Brief</Text>
        <Text style={styles.paragraph}>{project.description ?? "No description provided."}</Text>
        <Text style={styles.paragraph}>
          {`Template: ${project.template ?? "custom"}  ·  Output language: ${project.outputLanguage}  ·  Stack: ${stack}`}
        </Text>
        <Text style={styles.paragraph}>{`Scope: ${withStackInForce(project).scopeRequirements ?? "(not recorded)"}`}</Text>
        <Text style={styles.paragraph}>{`UI preferences: ${project.uiPreferences ?? "(not recorded)"}`}</Text>

      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>2. Analysis</Text>
        <Text style={styles.paragraph}>{`Recommended stack: ${stack}`}</Text>
        <Text style={styles.paragraph}>
          {typeof analysis.summary === "string" ? analysis.summary : "No analysis summary recorded."}
        </Text>
        {bullets(stringList(analysis.securityRequirements)).map((item, i) => (
          <Text key={`sec-${i}`} style={styles.bullet}>• {item}</Text>
        ))}
        <Text style={styles.paragraph}>
          {`Data classification: ${stringList(analysis.dataClassification).join(", ") || "(none recorded)"}`}
        </Text>
        <Text style={styles.paragraph}>
          {`Roles: ${stringList(analysis.roles).join(", ") || "(none recorded)"}`}
        </Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>3. Design</Text>
        {roles.length === 0 ? (
          <Text style={styles.paragraph}>(no design plan recorded)</Text>
        ) : (
          roles.map((role, i) => (
            <Text key={`role-${i}`} style={styles.bullet}>
              • {String(role.name ?? "Role")}:{" "}
              {(Array.isArray(role.pages) ? role.pages.map(rec) : [])
                .map((page) => String(page.name ?? "Page"))
                .join(", ") || "(no pages)"}
            </Text>
          ))
        )}
        {processes.map((process, i) => (
          <Text key={`proc-${i}`} style={styles.bullet}>
            • {String(process.name ?? "Process")}:{" "}
            {(Array.isArray(process.steps) ? process.steps.map(rec) : [])
              .map((step) => String(step.name ?? "Step"))
              .join(" → ") || "(no steps)"}
          </Text>
        ))}
        <Text style={styles.paragraph}>{`Threat model entries: ${threatCount}`}</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>4. Development</Text>
        {Object.keys(files).length === 0 ? (
          <Text style={styles.paragraph}>(no code files recorded)</Text>
        ) : (
          Object.entries(files).map(([filePath, content]) => (
            <Text key={filePath} style={styles.bullet}>
              • /{filePath} ({typeof content === "string" ? content.split("\n").length : 0} lines)
            </Text>
          ))
        )}

      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>5. Testing</Text>
        <Text style={styles.paragraph}>
          {`Scan score: ${score ?? "not available"}  ·  Findings: ${typeof scan.findingCount === "number" ? scan.findingCount : 0}`}
        </Text>
        <Text style={styles.paragraph}>
          {`Tools run: ${stringList(scan.toolsRun).join(", ") || "(none recorded)"}`}
        </Text>
        {skipped.map((entry, i) => (
          <Text key={`skip-${i}`} style={styles.bullet}>
            • {String(entry.tool ?? "tool")}: {String(entry.reason ?? "")}
          </Text>
        ))}

      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>6. Traceability</Text>
        <View style={styles.table}>
          <View style={styles.head}>
            <Text style={styles.colTraceReq}>Requirement</Text>
            <Text style={styles.colTraceNist}>NIST SSDF</Text>
            <Text style={styles.colTraceStatus}>Status</Text>
          </View>
          {traceRows.length === 0 ? (
            <View style={styles.row}>
              <Text style={styles.colTraceReq}>(none recorded)</Text>
              <Text style={styles.colTraceNist}>—</Text>
              <Text style={styles.colTraceStatus}>—</Text>
            </View>
          ) : (
            traceRows.map((row) => (
              <View key={row.reqId} style={styles.row}>
                <Text style={styles.colTraceReq}>{row.reqId}</Text>
                <Text style={styles.colTraceNist}>{row.nist || "—"}</Text>
                <Text style={styles.colTraceStatus}>{traceStatusLabel(row)}</Text>
              </View>
            ))
          )}
        </View>

      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>7. Deployment</Text>
        <Text style={styles.paragraph}>
          • Build the project and run it behind a reverse proxy with HTTPS (e.g. Caddy or Nginx).
        </Text>
        <Text style={styles.paragraph}>
          • Set environment variables on the host from .env.example — never commit real secrets.
        </Text>
        <Text style={styles.paragraph}>
          • Run the security pipeline (npm audit + Trivy + SARIF) on every push before release.
        </Text>

      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.h2}>8. Limitations</Text>
        <Text style={styles.note}>
          This book is generated from the data recorded by the tool; it is not an audit result.
          Security controls are mapped to ISO/IEC 27001:2022. Mapping is not a certification and does
          not prove the system is free of vulnerabilities. A recorded scan reflects the code at scan
          time; rescan after changes.
        </Text>
      </Page>
    </Document>
  );
}

export async function developmentBookPdfBuffer(
  project: ProjectWithData & { requirements?: TraceRequirement[] },
): Promise<Buffer> {
  return renderToBuffer(buildDevelopmentBookPdf(project));
}

export async function complianceReportPdfBuffer(project: ComplianceProject): Promise<Buffer> {
  return renderToBuffer(buildComplianceReportPdf(project));
}
