"use client";

import { useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { AI_PROVIDERS, LANDING_FACTS, SCORE_WEIGHTS } from "@/lib/landing-facts";
import { SCAN_TOOLS, SKIPPED_TOOL } from "./lorong/facts";

type ProviderCategory = "all" | "byok" | "router" | "local";

const PROVIDER_META = {
  OpenAI: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Anthropic: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Gemini: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  DeepSeek: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  OpenRouter: { cat: "router" as const, id: "Router", en: "Router" },
  Ollama: { cat: "local" as const, id: "Lokal", en: "Local" },
  OmniRoute: { cat: "router" as const, id: "Router", en: "Router" },
  Groq: { cat: "byok" as const, id: "Fast BYOK", en: "Fast BYOK" },
  Mistral: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  xAI: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Together: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Cerebras: { cat: "byok" as const, id: "Fast BYOK", en: "Fast BYOK" },
  Fireworks: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Perplexity: { cat: "router" as const, id: "Router", en: "Router" },
  DeepInfra: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  "Hugging Face": { cat: "router" as const, id: "Router", en: "Router" },
  Moonshot: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Novita: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Hyperbolic: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  "LM Studio": { cat: "local" as const, id: "Lokal", en: "Local" },
  NVIDIA: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  "Z.ai": { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  SambaNova: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Nebius: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
  Cohere: { cat: "byok" as const, id: "API / BYOK", en: "API / BYOK" },
} as const satisfies Record<
  (typeof AI_PROVIDERS)[number],
  { cat: Exclude<ProviderCategory, "all">; id: string; en: string }
>;

const SCANNER_META = {
  semgrep: {
    kind: "SAST",
    id: "Analisis pola kode TypeScript, JS, Python, dan aturan OWASP.",
    en: "Source pattern analysis for TypeScript, JS, Python, and OWASP.",
  },
  trivy: {
    kind: "SCA + IaC",
    id: "Pemindaian dependensi paket, Dockerfile, dan konfigurasi infra.",
    en: "Package dependency, Dockerfile, and infrastructure checks.",
  },
  "npm-audit": {
    kind: "Node.js",
    id: "Verifikasi saran kerentanan pada package-lock.json Node.js.",
    en: "Registry advisory check on Node.js package-lock.json.",
  },
  "pip-audit": {
    kind: "Python",
    id: "Audit paket Python; otomatis dilewati bila proyek Node.js.",
    en: "Python package check; auto-skipped on Node.js workspaces.",
  },
} as const satisfies Record<(typeof SCAN_TOOLS)[number], { kind: string; id: string; en: string }>;

/**
 * Calm executive enterprise capabilities deck uniting the switchable AI providers,
 * 4 deterministic workspace scanners, and an interactive gate-threshold score simulator.
 */
export function ArchitectureStrip({
  lang = "id",
  tone = "auto",
}: {
  lang?: string;
  tone?: "auto" | "theater";
}) {
  const isEn = lang === "en";
  const isTheater = tone === "theater";

  const [cat, setCat] = useState<ProviderCategory>("all");
  const [counts, setCounts] = useState({ critical: 0, high: 0, medium: 0, low: 0 });

  const adjust = (key: keyof typeof counts, delta: number) => {
    setCounts((prev) => ({ ...prev, [key]: Math.max(0, Math.min(9, prev[key] + delta)) }));
  };

  const resetScore = () => setCounts({ critical: 0, high: 0, medium: 0, low: 0 });

  const penalty =
    counts.critical * SCORE_WEIGHTS.critical +
    counts.high * SCORE_WEIGHTS.high +
    counts.medium * SCORE_WEIGHTS.medium +
    counts.low * SCORE_WEIGHTS.low;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const passes = score >= 85;
  const totalSimulated = counts.critical + counts.high + counts.medium + counts.low;

  const visibleProviders =
    cat === "all" ? AI_PROVIDERS : AI_PROVIDERS.filter((p) => PROVIDER_META[p].cat === cat);

  const t = isEn
    ? {
        providersTitle: `${LANDING_FACTS.providers} AI Providers`,
        providersSub: "Route each SDLC stage to your own cloud API key, router, or local Ollama endpoint without vendor lock-in.",
        filters: [
          { id: "all" as const, label: `All (${AI_PROVIDERS.length})` },
          { id: "byok" as const, label: "Cloud BYOK" },
          { id: "router" as const, label: "Router" },
          { id: "local" as const, label: "Local" },
        ],
        scannersTitle: `${SCAN_TOOLS.length} Deterministic Scanners`,
        scannersSub: `Executed inside the workspace (${SKIPPED_TOOL} skips automatically when Python manifests are absent).`,
        activeTag: "Active",
        skippedTag: "Conditional",
        calcTitle: "Gate threshold simulator",
        calcSub: "Test how scanner findings reduce your readiness score against the >= 85 passing threshold.",
        passBadge: "Pass >= 85",
        holdBadge: "Blocked < 85",
        reset: "Reset",
        weights: [
          { key: "critical" as const, label: "Critical", weight: SCORE_WEIGHTS.critical },
          { key: "high" as const, label: "High", weight: SCORE_WEIGHTS.high },
          { key: "medium" as const, label: "Medium", weight: SCORE_WEIGHTS.medium },
          { key: "low" as const, label: "Low", weight: SCORE_WEIGHTS.low },
        ],
      }
    : {
        providersTitle: `${LANDING_FACTS.providers} Penyedia AI`,
        providersSub: "Ganti model per tahap dengan API key Anda sendiri, router, atau Ollama lokal tanpa terkunci ke satu vendor.",
        filters: [
          { id: "all" as const, label: `Semua (${AI_PROVIDERS.length})` },
          { id: "byok" as const, label: "Cloud BYOK" },
          { id: "router" as const, label: "Router" },
          { id: "local" as const, label: "Lokal" },
        ],
        scannersTitle: `${SCAN_TOOLS.length} Pemindai Deterministik`,
        scannersSub: `Dijalankan di workspace (${SKIPPED_TOOL} dilewati otomatis bila tanpa manifes Python).`,
        activeTag: "Aktif",
        skippedTag: "Kondisional",
        calcTitle: "Simulasi ambang skor gerbang",
        calcSub: "Uji dampak jumlah temuan pemindai terhadap ambang kelulusan minimal >= 85.",
        passBadge: "Lolos >= 85",
        holdBadge: "Tertahan < 85",
        reset: "Reset",
        weights: [
          { key: "critical" as const, label: "Kritis", weight: SCORE_WEIGHTS.critical },
          { key: "high" as const, label: "Tinggi", weight: SCORE_WEIGHTS.high },
          { key: "medium" as const, label: "Sedang", weight: SCORE_WEIGHTS.medium },
          { key: "low" as const, label: "Rendah", weight: SCORE_WEIGHTS.low },
        ],
      };

  const ruleTop = isTheater ? "border-[#B8C4D9]/14" : "border-[#B8C4D9]/12";
  const subText = isTheater ? "text-[#B8C4D9]" : "text-[#B8C4D9]";
  const headingText = isTheater ? "text-[#F7F8FA]" : "text-[#F7F8FA]";
  const accentText = isTheater ? "text-[#6AA8FF]" : "text-[#6AA8FF]";

  return (
    <div className={`border-t pt-12 ${ruleTop}`}>
      {/* Upper Open 12-Col Split: AI Providers & Deterministic Scanners */}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className={`text-lg font-semibold tracking-[-0.02em] ${headingText}`}>{t.providersTitle}</h3>
            <div className="flex flex-wrap gap-1">
              {t.filters.map((f) => {
                const active = cat === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCat(f.id)}
                    className={`min-h-8 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      isTheater
                        ? active
                          ? "border-[#6AA8FF] bg-[#6AA8FF] font-semibold text-[#090C12] focus-visible:outline-[#6AA8FF]"
                          : "border-[#B8C4D9]/18 bg-[#111723] text-[#B8C4D9] hover:border-[#6AA8FF]/60 hover:text-[#F7F8FA] focus-visible:outline-[#6AA8FF]"
                        : active
                          ? "font-semibold border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12] focus-visible:outline-[#6AA8FF]"
                          : "focus-visible:outline-[#1D4ED8] border-[#B8C4D9]/16 bg-[#111723] text-[#B8C4D9] hover:border-[#6AA8FF] hover:text-[#F7F8FA]"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className={`mt-2 max-w-[58ch] text-sm leading-relaxed ${subText}`}>{t.providersSub}</p>

          <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {visibleProviders.map((provider) => {
              const meta = PROVIDER_META[provider];
              return (
                <li
                  key={provider}
                  className={`flex items-baseline justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                    isTheater
                      ? "border-[#B8C4D9]/14 bg-[#111723] text-[#F7F8FA]"
                      : "border-[#B8C4D9]/14 bg-[#111723] text-[#F7F8FA]"
                  }`}
                >
                  <span className="truncate text-sm font-medium">{provider}</span>
                  <span className={`shrink-0 text-xs ${subText}`}>{isEn ? meta.en : meta.id}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="lg:col-span-5">
          <h3 className={`text-lg font-semibold tracking-[-0.02em] ${headingText}`}>{t.scannersTitle}</h3>
          <p className={`mt-2 text-sm leading-relaxed ${subText}`}>{t.scannersSub}</p>

          <ul className={`mt-5 divide-y border-y ${ruleTop} ${isTheater ? "divide-[#B8C4D9]/12" : "divide-[#B8C4D9]/12"}`}>
            {SCAN_TOOLS.map((tool) => {
              const meta = SCANNER_META[tool];
              const isConditional = tool === SKIPPED_TOOL;
              return (
                <li key={tool} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-xs font-semibold ${headingText}`}>{tool}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          isTheater
                            ? "border-[#B8C4D9]/18 bg-[#111723] text-[#B8C4D9]"
                            : "border-[#B8C4D9]/18 bg-[#111723] text-[#B8C4D9]"
                        }`}
                      >
                        {meta.kind}
                      </span>
                    </div>
                    <p className={`mt-1 text-xs leading-relaxed ${subText}`}>{isEn ? meta.en : meta.id}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-medium ${isConditional ? subText : accentText}`}>
                    {isConditional ? t.skippedTag : t.activeTag}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Lower Interactive Gate Threshold Simulator */}
      <div
        className={`mt-10 rounded-xl border p-6 ${
          isTheater
            ? "border-[#B8C4D9]/16 bg-[#111723] text-[#F7F8FA]"
            : "border-[#B8C4D9]/14 bg-[#111723] text-[#F7F8FA]"
        }`}
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={`text-base font-semibold tracking-[-0.015em] ${headingText}`}>{t.calcTitle}</h3>
              {totalSimulated > 0 && (
                <button
                  type="button"
                  onClick={resetScore}
                  aria-label={t.reset}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isTheater
                      ? "border-[#B8C4D9]/20 bg-[#090C12] text-[#F7F8FA] hover:border-[#6AA8FF]"
                      : "hover:text-[#1D4ED8] border-[#B8C4D9]/18 bg-[#090C12] text-[#F7F8FA] hover:border-[#6AA8FF]"
                  }`}
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span>{t.reset}</span>
                </button>
              )}
            </div>
            <p className={`mt-1 text-xs leading-relaxed ${subText}`}>{t.calcSub}</p>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span data-testid="arch-sim-score" className="text-3xl font-semibold tabular-nums tracking-tight">
                {score}
                <span className={`text-sm font-normal ${subText}`}>/100</span>
              </span>
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  passes
                    ? isTheater
                      ? "bg-[#6AA8FF] text-[#090C12]"
                      : "bg-[#6AA8FF] text-[#090C12]"
                    : isTheater
                      ? "border border-[#B8C4D9]/24 bg-[#1A2334] text-[#F7F8FA]"
                      : "border border-[#3B4C6B]/22 bg-[#1A2334] text-[#B8C4D9]"
                }`}
              >
                {passes ? t.passBadge : t.holdBadge}
              </span>
            </div>

            <div className={`relative mt-3 h-2 w-full overflow-hidden rounded-full ${isTheater ? "bg-[#090C12]" : "bg-[#090C12]"}`}>
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${
                  passes
                    ? isTheater
                      ? "bg-[#6AA8FF]"
                      : "bg-[#6AA8FF]"
                    : isTheater
                      ? "bg-[#B8C4D9]"
                      : "bg-[#B8C4D9]"
                }`}
                style={{ width: `${score}%` }}
              />
            </div>
            <p className={`mt-2.5 font-mono text-[11px] ${subText}`}>100 - (20*c + 10*h + 4*m + 1*l)</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {t.weights.map((w) => (
              <div
                key={w.key}
                className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
                  isTheater
                    ? "border-[#B8C4D9]/14 bg-[#090C12]"
                    : "border-[#B8C4D9]/14 bg-[#090C12]"
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-sm font-medium">{w.label}</span>
                  <span className={`font-mono text-xs ${subText}`}>-{w.weight}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`${w.label} -1`}
                    onClick={() => adjust(w.key, -1)}
                    disabled={counts[w.key] === 0}
                    className={`inline-flex size-8 items-center justify-center rounded-md border transition-colors disabled:opacity-35 ${
                      isTheater
                        ? "border-[#B8C4D9]/20 bg-[#111723] text-[#F7F8FA] hover:border-[#6AA8FF]"
                        : "hover:border-[#1D4ED8] border-[#B8C4D9]/20 bg-[#111723] text-[#F7F8FA]"
                    }`}
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-5 text-center font-mono text-sm font-semibold tabular-nums">
                    {counts[w.key]}
                  </span>
                  <button
                    type="button"
                    aria-label={`${w.label} +1`}
                    onClick={() => adjust(w.key, 1)}
                    className={`inline-flex size-8 items-center justify-center rounded-md border transition-colors ${
                      isTheater
                        ? "border-[#B8C4D9]/20 bg-[#111723] text-[#F7F8FA] hover:border-[#6AA8FF]"
                        : "hover:border-[#1D4ED8] border-[#B8C4D9]/20 bg-[#111723] text-[#F7F8FA]"
                    }`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
