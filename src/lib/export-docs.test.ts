import React from "react";
import { describe, expect, it } from "vitest";
import { artifactsFingerprint } from "./project-stats";
import {
  buildComplianceReport,
  buildExportFiles,
  buildManualBook,
  complianceFacts,
} from "./docs";
import { buildComplianceReportPdf, buildManualBookPdf } from "./pdf";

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
      testing: {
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
    expect(md).toContain("**NIST SSDF tasks covered by passed stage checks:** 25 of 25");
    expect(md).toContain("**Recommendations applied:** 1 of 15 (14 open)");
    expect(md).toContain("**Stages completed:** 5 of 5");
    expect(md).not.toMatch(/Controls implemented/);
    expect(md).not.toMatch(NO_CLAIM);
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
    expect(md).toMatch(/\| PO\.4\.1 \| Define security check criteria \| A\.8\.8, A\.8\.29 \| Check passed \|/);
  });

  it("a scan of older code does not count for the checks that use the scan", () => {
    const md = buildComplianceReport(ujiProject({ staleScan: true }));
    // Testing score, remediation and recommendations fail: RV.2.1, PW.8.1, PW.8.2, PW.7.1, PW.7.2.
    expect(md).toContain("passed stage checks:** 20 of 25");
    expect(md).toMatch(/\| RV\.2\.1 \| .* \| No passed check \|/);
    expect(md).toMatch(/\| RV\.1\.1 \| .* \| Check passed \|/);
    expect(md).toContain("The code changed after this scan");
    const gaps = md.slice(md.indexOf("## Gap Analysis"));
    expect(gaps).toMatch(/\*\*RV\.2\.1\*\*/);
    expect(gaps).not.toMatch(/\*\*RV\.1\.1\*\*/);
  });

  it("checks of a stage that is not completed do not count", () => {
    const facts = complianceFacts(ujiProject({ statuses: { handover: "in_progress" } }));
    expect(facts.covered).toBe(19);
    expect(facts.total).toBe(25);
    expect(facts.tasks.filter((t) => !t.covered).map((t) => t.task)).toEqual([
      "PW.9.1",
      "RV.3.1",
      "PW.9.2",
      "PS.3.1",
      "PS.3.2",
      "PS.2.1",
    ]);
  });

  it("lists tasks without a passed check and open recommendations separately", () => {
    const md = buildComplianceReport(ujiProject({ statuses: { handover: "in_progress" } }));
    const gaps = md.slice(md.indexOf("## Gap Analysis"), md.indexOf("## Approval"));
    expect(gaps).toContain("### NIST SSDF tasks without a passed stage check");
    expect(gaps).toContain("- **PS.3.2** (A.5.19, A.5.21, A.8.24): Share provenance data (SBOM)");
    expect(gaps).toContain("### Open recommendations");
    expect(gaps).toContain("- **Secure Development**: Development recommendation 1 (PW.4.2, medium)");
    expect(gaps).not.toContain("Testing recommendation 1 (");
    expect(md).toContain("### Handover & Deliverables — not completed");
  });

  it("the PDF prints the same numbers and no implementation claim", () => {
    const text = pdfText(buildComplianceReportPdf(ujiProject({ staleScan: true })));
    expect(text).toContain("NIST SSDF tasks covered by passed stage checks: 20 of 25");
    expect(text).toContain("Recommendations applied: 1 of 15 (14 open)");
    expect(text).toContain("critical 0, high 0, medium 6, low 0");
    expect(text).toContain("No passed check");
    expect(text).not.toMatch(NO_CLAIM);
    // Helvetica in the PDF has no glyph for the arrow.
    expect(text).not.toContain("→");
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
    expect(readme).toContain("npm run dev");
    expect(readme).not.toContain("npm audit + Trivy + SARIF upload.");
    expect(readme).not.toContain("FUSE:BEGIN");
  });

  it("drops .env, keeps the project's .env.example, and the default one invents no database", () => {
    const own = buildExportFiles(ujiProject()).files;
    expect(own[".env"]).toBeUndefined();
    expect(own[".env.example"]).toBe(UJI_FILES[".env.example"]);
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
