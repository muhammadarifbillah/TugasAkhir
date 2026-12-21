"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, m } from "motion/react";
import { Check, FileCode2, RotateCcw, ShieldCheck, Terminal } from "lucide-react";
import { SAMPLE_FINDINGS, SCAN_WEIGHTS, scoreOf, type Severity } from "./lorong/facts";

interface PatchDiff {
  before: string;
  after: string;
  control: string;
}

const PATCH_DIFFS: Record<string, PatchDiff> = {
  "SQL injection": {
    control: "NIST PW.5.1 / ISO A.8.28",
    before: 'await db.$queryRawUnsafe(`SELECT * FROM users WHERE email = "${email}"`);',
    after: "await db.user.findUnique({ where: { email: parsed.email } });",
  },
  "lodash prototype pollution": {
    control: "NIST PW.4.1 / ISO A.8.30",
    before: '"lodash": "4.17.20"',
    after: '"lodash": "4.17.21"',
  },
  "Cookie without Secure": {
    control: "NIST PW.1.2 / ISO A.8.24",
    before: "cookies().set(SESSION_KEY, token, { httpOnly: true, path: '/' });",
    after: "cookies().set(SESSION_KEY, token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });",
  },
  "cross-spawn ReDoS": {
    control: "NIST PW.4.1 / ISO A.8.30",
    before: '"cross-spawn": "7.0.3"',
    after: '"cross-spawn": "7.0.6"',
  },
  "Session data in console.log": {
    control: "NIST PW.8.1 / ISO A.8.15",
    before: "console.log('auth-session', user.email, session.token);",
    after: "auditLog.info({ event: 'auth.session.issued', userId: user.id });",
  },
  "Dockerfile runs as root": {
    control: "NIST PO.3.1 / ISO A.8.9",
    before: 'FROM node:22-alpine\nCMD ["node", "server.js"]',
    after: 'FROM node:22-alpine\nUSER node\nCMD ["node", "server.js"]',
  },
};

const SEV_STYLE: Record<
  Severity,
  { badge: string; dot: string; labelId: string; labelEn: string; shortId: string; shortEn: string }
> = {
  critical: {
    badge: "border-danger/40 bg-danger/10 text-danger",
    dot: "bg-danger",
    labelId: "Kritis",
    labelEn: "Critical",
    shortId: "Kritis",
    shortEn: "Crit",
  },
  high: {
    badge: "border-warning/40 bg-warning/10 text-warning",
    dot: "bg-warning",
    labelId: "Tinggi",
    labelEn: "High",
    shortId: "Tinggi",
    shortEn: "High",
  },
  medium: {
    badge: "border-border/50 bg-muted text-foreground",
    dot: "bg-warning/75",
    labelId: "Sedang",
    labelEn: "Medium",
    shortId: "Sedang",
    shortEn: "Med",
  },
  low: {
    badge: "border-border/40 bg-background text-muted-foreground",
    dot: "bg-muted-foreground",
    labelId: "Rendah",
    labelEn: "Low",
    shortId: "Rendah",
    shortEn: "Low",
  },
};

const SEVERITY_ORDER: readonly Severity[] = ["critical", "high", "medium", "low"];
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 60;

export interface LiveSecuritySandboxProps {
  lang: string;
  scannerSlot: ReactNode;
}

/**
 * Interactive SARIF security gate workbench paired with FUSE's live 3D scanner rig.
 */
