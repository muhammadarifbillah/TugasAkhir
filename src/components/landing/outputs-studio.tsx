"use client";

import { useState, type ReactNode } from "react";
import { MotionConfig, m } from "motion/react";

export interface OutputsStudioProps {
  labels: {
    tabOutputs: string;
    tabTools: string;
    tabListLabel: string;
  };
  outputsSlot: ReactNode;
  toolsSlot: ReactNode;
}

/**
 * Unified interactive outputs studio pairing the 6 deliverable specs and 6 studio tool volumes.
 */
export function OutputsStudio({ labels, outputsSlot, toolsSlot }: OutputsStudioProps) {
  const [active, setActive] = useState<"outputs" | "tools">("outputs");

  return (
    <MotionConfig reducedMotion="user">
      <div className="overflow-hidden rounded-xl border border-[#B8C4D9]/14 bg-[#090C12] text-[#F7F8FA] shadow-[0_18px_44px_-24px_rgb(9_12_18/0.85)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6 border-[#B8C4D9]/12 bg-[#111723]">
          <div
            role="tablist"
            aria-label={labels.tabListLabel}
            className="inline-flex flex-wrap rounded-lg border p-1 border-[#B8C4D9]/16 bg-[#090C12]"
          >
            {(
              [
                { id: "outputs", label: labels.tabOutputs },
                { id: "tools", label: labels.tabTools },
              ] as const
            ).map((t) => {
              const isSelected = active === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`outputs-studio-tab-${t.id}`}
                  aria-selected={isSelected}
                  aria-controls={`outputs-studio-panel-${t.id}`}
                  onClick={() => setActive(t.id)}
                  className={`relative z-0 min-h-10 rounded-md px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6AA8FF] ${
                    isSelected
                      ? "font-semibold text-[#090C12]"
                      : "text-[#B8C4D9] hover:text-[#F7F8FA]"
                  }`}
                >
                  {isSelected && (
                    <m.span
                      layoutId="outputs-stage-pill"
                      transition={{ type: "spring", bounce: 0.16, duration: 0.36 }}
                      className="absolute inset-0 -z-10 rounded-md bg-[#6AA8FF]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          <span className="hidden text-xs font-medium sm:inline text-[#B8C4D9]">
            {labels.tabListLabel}
          </span>
        </div>

        <div
          role="tabpanel"
          id="outputs-studio-panel-outputs"
          aria-labelledby="outputs-studio-tab-outputs"
          hidden={active !== "outputs"}
        >
          {outputsSlot}
        </div>

        <div
          role="tabpanel"
          id="outputs-studio-panel-tools"
          aria-labelledby="outputs-studio-tab-tools"
          hidden={active !== "tools"}
        >
          {toolsSlot}
        </div>
      </div>
    </MotionConfig>
  );
}
