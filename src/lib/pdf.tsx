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
import { getProjectScore, getProjectStack } from "@/lib/project-stats";
import { buildTraceabilityRows, type TraceRequirement } from "@/lib/docs";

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
  coverTitle: { fontSize: 22, fontWeight: 700, color: "#F4F7FC", marginBottom: 3 },
  coverSubtitle: { fontSize: 12, color: "#93C0FF" },
  title: { fontSize: 20, fontWeight: 700, color: "#111723", marginBottom: 4 },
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

export function buildManualBookPdf(project: ProjectWithData): PdfDocument {
  const stack = getProjectStack(project);
  const files =
    ((project.globalSpec as Record<string, unknown> | null)?.codeArtifacts as
      | Record<string, string>
      | null) ?? {};
  const fileList = Object.keys(files);

  return (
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
        {fileList.length === 0 ? (
          <Text style={styles.paragraph}>(no files yet)</Text>
        ) : (
          fileList.map((f) => (
            <Text key={f} style={styles.bullet}>
              • /{f}
            </Text>
          ))
        )}

        <Text style={styles.h2}>3. Getting Started</Text>
        <Text style={styles.paragraph}>1. Clone/copy the project files.</Text>
        <Text style={styles.paragraph}>2. Copy .env.example to .env and fill in required values.</Text>
        <Text style={styles.paragraph}>3. Install dependencies and start the development server (npm install && npm run dev).</Text>

        <Text style={styles.h2}>4. Security Notes</Text>
        <Text style={styles.paragraph}>• Secrets must live in environment variables, never in source code.</Text>
        <Text style={styles.paragraph}>
          • The repository includes a DevSecOps CI/CD pipeline (.github/workflows/security.yml).
        </Text>
        <Text style={styles.paragraph}>
          • For questions, re-open this project in FUSE and chat with the AI.
        </Text>

        <Text style={styles.h2}>5. Deployment</Text>
        <Text style={styles.paragraph}>
          • Build the project and run it behind a reverse proxy with HTTPS (e.g. Caddy or Nginx).
        </Text>
        <Text style={styles.paragraph}>
          • Set environment variables on the host from .env.example — never commit real secrets.
        </Text>
        <Text style={styles.paragraph}>
          • Run the security pipeline (npm audit + Trivy + SARIF) on every push before release.
        </Text>

        <Text style={styles.h2}>6. Approval</Text>
        <Approval />
        <Text style={styles.h2}>7. Limitations</Text>
        <Text style={styles.note}>
          This manual is generated from project data and does not replace a human security review or
          a formal certification.
        </Text>
      </Page>
    </Document>
  );
}

