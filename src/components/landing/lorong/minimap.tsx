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
        <div className="w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#E0C58E]/32 bg-[#0A1533]/94 p-3 shadow-[0_18px_42px_rgba(0,0,0,0.48)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#E0C58E]/18 pb-2">
            <span className="whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E0C58E]">
              {mapLabel}
            </span>
            <span className="whitespace-nowrap font-mono text-[10px] tracking-[0.06em] text-[#8DE0B4]">
              {sealsText}
            </span>
          </div>

          <div className="mt-2.5 flex items-start gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 88 220"
              className="h-44 w-[70px] shrink-0 rounded-xl border border-[#B9C3D8]/18 bg-[#112250]/90"
            >
              {/* Corridor walls */}
              <rect x="10" y="10" width="68" height="200" rx="4" fill="none" stroke="#B9C3D8" strokeOpacity="0.22" strokeWidth="1" />
              {/* Dual fiber optic river lines */}
              <line x1="41" y1="16" x2="41" y2="204" stroke="#E0C58E" strokeOpacity="0.5" strokeWidth="1.5" />
              <line x1="47" y1="16" x2="47" y2="204" stroke="#5FBF8F" strokeOpacity="0.5" strokeWidth="1.5" />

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
                      stroke={sealed ? "#5FBF8F" : active ? "#E0C58E" : "#B9C3D8"}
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
                      fill={sealed ? "#5FBF8F" : "#E0C58E"}
                      fillOpacity={active ? 0.55 : 0.25}
                    />
                    <rect
                      x="67"
                      y={y - 6}
                      width="10"
                      height="12"
                      rx="2"
                      fill={sealed ? "#5FBF8F" : "#5FBF8F"}
                      fillOpacity={active ? 0.55 : 0.25}
                    />
                    <circle
                      cx="44"
                      cy={y}
                      r={sealed || active ? 3.2 : 2.3}
                      fill={sealed ? "#5FBF8F" : active ? "#E0C58E" : "#112250"}
                      stroke={sealed ? "#8DE0B4" : "#E0C58E"}
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}

              {/* Visitor live reticle + gaze wedge */}
              <g ref={arrowRef} transform={`translate(44, ${zToSvgY(0).toFixed(1)})`}>
                <path d="M 0 -2 L -8 -16 A 16 16 0 0 1 8 -16 Z" fill="#F0DCAD" fillOpacity="0.22" />
                <polygon points="0,-6 4,4 0,2 -4,4" fill="#F0DCAD" stroke="#0A1533" strokeWidth="1" />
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
                    className={`flex min-h-8 items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E0C58E] ${
                      active
                        ? "border-[#E0C58E]/75 bg-[#112250] text-[#F5F0EA]"
                        : "border-[#B9C3D8]/15 bg-[#0A1533]/92 text-[#B9C3D8] hover:border-[#E0C58E]/50 hover:text-[#F5F0EA]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={`shrink-0 font-mono text-[10px] font-semibold ${active ? "text-[#E0C58E]" : "text-[#B9C3D8]/85"}`}>
                        {num}
                      </span>
                      <span className="truncate font-sans text-[11px] font-medium leading-tight">{b.title}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-block size-2 shrink-0 rounded-full ${
                        sealed ? "bg-[#5FBF8F]" : active ? "bg-[#E0C58E]" : "bg-[#B9C3D8]/30"
                      }`}
                    />
                  </button>
                );
              })}
              <p className="mt-1 text-right font-mono text-[9px] text-[#B9C3D8]/85">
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
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#E0C58E]/40 bg-[#0A1533]/94 px-3.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5F0EA] shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-colors hover:border-[#E0C58E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C58E]"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 text-[#E0C58E]" fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2" y="2.5" width="12" height="11" rx="2" />
          <path d="M5.5 2.5v11M10.5 2.5v11M2 8h12" />
        </svg>
        <span className="hidden sm:inline">{mapLabel}</span>
        <span className="rounded-full bg-[#112250] px-2 py-0.5 text-[9px] text-[#8DE0B4]">{sealsText}</span>
      </button>
    </div>
  );
}
