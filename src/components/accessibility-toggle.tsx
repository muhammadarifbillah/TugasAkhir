"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Accessibility, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

type FontSize = "sm" | "md" | "lg";

interface AccessibilityToggleProps {
  labels: {
    title: string;
    fontSize: string;
    contrast: string;
    contrastHigh: string;
    contrastNormal: string;
  };
}

function apply(size: FontSize, highContrast: boolean) {
  const root = document.documentElement;
  if (size === "md") root.removeAttribute("data-fontsize");
  else root.setAttribute("data-fontsize", size);
  if (highContrast) root.setAttribute("data-contrast", "high");
  else root.removeAttribute("data-contrast");
}

/**
 * localStorage-backed prefs read via `useSyncExternalStore`: the server snapshot
 * is always the default, so the first client render matches the server HTML and
 * the stored preference is applied right after hydration.
 */
const PREFS_EVENT = "a11y-prefs-change";

function subscribePrefs(cb: () => void) {
  window.addEventListener(PREFS_EVENT, cb);
  return () => window.removeEventListener(PREFS_EVENT, cb);
}

function readSize(): FontSize {
  const value = localStorage.getItem("a11y-fontsize");
  return value === "sm" || value === "lg" ? value : "md";
}

const readContrast = () => localStorage.getItem("a11y-contrast") === "high";

function writePref(key: string, value: string) {
  localStorage.setItem(key, value);
  window.dispatchEvent(new Event(PREFS_EVENT));
}

/** Header control for manual font-size and high-contrast preferences. */
export function AccessibilityToggle({ labels }: AccessibilityToggleProps) {
  const [open, setOpen] = useState(false);
  const fontSize = useSyncExternalStore(subscribePrefs, readSize, () => "md" as FontSize);
  const contrast = useSyncExternalStore(subscribePrefs, readContrast, () => false);
  const ref = useRef<HTMLDivElement>(null);

  // Reflect the stored preference on the document (no state update here).
  useEffect(() => {
    apply(fontSize, contrast);
  }, [fontSize, contrast]);

  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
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

  function setSize(size: FontSize) {
    writePref("a11y-fontsize", size);
    apply(size, contrast);
  }

  function toggleContrast() {
    const next = !contrast;
    writePref("a11y-contrast", next ? "high" : "normal");
    apply(fontSize, next);
  }

  const modified = fontSize !== "md" || contrast;

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="icon"
        className="relative border border-transparent hover:border-border/25"
        aria-label={labels.title}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <Accessibility className="size-4" />
        {modified && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary"
          />
        )}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label={labels.title}
          className="card-elevated absolute end-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-border/25 bg-popover p-3 text-popover-foreground"
        >
          <p className="mb-2 text-xs font-semibold">{labels.title}</p>

          <p className="mb-1 text-[11px] text-muted-foreground">{labels.fontSize}</p>
          <div className="mb-3 flex rounded-md border border-border/25 bg-muted/65 p-0.5">
            {(["sm", "md", "lg"] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSize(size)}
                aria-pressed={fontSize === size}
                className={`flex-1 rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  fontSize === size
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgb(10_21_51/0.1)] ring-1 ring-primary/35"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {size === "sm" ? "A-" : size === "md" ? "A" : "A+"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleContrast}
            aria-pressed={contrast}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>{labels.contrast}</span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span>{contrast ? labels.contrastHigh : labels.contrastNormal}</span>
              <span
                aria-hidden="true"
                className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  contrast ? "justify-end bg-primary" : "justify-start bg-muted-foreground/30"
                }`}
              >
                <span className="flex size-3 items-center justify-center rounded-full bg-card">
                  {contrast && <Check className="size-2 text-primary" />}
                </span>
              </span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
