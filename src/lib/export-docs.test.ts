import React from "react";
import { describe, expect, it } from "vitest";
import * as docs from "./docs";
import * as pdf from "./pdf";
import { artifactsFingerprint } from "./project-stats";
import {
  buildComplianceReport,
  buildDevelopmentBook,
  buildExportFiles,
  buildManualBook,
  buildReadme,
  complianceFacts,
  withFuseReadmeSection,
} from "./docs";
import en from "@/dictionaries/en.json";
import { sanitizeEnvExample } from "./artifact-paths";
import { storedDraft } from "./brief-view";
import type { Dictionary } from "./i18n";
import { buildComplianceReportPdf, buildDevelopmentBookPdf, buildManualBookPdf } from "./pdf";

/** Test fixture shaped like the real "UJI Satu Siklus" export (Express app, no lockfile, no build script, no database). */
export const UJI_FILES: Record<string, string> = {
  ".env": "SESSION_SECRET=a-real-secret-that-must-not-leak\n",
  ".env.example": [
    "# Salin ke .env dan isi nilainya. Jangan pernah commit file .env.",
    "NODE_ENV=development",
    "PORT=3000",
    "# Minimal 32 karakter acak",
    "SESSION_SECRET=change-me",
    "ADMIN_EMAIL=admin@example.com",
    "# Buat dengan: npm run hash-password -- \"kata-sandi-anda\"",
    "ADMIN_PASSWORD_HASH=change-me",
    "",
  ].join("\n"),
  "README.md": "# Warung Senja\n\nIsi SESSION_SECRET (32+ karakter) lalu jalankan `npm run hash-password`.\n",
  "package.json": JSON.stringify({
    name: "warung-senja",
    scripts: {
      start: "node src/server.js",
      dev: "node src/server.js",
      "hash-password": "node scripts/hash-password.js",
      test: "node --test",
    },
  }),
  ".github/workflows/security.yml": "name: CI\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n",
  ".securesdlc/run.json": '{"stack":"node","install":"npm install","start":"node src/server.js","port":3000}',
  "public/index.html": "<!doctype html><title>Warung Senja</title>",
  "src/server.js": "const session = require('express-session');\nconst secret = process.env.SESSION_SECRET;\n",
  "src/auth.js": "const crypto = require('crypto'); // scrypt hash of the admin password\n",
  "src/escape.js": "module.exports = (s) => s.replace(/[&<>]/g, ''); // escape( output\n",
};

const DATE = new Date("2026-12-22T03:05:00.000Z");

function control(taskCode: string, title: string, iso: string[]) {
  return { taskCode, title, iso27001Mapping: iso };
}

const NIST = [
  control("PO.1.1", "Define security requirements for software development", ["A.5.1", "A.5.8"]),
  control("PO.1.2", "Define security requirements for software", ["A.5.8", "A.8.26", "A.5.34"]),
  control("PO.4.1", "Define security check criteria", ["A.8.8", "A.8.29"]),
  control("PW.1.1", "Risk modeling (threat modeling)", ["A.8.26", "A.8.27"]),
  control("PW.1.2", "Track security requirements and risks", ["A.8.26", "A.8.25"]),
  control("PW.1.3", "Standardized security features", ["A.8.26", "A.8.24"]),
  control("PW.2.1", "Review the software design", ["A.8.26", "A.8.27", "A.8.29"]),
  control("PW.4.2", "Create in-house components securely", ["A.8.25", "A.8.28"]),
  control("PW.5.1", "Follow secure coding practices", ["A.8.28"]),
  control("PW.6.1", "Use secure build tooling", ["A.8.9", "A.8.25"]),
  control("PW.6.2", "Configure build tool security", ["A.8.9", "A.8.28"]),
  control("PS.1.1", "Protect code from unauthorized access", ["A.8.2", "A.8.3", "A.8.4"]),
  control("RV.1.1", "Gather vulnerability information", ["A.5.7", "A.8.8"]),
  control("RV.1.2", "Review code for vulnerabilities", ["A.8.8", "A.8.29"]),
  control("RV.2.1", "Assess and prioritize vulnerabilities", ["A.5.25", "A.8.8"]),
  control("PW.8.1", "Determine executable testing approach", ["A.8.29"]),
  control("PW.8.2", "Perform and document testing", ["A.8.29", "A.8.8"]),
  control("PW.7.1", "Determine code review/analysis approach", ["A.8.29", "A.8.28"]),
  control("PW.7.2", "Perform code review and analysis", ["A.8.28", "A.8.29"]),
  control("PW.9.1", "Define secure baseline settings", ["A.8.9", "A.8.28"]),
  control("RV.3.1", "Root cause analysis", ["A.5.25", "A.5.27"]),
  control("PW.9.2", "Implement and document default settings", ["A.8.9", "A.8.31"]),
  control("PS.3.1", "Archive each release", ["A.8.13", "A.8.10"]),
  control("PS.3.2", "Share provenance data (SBOM)", ["A.5.19", "A.5.21", "A.8.24"]),
  control("PS.2.1", "Verify release integrity", ["A.8.24"]),
  control("PO.3.1", "Specify toolchain tools", ["A.8.25", "A.8.9"]),
  control("PW.4.1", "Acquire well-secured components", ["A.5.19", "A.5.21", "A.8.24"]),
  control("RV.2.2", "Plan and implement risk responses", ["A.8.8", "A.8.32"]),
  control("RV.3.4", "Improve the SDLC process", ["A.8.25", "A.8.32"]),
];

