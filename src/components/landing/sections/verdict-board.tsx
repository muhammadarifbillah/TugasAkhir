"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { CheckCircle2, Lock, XCircle } from "lucide-react";
import { fmt } from "@/lib/format";
import type { LoopGate } from "../landing-data";
import { nextTab, statusOf } from "./verdict-logic";

export interface VerdictBoardLabels {
  hint: string;
  substeps: string;
  substepsTitle: string;
  statusPass: string;
  statusFail: string;
  statusLocked: string;
  exampleNote: string;
  nist: string;
  iso: string;
  artifact: string;
  returnLabel: string;
  returnNote: string;
}

const num = (i: number) => `/${String(i + 1).padStart(2, "0")}`;

export function VerdictBoard({ gates, labels }: { gates: readonly LoopGate[]; labels: VerdictBoardLabels }) {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const gate = gates[selected] ?? gates[0];
  if (!gate) return null;

  const meta = {
    pass: { label: labels.statusPass, Icon: CheckCircle2, cls: "text-success", dot: "bg-success" },
    fail: { label: labels.statusFail, Icon: XCircle, cls: "text-danger", dot: "bg-danger" },
    locked: { label: labels.statusLocked, Icon: Lock, cls: "text-warning", dot: "bg-warning" },
  } as const;
  const active = meta[statusOf(selected)];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = nextTab(selected, event.key, gates.length);
    setSelected(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="syn-band-dark audit-frame audit-board-surface rounded-3xl bg-fuse-ink p-5 text-foreground sm:p-7 lg:p-8">
      <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between">
        <p className="text-sm text-muted-foreground">{labels.hint}</p>
        <p className="text-xs text-muted-foreground">{labels.exampleNote}</p>
      </div>

      <div className="mt-6">
        {/* One stepper row: a connector runs behind the five gates; names show from md, phones keep number + status. */}
        <div className="relative">
          <span data-connector aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-7 h-1 overflow-hidden rounded-full bg-border/35">
            <span className="block h-full w-3/5 bg-primary" />
          </span>
          <div
            role="tablist"
            aria-orientation="horizontal"
            aria-label={labels.hint}
            data-stepper="gates"
            onKeyDown={onKeyDown}
            className="relative grid grid-cols-5 gap-2 sm:gap-3"
          >
            {gates.map((g, i) => {
              const isSelected = i === selected;
              const status = statusOf(i);
              const s = meta[status];
              return (
                <button
                  key={g.code}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`gate-tab-${g.code}`}
                  data-status={status}
                  aria-selected={isSelected}
                  aria-controls={`gate-panel-${g.code}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setSelected(i)}
                  className={`flex min-h-14 flex-col items-center gap-2 rounded-2xl px-1 pb-3 text-center transition-[background-color,color,box-shadow] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    isSelected ? "bg-primary/10 text-foreground ring-1 ring-inset ring-border/45 shadow-[var(--fuse-sheen,none)]" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
                  }`}
                >
                  <span
                    className={`flex size-14 items-center justify-center rounded-full border-2 bg-fuse-ink font-mono text-base font-semibold tabular-nums ${
                      isSelected ? "border-primary text-primary" : `border-border/50 ${s.cls}`
                    }`}
                  >
                    {num(i)}
                  </span>
                  <span className="sr-only md:not-sr-only md:block md:text-sm md:font-semibold md:leading-snug md:text-foreground">{g.title}</span>
                  <span className="sr-only md:not-sr-only md:block md:text-xs md:text-muted-foreground">
                    {fmt(labels.substeps, { count: g.steps.length })}
                  </span>
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold ${s.cls}`}>
                    <s.Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only md:not-sr-only">{s.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`gate-panel-${gate.code}`}
          aria-labelledby={`gate-tab-${gate.code}`}
          aria-live="polite"
          className="syn-card-paper mt-6 grid gap-6 rounded-2xl border-2 border-border/55 p-6 sm:p-7"
        >
          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/30 pb-4">
                <h3 className="font-sans text-xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-2xl">
                  <span aria-hidden="true" className="mr-2 font-mono text-base font-normal text-primary tabular-nums">{num(selected)}</span>
                  {gate.title}
                </h3>
                <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${active.cls}`}>
                  <active.Icon className="size-4 shrink-0" aria-hidden="true" />
                  {active.label}
                </span>
              </div>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{gate.why}</p>

              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-border/45 bg-card p-3.5 shadow-[var(--fuse-sheen,none)] transition-colors hover:border-border/75">
                  <dt className="text-xs text-muted-foreground">{labels.nist}</dt>
                  <dd className="mt-1 font-mono text-xs font-medium text-foreground">{gate.nist.join(", ")}</dd>
                </div>
                <div className="rounded-xl border border-border/45 bg-card p-3.5 shadow-[var(--fuse-sheen,none)] transition-colors hover:border-border/75">
                  <dt className="text-xs text-muted-foreground">{labels.iso}</dt>
                  <dd className="mt-1 font-mono text-xs font-medium text-foreground">{gate.iso.join(", ")}</dd>
                </div>
                <div className="rounded-xl border border-border/45 bg-card p-3.5 shadow-[var(--fuse-sheen,none)] transition-colors hover:border-border/75 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">{labels.artifact}</dt>
                  <dd className="mt-1 text-sm text-foreground">{gate.artifact}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 border-t border-border/30 pt-5">
              <h4 className="text-sm font-semibold text-foreground">{labels.substepsTitle}</h4>
              <ul className="mt-2 divide-y divide-border/25">
                {gate.steps.map((s) => (
                  <li key={s.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                    <span className="inline-flex items-center gap-2 text-foreground">
                      <span className={`size-1.5 shrink-0 rounded-full ${active.dot}`} aria-hidden="true" />
                      <span>{s.label}</span>
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{[...s.nist, ...s.iso].join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-5 rounded-xl border border-border/30 bg-muted/75 px-4 py-3 text-base leading-relaxed text-muted-foreground sm:text-sm">
              <span className="font-semibold text-foreground">{labels.returnLabel}.</span> {labels.returnNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
