"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { SectionTitle } from "../landing-section";
import type { StudioShot } from "../landing-data";
import { nextTab } from "./verdict-logic";

export interface StudioSurfaceLabels {
  label: string;
  dark: string;
  light: string;
}

/** One frame, three tabs: the workspace, the scan panel and the NIST-to-ISO mapping panel. */
export function StudioSection({
  title,
  lede,
  shots,
  surfaceLabels = { label: "Tema ruang kerja", dark: "Gelap", light: "Cerah" },
}: {
  title: string;
  lede: string;
  shots: readonly StudioShot[];
  surfaceLabels?: StudioSurfaceLabels;
}) {
  const [selected, setSelected] = useState(0);
  const [surface, setSurface] = useState<"dark" | "light">("light");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const shot = shots[selected] ?? shots[0];
  if (!shot) return null;
  const landscape = shot.width > shot.height;
  const imgSrc = surface === "dark" ? shot.darkSrc : shot.src;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = nextTab(selected, event.key, shots.length);
    setSelected(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="studio" className="scroll-mt-0 border-t border-border/30 bg-background py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-6 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <SectionTitle>{title}</SectionTitle>
          </div>
          <div className="lg:col-span-6">
            <p className="max-w-[52ch] border-l-2 border-border/60 pl-5 text-base leading-relaxed text-muted-foreground sm:text-lg">{lede}</p>
          </div>
        </div>

        <div className="audit-stage mt-10 overflow-hidden rounded-3xl border-2 border-border/55 p-3 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div role="tablist" aria-label={title} onKeyDown={onKeyDown} className="flex flex-1 flex-wrap gap-2 rounded-xl border border-border/45 bg-card p-1.5 shadow-[var(--fuse-shadow-soft)]">
              {shots.map((s, i) => {
                const isSelected = i === selected;
                return (
                  <button
                    key={s.src}
                    ref={(el) => {
                      tabs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`studio-tab-${i}`}
                    aria-selected={isSelected}
                    aria-controls="studio-panel"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setSelected(i)}
                    className={`min-h-11 flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      isSelected ? "bg-primary text-primary-foreground shadow-[var(--fuse-shadow-soft)]" : "text-muted-foreground hover:bg-secondary/75 hover:text-foreground"
                    }`}
                  >
                    {s.caption}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label={surfaceLabels.label}
              className="inline-flex shrink-0 self-start rounded-xl border border-border/45 bg-card p-1.5 shadow-[var(--fuse-shadow-soft)] lg:self-auto"
            >
              <button
                type="button"
                aria-pressed={surface === "light"}
                onClick={() => setSurface("light")}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  surface === "light" ? "bg-primary text-primary-foreground shadow-[var(--fuse-shadow-soft)]" : "text-muted-foreground hover:bg-secondary/75 hover:text-foreground"
                }`}
              >
                <Sun className="size-3.5" aria-hidden="true" />
                <span>{surfaceLabels.light}</span>
              </button>
              <button
                type="button"
                aria-pressed={surface === "dark"}
                onClick={() => setSurface("dark")}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  surface === "dark" ? "bg-primary text-primary-foreground shadow-[var(--fuse-shadow-soft)]" : "text-muted-foreground hover:bg-secondary/75 hover:text-foreground"
                }`}
              >
                <Moon className="size-3.5" aria-hidden="true" />
                <span>{surfaceLabels.dark}</span>
              </button>
            </div>
          </div>

          <div role="tabpanel" id="studio-panel" aria-labelledby={`studio-tab-${selected}`} className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className={landscape ? "lg:col-span-4 lg:px-2" : "lg:col-span-6 lg:px-4"}>
              {shot.detail && <p className="text-base leading-relaxed text-foreground">{shot.detail}</p>}
              {shot.highlights && shot.highlights.length > 0 && (
                <ul className="mt-5 space-y-2.5 border-t border-border/35 pt-4">
                  {shot.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-base leading-snug text-muted-foreground sm:text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* The workspace shot is landscape; the two panels preserve full vertical aspect without clipping. */}
            <div className={landscape ? "landing-spotlight lg:col-span-8" : "landing-spotlight lg:col-span-6"}>
              {landscape ? (
                <div className="overflow-hidden rounded-2xl border-2 border-border/60 bg-card shadow-[var(--fuse-shadow-soft)]">
                  <Image
                    key={`${shot.src}-${surface}`}
                    src={imgSrc}
                    alt={shot.alt}
                    width={shot.width}
                    height={shot.height}
                    sizes="(min-width: 1024px) 720px, 100vw"
                    className="block h-auto w-full"
                  />
                </div>
              ) : (
                <div className="mx-auto w-full max-w-[21rem] overflow-hidden rounded-2xl border-2 border-border/60 bg-card shadow-[var(--fuse-shadow-soft)]">
                  <Image
                    key={`${shot.src}-${surface}`}
                    src={imgSrc}
                    alt={shot.alt}
                    width={shot.width}
                    height={shot.height}
                    sizes="(min-width: 1024px) 336px, 90vw"
                    className="block h-auto w-full"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
