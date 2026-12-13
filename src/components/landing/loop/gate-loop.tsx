"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, m, useInView } from "motion/react";
import { CodeXml, Download, PackageCheck, PencilRuler, ScanSearch, Search, Undo2 } from "lucide-react";
import { Hallmark } from "@/components/landing/hallmark";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { buildMatrixCsv, type MatrixRow } from "@/lib/matrix-csv";
import { EASE } from "../motion";
import { useAmbientMotion } from "../use-ambient-motion";
import { LANE_DROP, LANE_HALF, LOOP_VIEW, loopLayout } from "./loop-geometry";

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
type Stage = 1 | 2 | 3 | 4 | 5;

const ICONS: Record<string, React.ElementType> = {
  analysis: Search,
  design: PencilRuler,
  development: CodeXml,
  testing: ScanSearch,
  handover: PackageCheck,
};

const STATION =
  "relative flex size-22 items-center justify-center rounded-[1.5rem] border border-[#3B507D]/36 bg-[linear-gradient(180deg,#FCF9F5,#EAE2D7)] text-[#0A1533] shadow-[inset_0_1px_0_rgb(252_249_245/0.92),0_12px_22px_-12px_rgb(10_21_51/0.32)] transition-[color,border-color,background,transform] duration-200 hover:-translate-y-1 hover:border-[#112250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-[#E0C58E] aria-pressed:bg-[linear-gradient(180deg,#112250,#1C3163)] aria-pressed:text-[#E0C58E] aria-pressed:ring-2 aria-pressed:ring-[#E0C58E]/75 dark:border-[#E0C58E]/50 dark:bg-[linear-gradient(180deg,#1C3163,#0A1533)] dark:text-[#F0DCAD] dark:hover:border-[#E0C58E] dark:aria-pressed:border-[#E0C58E] dark:aria-pressed:bg-[linear-gradient(180deg,#E0C58E,#F0DCAD)] dark:aria-pressed:text-[#0A1533] dark:aria-pressed:ring-[#E0C58E]/45";

function StationButton({ gate, i, selected, label, onSelect, mobile }: {
  gate: LoopGate; i: number; selected: boolean; label: string; onSelect: () => void; mobile?: boolean;
}) {
  const Icon = ICONS[gate.code] ?? Search;
  const data = mobile ? { "data-loop-station-m": i } : { "data-loop-station": i };
  return (
    <button type="button" {...data} data-loop-glass="" data-station-glass="" aria-pressed={selected} aria-label={label} onClick={onSelect} className={STATION}>
      <Icon className="size-8" aria-hidden="true" />
      <Hallmark stage={(i + 1) as Stage} className="absolute -right-1.5 -top-1.5 size-4 rounded-full bg-card" />
    </button>
  );
}

function StationText({ gate, i, substeps, mobile }: { gate: LoopGate; i: number; substeps: string; mobile?: boolean }) {
  return (
    <>
      <p className="font-wide text-3xl leading-none tabular-nums text-[#3B507D]/65 xl:text-[40px] dark:text-[#E0C58E]/85">0{i + 1}</p>
      <p className={`mt-1 font-semibold leading-snug text-foreground ${mobile ? "" : "text-sm xl:text-base"}`}>{gate.title}</p>
      <p className={`mt-0.5 leading-snug text-muted-foreground ${mobile ? "text-sm" : "text-xs xl:text-sm"}`}>{gate.why}</p>
      <p className="mt-0.5 text-xs text-[var(--fuse-accent-text)]">{substeps}</p>
    </>
  );
}

/** Raised forward lane: dark carbon side dropped LANE_DROP below, brushed satin surface, optical sapphire edge on top. */
function Lane({ d, gradient }: { d: string; gradient: string }) {
  const common = { d, fill: "none", strokeLinecap: "round" as const };
  return (
    <g data-loop-lane="forward">
      <path {...common} data-lane-layer="side" stroke="#0A1533" strokeWidth={2 * LANE_HALF} transform={`translate(0 ${LANE_DROP})`} />
      <path {...common} data-lane-layer="surface" stroke={`url(#${gradient})`} strokeWidth={2 * LANE_HALF} />
      <path
        {...common}
        data-lane-layer="edge"
        stroke="#F0DCAD"
        strokeWidth={2}
        strokeOpacity={0.48}
        transform={`translate(0 ${1 - LANE_HALF})`}
        style={{ filter: "drop-shadow(0 0 3px rgb(224 197 142 / 0.32))" }}
      />
    </g>
  );
}

/** Raised vertical forward lane for the mobile station list (no return loop). */
function MobileLane({ data, className }: { data: Record<string, string>; className: string }) {
  return (
    <div {...data} aria-hidden="true" className={`absolute w-6 ${className}`}>
      <span data-lane-layer="side" className="absolute inset-0 translate-x-[4px] translate-y-[6px] rounded-full bg-[#0A1533]" />
      <span data-lane-layer="surface" className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,#3B507D,#112250)]" />
      <span data-lane-layer="edge" className="absolute inset-y-3 left-0 w-px bg-[#F0DCAD]/45" />
    </div>
  );
}