export function buildComplianceReportPdf(project: ProjectWithData): PdfDocument {
  const score = getProjectScore(project);
  const rows: { task: string; title: string; iso: string; status: string }[] = [];
  const appliedTasks = new Set<string>();
  const appliedIso = new Set<string>();

  for (const ps of project.projectStages) {
    for (const rec of ps.recommendations) {
      const isoMapping = rec.nistControl && Array.isArray(rec.nistControl.iso27001Mapping)
        ? rec.nistControl.iso27001Mapping.filter((value): value is string => typeof value === "string")
        : [];
      if (rec.isApplied && rec.nistControl) {
        appliedTasks.add(rec.nistControl.taskCode);
        for (const iso of isoMapping) appliedIso.add(iso);
      }
      rows.push({
        task: rec.nistControl?.taskCode ?? "—",
        title: rec.nistControl?.title ?? rec.title,
        iso: isoMapping.join(", ") || "—",
        status: rec.isApplied ? "Implemented" : "Recommended",
      });
    }
  }

  const uniqueMap = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (r.task === "—") continue;
    const prev = uniqueMap.get(r.task);
    if (!prev || r.status === "Implemented") uniqueMap.set(r.task, r);
  }
  const uniqueRows = [...uniqueMap.values()];

  return (
    <Document>
      <Cover
        project={project}
        kind="ISO/IEC 27001:2022 Compliance Mapping Report"
        id={docId(project.name, "ISO27001", project.currentVersion)}
        framework="NIST SP 800-218 (SSDF v1.1) → ISO/IEC 27001:2022 Annex A crosswalk"
        entries={[
          "Executive Summary",
          "Scope and Method",
          "Crosswalk Matrix",
          "Gap Analysis",
          "Approval",
          "Disclaimer",
        ]}
      />
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>ISO/IEC 27001:2022 Compliance Mapping Report</Text>
        <Text style={styles.subtitle}>
          {`Project: ${project.name}  ·  Version: ${project.currentVersion}`}
        </Text>
        <StageRamp />
        <Text style={styles.paragraph}>
          Framework: NIST SP 800-218 (SSDF v1.1) → ISO/IEC 27001:2022 Annex A crosswalk.
        </Text>

        <Text style={styles.h2}>Executive Summary</Text>
        <Text style={styles.paragraph}>
          The website was produced through a 5-stage AI-guided secure SDLC. Security controls are
          grounded in NIST SSDF tasks and mapped to ISO/IEC 27001:2022 Annex A controls.
        </Text>
        <Text style={styles.paragraph}>
          {`Security Score: ${score != null ? `${score}/100` : "not scored yet"}  ·  Controls implemented: ${appliedTasks.size} NIST task${appliedTasks.size === 1 ? "" : "s"} → ${appliedIso.size} ISO Annex A control${appliedIso.size === 1 ? "" : "s"}.`}
        </Text>

        <Text style={styles.h2}>Scope and Method</Text>
        <Text style={styles.paragraph}>
          This report covers the controls exercised by the five FUSE stages: Analysis, Design,
          Development, Testing, and Handover. Each recommendation carries a NIST SSDF task code and,
          where available, the ISO/IEC 27001:2022 Annex A control it supports.
        </Text>
        <Text style={styles.paragraph}>
          The mapping is a crosswalk for planning and evidence collection. It is not an audit opinion.
        </Text>

        <Text style={styles.h2}>Crosswalk Matrix</Text>
        <View style={styles.table}>
          <View style={styles.head}>
            <Text style={styles.colTask}>NIST SSDF</Text>
            <Text style={styles.colTitle}>Title</Text>
            <Text style={styles.colIso}>ISO 27001 Annex A</Text>
            <Text style={styles.colStatus}>Status</Text>
          </View>
          {uniqueRows.map((r, i) => (
            <View key={i} style={styles.row}>
              <Text style={styles.colTask}>{r.task}</Text>
              <Text style={styles.colTitle}>{r.title}</Text>
              <Text style={styles.colIso}>{r.iso}</Text>
              <Text style={styles.colStatus}>{r.status}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.h2}>Gap Analysis</Text>
        {uniqueRows.filter((r) => r.status !== "Implemented").length === 0 ? (
          <Text style={styles.paragraph}>No open gaps: every mapped NIST task is implemented.</Text>
        ) : (
          uniqueRows
            .filter((r) => r.status !== "Implemented")
            .map((r) => (
              <Text key={r.task} style={styles.bullet}>
                • {r.task} ({r.iso}): {r.title} — not yet implemented.
              </Text>
            ))
        )}

        <Text style={styles.h2}>Approval</Text>
        <Approval />
        <Text style={styles.h2}>Disclaimer</Text>
        <Text style={styles.note}>
          This report is auto-generated by FUSE as a conceptual mapping between NIST SP 800-218
          tasks and ISO/IEC 27001:2022 Annex A controls. It is an implementation-guidance artifact, not a
          formal certification or a compliance assessment issued by a certification body.
        </Text>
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
  const files = (spec.codeArtifacts as Record<string, string> | null) ?? {};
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

  return (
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
        <Text style={styles.paragraph}>{`Scope: ${project.scopeRequirements ?? "(not recorded)"}`}</Text>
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
                <Text style={styles.colTraceStatus}>{row.status}</Text>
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

export async function complianceReportPdfBuffer(project: ProjectWithData): Promise<Buffer> {
  return renderToBuffer(buildComplianceReportPdf(project));
}
