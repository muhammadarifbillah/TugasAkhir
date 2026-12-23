/**
 * Authentic FUSE Studio artifact snippets and interactive 3D simulation triggers
 * paired with all 38 interactive corridor objects across Stages 01-05.
 * Zero coffee examples and zero em dashes anywhere in copy.
 */
import type { Lang } from "./copy";

export type ProofTone = "muted" | "ok" | "warn" | "accent" | "code";

export interface ProofLine {
  text: string;
  tone?: ProofTone;
}

export interface ProofSimAction {
  buttonLabel: string;
  resultBanner: string;
  tint: number;
}

export interface ProofArtifact {
  sourceLabel: string;
  lines: readonly ProofLine[];
  simAction?: ProofSimAction;
}

const GOLD = 0x6aa8ff;
const EMERALD = 0x5fbf8f;
const SKY = 0x9fb3d4;

const ID_PROOFS: Record<string, ProofArtifact> = {
  "s1-brief-console": {
    sourceLabel: ".securesdlc/brief.json",
    lines: [
      { text: '{ "project": "Proyek Web FUSE",', tone: "code" },
      { text: '  "roles": ["Guest", "User", "Admin"],', tone: "accent" },
      { text: '  "rbacBoundary": "strict-server",', tone: "ok" },
      { text: '  "approved": true }', tone: "code" },
    ],
    simAction: {
      buttonLabel: "Uji Validasi Peran RBAC",
      resultBanner: "3 peran dikunci (Guest/User/Admin) dan disinkronkan ke gerbang Tahap 1.",
      tint: GOLD,
    },
  },
  "s1-substep-tower": {
    sourceLabel: ".securesdlc/stage1-gates.json",
    lines: [
      { text: "[1/5] Scope & Actors ......... OK", tone: "ok" },
      { text: "[2/5] Recommended Stack ...... OK", tone: "ok" },
      { text: "[3/5] Security & Privacy ..... OK", tone: "ok" },
      { text: "[4/5] PII Classification ..... OK", tone: "ok" },
      { text: "[5/5] Recommendations (>=3) .. SEALED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Jalankan Sapuan Gate 1..5",
      resultBanner: "Kelima sub-langkah JSON terverifikasi tanpa melompati syarat.",
      tint: GOLD,
    },
  },
  "s1-compliance-prism": {
    sourceLabel: ".securesdlc/crosswalk.json",
    lines: [
      { text: "NIST PO.1.2 -> ISO A.5.8  (Scope)", tone: "accent" },
      { text: "NIST PO.3.1 -> ISO A.8.26 (Tooling)", tone: "accent" },
      { text: "NIST PW.1.1 -> ISO A.8.27 (Rules)", tone: "code" },
      { text: "Status: baseline kepatuhan aktif", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "SINKRONKAN PRISMA NIST/ISO",
      resultBanner: "Pemetaan NIST SSDF dan ISO/IEC 27001:2022 Annex A aktif terkalibrasi.",
      tint: EMERALD,
    },
  },
  "s1-risk-console": {
    sourceLabel: ".securesdlc/stage1-recommendations.json",
    lines: [
      { text: '[HIGH]   Enforce argon2id + rate limit login', tone: "warn" },
      { text: '[MEDIUM] Lock PII fields out of server logs', tone: "accent" },
      { text: '[LOW]    Set strict CSP + referrer policy', tone: "ok" },
      { text: 'ActionSteps >= 3 verified (NIST PO.4.1 OK)', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Kalibrasi Matriks Risiko Awal",
      resultBanner: "3+ rekomendasi keamanan terverifikasi siap mengawal tahap desain.",
      tint: GOLD,
    },
  },
  "s1-req-rack": {
    sourceLabel: ".securesdlc/requirements.json",
    lines: [
      { text: "REQ-SEC-001 [PW.1.1] Input Validation", tone: "accent" },
      { text: "REQ-SEC-002 [PW.5.1] Parameterised SQL", tone: "ok" },
      { text: "REQ-SEC-003 [PW.5.1] Argon2id Sessions", tone: "ok" },
      { text: "REQ-SEC-004 [PO.5.2] PII Field Encryption", tone: "code" },
    ],
    simAction: {
      buttonLabel: "Verifikasi Tautan REQ-SEC",
      resultBanner: "4 ID kebutuhan terindeks dan ditautkan langsung ke matriks ketertelusuran.",
      tint: EMERALD,
    },
  },
  "s1-pii-vault": {
    sourceLabel: ".securesdlc/data-classes.json",
    lines: [
      { text: "PUBLIC    : catalog, routes, docs", tone: "muted" },
      { text: "SENSITIVE : orderTotal, auditEvents", tone: "accent" },
      { text: "PII Vault : user.email, phone, hash", tone: "warn" },
      { text: "Policy    : masked logs + TLS required", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Kunci Brankas Klasifikasi PII",
      resultBanner: "Atribut identitas personal disegel dari log debug dan respons publik.",
      tint: EMERALD,
    },
  },
  "s1-stack-console": {
    sourceLabel: ".securesdlc/stack.json",
    lines: [
      { text: "framework : Next.js App Router", tone: "code" },
      { text: "database  : PostgreSQL 16 + Prisma ORM", tone: "code" },
      { text: "hosting   : Vercel Serverless Edge", tone: "muted" },
      { text: "sandbox   : container sandbox live OK", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Uji Kesiapan Runtime Stack",
      resultBanner: "Kompatibilitas Next.js + PostgreSQL + Prisma dengan sandbox dikonfirmasi.",
      tint: SKY,
    },
  },
  "s1-spec-ledger": {
    sourceLabel: ".securesdlc/analysis.json",
    lines: [
      { text: '{ "stage": 1, "ledgerSealed": true,', tone: "accent" },
      { text: '  "retentionDays": 365, "piiMasked": true,', tone: "ok" },
      { text: '  "requirements": ["REQ-SEC-001..004"],', tone: "code" },
      { text: '  "checksum": "sha256:9a4f..c21e" }', tone: "muted" },
    ],
    simAction: {
      buttonLabel: "Segel Ledger analysis.json",
      resultBanner: "Ledger spesifikasi dan aturan retensi PII disegel siap masuk Tahap 2.",
      tint: EMERALD,
    },
  },
  "s2-ui-plan": {
    sourceLabel: ".securesdlc/ui-plan.json",
    lines: [
      { text: "Guest : / , /login , /register", tone: "muted" },
      { text: "User  : /dashboard , /projects", tone: "code" },
      { text: "Admin : /settings , /audit", tone: "accent" },
      { text: "Guard : unauthenticated -> 307 /login", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Periksa Rute Terlindungi",
      resultBanner: "5 rute utama dipetakan lengkap dengan batas peran Guest, User, Admin.",
      tint: GOLD,
    },
  },
  "s2-design-monitor": {
    sourceLabel: "studio/preview/dashboard.html",
    lines: [
      { text: '<main data-role="Admin" data-ok="true">', tone: "code" },
      { text: "  <Header brand='FUSE' theme='obsidian-emerald' />", tone: "code" },
      { text: "  <GateRail stage='02' approved='true' />", tone: "accent" },
      { text: "</main> <!-- Approved Design Tokens -->", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Pratinjau Komponen Hi-Fi",
      resultBanner: "Pratinjau HTML nyata tervalidasi sebagai acuan tunggal Tahap 3.",
      tint: GOLD,
    },
  },
  "s2-diagram-table": {
    sourceLabel: "docs/architecture-erd.mmd",
    lines: [
      { text: "User ||--o{ Project : owns (fk userId)", tone: "code" },
      { text: "Project ||--|{ StageRun : records", tone: "code" },
      { text: "AuthFlow: Browser -> /api/login -> Cookie", tone: "accent" },
      { text: "ERD cardinality verified before SQL", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulasikan Alur Sequence ERD",
      resultBanner: "Alur otentikasi dan relasi foreign key User -> Project terverifikasi.",
      tint: SKY,
    },
  },
  "s2-token-foundry": {
    sourceLabel: "src/styles/tokens.css",
    lines: [
      { text: "--brand-obsidian: #091122; --brand-emerald: #6AA8FF;", tone: "code" },
      { text: "--surface-alabaster: #F7F8FA; --contrast-aa: 7.4;", tone: "accent" },
      { text: "Viewports verified: Desktop | Tablet | Mobile", tone: "ok" },
      { text: "WCAG AA Contrast Gate: 100% PASS", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Kalibrasi Token & Kontras WCAG",
      resultBanner: "Seluruh viewport responsif dan rasio kontras 7.4:1 terverifikasi.",
      tint: GOLD,
    },
  },
  "s2-arch-nodes": {
    sourceLabel: "src/app/api/**/route.ts",
    lines: [
      { text: "Tier 1 [Browser] ---> HTTPS / TLS 1.3", tone: "muted" },
      { text: "Tier 2 [Next.js] ---> Session + Zod", tone: "accent" },
      { text: "Tier 3 [Postgres] <-- Prisma ORM ($1)", tone: "ok" },
      { text: "Direct DB access from client: BLOCKED", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Kirim Paket Terenkripsi 3-Lapis",
      resultBanner: "Paket permintaan melewati validasi server sebelum menyentuh PostgreSQL.",
      tint: SKY,
    },
  },
  "s2-trust-gate": {
    sourceLabel: "docs/trust-boundary.json",
    lines: [
      { text: "Zone A (Untrusted) : Client Body / Query", tone: "warn" },
      { text: "=== SERVER TRUST GATE (Zod + Auth) ===", tone: "accent" },
      { text: "Zone B (Trusted)   : Role + Server Price", tone: "ok" },
      { text: "Tampered payload quarantined before DB", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Uji Tembakan Payload ke Gerbang",
      resultBanner: "Permintaan tanpa otorisasi tertahan tegas di batas kepercayaan server.",
      tint: EMERALD,
    },
  },
  "s2-stride-board": {
    sourceLabel: ".securesdlc/stride-matrix.json",
    lines: [
      { text: "[S] Spoofing    -> HttpOnly + Rate Limit", tone: "ok" },
      { text: "[T] Tampering   -> Server Re-calculation", tone: "ok" },
      { text: "[I] Disclosure  -> Masked Error Responses", tone: "ok" },
      { text: "[E] Elevation   -> Middleware RBAC Check", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Aktifkan Uji Mitigasi STRIDE",
      resultBanner: "Keempat kelas ancaman STRIDE ditangkal otomatis oleh kontrol desain.",
      tint: EMERALD,
    },
  },
  "s2-auth-relay": {
    sourceLabel: "src/middleware.ts",
    lines: [
      { text: 'const session = await verifyCookie(req);', tone: "code" },
      { text: 'if (!session) return redirect("/login");', tone: "warn" },
      { text: 'if (route.admin && session.role !== "Admin")', tone: "code" },
      { text: '  return NextResponse.json({}, { status: 403 });', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulasikan Relai Otorisasi",
      resultBanner: "Rantai token HttpOnly + pemeriksaan peran Admin merespons presisi (200/403).",
      tint: SKY,
    },
  },
  "s3-code-editor": {
    sourceLabel: "src/app/api/login/route.ts",
    lines: [
      { text: 'import { verify } from "argon2";', tone: "code" },
      { text: "const user = await db.user.findUnique({ where });", tone: "code" },
      { text: "const valid = await verify(user.hash, pass);", tone: "accent" },
      { text: "// HttpOnly; SameSite=Lax; Secure cookie", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Jalankan Analisis Pola Kode Aman",
      resultBanner: "Hashing argon2id dan cookie sesi aman terverifikasi di rute autentikasi.",
      tint: GOLD,
    },
  },
  "s3-sandbox-preview": {
    sourceLabel: ".securesdlc/sandbox-runner.log",
    lines: [
      { text: "$ runner start --manifest .securesdlc/run.json", tone: "muted" },
      { text: "prisma db push ........... 340ms [OK]", tone: "ok" },
      { text: "POST /api/login .......... 200 OK", tone: "ok" },
      { text: "Sandbox runtime live at :3000", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Nyalakan Kontainer Sandbox",
      resultBanner: "Aplikasi terkompilasi dan merespons endpoint uji coba secara live.",
      tint: SKY,
    },
  },
  "s3-secrets-csrf": {
    sourceLabel: ".env.example & lib/csrf.ts",
    lines: [
      { text: "DATABASE_URL=postgresql://user@host/db", tone: "muted" },
      { text: "SESSION_SECRET=__REPLACE_WITH_ENV__", tone: "accent" },
      { text: "checkOrigin(req.headers.get('origin'))", tone: "code" },
      { text: "Hardcoded secrets in client bundle: 0", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Audit Kunci Env & Guard CSRF",
      resultBanner: "Nol rahasia hardcoded terdeteksi; verifikasi Origin & CSRF aktif penuh.",
      tint: EMERALD,
    },
  },
  "s3-auth-forge": {
    sourceLabel: "src/lib/auth.ts & session.ts",
    lines: [
      { text: 'hash = await argon2.hash(pw, { type: argon2id });', tone: "code" },
      { text: 'cookie.set("sid", token, { httpOnly: true,', tone: "accent" },
      { text: '  sameSite: "lax", secure: isProd });', tone: "ok" },
      { text: 'Session forge verified (PS.1.1 / A.8.28)', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Uji Hash Argon2id & Cookie",
      resultBanner: "Hash argon2id unik dan sesi cookie HttpOnly terverifikasi tanpa paparan XSS.",
      tint: EMERALD,
    },
  },
  "s3-run-cassette": {
    sourceLabel: ".securesdlc/run.json",
    lines: [
      { text: '{ "schema": 1, "stack": "nextjs-prisma",', tone: "code" },
      { text: '  "start": "npm run dev", "port": 3000,', tone: "code" },
      { text: '  "workflow": ".github/workflows/security.yml",', tone: "accent" },
      { text: '  "sealedArtifacts": 6 }', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Segel Kaset Manifes run.json",
      resultBanner: "Manifes reprodusibel beserta workflow CI keamanan terkunci siap audit.",
      tint: GOLD,
    },
  },
  "s3-param-gate": {
    sourceLabel: "Prisma Prepared Parameter Gate",
    lines: [
      { text: "Payload masuk: \"' OR 1=1 --\" [DIKARANTINA]", tone: "warn" },
      { text: "prisma.$queryRaw`WHERE email = ${input}`", tone: "code" },
      { text: "Bound param $1 treated strictly as string", tone: "ok" },
      { text: "SQL Injection vector neutralized (PW.5.1)", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulasikan Serangan SQL Injection",
      resultBanner: "Payload \"' OR 1=1 --\" hancur di karantina gerbang query berparameter.",
      tint: EMERALD,
    },
  },
  "s3-protected-db": {
    sourceLabel: "Postgres Session & Record Guard",
    lines: [
      { text: "SELECT id, role FROM users WHERE id = $1", tone: "code" },
      { text: "Unauthenticated req -> HTTP 401 Minimal JSON", tone: "accent" },
      { text: "Password hashes stored via argon2id only", tone: "ok" },
      { text: "DB readiness verified for Stage 4 scan", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Uji Kueri Terotorisasi ke DB",
      resultBanner: "Hanya sesi terautentikasi yang lolos ke PostgreSQL; sisanya ditolak aman 401.",
      tint: SKY,
    },
  },
  "s3-headers-shield": {
    sourceLabel: "next.config.ts & middleware.ts",
    lines: [
      { text: "Content-Security-Policy: default-src 'self'", tone: "code" },
      { text: "Strict-Transport-Security: max-age=31536000", tone: "accent" },
      { text: "Set-Cookie: sid=...; HttpOnly; SameSite=Lax", tone: "ok" },
      { text: "X-Content-Type-Options: nosniff   [VERIFIED]", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Uji Perisai Header & Cookie",
      resultBanner: "Semua header pertahanan CSP, HSTS, dan HttpOnly aktif di setiap respons.",
      tint: EMERALD,
    },
  },
  "s4-scanner-gantry": {
    sourceLabel: "Security Scanner Fleet (Deterministic)",
    lines: [
      { text: "semgrep ...... 34 rules scanned   [OK]", tone: "ok" },
      { text: "trivy ........ container + deps   [OK]", tone: "ok" },
      { text: "npm-audit .... lockfile CVE audit [OK]", tone: "ok" },
      { text: "pip-audit .... skipped (no requirements.txt)", tone: "muted" },
    ],
    simAction: {
      buttonLabel: "Picu Sapuan Armada Pemindai",
      resultBanner: "Semgrep, Trivy, dan npm-audit selesai memindai secara deterministik.",
      tint: GOLD,
    },
  },
  "s4-findings-board": {
    sourceLabel: ".securesdlc/findings.sarif",
    lines: [
      { text: "[HIGH]   SQL injection -> route.ts:18  FIXED", tone: "ok" },
      { text: "[MEDIUM] lodash proto  -> lockfile     FIXED", tone: "ok" },
      { text: "[MEDIUM] Cookie Secure -> session.ts   OPEN", tone: "warn" },
      { text: "Critical: 0 | High: 0 (Gate Lulus!)", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Tinjau Antrean Temuan SARIF",
      resultBanner: "Setiap temuan bertaut langsung ke baris berkas dan langkah remediasi konkret.",
      tint: GOLD,
    },
  },
  "s4-sbom-scanner": {
    sourceLabel: ".securesdlc/sbom-trivy.json",
    lines: [
      { text: "manifest : package-lock.json (312 pkgs)", tone: "code" },
      { text: "trivy-fs : 0 Critical | 0 High CVEs", tone: "ok" },
      { text: "npm-audit: lodash updated -> 4.17.21 OK", tone: "ok" },
      { text: "Supply-chain attestation: VERIFIED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Audit Rantai Dependensi SBOM",
      resultBanner: "Graf dependensi package-lock.json bebas CVE Critical maupun High.",
      tint: SKY,
    },
  },
  "s4-owasp-inspector": {
    sourceLabel: ".securesdlc/owasp-top10.json",
    lines: [
      { text: 'A01 Broken Access Control .... MITIGATED', tone: "ok" },
      { text: 'A03 Injection & XSS .......... $1 BOUND', tone: "ok" },
      { text: 'A05 Security Misconfig ....... 2 MEDIUM OPEN', tone: "warn" },
      { text: 'A07 Identification & Auth .... ARGON2ID OK', tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Sapuan Audit OWASP Top 10",
      resultBanner: "Inspeksi OWASP Top 10 selesai memetakan kontrol & baris patch tiap endpoint.",
      tint: GOLD,
    },
  },
  "s4-score-dial": {
    sourceLabel: "src/lib/scanner/score.ts",
    lines: [
      { text: "Before Fixes : 76 / 100 (1 High Open)", tone: "warn" },
      { text: "After Patch  : 91 / 100 (+15 pts gained)", tone: "ok" },
      { text: "Critical: 0  High: 0  Medium: 2  Low: 1", tone: "code" },
      { text: "Badge API /api/badge synced -> 91", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Simulasikan Kenaikan Skor 76 -> 91",
      resultBanner: "Skor objektif terverifikasi naik dari 76 ke 91 tanpa heuristik acak AI.",
      tint: EMERALD,
    },
  },
  "s4-formula-tray": {
    sourceLabel: "Penalty Formula Ledger",
    lines: [
      { text: "Score = 100 - (20*C + 10*H + 4*M + 1*L)", tone: "accent" },
      { text: "Fixed: -10(H) -4(M) -1(L) restored (+15)", tone: "ok" },
      { text: "Remaining: 0*20 + 0*10 + 2*4 + 1*1 = 9", tone: "code" },
      { text: "Final Calculated Score = 100 - 9 = 91", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Hitung Ulang Bukti Penalti",
      resultBanner: "Kalkulasi bobot deterministik (20C+10H+4M+1L) membuktikan skor akhir 91.",
      tint: EMERALD,
    },
  },
  "s4-patch-forge": {
    sourceLabel: ".securesdlc/fixed-artifacts.json",
    lines: [
      { text: "patched: api/login/route.ts [diff verified]", tone: "ok" },
      { text: "patched: package-lock.json  [CVE closed]", tone: "ok" },
      { text: "re-scan status : PASS (CRIT=0, HIGH=0)", tone: "ok" },
      { text: "Stage 5 Handover Gate UNLOCKED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Jalankan Verifikasi Re-Scan Patch",
      resultBanner: "Re-scan memastikan perbaikan permanen: nol temuan Critical maupun High.",
      tint: EMERALD,
    },
  },
  "s4-gate-seal": {
    sourceLabel: ".securesdlc/gate4-seal.json",
    lines: [
      { text: '{ "gate": 4, "securityScore": 91,', tone: "accent" },
      { text: '  "openCritical": 0, "openHigh": 0,', tone: "ok" },
      { text: '  "stage5Unlocked": true,', tone: "ok" },
      { text: '  "readyFor": ["Manual", "ISO", "ZIP"] }', tone: "code" },
    ],
    simAction: {
      buttonLabel: "Kunci Segel Gerbang 04 -> Rilis",
      resultBanner: "Segel Gerbang 04 terkunci pada skor 91; Tahap Serah Terima siap dibuka.",
      tint: EMERALD,
    },
  },
  manual: {
    sourceLabel: "MANUAL-BOOK.pdf (5 Chapters)",
    lines: [
      { text: "Ch.1 Overview ........ Next.js + Postgres", tone: "accent" },
      { text: "Ch.2 Project Structure .. run.json paths", tone: "code" },
      { text: "Ch.3 Getting Started .... cp .env.example", tone: "muted" },
      { text: "Ch.4 Security Notes ..... CI & DevSecOps", tone: "ok" },
      { text: "Ch.5 Deployment ......... Env setup OK", tone: "ok" },
    ],
  },
  iso: {
    sourceLabel: "ISO-27001-COMPLIANCE.pdf",
    lines: [
      { text: "Crosswalk : NIST SP 800-218 -> Annex A", tone: "accent" },
      { text: "A.5.8 / A.8.26 / A.8.28 ... Evidence OK", tone: "ok" },
      { text: "Gap Analysis : Zero unmapped high gaps", tone: "ok" },
      { text: "Note: Audit readiness aid (non-cert)", tone: "muted" },
    ],
  },
  matrix: {
    sourceLabel: "TRACEABILITY-MATRIX.md",
    lines: [
      { text: "| REQ-SEC | NIST   | File         | Scan |", tone: "accent" },
      { text: "| 001     | PW.1.1 | login/route  | PASS |", tone: "ok" },
      { text: "| 002     | PW.5.1 | prisma query | PASS |", tone: "ok" },
      { text: "| 004     | PO.5.2 | data-classes | PASS |", tone: "ok" },
    ],
  },
  source: {
    sourceLabel: "fuse-project-v1.zip",
    lines: [
      { text: "app/  prisma/  docs/  .securesdlc/run.json", tone: "code" },
      { text: ".env.example  (0 real secrets packaged)", tone: "ok" },
      { text: "README.md + .github/workflows/security.yml", tone: "code" },
      { text: "Ready: unzip -> npm install -> npm run dev", tone: "accent" },
    ],
  },
  repo: {
    sourceLabel: "github.com/.../fuse-project",
    lines: [
      { text: "commit 01: feat(gate-1) analysis & reqs", tone: "muted" },
      { text: "commit 02: feat(gate-2) design & stride", tone: "muted" },
      { text: "commit 03: feat(gate-3) secure app + CI", tone: "code" },
      { text: "commit 04: fix(gate-4) sarif scan score 91", tone: "ok" },
    ],
  },
  badge: {
    sourceLabel: "/api/badge/[projectId]",
    lines: [
      { text: "<svg> FUSE Security | 91/100 PASS </svg>", tone: "ok" },
      { text: "Reads verified score directly from run", tone: "accent" },
      { text: "Public opt-in only (404 when private)", tone: "muted" },
    ],
  },
};

const EN_PROOFS: Record<string, ProofArtifact> = {
  "s1-brief-console": {
    sourceLabel: ".securesdlc/brief.json",
    lines: [
      { text: '{ "project": "FUSE Web Project",', tone: "code" },
      { text: '  "roles": ["Guest", "User", "Admin"],', tone: "accent" },
      { text: '  "rbacBoundary": "strict-server",', tone: "ok" },
      { text: '  "approved": true }', tone: "code" },
    ],
    simAction: {
      buttonLabel: "Test Role Scope Lock",
      resultBanner: "3 user roles locked (Guest/User/Admin) and bound to Stage 1 prompts.",
      tint: GOLD,
    },
  },
  "s1-substep-tower": {
    sourceLabel: ".securesdlc/stage1-gates.json",
    lines: [
      { text: "[1/5] Scope & Actors ......... OK", tone: "ok" },
      { text: "[2/5] Recommended Stack ...... OK", tone: "ok" },
      { text: "[3/5] Security & Privacy ..... OK", tone: "ok" },
      { text: "[4/5] PII Classification ..... OK", tone: "ok" },
      { text: "[5/5] Recommendations (>=3) .. SEALED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Sweep Sequential Gates 1..5",
      resultBanner: "All 5 sequential sub-step JSON checks validated without bypasses.",
      tint: GOLD,
    },
  },
  "s1-compliance-prism": {
    sourceLabel: ".securesdlc/crosswalk.json",
    lines: [
      { text: "NIST PO.1.2 -> ISO A.5.8  (Scope)", tone: "accent" },
      { text: "NIST PO.3.1 -> ISO A.8.26 (Tooling)", tone: "accent" },
      { text: "NIST PW.1.1 -> ISO A.8.27 (Rules)", tone: "code" },
      { text: "Status: governance baseline active", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Calibrate NIST/ISO Prism",
      resultBanner: "NIST SSDF and ISO/IEC 27001:2022 Annex A mappings locked cleanly.",
      tint: EMERALD,
    },
  },
  "s1-risk-console": {
    sourceLabel: ".securesdlc/stage1-recommendations.json",
    lines: [
      { text: '[HIGH]   Enforce argon2id + rate limit login', tone: "warn" },
      { text: '[MEDIUM] Lock PII fields out of server logs', tone: "accent" },
      { text: '[LOW]    Set strict CSP + referrer policy', tone: "ok" },
      { text: 'ActionSteps >= 3 verified (NIST PO.4.1 OK)', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Calibrate Risk Priority Matrix",
      resultBanner: "3+ verified early recommendations anchored to NIST PO.4.1 and ISO A.6.3.",
      tint: GOLD,
    },
  },
  "s1-req-rack": {
    sourceLabel: ".securesdlc/requirements.json",
    lines: [
      { text: "REQ-SEC-001 [PW.1.1] Input Validation", tone: "accent" },
      { text: "REQ-SEC-002 [PW.5.1] Parameterised SQL", tone: "ok" },
      { text: "REQ-SEC-003 [PW.5.1] Argon2id Sessions", tone: "ok" },
      { text: "REQ-SEC-004 [PO.5.2] PII Field Encryption", tone: "code" },
    ],
    simAction: {
      buttonLabel: "Verify REQ-SEC Index Links",
      resultBanner: "4 permanent REQ-SEC IDs linked directly into Stage 5 traceability.",
      tint: EMERALD,
    },
  },
  "s1-pii-vault": {
    sourceLabel: ".securesdlc/data-classes.json",
    lines: [
      { text: "PUBLIC    : catalog, routes, docs", tone: "muted" },
      { text: "SENSITIVE : orderTotal, auditEvents", tone: "accent" },
      { text: "PII Vault : user.email, phone, hash", tone: "warn" },
      { text: "Policy    : masked logs + TLS required", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Seal PII Retention Vault",
      resultBanner: "Personal fields sealed away from unencrypted logs and public responses.",
      tint: EMERALD,
    },
  },
  "s1-stack-console": {
    sourceLabel: ".securesdlc/stack.json",
    lines: [
      { text: "framework : Next.js App Router", tone: "code" },
      { text: "database  : PostgreSQL 16 + Prisma ORM", tone: "code" },
      { text: "hosting   : Vercel Serverless Edge", tone: "muted" },
      { text: "sandbox   : live container verified", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Test Stack Runtime Compatibility",
      resultBanner: "Next.js + PostgreSQL + Prisma stack verified for live container sandbox.",
      tint: SKY,
    },
  },
  "s1-spec-ledger": {
    sourceLabel: ".securesdlc/analysis.json",
    lines: [
      { text: '{ "stage": 1, "ledgerSealed": true,', tone: "accent" },
      { text: '  "retentionDays": 365, "piiMasked": true,', tone: "ok" },
      { text: '  "requirements": ["REQ-SEC-001..004"],', tone: "code" },
      { text: '  "checksum": "sha256:9a4f..c21e" }', tone: "muted" },
    ],
    simAction: {
      buttonLabel: "Seal analysis.json Ledger",
      resultBanner: "Specification ledger and PII retention policy sealed for Stage 2.",
      tint: EMERALD,
    },
  },
  "s2-ui-plan": {
    sourceLabel: ".securesdlc/ui-plan.json",
    lines: [
      { text: "Guest : / , /login , /register", tone: "muted" },
      { text: "User  : /dashboard , /projects", tone: "code" },
      { text: "Admin : /settings , /audit", tone: "accent" },
      { text: "Guard : unauthenticated -> 307 /login", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Audit Role Route Boundaries",
      resultBanner: "All 5 routes verified against explicit Guest, User, Admin role gates.",
      tint: GOLD,
    },
  },
  "s2-design-monitor": {
    sourceLabel: "studio/preview/dashboard.html",
    lines: [
      { text: '<main data-role="Admin" data-ok="true">', tone: "code" },
      { text: "  <Header brand='FUSE' theme='obsidian-emerald' />", tone: "code" },
      { text: "  <GateRail stage='02' approved='true' />", tone: "accent" },
      { text: "</main> <!-- Approved Design Tokens -->", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Inspect Approved Hi-Fi DOM",
      resultBanner: "Real HTML layout approved as the single visual source for Stage 3.",
      tint: GOLD,
    },
  },
  "s2-diagram-table": {
    sourceLabel: "docs/architecture-erd.mmd",
    lines: [
      { text: "User ||--o{ Project : owns (fk userId)", tone: "code" },
      { text: "Project ||--|{ StageRun : records", tone: "code" },
      { text: "AuthFlow: Browser -> /api/login -> Cookie", tone: "accent" },
      { text: "ERD cardinality verified before SQL", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulate ERD Sequence Flow",
      resultBanner: "Database keys and login sequence traced cleanly from client to storage.",
      tint: SKY,
    },
  },
  "s2-token-foundry": {
    sourceLabel: "src/styles/tokens.css",
    lines: [
      { text: "--brand-obsidian: #091122; --brand-emerald: #6AA8FF;", tone: "code" },
      { text: "--surface-alabaster: #F7F8FA; --contrast-aa: 7.4;", tone: "accent" },
      { text: "Viewports verified: Desktop | Tablet | Mobile", tone: "ok" },
      { text: "WCAG AA Contrast Gate: 100% PASS", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Calibrate Tokens & WCAG Rig",
      resultBanner: "Responsive breakpoints and 7.4:1 contrast ratios verified across surfaces.",
      tint: GOLD,
    },
  },
  "s2-arch-nodes": {
    sourceLabel: "src/app/api/**/route.ts",
    lines: [
      { text: "Tier 1 [Browser] ---> HTTPS / TLS 1.3", tone: "muted" },
      { text: "Tier 2 [Next.js] ---> Session + Zod", tone: "accent" },
      { text: "Tier 3 [Postgres] <-- Prisma ORM ($1)", tone: "ok" },
      { text: "Direct DB access from client: BLOCKED", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Send 3-Tier Encrypted Packet",
      resultBanner: "Request cleared server handlers before reading or writing PostgreSQL.",
      tint: SKY,
    },
  },
  "s2-trust-gate": {
    sourceLabel: "docs/trust-boundary.json",
    lines: [
      { text: "Zone A (Untrusted) : Client Body / Query", tone: "warn" },
      { text: "=== SERVER TRUST GATE (Zod + Auth) ===", tone: "accent" },
      { text: "Zone B (Trusted)   : Role + Server Price", tone: "ok" },
      { text: "Tampered payload quarantined before DB", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Fire Test Probe at Trust Gate",
      resultBanner: "Tampered privilege payload blocked deterministically at server gate.",
      tint: EMERALD,
    },
  },
  "s2-stride-board": {
    sourceLabel: ".securesdlc/stride-matrix.json",
    lines: [
      { text: "[S] Spoofing    -> HttpOnly + Rate Limit", tone: "ok" },
      { text: "[T] Tampering   -> Server Re-calculation", tone: "ok" },
      { text: "[I] Disclosure  -> Masked Error Responses", tone: "ok" },
      { text: "[E] Elevation   -> Middleware RBAC Check", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Run STRIDE Countermeasure Test",
      resultBanner: "All 4 threat classes neutralized by verified server-side design rules.",
      tint: EMERALD,
    },
  },
  "s2-auth-relay": {
    sourceLabel: "src/middleware.ts",
    lines: [
      { text: 'const session = await verifyCookie(req);', tone: "code" },
      { text: 'if (!session) return redirect("/login");', tone: "warn" },
      { text: 'if (route.admin && session.role !== "Admin")', tone: "code" },
      { text: '  return NextResponse.json({}, { status: 403 });', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulate RBAC Auth Relay",
      resultBanner: "HttpOnly session policy and Admin guard enforced cleanly (200/403).",
      tint: SKY,
    },
  },
  "s3-code-editor": {
    sourceLabel: "src/app/api/login/route.ts",
    lines: [
      { text: 'import { verify } from "argon2";', tone: "code" },
      { text: "const user = await db.user.findUnique({ where });", tone: "code" },
      { text: "const valid = await verify(user.hash, pass);", tone: "accent" },
      { text: "// HttpOnly; SameSite=Lax; Secure cookie", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Check Secure Coding Patterns",
      resultBanner: "Argon2id verification and safe HttpOnly session cookies confirmed.",
      tint: GOLD,
    },
  },
  "s3-sandbox-preview": {
    sourceLabel: ".securesdlc/sandbox-runner.log",
    lines: [
      { text: "$ runner start --manifest .securesdlc/run.json", tone: "muted" },
      { text: "prisma db push ........... 340ms [OK]", tone: "ok" },
      { text: "POST /api/login .......... 200 OK", tone: "ok" },
      { text: "Sandbox runtime live at :3000", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Boot Sandbox Preview Pulse",
      resultBanner: "Generated project built cleanly and responded on live sandbox routes.",
      tint: SKY,
    },
  },
  "s3-secrets-csrf": {
    sourceLabel: ".env.example & lib/csrf.ts",
    lines: [
      { text: "DATABASE_URL=postgresql://user@host/db", tone: "muted" },
      { text: "SESSION_SECRET=__REPLACE_WITH_ENV__", tone: "accent" },
      { text: "checkOrigin(req.headers.get('origin'))", tone: "code" },
      { text: "Hardcoded secrets in client bundle: 0", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Verify Env & CSRF Isolation",
      resultBanner: "Zero hardcoded secrets; Origin and CSRF route protection verified.",
      tint: EMERALD,
    },
  },
  "s3-auth-forge": {
    sourceLabel: "src/lib/auth.ts & session.ts",
    lines: [
      { text: 'hash = await argon2.hash(pw, { type: argon2id });', tone: "code" },
      { text: 'cookie.set("sid", token, { httpOnly: true,', tone: "accent" },
      { text: '  sameSite: "lax", secure: isProd });', tone: "ok" },
      { text: 'Session forge verified (PS.1.1 / A.8.28)', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Verify Argon2id & Cookie Forge",
      resultBanner: "Salted argon2id hashes and HttpOnly SameSite cookies active on auth routes.",
      tint: EMERALD,
    },
  },
  "s3-run-cassette": {
    sourceLabel: ".securesdlc/run.json",
    lines: [
      { text: '{ "schema": 1, "stack": "nextjs-prisma",', tone: "code" },
      { text: '  "start": "npm run dev", "port": 3000,', tone: "code" },
      { text: '  "workflow": ".github/workflows/security.yml",', tone: "accent" },
      { text: '  "sealedArtifacts": 6 }', tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Seal run.json Cassette",
      resultBanner: "Reproducible manifest and CI security workflow locked for Stage 4.",
      tint: GOLD,
    },
  },
  "s3-param-gate": {
    sourceLabel: "Prisma Prepared Parameter Gate",
    lines: [
      { text: "Inbound attack: \"' OR 1=1 --\" [QUARANTINED]", tone: "warn" },
      { text: "prisma.$queryRaw`WHERE email = ${input}`", tone: "code" },
      { text: "Bound param $1 treated strictly as string", tone: "ok" },
      { text: "SQL Injection vector neutralized (PW.5.1)", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Simulate SQL Injection Attack",
      resultBanner: "Hostile \"' OR 1=1 --\" fragment shattered at the parameterised gate.",
      tint: EMERALD,
    },
  },
  "s3-protected-db": {
    sourceLabel: "Postgres Session & Record Guard",
    lines: [
      { text: "SELECT id, role FROM users WHERE id = $1", tone: "code" },
      { text: "Unauthenticated req -> HTTP 401 Minimal JSON", tone: "accent" },
      { text: "Password hashes stored via argon2id only", tone: "ok" },
      { text: "DB readiness verified for Stage 4 scan", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Test Authenticated Query Guard",
      resultBanner: "Only valid typed sessions reach PostgreSQL; unauthenticated gets 401.",
      tint: SKY,
    },
  },
  "s3-headers-shield": {
    sourceLabel: "next.config.ts & middleware.ts",
    lines: [
      { text: "Content-Security-Policy: default-src 'self'", tone: "code" },
      { text: "Strict-Transport-Security: max-age=31536000", tone: "accent" },
      { text: "Set-Cookie: sid=...; HttpOnly; SameSite=Lax", tone: "ok" },
      { text: "X-Content-Type-Options: nosniff   [VERIFIED]", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Probe Security Header Guard",
      resultBanner: "Defense-in-depth CSP, HSTS, and HttpOnly cookies verified on responses.",
      tint: EMERALD,
    },
  },
  "s4-scanner-gantry": {
    sourceLabel: "Security Scanner Fleet (Deterministic)",
    lines: [
      { text: "semgrep ...... 34 rules scanned   [OK]", tone: "ok" },
      { text: "trivy ........ container + deps   [OK]", tone: "ok" },
      { text: "npm-audit .... lockfile CVE audit [OK]", tone: "ok" },
      { text: "pip-audit .... skipped (no requirements.txt)", tone: "muted" },
    ],
    simAction: {
      buttonLabel: "Trigger Deterministic Fleet Sweep",
      resultBanner: "Semgrep, Trivy, and npm-audit completed clean deterministic scanning.",
      tint: GOLD,
    },
  },
  "s4-findings-board": {
    sourceLabel: ".securesdlc/findings.sarif",
    lines: [
      { text: "[HIGH]   SQL injection -> route.ts:18  FIXED", tone: "ok" },
      { text: "[MEDIUM] lodash proto  -> lockfile     FIXED", tone: "ok" },
      { text: "[MEDIUM] Cookie Secure -> session.ts   OPEN", tone: "warn" },
      { text: "Critical: 0 | High: 0 (Gate Passed!)", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Highlight Fixed SARIF Lines",
      resultBanner: "Findings mapped directly to source file paths and remediation patches.",
      tint: GOLD,
    },
  },
  "s4-sbom-scanner": {
    sourceLabel: ".securesdlc/sbom-trivy.json",
    lines: [
      { text: "manifest : package-lock.json (312 pkgs)", tone: "code" },
      { text: "trivy-fs : 0 Critical | 0 High CVEs", tone: "ok" },
      { text: "npm-audit: lodash updated -> 4.17.21 OK", tone: "ok" },
      { text: "Supply-chain attestation: VERIFIED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Audit SBOM Dependency Graph",
      resultBanner: "Lockfile dependency graph scanned clean of Critical and High CVEs.",
      tint: SKY,
    },
  },
  "s4-owasp-inspector": {
    sourceLabel: ".securesdlc/owasp-top10.json",
    lines: [
      { text: 'A01 Broken Access Control .... MITIGATED', tone: "ok" },
      { text: 'A03 Injection & XSS .......... $1 BOUND', tone: "ok" },
      { text: 'A05 Security Misconfig ....... 2 MEDIUM OPEN', tone: "warn" },
      { text: 'A07 Identification & Auth .... ARGON2ID OK', tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Sweep OWASP Top 10 Checks",
      resultBanner: "OWASP Top 10 audit traced route defenses and exact patch targets.",
      tint: GOLD,
    },
  },
  "s4-score-dial": {
    sourceLabel: "src/lib/scanner/score.ts",
    lines: [
      { text: "Before Fixes : 76 / 100 (1 High Open)", tone: "warn" },
      { text: "After Patch  : 91 / 100 (+15 pts gained)", tone: "ok" },
      { text: "Critical: 0  High: 0  Medium: 2  Low: 1", tone: "code" },
      { text: "Badge API /api/badge synced -> 91", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Simulate Score Rise 76 -> 91",
      resultBanner: "Objective tool-derived security score verified rising from 76 to 91.",
      tint: EMERALD,
    },
  },
  "s4-formula-tray": {
    sourceLabel: "Penalty Formula Ledger",
    lines: [
      { text: "Score = 100 - (20*C + 10*H + 4*M + 1*L)", tone: "accent" },
      { text: "Fixed: -10(H) -4(M) -1(L) restored (+15)", tone: "ok" },
      { text: "Remaining: 0*20 + 0*10 + 2*4 + 1*1 = 9", tone: "code" },
      { text: "Final Calculated Score = 100 - 9 = 91", tone: "ok" },
    ],
    simAction: {
      buttonLabel: "Recalculate Penalty Tokens",
      resultBanner: "Deterministic formula 100 - (20C+10H+4M+1L) confirmed at 91.",
      tint: EMERALD,
    },
  },
  "s4-patch-forge": {
    sourceLabel: ".securesdlc/fixed-artifacts.json",
    lines: [
      { text: "patched: api/login/route.ts [diff verified]", tone: "ok" },
      { text: "patched: package-lock.json  [CVE closed]", tone: "ok" },
      { text: "re-scan status : PASS (CRIT=0, HIGH=0)", tone: "ok" },
      { text: "Stage 5 Handover Gate UNLOCKED", tone: "accent" },
    ],
    simAction: {
      buttonLabel: "Run Patch Re-Scan Verification",
      resultBanner: "Deterministic re-scan proved zero remaining Critical or High issues.",
      tint: EMERALD,
    },
  },
  "s4-gate-seal": {
    sourceLabel: ".securesdlc/gate4-seal.json",
    lines: [
      { text: '{ "gate": 4, "securityScore": 91,', tone: "accent" },
      { text: '  "openCritical": 0, "openHigh": 0,', tone: "ok" },
      { text: '  "stage5Unlocked": true,', tone: "ok" },
      { text: '  "readyFor": ["Manual", "ISO", "ZIP"] }', tone: "code" },
    ],
    simAction: {
      buttonLabel: "Lock Stage 04 Release Seal",
      resultBanner: "Gate 04 sealed at verified score 91; Stage 5 Handover unlocked.",
      tint: EMERALD,
    },
  },
  manual: {
    sourceLabel: "MANUAL-BOOK.pdf (5 Chapters)",
    lines: [
      { text: "Ch.1 Overview ........ Next.js + Postgres", tone: "accent" },
      { text: "Ch.2 Project Structure .. run.json paths", tone: "code" },
      { text: "Ch.3 Getting Started .... cp .env.example", tone: "muted" },
      { text: "Ch.4 Security Notes ..... CI & DevSecOps", tone: "ok" },
      { text: "Ch.5 Deployment ......... Env setup OK", tone: "ok" },
    ],
  },
  iso: {
    sourceLabel: "ISO-27001-COMPLIANCE.pdf",
    lines: [
      { text: "Crosswalk : NIST SP 800-218 -> Annex A", tone: "accent" },
      { text: "A.5.8 / A.8.26 / A.8.28 ... Evidence OK", tone: "ok" },
      { text: "Gap Analysis : Zero unmapped high gaps", tone: "ok" },
      { text: "Note: Audit readiness aid (non-cert)", tone: "muted" },
    ],
  },
  matrix: {
    sourceLabel: "TRACEABILITY-MATRIX.md",
    lines: [
      { text: "| REQ-SEC | NIST   | File         | Scan |", tone: "accent" },
      { text: "| 001     | PW.1.1 | login/route  | PASS |", tone: "ok" },
      { text: "| 002     | PW.5.1 | prisma query | PASS |", tone: "ok" },
      { text: "| 004     | PO.5.2 | data-classes | PASS |", tone: "ok" },
    ],
  },
  source: {
    sourceLabel: "fuse-project-v1.zip",
    lines: [
      { text: "app/  prisma/  docs/  .securesdlc/run.json", tone: "code" },
      { text: ".env.example  (0 real secrets packaged)", tone: "ok" },
      { text: "README.md + .github/workflows/security.yml", tone: "code" },
      { text: "Ready: unzip -> npm install -> npm run dev", tone: "accent" },
    ],
  },
  repo: {
    sourceLabel: "github.com/.../fuse-project",
    lines: [
      { text: "commit 01: feat(gate-1) analysis & reqs", tone: "muted" },
      { text: "commit 02: feat(gate-2) design & stride", tone: "muted" },
      { text: "commit 03: feat(gate-3) secure app + CI", tone: "code" },
      { text: "commit 04: fix(gate-4) sarif scan score 91", tone: "ok" },
    ],
  },
  badge: {
    sourceLabel: "/api/badge/[projectId]",
    lines: [
      { text: "<svg> FUSE Security | 91/100 PASS </svg>", tone: "ok" },
      { text: "Reads verified score directly from run", tone: "accent" },
      { text: "Public opt-in only (404 when private)", tone: "muted" },
    ],
  },
};

export function proofOf(lang: Lang, id: string): ProofArtifact | null {
  const table = lang === "en" ? EN_PROOFS : ID_PROOFS;
  return table[id] ?? null;
}
