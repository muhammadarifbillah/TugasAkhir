"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { MotionConfig, m } from "motion/react";
import { Columns2, Monitor, Moon, MoveHorizontal, Sun } from "lucide-react";
import { GATE_MAPPING, LANDING_FACTS, SCORE_WEIGHTS } from "@/lib/landing-facts";
import { SCAN_TOOLS } from "./lorong/facts";

export interface PreviewShot {
  src: string;
  darkSrc?: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
}

type FrameMode = "auto" | "light" | "dark" | "split";

const STUDIO_ROUTES = [
  "fuse.studio/portal-layanan/testing",
  "fuse.studio/portal-layanan/testing?panel=scan",
  "fuse.studio/portal-layanan/testing?panel=compliance",
] as const;

interface StudioHotspot {
  id: string;
  pinX: string;
  pinY: string;
  boxClass: string;
  codeId: string;
  codeEn: string;
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
}

const WORKSPACE_HOTSPOTS: readonly StudioHotspot[] = [
  {
    id: "sidebar",
    pinX: "20.2%",
    pinY: "22%",
    boxClass: "left-[1.2%] top-[19%] h-[77%] w-[20.3%]",
    codeId: "Panel gerbang",
    codeEn: "Gate rail",
    titleId: "Checklist sub-langkah & kunci tahap",
    titleEn: "Sub-step checklist & stage lock",
    bodyId: "Membuka tahap berikutnya hanya setelah kontrol NIST dan ISO di bilah kiri terisi lengkap.",
    bodyEn: "Unlocks the next SDLC stage only after every NIST and ISO sidebar requirement is satisfied.",
  },
  {
    id: "workspace",
    pinX: "65.8%",
    pinY: "22%",
    boxClass: "left-[22.2%] top-[19%] h-[77%] w-[45.2%]",
    codeId: "Ruang kerja AI",
    codeEn: "AI workspace",
    titleId: "Chat & editor berkonteks gerbang",
    titleEn: "Gate-aware AI chat & editor",
    bodyId: "Mode Rencana dan Bangun menulis perubahan kode terstruktur langsung ke berkas proyek.",
    bodyEn: "Plan and Build modes write structured code updates directly into the project tree.",
  },
  {
    id: "scanner",
    pinX: "97%",
    pinY: "22%",
    boxClass: "left-[68%] top-[19%] h-[77%] w-[30.6%]",
    codeId: "Audit deterministik",
    codeEn: "Deterministic score",
    titleId: "Skor pemindai real-time",
    titleEn: "Real scanner telemetry",
    bodyId: "Skor kesiapan 0 hingga 100 dihitung langsung dari keluaran Semgrep, Trivy, dan audit paket.",
    bodyEn: "The 0 to 100 readiness score computes directly from Semgrep, Trivy, and package audits.",
  },
];

const CROSSWALK_STAGE_NAMES = {
  id: [
    "Analisis & Kebutuhan",
    "Desain & Arsitektur",
    "Pengembangan Aman",
    "Pengujian & Audit",
    "Serah Terima",
  ],
  en: [
    "Analysis & Requirements",
    "Design & Architecture",
    "Secure Development",
    "Testing & Audit",
    "Handover & Release",
  ],
} as const;