const nist = (code: string) => NIST.find((c) => c.taskCode === code) ?? null;

function recs(stage: string, codes: string[], applied: number[] = []) {
  return codes.map((code, i) => ({
    title: `${stage} recommendation ${i + 1}`,
    severity: "medium",
    isApplied: applied.includes(i),
    nistControl: nist(code),
  }));
}

const STAGES = [
  { code: "analysis", name: "Analysis & Requirements", orderIndex: 0, recs: recs("Analysis", ["PO.1.2", "PO.1.1", "PW.1.1"]) },
  { code: "design", name: "Design & Architecture", orderIndex: 1, recs: recs("Design", ["PW.1.2", "PW.1.3", "PW.2.1"]) },
  { code: "development", name: "Secure Development", orderIndex: 2, recs: recs("Development", ["PW.4.2", "PW.5.1", "PW.5.1"]) },
  { code: "testing", name: "Security Testing & Audit", orderIndex: 3, recs: recs("Testing", ["RV.1.1", "PW.8.2", "RV.1.2"], [0]) },
  { code: "handover", name: "Handover & Deliverables", orderIndex: 4, recs: recs("Handover", ["PS.2.1", "PW.9.1", "RV.3.1"]) },
];

export interface FixtureOptions {
  files?: Record<string, string>;
  /** Code saved after the scan, so the stored scan no longer matches. */
  staleScan?: boolean;
  /** Only the AI review ran: findings and score from the model, no scanner. */
  noScan?: boolean;
  statuses?: Partial<Record<string, string>>;
  manualBook?: string;
  handoverDeliverables?: number;
}

export function ujiProject(opts: FixtureOptions = {}) {
  const scannedFiles = opts.files ?? UJI_FILES;
  const codeArtifacts = opts.staleScan
    ? { ...scannedFiles, "src/server.js": `${scannedFiles["src/server.js"]}// edited after the scan\n` }
    : scannedFiles;
  return {
    id: "p1",
    userId: "u1",
    name: "UJI Satu Siklus",
    description: "Situs restoran atau kafe dengan menu, reservasi meja, lokasi, dan jam buka.",
    template: "restaurant",
    scopeRequirements: null,
    uiPreferences: null,
    outputLanguage: "id",
    currentVersion: "v1.0",
    status: "in_progress",
    languagePlan: { recommendedStack: { languages: ["JavaScript (Node.js 20)"] } },
    globalSpec: {
      analysis: {
        summary: "Restoran",
        recommendedStack: { languages: ["JavaScript (Node.js 20)"] },
        securityRequirements: ["Hash admin password"],
        dataClassification: ["Menu: publik"],
      },
      design: {
        uiDesign: ["Beranda"],
        architecture: ["Express"],
        threatModel: ["Spoofing admin"],
        mermaid: ["graph TD; A-->B"],
        databaseSchema: ["reservations(id, name)"],
        erdDiagram: "erDiagram\n RES { int id }",
      },
      codeArtifacts,
      testing: opts.noScan ? { findings: [], fixedArtifacts: {}, securityScore: 70 } : {
        findings: [],
        fixedArtifacts: {},
        scanScore: 76,
        scan: {
          scannedAt: "2026-12-22T03:00:00.000Z",
          toolsRun: ["semgrep", "trivy"],
          toolsSkipped: [],
          counts: { critical: 0, high: 0, medium: 6, low: 0 },
          findingCount: 6,
          codeFingerprint: artifactsFingerprint(scannedFiles),
        },
      },
      handover: {
        ...(opts.manualBook !== undefined ? { manualBook: opts.manualBook } : { manualBook: "## Endpoints\n- GET /api/menu" }),
        complianceReport: "Report",
        releaseChecklist: ["Set SESSION_SECRET"],
      },
    },
    projectStages: STAGES.map((s) => ({
      status: opts.statuses?.[s.code] ?? "completed",
      completedAt: DATE,
      stage: { code: s.code, name: s.name, orderIndex: s.orderIndex },
      recommendations: s.recs,
    })),
    requirements: [],
    handoverDeliverables: opts.handoverDeliverables ?? 1,
    nistControls: NIST,
  } as unknown as Parameters<typeof buildExportFiles>[0];
}