export function LiveSecuritySandbox({ lang, scannerSlot }: LiveSecuritySandboxProps) {
  const isEn = lang === "en";
  const [mode, setMode] = useState<"sandbox" | "scanner">("sandbox");
  // The 3D pipeline mounts on first open and then stays, so switching back to it is instant.
  const [scannerOpened, setScannerOpened] = useState(false);
  const [patched, setPatched] = useState<Record<string, boolean>>({});
  const [selectedIdx, setSelectedIdx] = useState(0);

  const openFindings = SAMPLE_FINDINGS.filter((f) => !patched[f.title]);
  const liveScore = scoreOf(openFindings);
  const patchedCount = SAMPLE_FINDINGS.length - openFindings.length;
  const activeFinding = SAMPLE_FINDINGS[selectedIdx] ?? SAMPLE_FINDINGS[0];
  const activeDiff = PATCH_DIFFS[activeFinding.title] ?? {
    control: "NIST PW.7.1 / ISO A.8.28",
    before: `// ${activeFinding.file}`,
    after: `// Remediated: ${activeFinding.title}`,
  };
  const activePatched = Boolean(patched[activeFinding.title]);

  const severityStats = SEVERITY_ORDER.map((sev) => {
    const count = openFindings.filter((f) => f.severity === sev).length;
    const penalty = count * SCAN_WEIGHTS[sev];
    return { sev, count, penalty };
  });

  const togglePatch = (title: string) => {
    setPatched((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const applyAll = () => {
    const next: Record<string, boolean> = {};
    for (const f of SAMPLE_FINDINGS) next[f.title] = true;
    setPatched(next);
  };

  const resetAll = () => {
    setPatched({});
  };

  const t = isEn
    ? {
        tabSandbox: "SARIF Workbench",
        tabScanner: "3D Pipeline",
        tablist: "Security inspection mode",
        scoreTitle: "Security gate score",
        openUnit: "open",
        fixedUnit: "patched",
        applyAll: "Patch all",
        reset: "Reset",
        applyPatch: "Apply patch",
        revertPatch: "Revert",
        diffBefore: "Click Apply patch to verify the code remediation diff",
        diffAfter: "Verified FUSE remediation applied",
        gatePass: "Passes: no high/critical open",
        gateHold: "Held: high/critical findings open",
        formula: "Formula: 100 - severity penalties",
      }
    : {
        tabSandbox: "Workbench SARIF",
        tabScanner: "Pipeline 3D",
        tablist: "Mode inspeksi keamanan",
        scoreTitle: "Skor gerbang keamanan",
        openUnit: "terbuka",
        fixedUnit: "ditambal",
        applyAll: "Tambal semua",
        reset: "Reset",
        applyPatch: "Terapkan patch",
        revertPatch: "Batalkan",
        diffBefore: "Klik Terapkan patch untuk memverifikasi perubahan kode",
        diffAfter: "Perbaikan FUSE terverifikasi",
        gatePass: "Lolos: tak ada temuan tinggi/kritis",
        gateHold: "Tertahan: temuan tinggi/kritis terbuka",
        formula: "Rumus: 100 - penalti keparahan",
      };

  // Same rule as the server (stages.ts openSevereFindings): stage 4 completes only with no high/critical finding open.
  const passesGate = !openFindings.some((f) => f.severity === "high" || f.severity === "critical");
  const strokeDashoffset = GAUGE_CIRCUMFERENCE * (1 - liveScore / 100);

  return (
    <MotionConfig reducedMotion="user">
      <div className="audit-frame flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-[var(--fuse-shadow-soft)]">
        {/* Top Utility Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/30 bg-background px-4 py-3 text-foreground">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileCode2 className="size-3.5 shrink-0 text-fuse-action" aria-hidden="true" />
            <span className="truncate font-mono text-xs font-medium text-foreground">
              sarif-gate-v1.json
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                passesGate
                  ? "border border-success/40 bg-success/10 text-success"
                  : "border border-danger/40 bg-danger/10 text-danger"
              }`}
            >
              {passesGate ? t.gatePass : t.gateHold}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label={t.tablist}
              className="inline-flex rounded-lg border border-border/30 bg-card p-0.5"
            >
              {(
                [
                  { id: "sandbox", label: t.tabSandbox, Icon: Terminal },
                  { id: "scanner", label: t.tabScanner, Icon: ShieldCheck },
                ] as const
              ).map(({ id, label, Icon }) => {
                const selected = mode === id;
                return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setMode(id);
                        if (id === "scanner") setScannerOpened(true);
                      }}
                    className={`relative z-0 inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      selected ? "text-fuse-btn-fg" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {selected && (
                      <m.span
                        layoutId="sandbox-mode-pill"
                        transition={{ type: "spring", bounce: 0.16, duration: 0.34 }}
                        className="absolute inset-0 -z-10 rounded-md bg-fuse-btn-bg"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="size-3 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {mode === "sandbox" && patchedCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border/30 bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-fuse-action hover:text-fuse-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span>{t.reset}</span>
              </button>
            )}

            {mode === "sandbox" && openFindings.length > 0 && (
              <button
                type="button"
                onClick={applyAll}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-fuse-action px-4 text-xs font-semibold text-fuse-action-fg transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                <span>{t.applyAll}</span>
              </button>
            )}
          </div>
        </div>

        {/* Workbench SARIF Tab */}
        <div role="tabpanel" hidden={mode !== "sandbox"} className={mode === "sandbox" ? "grid flex-1 lg:grid-cols-12" : ""}>
          {/* Left Hero Security Gauge Monolith */}
          <div className="audit-blueprint syn-band-dark flex flex-col justify-between gap-6 border-b border-border/40 p-6 text-foreground lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="flex flex-col items-center text-center">
              <div className="relative mx-auto flex size-40 items-center justify-center">
                <svg viewBox="0 0 160 160" className="size-40 -rotate-90" aria-hidden="true">
                  <circle
                    cx="80"
                    cy="80"
                    r="72"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeDasharray="3 5"
                    className="text-primary/45"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="48"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    className="text-fuse-steel/35"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="60"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-fuse-harbor"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="60"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={GAUGE_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
                    className={`transition-[stroke-dashoffset] duration-300 ${
                      passesGate ? "text-success" : "text-danger"
                    }`}
                  />
                </svg>
                <div className="absolute flex items-baseline gap-0.5">
                  <span
                    data-testid="sandbox-live-score"
                    className="text-4xl font-semibold tabular-nums tracking-[-0.03em] text-foreground"
                  >
                    {liveScore}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">/100</span>
                </div>
              </div>

              <p className="mt-4 text-sm font-medium text-foreground">{t.scoreTitle}</p>
              <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                {patchedCount}/{SAMPLE_FINDINGS.length} {t.fixedUnit}, {openFindings.length} {t.openUnit}
              </p>
              <span
                className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
                  passesGate
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-danger/40 bg-danger/10 text-danger"
                }`}
              >
                {passesGate ? t.gatePass : t.gateHold}
              </span>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">{t.formula}</p>
              <div className="grid grid-cols-2 gap-2.5">
              {severityStats.map(({ sev, count, penalty }) => {
                const meta = SEV_STYLE[sev];
                return (
                  <div
                    key={sev}
                    className="flex items-center justify-between gap-2 rounded-xl border border-fuse-steel/40 bg-card/90 px-3 py-2.5 text-xs"
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                      <span
                        className={`size-1.5 shrink-0 rounded-full ${
                          count > 0 ? meta.dot : "bg-muted-foreground/35"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{isEn ? meta.shortEn : meta.shortId}</span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                      {count > 0 ? `-${penalty}` : "0"}
                    </span>
                  </div>
                );
              })}
              </div>
            </div>
          </div>

          {/* Right Findings & Code Diff Proof Panel */}
          <div className="flex flex-col bg-card lg:col-span-8">

          {/* Interactive SARIF Findings List */}
          <ul className="divide-y divide-border/20">
            {SAMPLE_FINDINGS.map((f, i) => {
              const isSelected = selectedIdx === i;
              const isPatched = Boolean(patched[f.title]);
              const sev = SEV_STYLE[f.severity];
              return (
                <li
                  key={f.title}
                  className={`border-l-2 transition-colors ${
                    isSelected
                      ? "border-fuse-action bg-muted"
                      : "border-transparent hover:bg-muted/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <button
                      type="button"
                      onClick={() => setSelectedIdx(i)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span
                        className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${sev.badge}`}
                      >
                        {isEn ? sev.labelEn : sev.labelId}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-medium ${
                            isPatched ? "text-muted-foreground line-through" : "text-foreground"
                          }`}
                        >
                          {f.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                          <span className="truncate font-mono text-xs">{f.file}</span>
                          <span>
                            ({f.tool}, -{SCAN_WEIGHTS[f.severity]})
                          </span>
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIdx(i);
                        togglePatch(f.title);
                      }}
                      aria-pressed={isPatched}
                      className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        isPatched
                          ? "border-success/50 bg-success/15 text-success"
                          : "border-border/40 bg-card text-foreground hover:border-fuse-action hover:text-fuse-action"
                      }`}
                    >
                      {isPatched && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                      <span>{isPatched ? t.revertPatch : t.applyPatch}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Code Diff Inspection Tray */}
          <div className="syn-band-dark mt-auto border-t border-border/30 bg-fuse-ink p-5 text-foreground">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={`${activeFinding.title}-${activePatched ? "patched" : "open"}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <span className="font-mono text-xs font-medium text-primary">
                    {activeFinding.file}
                  </span>
                  <span className="rounded border border-border/35 bg-card px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {activeDiff.control}
                  </span>
                </div>
                <div className="space-y-2 font-mono text-xs leading-relaxed">
                  <div
                    className={`rounded-lg border px-3.5 py-2 [overflow-wrap:anywhere] ${
                      activePatched
                        ? "border-border/30 bg-muted/50 text-muted-foreground line-through"
                        : "border-danger/35 bg-danger/10 text-foreground"
                    }`}
                  >
                    <span className={`mr-2 select-none ${activePatched ? "text-muted-foreground" : "text-danger"}`}>-</span>
                    <span>{activeDiff.before}</span>
                  </div>
                  <div
                    className={`rounded-lg border px-3.5 py-2 [overflow-wrap:anywhere] ${
                      activePatched
                        ? "border-success/50 bg-success/10 font-medium text-foreground"
                        : "border-fuse-action/35 bg-fuse-action/10 text-muted-foreground"
                    }`}
                  >
                    <span className={`mr-2 select-none ${activePatched ? "text-success" : "text-fuse-action"}`}>+</span>
                    <span>{activeDiff.after}</span>
                  </div>
                </div>
                <p className="mt-2.5 text-xs text-muted-foreground">
                  {activePatched ? t.diffAfter : t.diffBefore}
                </p>
              </m.div>
            </AnimatePresence>
          </div>
          </div>
        </div>

        {/* 3D Pipeline Rig Tab */}
        <div role="tabpanel" hidden={mode !== "scanner"} className={mode === "scanner" ? "flex-1 p-3" : ""}>
          {scannerOpened && scannerSlot}
        </div>
      </div>
    </MotionConfig>
  );
}
