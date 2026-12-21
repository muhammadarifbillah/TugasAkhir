"use client";

import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { ArrowRight, Download, RotateCcw, Undo2 } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { buildMatrixCsv, type MatrixRow } from "@/lib/matrix-csv";

export interface LoopGate {
  code: string;
  title: string;
  why: string;
  artifact: string;
  nist: string[];
  iso: string[];
  steps: { label: string; nist: string[]; iso: string[] }[];
}

type Labels = Dictionary["landing"]["loop"] & { nist: string; iso: string; artifact: string };

/** Minimal geometric emblems rendered at 16px inside each pipeline station cell. */
function StageEmblem({ code }: { code: string }) {
  const shared = {
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "size-4 shrink-0",
    "aria-hidden": true as const,
  };
  switch (code) {
    case "design":
      return (
        <svg {...shared}>
          <path d="M16 5L27 16L16 27L5 16Z" />
          <path d="M16 10.5V21.5M10.5 16H21.5" />
        </svg>
      );
    case "development":
      return (
        <svg {...shared}>
          <path d="M11 10L5 16L11 22M21 10L27 16L21 22M17.5 8.5L14.5 23.5" />
        </svg>
      );
    case "testing":
      return (
        <svg {...shared}>
          <path d="M16 4.5L25 8.5V15C25 21 21 25 16 27.5C11 25 7 21 7 15V8.5Z" />
          <path d="M12.2 16.5L14.8 19L20 13.5" />
        </svg>
      );
    case "handover":
      return (
        <svg {...shared}>
          <rect x="7" y="5.5" width="18" height="21" rx="2" />
          <path d="M12 5.5V26.5M16 12H21M16 17H21" />
        </svg>
      );
    default:
      return (
        <svg {...shared}>
          <rect x="6" y="6" width="20" height="20" rx="2" />
          <path d="M11 12.5H21M11 17.5H16" />
          <circle cx="19.5" cy="18.5" r="2.2" />
        </svg>
      );
  }
}

/**
 * Calm Linear/Stripe-calibre 5-stage horizontal gate workflow stepper with cumulative progress rail,
 * solid orthogonal revision return loop, Stage 4 blocking simulation, and hairline 2-column matrix.
 */