/** Every string a react-pdf element tree would print; plain function components are called. */
function pdfText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(pdfText).join("\n");
  if (React.isValidElement(node)) {
    const el = node as React.ReactElement<{ children?: React.ReactNode }>;
    if (typeof el.type === "function") {
      return pdfText((el.type as (p: unknown) => React.ReactNode)(el.props));
    }
    return pdfText(el.props.children);
  }
  return "";
}

const NO_CLAIM = /\bimplemented\b|\bcompliant\b|\bcertified\b/i;

describe("compliance report", () => {
  it("counts NIST tasks covered by passed stage checks and recommendations as stored", () => {
    const md = buildComplianceReport(ujiProject());
    // PO.4.1, PW.4.2, PW.7.1, PW.7.2 and PS.2.1 hang only on a recommendations sub-step.
    expect(md).toContain("**NIST SSDF tasks covered by passed stage checks:** 20 of 25");
    expect(md).toContain("**Supported only by generated recommendations:** 5");
    expect(md).toContain("25 SSDF tasks are linked to FUSE sub-steps; SSDF v1.1 defines 42 tasks.");
    expect(md).toContain("**Recommendations applied:** 1 of 15 (14 open)");
    expect(md).toContain("**Stages completed:** 5 of 5");
    expect(md).not.toMatch(/Controls implemented/);
    expect(md).not.toMatch(NO_CLAIM);
  });

  it("every document names the stack that was approved, also where another one is stored beside it", () => {
    const needs = { roles: ["guest"], customRoles: [], integrations: [], laterFeatures: [], scale: { users: "small", release: "1to3m" }, stack: { mode: "custom", framework: "Laravel" } };
    const choices = { template: "restaurant", features: [], targets: ["web"], needs };
    const stored = (languagePlan: object | null, analysis: object) => {
      const project = ujiProject();
      const spec = project.globalSpec as { analysis: object };
      return {
        ...project, ...choices, designPrefs: null, uxPrefs: null, security: null, languagePlan, scopeRequirements: storedDraft(choices, en as unknown as Dictionary),
        globalSpec: { ...spec, analysis: { ...spec.analysis, ...analysis } },
      } as unknown as ReturnType<typeof ujiProject>;
    };
    const plan = { recommendedStack: { framework: "Gin" }, securityRequirements: [], decidedByUser: false };
    type Project = ReturnType<typeof ujiProject>;
    /** Each builder that is given a project, and whether its document names the stack. */
    const builders: Record<string, [text: (project: Project) => string, names: boolean]> = {
      buildDevelopmentBook: [buildDevelopmentBook, true],
      buildDevelopmentBookPdf: [(project) => pdfText(buildDevelopmentBookPdf(project)), true],
      buildManualBook: [buildManualBook, true],
      buildManualBookPdf: [(project) => pdfText(buildManualBookPdf(project)), true],
      buildReadme: [buildReadme, true],
      buildExportFiles: [(project) => JSON.stringify(buildExportFiles(project).files), true],
      buildComplianceReport: [buildComplianceReport, false],
      buildComplianceReportPdf: [(project) => pdfText(buildComplianceReportPdf(project)), false],
      buildDocsIndex: [docs.buildDocsIndex, false],
    };
    // These get requirements or paths only. A new builder has to be added above, or here.
    const withoutProject = ["buildTraceabilityRows", "buildTraceabilityMatrix", "buildSecurityWorkflowYaml"];
    expect([...Object.keys(builders), ...withoutProject].sort()).toEqual([...Object.keys(docs), ...Object.keys(pdf)].filter((name) => name.startsWith("build")).sort());
    for (const project of [stored(plan, { source: "brief", recommendedStack: { framework: "Laravel" } }), stored(null, { source: "brief", recommendedStack: { framework: "Gin" } })]) {
      for (const [name, [build, names]] of Object.entries(builders)) {
        const text = build(project);
        if (names) expect(text, name).toContain("Gin");
        expect(text, name).not.toContain("Laravel");
      }
    }
    // Without a brief they read the plan and the text as they are.
    const book = buildDevelopmentBook(stored(plan, { recommendedStack: { framework: "Laravel" } }));
    expect(book).toContain("**Recommended stack:** Gin");
    expect(book).toContain("Laravel");
  });

  it("shows the last scan: date, score, findings per severity and tools", () => {
    const md = buildComplianceReport(ujiProject());
    expect(md).toContain("## Last Security Scan");
    expect(md).toContain("2026-12-22 03:00 UTC");
    expect(md).toContain("76/100");
    expect(md).toContain("critical 0, high 0, medium 6, low 0");
    expect(md).toContain("semgrep, trivy");
    expect(md).not.toContain("describe earlier code");
  });

  it("names the stage and date that are the evidence for a passed check", () => {
    const md = buildComplianceReport(ujiProject());
    expect(md).toContain("### Security Testing & Audit — completed 2026-12-22");
    expect(md).toMatch(/- OWASP Top 10 Review: RV\.1\.1, RV\.1\.2/);
    expect(md).toMatch(/- Security Recommendations \(recommendations only\): PO\.4\.1/);
    // A Stage 1 made from a brief calls that step by another name, in the evidence and where it is missing.
    const fromBrief = (project: ReturnType<typeof ujiProject>) => {
      const spec = project.globalSpec as { analysis: object };
      return { ...project, globalSpec: { ...spec, analysis: { ...spec.analysis, source: "brief" } } } as typeof project;
    };
    const brief = fromBrief(ujiProject());
    expect(buildComplianceReport(brief)).toMatch(/- Findings and extra suggestions \(recommendations only\): PO\.4\.1/);
    expect(buildComplianceReport(brief)).not.toContain("- Security Recommendations (");
    const open = ujiProject({ statuses: { analysis: "in_progress" } });
    const failing = (project: typeof open) => complianceFacts(project).tasks.find((t) => t.task === "PO.4.1")!.failing;
    expect([failing(open), failing(fromBrief(open))]).toEqual([["Analysis & Requirements / Security Recommendations"], ["Analysis & Requirements / Findings and extra suggestions"]]);
    expect(md).toMatch(/\| PW\.1\.1 \| Risk modeling \(threat modeling\) \| A\.8\.26, A\.8\.27 \| Check passed \|/);
    expect(md).toMatch(/\| PO\.4\.1 \| Define security check criteria \| A\.8\.8, A\.8\.29 \| Recommendations only \|/);
    expect(md).toContain("| NIST SSDF Task | Title (FUSE short form) |");
    expect(md).toContain("Task titles are FUSE's short forms of the NIST task names, not NIST's wording.");
  });

  it("a task counts only when every linked sub-step in every stage passes", () => {
    // PW.1.1 passes in Analysis (stack) but Design (ui, stride, diagram) is not completed.
    const facts = complianceFacts(ujiProject({ statuses: { design: "in_progress" } }));
    const pw11 = facts.tasks.find((t) => t.task === "PW.1.1")!;
    expect(pw11.status).toBe("none");
    expect(pw11.failing).toContain("Design & Architecture / STRIDE Threat Model");
    expect(pw11.failing).not.toContain("Analysis & Requirements / Stack Recommendation");
    expect(facts.covered).toBe(16);
    const md = buildComplianceReport(ujiProject({ statuses: { design: "in_progress" } }));
    expect(md).toContain("- **PW.1.1** (A.8.26, A.8.27): Risk modeling (threat modeling); not passing: Design & Architecture / UI/UX Design & Page Layout");
    expect(md).toContain("every sub-step linked to it, in all stages, belongs to a completed stage");
  });

  it("a scan of older code satisfies none of the Testing checks", () => {
    const md = buildComplianceReport(ujiProject({ staleScan: true }));
    // owasp, score and remediation fail: RV.1.1, RV.1.2, RV.2.1, PW.8.1, PW.8.2; the Testing recommendations step is locked behind them.
    expect(md).toContain("passed stage checks:** 15 of 25");
    expect(md).toContain("generated recommendations:** 3");
    expect(md).toMatch(/\| RV\.1\.1 \| .* \| Not covered \|/);
    expect(md).toMatch(/\| PW\.7\.1 \| .* \| Not covered \|/);
    expect(md).toContain("The code changed after this scan");
  });

  it("says when the Testing checks rest on the AI review alone", () => {
    const md = buildComplianceReport(ujiProject({ noScan: true }));
    expect(md).toContain("No scanner run recorded.");
    expect(md).toContain("The Testing checks for RV.1.1, RV.1.2, RV.2.1, PW.8.1, PW.8.2 rest on the AI review only.");
    expect(md).toContain("The Testing checks also accept the output of the AI review");
    expect(buildComplianceReport(ujiProject())).not.toContain("rest on the AI review only");
  });

  it("names the tasks listed for a stage but checked by no sub-step", () => {
    const md = buildComplianceReport(ujiProject());
    expect(md).toContain(
      "Listed for a stage but checked by no sub-step: PO.3.1 Specify toolchain tools (Analysis & Requirements), PW.4.1 Acquire well-secured components (Secure Development), RV.2.2 Plan and implement risk responses (Security Testing & Audit), RV.3.4 Improve the SDLC process (Handover & Deliverables).",
    );
  });

  it("checks of a stage that is not completed do not count", () => {
    const facts = complianceFacts(ujiProject({ statuses: { handover: "in_progress" } }));
    expect(facts.covered).toBe(15);
    expect(facts.recommendationsOnly).toBe(4);
    expect(facts.total).toBe(25);
    expect(facts.tasks.filter((t) => t.status === "none").map((t) => t.task)).toEqual([
      "PW.9.1",
      "RV.3.1",
      "PW.9.2",
      "PS.3.1",
      "PS.3.2",
      "PS.2.1",
    ]);
  });

  it("lists tasks without a passed check, recommendation-only tasks and open recommendations separately", () => {
    const md = buildComplianceReport(ujiProject({ statuses: { handover: "in_progress" } }));
    const gaps = md.slice(md.indexOf("## Gap Analysis"), md.indexOf("## Approval"));
    expect(gaps).toContain("### NIST SSDF tasks without a passed stage check");
    expect(gaps).toContain("- **PS.3.2** (A.5.19, A.5.21, A.8.24): Share provenance data (SBOM); not passing: Handover & Deliverables / Source Code Export & GitHub Push");
    expect(gaps).toContain("### Supported only by generated recommendations");
    expect(gaps).toContain("- **PW.4.2** (A.8.25, A.8.28): Create in-house components securely");
    expect(gaps).toContain("### Open recommendations");
    expect(gaps).toContain("- **Secure Development**: Development recommendation 1 (PW.4.2, medium)");
    expect(gaps).not.toContain("Testing recommendation 1 (");
    expect(md).toContain("### Handover & Deliverables — not completed");
  });

  it("the PDF prints the same numbers and no implementation claim", () => {
    const text = pdfText(buildComplianceReportPdf(ujiProject({ staleScan: true })));
    expect(text).toContain("NIST SSDF tasks covered by passed stage checks: 15 of 25");
    expect(text).toContain("Supported only by generated recommendations: 3");
    expect(text).toContain("Recommendations applied: 1 of 15 (14 open)");
    expect(text).toContain("critical 0, high 0, medium 6, low 0");
    expect(text).toContain("Not covered");
    expect(text).not.toMatch(NO_CLAIM);
    expect(text).not.toContain("→");
  });

  it("counts a repeated recommendation once per stage; an applied row wins", () => {
    const project = ujiProject();
    const design = project.projectStages[1];
    const [r1, r2] = design.recommendations;
    design.recommendations = [
      ...design.recommendations,
      { ...r1, title: "  design   RECOMMENDATION 1 ", isApplied: true },
      { ...r2 },
    ];
    const md = buildComplianceReport(project);
    // 15 distinct titles; Testing 1 and the applied Design 1 duplicate are applied.
    expect(md).toContain("**Recommendations applied:** 2 of 15 (13 open)");
    expect(md.match(/Design recommendation 2/g)?.length).toBe(1);
    const open = md.slice(md.indexOf("### Open recommendations"));
    expect(open).not.toMatch(/design\s+recommendation 1/i);
    expect(md).toContain("Repeated recommendations (the same title for the same file in the same stage) are counted once");
  });

  it("the same title for another file is another recommendation, shown with its file", () => {
    const project = ujiProject();
    const dev = project.projectStages[2];
    const [r1] = dev.recommendations;
    dev.recommendations = [...dev.recommendations, { ...r1, filePath: "src/server.js" }];
    const md = buildComplianceReport(project);
    expect(md).toContain("**Recommendations applied:** 1 of 16 (15 open)");
    expect(md).toContain("- **Secure Development**: Development recommendation 1 (PW.4.2, medium, file: none)");
    expect(md).toContain("- **Secure Development**: Development recommendation 1 (PW.4.2, medium, file: src/server.js)");
    expect(md).toContain("- **Secure Development**: Development recommendation 2 (PW.5.1, medium)");
  });

  it("the PDF replaces characters Helvetica cannot draw in project text", () => {
    const project = { ...ujiProject(), name: "Kafe → Toko ≥ 2 “baru” ‘x’ ▪ ok" } as ReturnType<typeof ujiProject>;
    const text = pdfText(buildComplianceReportPdf(project));
    expect(text).toContain('Kafe -> Toko >= 2 "baru" \'x\' - ok');
    expect(text).not.toMatch(/[→≥“”‘’▪]/);
  });
});

