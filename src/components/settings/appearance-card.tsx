"use client";

import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useResolvedWorkspaceSurface,
  useWorkspaceSurfacePref,
} from "@/components/workspace-surface-provider";
import { setWorkspaceSurfacePref, type WorkspaceSurfacePref } from "@/lib/workspace-surface";
import { cn } from "@/lib/utils";

export interface AppearanceLabels {
  title: string;
  description: string;
  dark: string;
  darkDesc: string;
  light: string;
  lightDesc: string;
  system: string;
  systemDesc: string;
}

/** Settings card for choosing Dark (Starlight Cobalt), Light (Porcelain Citadel), or System polarity. */
export function AppearanceCard({ labels }: { labels: AppearanceLabels }) {
  const pref = useWorkspaceSurfacePref();
  const resolved = useResolvedWorkspaceSurface();

  const options: {
    value: WorkspaceSurfacePref;
    label: string;
    desc: string;
    Icon: typeof Moon;
  }[] = [
    { value: "dark", label: labels.dark, desc: labels.darkDesc, Icon: Moon },
    { value: "light", label: labels.light, desc: labels.lightDesc, Icon: Sun },
    { value: "system", label: labels.system, desc: labels.systemDesc, Icon: Monitor },
  ];

  return (
    <Card>
      <CardHeader className="fuse-card-header pb-3.5">
        <CardTitle className="flex items-center gap-2 text-base">
          <Palette className="size-4 text-primary" aria-hidden="true" />
          {labels.title}
        </CardTitle>
        <CardDescription className="text-xs">{labels.description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <div role="group" aria-label={labels.title} className="grid gap-3 sm:grid-cols-3">
          {options.map(({ value, label, desc, Icon }) => {
            const active = pref === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setWorkspaceSurfacePref(value)}
                className={cn(
                  "flex flex-col rounded-xl border p-3 text-left transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)] shadow-[0_10px_24px_-16px_var(--fuse-glow)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] hover:border-[var(--border-strong)] hover:bg-secondary/50 hover:shadow-[var(--fuse-shadow-soft)]",
                )}
              >
                {/* Visual mini-preview swatch showing canvas + card + primary pill polarity */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "mb-3 flex h-14 w-full overflow-hidden rounded-lg border",
                    value === "dark"
                      ? "border-[#5A76A3]/55 bg-[#091122]"
                      : value === "light"
                        ? "border-[#5A76A3]/40 bg-[#EEF4FC]"
                        : "border-[var(--border-strong)] bg-background",
                  )}
                >
                  {value === "dark" && (
                    <div className="flex h-full w-full items-center gap-2 p-2">
                      <span className="h-full w-5 rounded bg-[#111C33] border border-[#5A76A3]/45" />
                      <div className="flex flex-1 flex-col gap-1.5 rounded bg-[#111C33] p-1.5 border border-[#5A76A3]/40">
                        <span className="h-1.5 w-10 rounded-full bg-[#F4F7FC]/75" />
                        <span className="h-1.5 w-6 rounded-full bg-[#6AA8FF]" />
                      </div>
                    </div>
                  )}
                  {value === "light" && (
                    <div className="flex h-full w-full items-center gap-2 p-2">
                      <span className="h-full w-5 rounded bg-[#12284C]" />
                      <div className="flex flex-1 flex-col gap-1.5 rounded bg-[#FCFDFF] p-1.5 border border-[#12284C]/25">
                        <span className="h-1.5 w-10 rounded-full bg-[#12284C]/80" />
                        <span className="h-1.5 w-6 rounded-full bg-[#1D4ED8]" />
                      </div>
                    </div>
                  )}
                  {value === "system" && (
                    <div className="grid h-full w-full grid-cols-2">
                      <div className="flex flex-col justify-center gap-1 bg-[#091122] p-2">
                        <span className="h-1.5 w-7 rounded-full bg-[#F4F7FC]/70" />
                        <span className="h-1.5 w-4 rounded-full bg-[#6AA8FF]" />
                      </div>
                      <div className="flex flex-col justify-center gap-1 bg-[#EEF4FC] p-2 border-l border-[#5A76A3]/35">
                        <span className="h-1.5 w-7 rounded-full bg-[#12284C]/80" />
                        <span className="h-1.5 w-4 rounded-full bg-[#1D4ED8]" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Icon
                    className={cn("size-3.5 shrink-0", active ? "text-[var(--accent-mid)]" : "text-muted-foreground")}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-sm font-semibold text-foreground">{label}</span>
                  {active && (
                    <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-2.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {desc}
                  {value === "system" && (
                    <span className="ms-1 font-mono text-[10.5px] text-[var(--accent-ink)]">
                      ({resolved === "light" ? labels.light : labels.dark})
                    </span>
                  )}
                </p>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