/** Centre line of the raised lane: drawn once on first view where ambient motion is allowed, else static. */
function CentreLine({ d, colour, ambient }: { d: string; colour: string; ambient: boolean }) {
  const common = { d, fill: "none", stroke: colour, strokeWidth: 2.5, strokeLinecap: "round" as const };
  if (!ambient) return <path {...common} strokeDasharray="6 8" />;
  return (
    <m.path
      {...common}
      initial={{ pathLength: 0 }}
      whileInView={{ pathLength: 1 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 1.4, ease: EASE }}
    />
  );
}

/** The five Secure SDLC gates along one clean winding forward lane (no bottom return pipe). */
export function GateLoop({ gates, labels, matrix }: { gates: LoopGate[]; labels: Labels; matrix: MatrixRow[] }) {
  const [selected, setSelected] = useState(0);
  const ambient = useAmbientMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const dotRef = useRef<SVGAnimateMotionElement>(null);
  const pathId = `loop-path-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const layout = loopLayout(gates.length);
  const showDot = ambient && inView;
  const total = gates.reduce((n, g) => n + g.steps.length, 0);
  const stationLabel = (i: number) => fmt(labels.stationLabel, { n: i + 1, title: gates[i].title });
  const g = gates[selected];

  // One trip across the five gates (3.2 s, well under the WCAG 2.2.2 five-second limit), never repeated.
  useEffect(() => {
    if (showDot) dotRef.current?.beginElement();
  }, [showDot]);

  const download = () => {
    const blob = new Blob(["\uFEFF" + buildMatrixCsv(matrix)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fuse-matriks-nist-iso.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MotionConfig skipAnimations={false}>
      <div ref={ref}>
        <div className="mb-8 px-6 text-center">
          <p className="font-medium">{fmt(labels.total, { count: total })}</p>
          <p className="mt-1 text-sm text-muted-foreground">{labels.hint}</p>
        </div>

        <div className="relative hidden aspect-[1000/520] lg:block">
          <svg viewBox={`0 0 ${LOOP_VIEW.width} ${LOOP_VIEW.height}`} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={`${pathId}-surface`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#E0C58E" stopOpacity="0.14" />
                <stop offset="0.08" stopColor="#3B507D" />
                <stop offset="1" stopColor="#112250" />
              </linearGradient>
            </defs>
            <path id={pathId} d={layout.forward} fill="none" stroke="none" />
            <Lane d={layout.forward} gradient={`${pathId}-surface`} />
            <CentreLine d={layout.forward} colour="#B9C3D8" ambient={ambient} />
            {layout.arrows.map((a) => (
              <polygon
                key={`${a.x}-${a.y}`}
                data-loop-arrow={a.dir}
                points="-6,-6 7,0 -6,6"
                transform={`translate(${a.x} ${a.y}) rotate(${a.angle})`}
                fill="#B9C3D8"
              />
            ))}
            {showDot && (
              <circle r="7" data-loop-dot="" fill="#F5F0EA">
                <animateMotion ref={dotRef} dur="3.2s" repeatCount="1" fill="freeze" begin="indefinite">
                  <mpath href={`#${pathId}`} />
                </animateMotion>
              </circle>
            )}
          </svg>

          {layout.stations.map((s, i) => (
            <div
              key={gates[i].code}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${s.x / 10}%`, top: `${(s.y * 100) / LOOP_VIEW.height}%` }}
            >
              <StationButton gate={gates[i]} i={i} selected={selected === i} label={stationLabel(i)} onSelect={() => setSelected(i)} />
            </div>
          ))}

          {layout.labels.map((box, i) => (
            <div
              key={gates[i].code}
              data-loop-text=""
              className={`absolute flex flex-col text-left ${i % 2 === 0 ? "justify-end" : "justify-start"}`}
              style={{
                left: `${box.x / 10}%`,
                top: `${(box.y * 100) / LOOP_VIEW.height}%`,
                width: `${box.w / 10}%`,
                height: `${(box.h * 100) / LOOP_VIEW.height}%`,
              }}
            >
              <StationText gate={gates[i]} i={i} substeps={fmt(labels.substeps, { count: gates[i].steps.length })} />
            </div>
          ))}
        </div>

        <div className="px-6 lg:hidden">
          <div className="relative py-4">
            <MobileLane data={{ "data-loop-lane-m": "forward" }} className="inset-y-2 left-8" />
            <ol className="space-y-6">
              {gates.map((gate, i) => (
                <li key={gate.code} className="flex gap-4">
                  <div className="shrink-0">
                    <StationButton gate={gate} i={i} selected={selected === i} label={stationLabel(i)} onSelect={() => setSelected(i)} mobile />
                  </div>
                  <div>
                    <StationText gate={gate} i={i} substeps={fmt(labels.substeps, { count: gate.steps.length })} mobile />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-6xl px-6 md:px-10 lg:px-14">
          <div
            data-loop-return=""
            className="mb-6 flex flex-col gap-1 rounded-[12px] border border-[#3B507D]/48 bg-[#FCF9F5] px-5 py-3.5 shadow-[var(--fuse-shadow-soft)] ring-1 ring-inset ring-[#E0C58E]/55 sm:flex-row sm:items-center sm:justify-between dark:border-[#E0C58E]/75 dark:bg-[linear-gradient(90deg,#1C3163_0%,#112250_62%,#0A1533_100%)] dark:ring-[#F0DCAD]/22"
          >
            <p className="flex items-center gap-2 text-sm font-medium text-foreground dark:text-[#FCF9F5]">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#112250] text-[#E0C58E] dark:bg-[#E0C58E] dark:text-[#0A1533]" aria-hidden="true">
                <Undo2 className="size-3.5" />
              </span>
              {labels.returnLabel}
            </p>
            <p className="text-xs text-muted-foreground dark:text-[#B9C3D8]">{labels.returnNote}</p>
          </div>

          <div aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={selected}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="clay-card fuse-framed-shell fuse-framed-lifted overflow-hidden"
              >
                <div className="fuse-framed-inner">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E0C58E] bg-[#112250] px-6 py-3.5 md:px-8 dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#3B507D_0%,#1C3163_100%)]">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#F0DCAD]/60 bg-[#E0C58E] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0A1533]">
                      <span className="flex size-5 items-center justify-center rounded-full bg-[#FCF9F5] dark:bg-[#0A1533]" aria-hidden="true">
                        <Hallmark stage={(selected + 1) as Stage} className="size-3.5" />
                      </span>
                      0{selected + 1} / 05
                    </span>
                    <span className="rounded-full border border-[#E0C58E]/50 bg-[#1C3163] px-3 py-1 font-mono text-[11px] text-[#F0DCAD] dark:border-[#E0C58E]/45 dark:bg-[#0A1533]/85 dark:text-[#F0DCAD]">
                      {g.nist.join(", ")} · {g.iso.join(", ")}
                    </span>
                  </div>
                  <div className="grid gap-7 p-6 md:grid-cols-12 md:p-8">
                    <div className="md:col-span-7">
                      <h3 className="font-wide flex items-center gap-2.5 text-xl font-bold text-foreground sm:text-2xl">
                        <Hallmark stage={(selected + 1) as Stage} />
                        {stationLabel(selected)}
                      </h3>
                      <p className="mt-2.5 leading-relaxed text-muted-foreground">{g.why}</p>
                      <dl className="mt-5 space-y-2 text-sm">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[#3B507D]/24 bg-[#EAE2D7]/65 px-3.5 py-2.5 dark:border-[#E0C58E]/32 dark:bg-[#0A1533]/72">
                          <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A5A22] dark:text-[#E0C58E]">
                            {labels.artifact}
                          </dt>
                          <dd className="text-foreground">{g.artifact}</dd>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[#3B507D]/24 bg-[#EAE2D7]/65 px-3.5 py-2.5 dark:border-[#E0C58E]/32 dark:bg-[#0A1533]/72">
                          <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A5A22] dark:text-[#E0C58E]">
                            {labels.nist}
                          </dt>
                          <dd className="font-mono text-xs leading-5 text-foreground">{g.nist.join(", ")}</dd>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[#3B507D]/24 bg-[#EAE2D7]/65 px-3.5 py-2.5 dark:border-[#E0C58E]/32 dark:bg-[#0A1533]/72">
                          <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A5A22] dark:text-[#E0C58E]">
                            {labels.iso}
                          </dt>
                          <dd className="font-mono text-xs leading-5 text-foreground">{g.iso.join(", ")}</dd>
                        </div>
                      </dl>
                      <button type="button" className="clay-btn mt-6" onClick={download}>
                        <Download className="size-4" aria-hidden="true" />
                        {fmt(labels.download, { count: matrix.length })}
                      </button>
                    </div>
                    <div className="rounded-[10px] border border-[#3B507D]/32 bg-[#EAE2D7]/70 p-5 md:col-span-5 dark:border-[#E0C58E]/50 dark:bg-[#0A1533]/88">
                      <h4 className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7A5A22] dark:text-[#F0DCAD]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-none stroke-current" strokeWidth="1.6">
                          <path d="M12 2V22M2 12H22M5 5L19 19M19 5L5 19" />
                        </svg>
                        {labels.substepsTitle}
                      </h4>
                      <ol className="mt-3 divide-y divide-[#3B507D]/18 text-sm dark:divide-[#E0C58E]/20">
                        {g.steps.map((s, idx) => (
                          <li key={s.label} className="flex items-start gap-2.5 py-2.5 first:pt-1 last:pb-1">
                            <span
                              aria-hidden="true"
                              className="mt-0.5 inline-flex shrink-0 rounded border border-[#E0C58E]/65 bg-[#112250] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#E0C58E] dark:border-[#F0DCAD]/60 dark:bg-[#E0C58E] dark:text-[#0A1533]"
                            >
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <span className="font-medium text-foreground dark:text-[#FCF9F5]">{s.label}</span>
                              <span className="mt-0.5 block font-mono text-xs text-muted-foreground dark:text-[#B9C3D8]">
                                {[...s.nist, ...s.iso].join(" · ")}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