describe("manual book", () => {
  it("derives commands from package.json: no lockfile, no build script", () => {
    const md = buildManualBook(ujiProject());
    expect(md).toContain("npm install");
    expect(md).toContain("npm run dev");
    expect(md).toContain("npm start");
    expect(md).not.toContain("npm ci");
    expect(md).not.toContain("npm run build");
    expect(md).toContain("Build command: not detected.");
    expect(md).toContain("Lockfile: not detected");
  });

  it("uses npm ci and the build script when they exist", () => {
    const files = {
      ...UJI_FILES,
      "package-lock.json": "{}",
      "package.json": JSON.stringify({ scripts: { build: "next build", start: "next start" } }),
    };
    const md = buildManualBook(ujiProject({ files }));
    expect(md).toContain("npm ci");
    expect(md).toContain("npm run build");
    expect(md).not.toContain("Build command: not detected.");
  });

  it("lists env names and comments from .env.example, never values or an invented database", () => {
    const md = buildManualBook(ujiProject());
    expect(md).toContain("SESSION_SECRET=\n");
    expect(md).toContain("# Minimal 32 karakter acak");
    expect(md).not.toContain("change-me");
    expect(md).not.toContain("a-real-secret");
    expect(md).not.toContain("DATABASE_URL");
  });

  it("says not detected when there is no .env.example", () => {
    const files = { ...UJI_FILES };
    delete files[".env.example"];
    const md = buildManualBook(ujiProject({ files }));
    expect(md).toContain("Environment variables: not detected");
    expect(md).not.toContain("DATABASE_URL");
  });

  it("lists the exported files: .env is dropped like in the ZIP", () => {
    const md = buildManualBook(ujiProject());
    expect(md).toContain("- `.env.example`");
    expect(md).not.toContain("- `.env`\n");
  });

  it("the file list marks the workflow as FUSE's, also when the project had none", () => {
    expect(buildManualBook(ujiProject())).toContain("- `.github/workflows/security.yml` (security pipeline written by FUSE)");
    const files = { ...UJI_FILES };
    delete files[".github/workflows/security.yml"];
    expect(buildManualBook(ujiProject({ files }))).toContain("- `.github/workflows/security.yml` (security pipeline written by FUSE)");
  });

  it("detects a static site and an unknown project", () => {
    const staticMd = buildManualBook(ujiProject({ files: { "index.html": "<p>hi</p>" } }));
    expect(staticMd).toContain("Static site");
    expect(staticMd).not.toContain("npm install");
    const unknown = buildManualBook(ujiProject({ files: { "main.go": "package main" } }));
    expect(unknown).toContain("Install, build and start commands: not detected.");
  });

  it("includes the AI manual from Handover as its own safe section", () => {
    const manual = "# Manual\n<script>alert(1)</script>\n[x](javascript:alert(1))\n```bash\nnpm start";
    const md = buildManualBook(ujiProject({ manualBook: manual }));
    expect(md).toContain("## 6. Handover Manual (AI-written)");
    expect(md).toContain("### Manual");
    expect(md).toContain("&lt;script&gt;");
    expect(md).not.toContain("<script>");
    expect(md).not.toContain("](javascript:");
    // The unclosed fence is closed before FUSE's own sections continue.
    const section = md.slice(md.indexOf("## 6."), md.indexOf("## 7. Approval"));
    expect(section.match(/^```/gm)?.length).toBe(2);
  });

  it("leaves the AI section out when Handover wrote no manual", () => {
    const md = buildManualBook(ujiProject({ manualBook: "" }));
    expect(md).not.toContain("Handover Manual");
    expect(md).toContain("## 6. Approval");
  });

  it("the PDF manual carries the same derived facts", () => {
    const text = pdfText(buildManualBookPdf(ujiProject()));
    expect(text).toContain("npm start");
    expect(text).toContain("SESSION_SECRET=");
    expect(text).toContain("GET /api/menu");
    expect(text).not.toContain("npm ci");
    expect(text).not.toContain("DATABASE_URL");
    expect(text).not.toContain("/.env\n");
  });
});

describe("safe AI manual text", () => {
  const section = (manual: string) => {
    const md = buildManualBook(ujiProject({ manualBook: manual }));
    return md.slice(md.indexOf("## 6. Handover Manual"), md.indexOf("## 7. Approval"));
  };

  it("an indented ``` is no fence, so the HTML after it is escaped", () => {
    const s = section("    ```\n<img src=x onerror=alert(1)>");
    expect(s).not.toContain("<img");
    expect(s).toContain("&lt;img");
  });

  it("a shorter fence inside a longer one does not close it, the longer one does", () => {
    const s = section("````\n```\n<script>x</script>\n````\nafter <b>bold</b>");
    expect(s).toContain("````\n```\n<script>x</script>\n````\n");
    expect(s).toContain("after &lt;b&gt;bold&lt;/b&gt;");
  });

  it("a closing fence with an info string does not close; trailing spaces do", () => {
    const open = section("```\ncode\n``` js\n<u>still code</u>");
    expect(open).toContain("<u>still code</u>\n```");
    const closed = section("```\ncode\n```   \n<u>text</u>");
    expect(closed).toContain("&lt;u&gt;text&lt;/u&gt;");
  });

  it("an unclosed tilde fence is closed with the same fence", () => {
    const s = section("~~~~\n```\n<i>x</i>");
    expect(s).toMatch(/<i>x<\/i>\n~~~~\n/);
  });

  it("a backtick in the info string means no fence", () => {
    const s = section("```js `x`\n<b>y</b>");
    expect(s).toContain("&lt;b&gt;y&lt;/b&gt;");
  });

  it("a fence inside a list item is plain text: its HTML is escaped and FUSE's sections stay outside any code block", () => {
    const md = buildManualBook(
      ujiProject({
        manualBook: "1. Install:\n\n   ```bash\n   npm install\n   <script>alert(1)</script>\n   ```\n2. Run <b>x</b>",
      }),
    );
    const s = md.slice(md.indexOf("## 6. Handover Manual"), md.indexOf("## 7. Approval"));
    expect(s).not.toContain("<script>");
    expect(s).not.toContain("<b>");
    expect(s).toContain("   \\`\\`\\`bash");
    // No unindented fence is left open before Approval and Limitations.
    const tail = md.slice(md.indexOf("## 6. Handover Manual"));
    expect((tail.match(/^ {0,3}(```|~~~)/gm) ?? []).length % 2).toBe(0);
    expect(md).toMatch(/^## 7\. Approval$/m);
    expect(md).toMatch(/^## 8\. Limitations$/m);
  });

  it("links written as Markdown are inert, also with nested brackets", () => {
    const s = section("[a [b] c](javascript:alert(1))\n![img](https://x/y.png)\n[ref]: javascript:alert(2)");
    expect(s).not.toMatch(/\]\(/);
    expect(s).not.toMatch(/^\[ref\]:/m);
  });

  it("link definitions inside lists and quotes are escaped too", () => {
    const s = section("> [a]: javascript:alert(1)\n- [b]: https://evil.example\n1. [c]: x");
    expect(s).not.toMatch(/(?<!\\)\[[abc]\]:/);
  });
});

describe("README markers never lose user text or multiply", () => {
  const blocks = (s: string) => s.match(/<!-- FUSE:BEGIN -->/g)?.length ?? 0;
  const ends = (s: string) => s.match(/<!-- FUSE:END -->/g)?.length ?? 0;

  it("an orphan BEGIN keeps the text after it", () => {
    const once = withFuseReadmeSection("# App\n<!-- FUSE:BEGIN -->\nmy own notes\n", false);
    expect(once).toContain("my own notes");
    expect([blocks(once), ends(once)]).toEqual([1, 1]);
    expect(withFuseReadmeSection(once, false)).toBe(once);
  });

  it("an END before a BEGIN keeps every line", () => {
    const once = withFuseReadmeSection("a\n<!-- FUSE:END -->\nb\n<!-- FUSE:BEGIN -->\nc\n", false);
    for (const t of ["a", "b", "c"]) expect(once).toContain(`${t}\n`);
    expect([blocks(once), ends(once)]).toEqual([1, 1]);
    expect(withFuseReadmeSection(once, false)).toBe(once);
  });

  it("a README that ends inside an open code fence gets the fence closed and one block only", () => {
    const once = withFuseReadmeSection("# App\n\n````js\nconst x = 1;\n", false);
    expect(once).toContain("const x = 1;\n````\n");
    expect(withFuseReadmeSection(once, false)).toBe(once);
    expect(once.match(/<!-- FUSE:BEGIN -->/g)?.length).toBe(1);
  });

  it("marker lines inside a code sample of the user's README stay", () => {
    const sample = "```html\n<!-- FUSE:BEGIN -->\n## Documentation generated by FUSE\nexample\n<!-- FUSE:END -->\n```";
    const once = withFuseReadmeSection(`# App\n\n${sample}\n`, false);
    expect(once).toContain(sample);
    expect(once.slice(once.indexOf(sample) + sample.length).match(/<!-- FUSE:BEGIN -->/g)?.length).toBe(1);
    expect(withFuseReadmeSection(once, false)).toBe(once);
  });

  it("nested markers keep the user's text and only FUSE's own block is replaced", () => {
    const input = [
      "x",
      "<!-- FUSE:BEGIN -->",
      "outer notes",
      "<!-- FUSE:BEGIN -->",
      "## Documentation generated by FUSE",
      "old text",
      "<!-- FUSE:END -->",
      "more notes",
      "<!-- FUSE:END -->",
      "",
    ].join("\n");
    const once = withFuseReadmeSection(input, false);
    for (const t of ["x", "outer notes", "more notes"]) expect(once).toContain(t);
    expect(once).not.toContain("old text");
    expect([blocks(once), ends(once)]).toEqual([1, 1]);
    expect(withFuseReadmeSection(once, false)).toBe(once);
  });
});

describe(".env.example secrets", () => {
  const input = [
    "# Example: postgres://admin:hunter2@db/app",
    "API_KEY=abc123",
    "# SESSION_SECRET=old-secret",
    "DATABASE_URL=postgres://user:pw@localhost/db",
    "PORT=3000",
    "ADMIN_PASSWORD_HASH=xyz",
    'export GITHUB_TOKEN="ghp_x"',
    "PRIVATE_PEM=-----BEGIN",
    "AWS_CREDENTIALS=c",
    "SMTP_PASS=p",
    "REDIS_URL=redis://localhost:6379",
    "",
  ].join("\n");

  it("empties secret-like names and URLs with credentials, keeps the rest", () => {
    const out = sanitizeEnvExample(input);
    for (const line of [
      "API_KEY=",
      "# SESSION_SECRET=",
      "DATABASE_URL=",
      "PORT=3000",
      "ADMIN_PASSWORD_HASH=",
      "export GITHUB_TOKEN=",
      "PRIVATE_PEM=",
      "AWS_CREDENTIALS=",
      "SMTP_PASS=",
      "REDIS_URL=redis://localhost:6379",
    ]) {
      expect(out.split("\n")).toContain(line);
    }
    for (const leak of ["abc123", "old-secret", "user:pw", "xyz", "ghp_x", "hunter2"]) expect(out).not.toContain(leak);
  });

  it("the ZIP, the push and the manual carry the cleaned file", () => {
    const files = { ...UJI_FILES, ".env.example": input };
    const project = ujiProject({ files });
    const exported = buildExportFiles(project).files[".env.example"];
    expect(exported).toBe(sanitizeEnvExample(input));
    const manual = buildManualBook(project);
    expect(manual).toContain("PORT=3000");
    expect(manual).not.toContain("abc123");
  });
});

describe("development book file list", () => {
  it("lists the same filtered files as the manual: no .env, no key files (MD and PDF)", () => {
    const files = { ...UJI_FILES, "certs/server.key": "KEY", "id_rsa": "KEY" };
    const project = ujiProject({ files });
    const md = buildDevelopmentBook(project);
    const dev = md.slice(md.indexOf("## Development"), md.indexOf("## Testing"));
    expect(dev).toContain("`.env.example`");
    for (const leak of ["`.env`", "server.key", "id_rsa"]) expect(dev).not.toContain(leak);
    const pdf = pdfText(buildDevelopmentBookPdf(project));
    // The PDF prints the path as its own text node.
    const nodes = pdf.split("\n");
    expect(nodes).toContain(".env.example");
    expect(nodes).not.toContain(".env");
    for (const leak of ["server.key", "id_rsa"]) expect(pdf).not.toContain(leak);
  });
});

describe("export files (ZIP and GitHub push)", () => {
  it("keeps the project's README and appends one marked FUSE section", () => {
    const { files } = buildExportFiles(ujiProject());
    const readme = files["README.md"];
    expect(readme.startsWith("# Warung Senja\n")).toBe(true);
    expect(readme).toContain("npm run hash-password");
    expect(readme).toContain("[`docs/README.md`](docs/README.md)");
    expect(readme.match(/<!-- FUSE:BEGIN -->/g)?.length).toBe(1);
    expect(readme).toContain("replaced the project's own file at that path");
    expect(files[".github/workflows/security.yml"]).toContain("FUSE Security Pipeline");
  });

  it("never appends the FUSE section twice", () => {
    const first = buildExportFiles(ujiProject()).files["README.md"];
    const again = buildExportFiles(ujiProject({ files: { ...UJI_FILES, "README.md": first } })).files["README.md"];
    expect(again.match(/<!-- FUSE:BEGIN -->/g)?.length).toBe(1);
    expect(again).toBe(first);
  });

  it("does not mention a replaced workflow when the project had none", () => {
    const files = { ...UJI_FILES };
    delete files[".github/workflows/security.yml"];
    const readme = buildExportFiles(ujiProject({ files })).files["README.md"];
    expect(readme).not.toContain("replaced");
  });

  it("writes FUSE's README when the project has none", () => {
    const files = { ...UJI_FILES };
    delete files["README.md"];
    const readme = buildExportFiles(ujiProject({ files })).files["README.md"];
    expect(readme).toContain("Generated by FUSE");
    // The push recognises FUSE's fallback README by this first line (it then keeps a repository's own README).
    expect(readme.split("\n")[0]).toMatch(/^<!-- FUSE:README sha256=[0-9a-f]{64} -->$/);
    expect(readme).toContain("npm run dev");
    expect(readme).not.toContain("npm audit + Trivy + SARIF upload.");
    expect(readme).not.toContain("FUSE:BEGIN");
    expect(readme).toContain("runs on pushes to main or master and on pull requests");
    expect(readme).not.toContain("every push");
    // The project's own security.yml was replaced.
    expect(readme).toContain("It replaced the project's own file at that path.");
  });

  it("the FUSE section says FUSE organizes its stages around the SSDF", () => {
    const readme = buildExportFiles(ujiProject()).files["README.md"];
    expect(readme).toContain("It organizes its stages around NIST SP 800-218 (SSDF)");
  });

  it("drops .env, keeps the project's .env.example, and the default one invents no database", () => {
    const own = buildExportFiles(ujiProject()).files;
    expect(own[".env"]).toBeUndefined();
    expect(own[".env.example"]).toBe(sanitizeEnvExample(UJI_FILES[".env.example"]));
    expect(own[".env.example"]).toContain("ADMIN_EMAIL=admin@example.com");
    expect(own[".env.example"]).not.toContain("change-me");
    const files = { ...UJI_FILES };
    delete files[".env.example"];
    const fallback = buildExportFiles(ujiProject({ files })).files[".env.example"];
    expect(fallback).not.toContain("DATABASE_URL");
  });

  it("the ZIP copy of the compliance report is the same document", () => {
    const project = ujiProject();
    expect(buildExportFiles(project).files["docs/ISO-27001-COMPLIANCE.md"]).toBe(buildComplianceReport(project));
  });
});