export function GateLoop({
  gates,
  labels,
  matrix,
  lang,
}: {
  gates: LoopGate[];
  labels: Labels;
  matrix: MatrixRow[];
  lang?: string;
}) {
  const isEn = lang ? lang === "en" : labels.returnLabel.includes("Analysis");
  const [selected, setSelected] = useState(0);
  const [revisionActive, setRevisionActive] = useState(false);

  const total = gates.reduce((n, gate) => n + gate.steps.length, 0);
  const cumulative = gates.slice(0, selected + 1).reduce((n, gate) => n + gate.steps.length, 0);
  const stationLabel = (i: number) => fmt(labels.stationLabel, { n: i + 1, title: gates[i].title });
  const g = gates[selected];

  useEffect(() => {
    const onSelectGate = (e: Event) => {
      const idx = (e as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === "number" && idx >= 0 && idx < gates.length) {
        setSelected(idx);
        setRevisionActive(false);
      }
    };
    window.addEventListener("fuse:select-gate", onSelectGate);
    return () => window.removeEventListener("fuse:select-gate", onSelectGate);
  }, [gates.length]);

  const download = () => {
    const blob = new Blob(["\uFEFF" + buildMatrixCsv(matrix)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fuse-matriks-nist-iso.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSimulation = () => {
    if (revisionActive) {
      setRevisionActive(false);
    } else {
      setRevisionActive(true);
      setSelected(0);
    }
  };

  const simCopy = isEn
    ? {
        simulateBtn: "Simulate blocking finding in Stage 4",
        clearBtn: "Clear revision trace",
        bannerTag: "Revision loop trace · Stage 4 to Stage 1",
        bannerTitle: "Handover blocked by Critical finding in Testing",
        bannerBody:
          "Server-side gate logic locks Stage 5 (Handover) and re-opens Stage 1 (Analysis & Requirements) so scope and security controls are updated before rebuilding.",
        cumulativeLabel: `Cumulative check: ${cumulative}/${total} steps`,
        originBadge: "Trigger",
        stepPrefix: "steps",
      }
    : {
        simulateBtn: "Simulasikan temuan pemblokir di Tahap 4",
        clearBtn: "Hapus simulasi revisi",
        bannerTag: "Jejak revisi gerbang · Tahap 4 kembali ke Tahap 1",
        bannerTitle: "Serah terima terkunci akibat temuan Kritis pada Pengujian",
        bannerBody:
          "Logika gerbang server mengunci Tahap 5 (Serah Terima) dan mengembalikan alur ke Tahap 1 (Analisis & Kebutuhan) agar cakupan serta kontrol keamanan diperbarui sebelum dibangun ulang.",
        cumulativeLabel: `Progres kumulatif: ${cumulative}/${total} sub-langkah`,
        originBadge: "Pemicu",
        stepPrefix: "sub-langkah",
      };

  return (
    <MotionConfig skipAnimations={false}>
      <div className="overflow-hidden rounded-xl border border-[#B8C4D9]/14 bg-[#090C12] text-[#F7F8FA] shadow-[0_18px_44px_-24px_rgb(9_12_18/0.85)]">
        {/* Top Summary & Progress Bar */}
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b px-5 py-3.5 text-sm sm:px-7 border-[#B8C4D9]/12 bg-[#111723] text-[#B8C4D9]">
          <div className="flex flex-wrap items-baseline gap-3">
            <p className="font-semibold text-[#F7F8FA]">{fmt(labels.total, { count: total })}</p>
            <span className="text-xs font-medium text-[#6AA8FF]">{simCopy.cumulativeLabel}</span>
          </div>
          <p className="text-xs sm:text-sm">{labels.hint}</p>
        </div>
        <div aria-hidden="true" className="h-[2px] w-full bg-[#1A2334]">
          <div
            className="h-full transition-[width] duration-200 bg-[#6AA8FF]"
            style={{ width: `${Math.round((cumulative / total) * 100)}%` }}
          />
        </div>

        {/* 5-Station Horizontal Stepper */}
        <div className="grid divide-y border-b sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5 divide-[#B8C4D9]/12 border-[#B8C4D9]/12">
          {gates.map((gate, i) => {
            const isSelected = selected === i;
            const isRevisionOrigin = revisionActive && i === 3;
            const isPassed = i < selected;
            return (
              <div key={gate.code} className="relative flex min-w-0">
                <button
                  type="button"
                  data-loop-station={i}
                  aria-pressed={isSelected}
                  aria-label={stationLabel(i)}
                  onClick={() => {
                    setSelected(i);
                    setRevisionActive(false);
                  }}
                  className={`relative flex min-h-11 w-full flex-col justify-between gap-4 p-5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6AA8FF] ${
                    isSelected
                      ? "bg-[#111723] text-[#F7F8FA]"
                      : isRevisionOrigin
                        ? "bg-[#1A2334] text-[#F7F8FA]"
                        : "bg-[#090C12] text-[#F7F8FA] hover:bg-[#111723]/70"
                  }`}
                >
                  {isSelected && (
                    <span
                      className="absolute inset-x-0 top-0 h-[2px] bg-[#6AA8FF]"
                      aria-hidden="true"
                    />
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex size-8 items-center justify-center rounded-md border ${
                        isSelected
                          ? "border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12]"
                          : isPassed
                            ? "border-[#6AA8FF]/35 bg-[#6AA8FF]/14 text-[#6AA8FF]"
                            : "border-[#B8C4D9]/16 bg-[#111723] text-[#B8C4D9]"
                      }`}
                    >
                      <StageEmblem code={gate.code} />
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isRevisionOrigin && (
                        <span className="rounded border px-1.5 py-0.5 text-[11px] font-semibold border-[#6AA8FF]/35 bg-[#6AA8FF]/14 text-[#BFDBFE]">
                          {simCopy.originBadge}
                        </span>
                      )}
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isSelected ? "font-bold text-[#6AA8FF]" : "text-[#B8C4D9]"
                        }`}
                      >
                        0{i + 1}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug text-[#F7F8FA]">
                      {gate.title}
                    </span>
                    <span
                      className={`mt-1 block text-xs ${
                        isSelected ? "font-medium text-[#BFDBFE]" : "text-[#B8C4D9]"
                      }`}
                    >
                      {fmt(labels.substeps, { count: gate.steps.length })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t pt-2.5 font-mono text-[11px] border-[#B8C4D9]/10">
                    <span className="text-[#B8C4D9]">{gate.nist.join(", ")}</span>
                    <span className="text-[#6AA8FF]">{gate.iso.join(" · ")}</span>
                  </div>
                </button>

                {i < gates.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden size-5 -translate-y-1/2 items-center justify-center rounded-full border lg:flex ${
                      i < selected
                        ? "border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12]"
                        : "border-[#B8C4D9]/20 bg-[#090C12] text-[#B8C4D9]"
                    }`}
                  >
                    <ArrowRight className="size-2.5" aria-hidden="true" />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Solid Orthogonal SVG Return Loop Bar */}
        <div
          data-loop-return=""
          className={`border-b px-5 py-4 transition-colors sm:px-7 border-[#B8C4D9]/12 ${
            revisionActive ? "bg-[#1A2334]" : "bg-[#111723]"
          }`}
        >
          <svg
            viewBox="0 0 1200 32"
            preserveAspectRatio="none"
            aria-hidden="true"
            className={`mb-2.5 hidden h-6 w-full transition-colors lg:block ${
              revisionActive ? "text-[#6AA8FF]" : "text-[#6AA8FF]/45"
            }`}
          >
            <path
              d="M 840 2 L 840 18 Q 840 24 832 24 L 128 24 Q 120 24 120 18 L 120 5"
              fill="none"
              stroke="currentColor"
              strokeWidth={revisionActive ? "2" : "1.35"}
            />
            <path
              d="M 1080 2 L 1080 18 Q 1080 24 1072 24 L 832 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <path
              d="M 114 11 L 120 3 L 126 11"
              fill="none"
              stroke="currentColor"
              strokeWidth={revisionActive ? "2" : "1.35"}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5 text-xs">
              <p className="inline-flex items-center gap-2 font-semibold text-[#F7F8FA]">
                <Undo2 className="size-3.5 shrink-0 text-[#6AA8FF]" aria-hidden="true" />
                <span>{labels.returnLabel}</span>
              </p>
              <p className="leading-relaxed text-[#B8C4D9]">{labels.returnNote}</p>
            </div>

            <button
              type="button"
              data-testid="simulate-revision-btn"
              onClick={toggleSimulation}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                revisionActive
                  ? "hover:bg-[#111723] border-[#6AA8FF] bg-[#6AA8FF] text-[#090C12]"
                  : "border-[#B8C4D9]/22 bg-[#090C12] text-[#F7F8FA] hover:border-[#6AA8FF] hover:text-[#6AA8FF]"
              }`}
            >
              <RotateCcw className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{revisionActive ? simCopy.clearBtn : simCopy.simulateBtn}</span>
            </button>
          </div>
        </div>

        {/* Stage Dossier Details */}
        <div aria-live="polite" className="bg-[#090C12]">
          {revisionActive && (
            <div
              data-testid="revision-trace-banner"
              className="border-b px-6 py-4 sm:px-8 border-[#6AA8FF]/25 bg-[#1A2334]"
            >
              <p className="text-xs font-semibold text-[#6AA8FF]">{simCopy.bannerTag}</p>
              <p className="mt-1 text-base font-semibold text-[#F7F8FA]">{simCopy.bannerTitle}</p>
              <p className="mt-1 max-w-[65ch] text-xs leading-relaxed text-[#B8C4D9]">
                {simCopy.bannerBody}
              </p>
            </div>
          )}

          <div className="grid divide-y lg:grid-cols-12 lg:divide-x lg:divide-y-0 divide-[#B8C4D9]/12">
            {/* Left 5 cols: Narrative + Specs + CSV */}
            <div className="min-w-0 p-6 sm:p-8 lg:col-span-5">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#B8C4D9]">
                <StageEmblem code={g.code} />
                <span className="font-mono font-semibold tabular-nums text-[#6AA8FF]">
                  0{selected + 1} / 05
                </span>
              </div>
              <h3 className="mt-2.5 text-2xl font-semibold tracking-[-0.025em] sm:text-3xl text-[#F7F8FA]">
                {stationLabel(selected)}
              </h3>
              <p className="mt-3 max-w-[54ch] text-sm leading-relaxed sm:text-base text-[#B8C4D9]">
                {g.why}
              </p>

              <dl className="mt-6 divide-y border-y text-sm divide-[#B8C4D9]/12 border-[#B8C4D9]/12">
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="shrink-0 text-xs font-medium text-[#B8C4D9]">{labels.artifact}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-[#F7F8FA]">
                    {g.artifact}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="shrink-0 text-xs font-medium text-[#B8C4D9]">{labels.nist}</dt>
                  <dd className="min-w-0 break-words text-right font-mono text-xs font-semibold text-[#BFDBFE]">
                    {g.nist.join(", ")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="shrink-0 text-xs font-medium text-[#B8C4D9]">{labels.iso}</dt>
                  <dd className="min-w-0 break-words text-right font-mono text-xs font-semibold text-[#BFDBFE]">
                    {g.iso.join(", ")}
                  </dd>
                </div>
              </dl>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={download}
                  className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 bg-[#6AA8FF] text-[#090C12] hover:bg-[#BFDBFE] focus-visible:outline-[#6AA8FF]"
                >
                  <Download className="size-4 shrink-0" aria-hidden="true" />
                  <span>{fmt(labels.download, { count: matrix.length })}</span>
                </button>
              </div>
            </div>

            {/* Right 7 cols: Hairline 2-Column Sub-Step Matrix */}
            <div className="min-w-0 p-6 sm:p-8 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#B8C4D9]">{labels.substepsTitle}</h4>
                <span className="text-xs font-medium tabular-nums text-[#6AA8FF]">
                  {g.steps.length} {simCopy.stepPrefix}
                </span>
              </div>
              <ol className="grid gap-px overflow-hidden rounded-lg border sm:grid-cols-2 border-[#B8C4D9]/14 bg-[#B8C4D9]/12">
                {g.steps.map((s, idx) => {
                  const isFinalOdd = g.steps.length % 2 === 1 && idx === g.steps.length - 1;
                  return (
                    <li
                      key={s.label}
                      className={`flex flex-col justify-between gap-2.5 p-4 ${
                        isFinalOdd ? "sm:col-span-2 bg-[#1A2334]/65" : "bg-[#111723]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          aria-hidden="true"
                          className="font-mono text-xs font-semibold tabular-nums text-[#6AA8FF]"
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-mono text-[11px] text-[#B8C4D9]">
                          {[...s.nist, ...s.iso].join(" · ")}
                        </span>
                      </div>
                      <span className="text-sm font-medium leading-snug text-[#F7F8FA] [overflow-wrap:anywhere]">
                        {s.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