function WindowChrome({
  figure,
  route,
  hasDark,
  allowSplit,
  viewMode,
  onViewMode,
  isEn,
}: {
  figure: string;
  route: string;
  hasDark: boolean;
  allowSplit: boolean;
  viewMode: FrameMode;
  onViewMode: (m: FrameMode) => void;
  isEn: boolean;
}) {
  const modeOptions: { id: FrameMode; label: string; Icon: typeof Monitor }[] = [
    { id: "auto", label: isEn ? "Auto" : "Otomatis", Icon: Monitor },
    { id: "light", label: isEn ? "Light" : "Terang", Icon: Sun },
    { id: "dark", label: isEn ? "Dark" : "Gelap", Icon: Moon },
    ...(allowSplit ? [{ id: "split" as const, label: isEn ? "Split" : "Bandingkan", Icon: Columns2 }] : []),
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#9FB3D4]/18 bg-[#091122] px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-xs font-semibold text-[#6AA8FF]">{figure}</span>
        <span className="truncate font-mono text-xs text-[#9FB3D4]">{route}</span>
      </div>

      {hasDark && (
        <div
          role="group"
          aria-label={isEn ? "Studio preview theme mode" : "Mode tema pratinjau studio"}
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#9FB3D4]/22 bg-[#111C33] p-0.5"
        >
          {modeOptions.map(({ id, label, Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onViewMode(id)}
                aria-pressed={active}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                  active ? "bg-[#6AA8FF] text-[#091122]" : "text-[#9FB3D4] hover:text-[#F4F7FC]"
                }`}
              >
                <Icon className="size-3 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Flagship Studio showcase presenting the multi-theme workspace with interactive hotspots,
 * split Light/Dark comparison, live weighting reference, and NIST-to-ISO crosswalk.
 */
export function ProductPreview({
  shots,
  figureLabels,
  lang = "id",
}: {
  shots: PreviewShot[];
  figureLabels: string[];
  lang?: string;
  tone?: "auto" | "theater";
}) {
  const isEn = lang === "en";
  const [active, setActive] = useState(0);
  const [hotspotIdx, setHotspotIdx] = useState(0);
  const [viewMode, setViewMode] = useState<FrameMode>("auto");
  const [splitPct, setSplitPct] = useState(52);
  const [crosswalkIdx, setCrosswalkIdx] = useState(0);
  const [draggingSplit, setDraggingSplit] = useState(false);

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const splitStageRef = useRef<HTMLDivElement | null>(null);
  const current = shots[active] ?? shots[0];

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = splitStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    setSplitPct(Math.max(12, Math.min(88, pct)));
  }, []);

  const handleSelectTab = (idx: number) => {
    setActive(idx);
    if (idx !== 0 && viewMode === "split") {
      setViewMode("auto");
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + dir + shots.length) % shots.length;
    handleSelectTab(nextIdx);
    tabRefs.current[nextIdx]?.focus();
  };

  const t = isEn
    ? {
        lightTag: "Light Studio",
        darkTag: "Dark Studio",
        splitAria: "Adjust Dark and Light studio split comparison position",
        weightsTitle: "Weighted Scanner Penalties",
        gateRule: "Gate holds while high/critical open",
        scannersLabel: "Executed tools",
        crosswalkTitle: "Interactive NIST to ISO Crosswalk",
        crosswalkHint: "Select any NIST SSDF gate task to inspect paired ISO/IEC 27001:2022 Annex A controls.",
        stageLabel: "Enforced gate",
        isoLabel: "Mapped Annex A",
        scopeLabel: "Scope",
        scopeValue: `${LANDING_FACTS.nistTasks} NIST tasks, ${LANDING_FACTS.subSteps} sub-steps`,
      }
    : {
        lightTag: "Studio Terang",
        darkTag: "Studio Gelap",
        splitAria: "Geser batas perbandingan tampilan Studio Terang dan Studio Gelap",
        weightsTitle: "Bobot Pengurangan Skor Pemindai",
        gateRule: "Gerbang menahan temuan tinggi/kritis terbuka",
        scannersLabel: "Alat dijalankan",
        crosswalkTitle: "Pemeriksa Silang NIST ke ISO Interaktif",
        crosswalkHint: "Pilih kode NIST SSDF untuk memeriksa pasangan kontrol ISO/IEC 27001:2022 Annex A.",
        stageLabel: "Gerbang aktif",
        isoLabel: "Kontrol Annex A",
        scopeLabel: "Cakupan",
        scopeValue: `${LANDING_FACTS.nistTasks} task NIST, ${LANDING_FACTS.subSteps} sub-langkah`,
      };

  const weightsList = [
    { key: "critical", label: isEn ? "Critical" : "Kritis", value: `-${SCORE_WEIGHTS.critical}`, pct: 100 },
    { key: "high", label: isEn ? "High" : "Tinggi", value: `-${SCORE_WEIGHTS.high}`, pct: 50 },
    { key: "medium", label: isEn ? "Medium" : "Sedang", value: `-${SCORE_WEIGHTS.medium}`, pct: 20 },
    { key: "low", label: isEn ? "Low" : "Rendah", value: `-${SCORE_WEIGHTS.low}`, pct: 8 },
  ];

  const activeMapping = GATE_MAPPING[crosswalkIdx] ?? GATE_MAPPING[0];
  const stageNames = isEn ? CROSSWALK_STAGE_NAMES.en : CROSSWALK_STAGE_NAMES.id;

  const renderDualImage = (s: PreviewShot, sizes: string) => {
    if (!s.darkSrc) {
      return <Image src={s.src} fill alt={s.alt} sizes={sizes} className="object-cover object-top" />;
    }
    const showLight = viewMode === "light";
    return (
      <>
        <Image
          src={s.src}
          fill
          alt={s.alt}
          sizes={sizes}
          className={`object-cover object-top ${showLight ? "block" : "hidden"}`}
        />
        <Image
          src={s.darkSrc}
          fill
          alt={s.alt}
          sizes={sizes}
          className={`object-cover object-top ${showLight ? "hidden" : "block"}`}
        />
      </>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="overflow-hidden rounded-xl border border-[#9FB3D4]/22 bg-[#111C33] text-[#F4F7FC] shadow-[0_24px_56px_-28px_rgb(9_17_34/0.88)]">
        {/* Screen Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9FB3D4]/18 bg-[#091122] px-4 py-3 sm:px-6">
          <div
            role="tablist"
            aria-label={shots.map((s) => s.caption).join(", ")}
            className="flex flex-wrap gap-1.5"
          >
            {shots.map((shot, i) => {
              const isSelected = active === i;
              return (
                <button
                  key={shot.src}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`studio-tab-${i}`}
                  aria-selected={isSelected}
                  aria-controls={`studio-panel-${i}`}
                  onClick={() => handleSelectTab(i)}
                  onKeyDown={(e) => handleTabKeyDown(e, i)}
                  className={`relative z-0 min-h-10 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                    isSelected ? "font-semibold text-[#091122]" : "text-[#9FB3D4] hover:text-[#F4F7FC]"
                  }`}
                >
                  {isSelected && (
                    <m.span
                      layoutId="studio-tab-pill"
                      transition={{ type: "spring", bounce: 0.16, duration: 0.36 }}
                      className="absolute inset-0 -z-10 rounded-lg bg-[#6AA8FF]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{shot.caption}</span>
                </button>
              );
            })}
          </div>

          {current && (
            <span className="hidden text-xs font-medium text-[#6AA8FF] sm:inline">
              {figureLabels[active] ?? ""}
            </span>
          )}
        </div>

        <div>
          {shots.map((s, i) => {
            const isSplit = i === 0 && viewMode === "split" && Boolean(s.darkSrc);
            const activeSpot = WORKSPACE_HOTSPOTS[hotspotIdx] ?? WORKSPACE_HOTSPOTS[0];
            return (
              <div
                key={s.src}
                role="tabpanel"
                id={`studio-panel-${i}`}
                aria-labelledby={`studio-tab-${i}`}
                hidden={active !== i}
              >
                {i === 0 ? (
                  <div className="[background:var(--fuse-card-bg)]">
                    <WindowChrome
                      figure={figureLabels[i] ?? ""}
                      route={STUDIO_ROUTES[i] ?? s.caption}
                      hasDark={Boolean(s.darkSrc)}
                      allowSplit
                      viewMode={viewMode}
                      onViewMode={setViewMode}
                      isEn={isEn}
                    />

                    {isSplit && s.darkSrc ? (
                      <div
                        ref={splitStageRef}
                        onPointerDown={(e) => {
                          setDraggingSplit(true);
                          updateSplitFromClientX(e.clientX);
                        }}
                        onPointerMove={(e) => {
                          if (draggingSplit) updateSplitFromClientX(e.clientX);
                        }}
                        onPointerUp={() => setDraggingSplit(false)}
                        onPointerLeave={() => setDraggingSplit(false)}
                        className="relative aspect-[1440/842] w-full cursor-ew-resize select-none overflow-hidden bg-[#091122]"
                      >
                        <Image
                          src={s.darkSrc}
                          fill
                          alt={s.alt}
                          sizes="(min-width: 1280px) 72rem, 100vw"
                          className="object-cover object-top"
                        />
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                        >
                          <Image
                            src={s.src}
                            fill
                            alt={s.alt}
                            sizes="(min-width: 1280px) 72rem, 100vw"
                            className="object-cover object-top"
                          />
                        </div>

                        <span className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-[#5A76A3]/35 bg-[#FCFDFF] px-2.5 py-1 text-xs font-medium text-[#12284C]">
                          {t.lightTag} ({splitPct}%)
                        </span>
                        <span className="pointer-events-none absolute bottom-3 right-3 rounded-md border border-[#6AA8FF]/45 bg-[#091122] px-2.5 py-1 text-xs font-medium text-[#F4F7FC]">
                          {t.darkTag} ({100 - splitPct}%)
                        </span>

                        <div
                          aria-hidden="true"
                          style={{ left: `${splitPct}%` }}
                          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#6AA8FF]"
                        >
                          <div className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#6AA8FF] bg-[#091122] text-[#F4F7FC] shadow-[0_6px_18px_rgb(9_17_34/0.45)]">
                            <MoveHorizontal className="size-4" aria-hidden="true" />
                          </div>
                        </div>

                        <input
                          type="range"
                          min={12}
                          max={88}
                          value={splitPct}
                          aria-label={t.splitAria}
                          onChange={(e) => setSplitPct(Number(e.target.value))}
                          className="sr-only"
                        />
                      </div>
                    ) : (
                      <div className="relative aspect-[1440/842] w-full overflow-hidden bg-[var(--clay-bg)]">
                        {renderDualImage(s, "(min-width: 1280px) 72rem, 100vw")}

                        {/* Highlight outline over the inspected Studio column */}
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute hidden rounded-lg border-2 border-[#6AA8FF] bg-[#6AA8FF]/10 transition-all duration-200 sm:block ${activeSpot.boxClass}`}
                        />

                        {WORKSPACE_HOTSPOTS.map((spot, idx) => {
                          const isSpotActive = hotspotIdx === idx;
                          return (
                            <button
                              key={spot.id}
                              type="button"
                              onClick={() => setHotspotIdx(idx)}
                              aria-pressed={isSpotActive}
                              aria-label={isEn ? spot.titleEn : spot.titleId}
                              style={{ left: spot.pinX, top: spot.pinY }}
                              className="group absolute z-10 hidden min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] sm:inline-flex"
                            >
                              <span
                                className={`inline-flex size-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-transform duration-150 group-hover:scale-110 ${
                                  isSpotActive
                                    ? "shadow-[0_6px_16px_rgb(9_17_34/0.35)] border-[#091122] bg-[#6AA8FF] text-[#091122]"
                                    : "shadow-[0_4px_12px_rgb(9_17_34/0.2)] border-[#9FB3D4]/50 bg-[#091122] text-[#F4F7FC]"
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Synchronized 3-column Studio annotation strip */}
                    <div className="grid divide-y divide-[#9FB3D4]/18 border-t border-[#9FB3D4]/18 bg-[#091122] md:grid-cols-3 md:divide-x md:divide-y-0">
                      {WORKSPACE_HOTSPOTS.map((spot, idx) => {
                        const isSpotActive = !isSplit && hotspotIdx === idx;
                        return (
                          <button
                            key={spot.id}
                            type="button"
                            onClick={() => {
                              if (isSplit) setViewMode("auto");
                              setHotspotIdx(idx);
                            }}
                            className={`flex min-h-11 flex-col gap-1 border-t-2 px-5 py-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6AA8FF] ${
                              isSpotActive ? "border-[#6AA8FF] bg-[#1A2947]" : "border-[transparent] hover:bg-[#111C33]"
                            }`}
                          >
                            <span className={`text-xs font-semibold ${isSpotActive ? "text-[#93C0FF]" : "text-[#9FB3D4]"}`}>
                              {isEn ? spot.codeEn : spot.codeId}
                            </span>
                            <span className="text-sm font-semibold text-[#F4F7FC]">
                              {isEn ? spot.titleEn : spot.titleId}
                            </span>
                            <span className="text-xs leading-relaxed text-[#9FB3D4]">
                              {isEn ? spot.bodyEn : spot.bodyId}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="grid divide-y divide-[#9FB3D4]/16 md:grid-cols-12 md:divide-x md:divide-y-0">
                    <div className="overflow-hidden bg-[#091122] md:col-span-6">
                      <WindowChrome
                        figure={figureLabels[i] ?? ""}
                        route={STUDIO_ROUTES[i] ?? s.caption}
                        hasDark={Boolean(s.darkSrc)}
                        allowSplit={false}
                        viewMode={viewMode}
                        onViewMode={setViewMode}
                        isEn={isEn}
                      />
                      <div className="relative aspect-[320/520] max-h-[540px] w-full overflow-hidden bg-[var(--clay-bg)]">
                        {renderDualImage(s, "(min-width: 768px) 34rem, 100vw")}
                      </div>
                    </div>

                    <div className="space-y-5 p-6 sm:p-8 md:col-span-6">
                      <div>
                        <p className="text-xs font-semibold text-[#93C0FF]">{figureLabels[i]}</p>
                        <h3 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-[#F4F7FC]">{s.caption}</h3>
                        <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-[#9FB3D4]">{s.alt}</p>
                      </div>

                      {i === 1 && (
                        <div className="rounded-lg border border-[#9FB3D4]/18 bg-[#091122] p-5">
                          <p className="text-xs font-semibold text-[#93C0FF]">{t.weightsTitle}</p>
                          <div className="mt-4 space-y-3">
                            {weightsList.map((w) => (
                              <div key={w.key} className="space-y-1">
                                <div className="flex items-baseline justify-between gap-2 text-xs">
                                  <span className="font-medium text-[#9FB3D4]">{w.label}</span>
                                  <span className="font-mono font-semibold tabular-nums text-[#F4F7FC]">{w.value}</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2947]">
                                  <div className="h-full rounded-full bg-[#6AA8FF]" style={{ width: `${w.pct}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#9FB3D4]/18 pt-3 text-xs text-[#9FB3D4]">
                            <span>
                              {t.scannersLabel}: {SCAN_TOOLS.join(", ")}
                            </span>
                            <span className="font-semibold text-[#93C0FF]">{t.gateRule}</span>
                          </div>
                        </div>
                      )}

                      {i === 2 && (
                        <div className="rounded-lg border border-[#9FB3D4]/18 bg-[#091122] p-5">
                          <p className="text-xs font-semibold text-[#93C0FF]">{t.crosswalkTitle}</p>
                          <p className="mt-1 text-xs text-[#9FB3D4]">{t.crosswalkHint}</p>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {GATE_MAPPING.map((g, gIdx) => {
                              const isMapped = crosswalkIdx === gIdx;
                              return (
                                <button
                                  key={g.nist}
                                  type="button"
                                  onClick={() => setCrosswalkIdx(gIdx)}
                                  className={`min-h-10 rounded-lg border px-2.5 font-mono text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                                    isMapped
                                      ? "border-[#6AA8FF] bg-[#6AA8FF] text-[#091122]"
                                      : "border-[#9FB3D4]/22 bg-[#111C33] text-[#F4F7FC] hover:border-[#6AA8FF]"
                                  }`}
                                >
                                  {g.nist}
                                </button>
                              );
                            })}
                          </div>

                          <dl className="mt-4 divide-y divide-[#9FB3D4]/16 border-t border-[#9FB3D4]/16 text-xs">
                            <div className="flex items-baseline justify-between gap-3 py-2.5">
                              <dt className="text-[#9FB3D4]">{t.stageLabel}</dt>
                              <dd className="font-semibold text-[#F4F7FC]">
                                {crosswalkIdx + 1}. {stageNames[crosswalkIdx]}
                              </dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 py-2.5">
                              <dt className="text-[#9FB3D4]">{t.isoLabel}</dt>
                              <dd className="font-mono font-semibold text-[#93C0FF]">{activeMapping.iso.join(", ")}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 py-2.5">
                              <dt className="text-[#9FB3D4]">{t.scopeLabel}</dt>
                              <dd className="text-[#9FB3D4]">{t.scopeValue}</dd>
                            </div>
                          </dl>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {current && (
          <div className="flex flex-col gap-1 border-t border-[#9FB3D4]/18 bg-[#091122] px-5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:px-6">
            <span className="text-xs font-medium text-[#93C0FF]">{figureLabels[active] ?? ""}</span>
            <p className="text-sm text-[#9FB3D4]">{current.alt}</p>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
