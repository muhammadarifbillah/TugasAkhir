"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useResolvedWorkspaceSurface,
  useWorkspaceSurfacePref,
} from "@/components/workspace-surface-provider";
import {
  setWorkspaceSurfacePref,
  type WorkspaceSurfacePref,
} from "@/lib/workspace-surface";
import { cn } from "@/lib/utils";

export interface WorkspaceSurfaceLabels {
  title: string;
  dark: string;
  light: string;
  system: string;
}

/** Header & mobile-menu control to switch workspace surface between Dark, Light, and System. */
export function WorkspaceSurfaceToggle({
  labels,
  variant = "popover",
}: {
  labels: WorkspaceSurfaceLabels;
  variant?: "popover" | "inline";
}) {
  const pref = useWorkspaceSurfacePref();
  const resolved = useResolvedWorkspaceSurface();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const options: { value: WorkspaceSurfacePref; label: string; Icon: typeof Moon }[] = [
    { value: "dark", label: labels.dark, Icon: Moon },
    { value: "light", label: labels.light, Icon: Sun },
    { value: "system", label: labels.system, Icon: Monitor },
  ];

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }
    wasOpenRef.current = true;
    function onDown(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (variant === "inline") {
    return (
      <div
        role="group"
        aria-label={labels.title}
        className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-muted/65 p-0.5"
      >
        {options.map(({ value, label, Icon }) => {
          const active = pref === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setWorkspaceSurfacePref(value)}
              aria-pressed={active}
              title={label}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-card text-foreground shadow-[0_1px_2px_rgb(9_17_34/0.12)] ring-1 ring-primary/35"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = resolved === "light" ? Sun : Moon;

  return (
    <div className="relative" ref={wrapRef}>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon"
        className="relative border border-transparent hover:border-[var(--border-subtle)]"
        aria-label={labels.title}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={labels.title}
        onClick={() => setOpen((v) => !v)}
      >
        <ActiveIcon className="size-4" aria-hidden="true" />
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label={labels.title}
          className="card-elevated absolute end-0 top-[calc(100%+6px)] z-50 w-44 rounded-xl border border-[var(--border-subtle)] bg-popover p-1.5 text-popover-foreground"
        >
          <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {labels.title}
          </p>
          <div className="mt-0.5 flex flex-col gap-0.5">
            {options.map(({ value, label, Icon }) => {
              const active = pref === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setWorkspaceSurfacePref(value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "text-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="flex-1 text-start">{label}</span>
                  {active && <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
