"use client";

import { useEffect, useRef } from "react";
import { ARTIFACT_IDS, HOTSPOT_IDS } from "./content";
import { CORRIDOR, STATION_Z } from "./facts";

interface MiniMapProps {
  open: boolean;
  onToggle: () => void;
  onJumpStage: (stageIndex: number) => void;
  getPose: () => { z: number; x: number; yaw: number } | undefined;
  beats: readonly { readonly id: string; readonly title: string }[];
  activeStage: number;
  sealedStages: readonly boolean[];
  visitedIds: readonly string[];
  mapLabel: string;
  sealsText: string;
  ariaLabel?: string;
}

const Z_SPAN = CORRIDOR.zFront - CORRIDOR.zBack;

function zToSvgY(z: number) {
  return 16 + ((CORRIDOR.zFront - z) / Z_SPAN) * 188;
}

function xToSvgX(x: number) {
  return 44 + (Math.max(-6.5, Math.min(6.5, x)) / 6.5) * 28;
}

export function LorongMiniMap({
  open,
  onToggle,
  onJumpStage,
  getPose,
  beats,
  activeStage,
  sealedStages,
  visitedIds,
  mapLabel,
  sealsText,
  ariaLabel,
}: MiniMapProps) {
  const arrowRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let lastTransform = "";
    const sync = () => {
      const pose = getPose();
      if (pose && arrowRef.current) {
        const px = xToSvgX(pose.x).toFixed(1);
        const py = zToSvgY(pose.z).toFixed(1);
        const deg = ((pose.yaw * 180) / Math.PI).toFixed(1);
        const nextTransform = `translate(${px}, ${py}) rotate(${deg})`;
        if (nextTransform !== lastTransform) {
          lastTransform = nextTransform;
          arrowRef.current.setAttribute("transform", nextTransform);
        }
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [getPose, open]);

  const visitedSet = new Set(visitedIds);
  const visitedCount = HOTSPOT_IDS.filter((id) => visitedSet.has(id)).length + ARTIFACT_IDS.filter((id) => visitedSet.has(id)).length;
  const totalCount = HOTSPOT_IDS.length + ARTIFACT_IDS.length;

  return (
    <div className="pointer-events-auto flex flex-col-reverse items-end gap-2">
      {open && (
        <div className="w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#A3B0A8]/22 bg-[#16151A]/94 p-3 shadow-[0_18px_42px_rgba(0,0,0,0.48)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#A3B0A8]/15 pb-2">
            <span className="whitespace-nowrap font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F4F7F5]">
              {mapLabel}
            </span>
            <span className="whitespace-nowrap font-mono text-[11px] tracking-[0.06em] text-[#A3B0A8]">
              {sealsText}
            </span>
          </div>

          <div className="mt-2.5 flex items-start gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 88 220"
              className="h-44 w-[70px] shrink-0 rounded-xl border border-[#A3B0A8]/18 bg-[#1F2326]/90"
            >
              {/* Corridor walls */}
              <rect x="10" y="10" width="68" height="200" rx="4" fill="none" stroke="#A3B0A8" strokeOpacity="0.22" strokeWidth="1" />
              {/* Dual fiber optic river lines */}
              <line x1="41" y1="16" x2="41" y2="204" stroke="#D8A66C" strokeOpacity="0.55" strokeWidth="1.5" />
              <line x1="47" y1="16" x2="47" y2="204" stroke="#2AC66A" strokeOpacity="0.55" strokeWidth="1.5" />

              {/* Stage bays 01..05 */}
              {STATION_Z.map((sz, i) => {
                const y = zToSvgY(sz);
                const sealed = Boolean(sealedStages[i]);
                const active = activeStage === i;
                return (
                  <g key={beats[i]?.id ?? i}>
                    <line
                      x1="14"
                      y1={y}
                      x2="74"
                      y2={y}
                      stroke={sealed ? "#2AC66A" : active ? "#F4F7F5" : "#A3B0A8"}
                      strokeOpacity={sealed || active ? 0.55 : 0.2}
                      strokeDasharray={sealed ? undefined : "2 2"}
                      strokeWidth="1"
                    />
                    <rect
                      x="11"
                      y={y - 6}
                      width="10"
                      height="12"
                      rx="2"
                      fill={sealed ? "#2AC66A" : "#D8A66C"}
                      fillOpacity={active ? 0.55 : 0.25}
                    />
                    <rect
                      x="67"
                      y={y - 6}
                      width="10"
                      height="12"
                      rx="2"
                      fill={sealed ? "#2AC66A" : "#5FBF8F"}
                      fillOpacity={active ? 0.55 : 0.25}
                    />
                    <circle
                      cx="44"
                      cy={y}
                      r={sealed || active ? 3.2 : 2.3}
                      fill={sealed ? "#2AC66A" : active ? "#02D564" : "#1F2326"}
                      stroke={sealed ? "#8DE0B4" : "#A3B0A8"}
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}

              {/* Visitor live reticle + gaze wedge */}
              <g ref={arrowRef} transform={`translate(44, ${zToSvgY(0).toFixed(1)})`}>
                <path d="M 0 -2 L -8 -16 A 16 16 0 0 1 8 -16 Z" fill="#F4F7F5" fillOpacity="0.22" />
                <polygon points="0,-6 4,4 0,2 -4,4" fill="#F4F7F5" stroke="#16151A" strokeWidth="1" />
              </g>
            </svg>

            <nav aria-label={ariaLabel ?? mapLabel} className="flex min-w-0 flex-1 flex-col gap-1">
              {beats.map((b, i) => {
                const sealed = Boolean(sealedStages[i]);
                const active = activeStage === i;
                const num = String(i + 1).padStart(2, "0");
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onJumpStage(i)}
                    aria-current={active ? "step" : undefined}
                    title={`${num} ${b.title}`}
                    className={`flex min-h-8 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#02D564] ${
                      active
                        ? "border-[#A3B0A8]/50 bg-[#1F2326] text-[#F4F7F5]"
                        : "border-[#A3B0A8]/15 bg-[#16151A]/92 text-[#A3B0A8] hover:border-[#A3B0A8]/40 hover:text-[#F4F7F5]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={`shrink-0 font-mono text-[11px] font-semibold ${active ? "text-[#2AC66A]" : "text-[#A3B0A8]/85"}`}>
                        {num}
                      </span>
                      <span className="truncate font-sans text-[11px] font-medium leading-tight">{b.title}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-block size-2 shrink-0 rounded-full ${
                        sealed ? "bg-[#2AC66A]" : active ? "bg-[#02D564]" : "bg-[#A3B0A8]/30"
                      }`}
                    />
                  </button>
                );
              })}
              <p className="mt-1 text-right font-mono text-[11px] text-[#A3B0A8]/85">
                {visitedCount}/{totalCount}
              </p>
            </nav>
          </div>
        </div>
      )}

      <button
        type="button"
        data-lorong-map=""
        aria-expanded={open}
        aria-label={mapLabel}
        onClick={onToggle}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#A3B0A8]/25 bg-[#16151A]/94 px-3.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F4F7F5] shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-colors hover:border-[#A3B0A8]/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#02D564]"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 text-[#2AC66A]" fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2" y="2.5" width="12" height="11" rx="2" />
          <path d="M5.5 2.5v11M10.5 2.5v11M2 8h12" />
        </svg>
        <span className="hidden sm:inline">{mapLabel}</span>
        <span className="rounded-full bg-[#1F2326] px-2 py-0.5 text-[11px] text-[#8DE0B4]">{sealsText}</span>
      </button>
    </div>
  );
}
