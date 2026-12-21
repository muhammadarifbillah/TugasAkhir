"use client";

import { useEffect, useRef } from "react";
import mermaid from "mermaid";
import { useResolvedWorkspaceSurface } from "@/components/workspace-surface-provider";
import { sanitizeMermaid } from "@/lib/mermaid";

interface MermaidDiagramProps {
  code: string;
  id: string;
  /** "fullscreen" makes the rendered SVG scale to fill the available area. */
  variant?: "inline" | "fullscreen";
}

/** Diagram colours from the app palette: obsidian/graphite (dark) or porcelain/sage (light) with botanical emerald borders. */
const FUSE_MERMAID_DARK = {
  darkMode: true,
  background: "#16151A",
  primaryColor: "#1F2326",
  primaryTextColor: "#F4F7F5",
  primaryBorderColor: "#2AC66A",
  lineColor: "#A3B0A8",
  secondaryColor: "#16151A",
  secondaryTextColor: "#F4F7F5",
  tertiaryColor: "#070709",
  tertiaryTextColor: "#F4F7F5",
  nodeBorder: "#2AC66A",
  clusterBkg: "#070709",
  clusterBorder: "#5E6B64",
  edgeLabelBackground: "#16151A",
  textColor: "#F4F7F5",
  actorBkg: "#1F2326",
  actorBorder: "#2AC66A",
  actorTextColor: "#F4F7F5",
  signalColor: "#A3B0A8",
  signalTextColor: "#F4F7F5",
  noteBkgColor: "#0C502D",
  noteBorderColor: "#2AC66A",
  noteTextColor: "#F4F7F5",
  labelBoxBkgColor: "#16151A",
  labelBoxBorderColor: "#5E6B64",
  labelTextColor: "#F4F7F5",
};

const FUSE_MERMAID_LIGHT = {
  darkMode: false,
  background: "#FCFEFD",
  primaryColor: "#EBF3EE",
  primaryTextColor: "#0B140F",
  primaryBorderColor: "#047842",
  lineColor: "#45554C",
  secondaryColor: "#F6FAF7",
  secondaryTextColor: "#0B140F",
  tertiaryColor: "#EFF5F1",
  tertiaryTextColor: "#0B140F",
  nodeBorder: "#047842",
  clusterBkg: "#F3F8F5",
  clusterBorder: "#65776E",
  edgeLabelBackground: "#FCFEFD",
  textColor: "#0B140F",
  actorBkg: "#EBF3EE",
  actorBorder: "#047842",
  actorTextColor: "#0B140F",
  signalColor: "#45554C",
  signalTextColor: "#0B140F",
  noteBkgColor: "#F3F8F5",
  noteBorderColor: "#047842",
  noteTextColor: "#0B140F",
  labelBoxBkgColor: "#FCFEFD",
  labelBoxBorderColor: "#65776E",
  labelTextColor: "#0B140F",
};

export function MermaidDiagram({ code, id, variant = "inline" }: MermaidDiagramProps) {
  const ref = useRef<HTMLDivElement>(null);
  const surface = useResolvedWorkspaceSurface();

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      fontFamily: "var(--font-inter)",
      theme: "base",
      themeVariables: surface === "light" ? FUSE_MERMAID_LIGHT : FUSE_MERMAID_DARK,
      // mermaid 12 switched the defaults to ELK + the "neo" look; pin the layout
      // and look the FUSE palette was designed for.
      layout: "dagre",
      look: "classic",
      // On a parse failure we want a rejected promise (handled below) instead
      // of Mermaid injecting its own "Syntax error" graphic.
      suppressErrorRendering: true,
    });
    if (!ref.current) return;

    let cancelled = false;
    const baseId = `mmd-${id}-${Math.random().toString(36).slice(2, 8)}`;

    const renderCandidate = async (candidate: string, attempt: number): Promise<string> => {
      await mermaid.parse(candidate);
      const { svg } = await mermaid.render(`${baseId}-${attempt}`, candidate);
      if (/Syntax error in text/i.test(svg)) throw new Error("mermaid syntax error");
      return svg;
    };

    const run = async () => {
      const candidates = [code, sanitizeMermaid(code)];
      for (let i = 0; i < candidates.length; i++) {
        try {
          const svg = await renderCandidate(candidates[i], i);
          if (cancelled || !ref.current) return;
          ref.current.innerHTML = svg;
          if (variant === "fullscreen") {
            // Let the SVG fill + scale (contain) the available area.
            const svgEl = ref.current.querySelector("svg");
            if (svgEl) {
              svgEl.removeAttribute("width");
              svgEl.removeAttribute("height");
              svgEl.style.width = "100%";
              svgEl.style.height = "100%";
              svgEl.style.maxWidth = "100%";
              svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
            }
          }
          return;
        } catch {
          // try the next (sanitised) candidate
        }
      }
      // All candidates failed: show the source, not Mermaid's error graphic.
      if (cancelled || !ref.current) return;
      ref.current.innerHTML = "";
      const pre = document.createElement("pre");
      pre.className = "max-h-64 overflow-auto whitespace-pre-wrap break-words text-[11px] text-muted-foreground";
      pre.textContent = code;
      ref.current.appendChild(pre);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [code, id, variant, surface]);

  return (
    <div
      className={
        variant === "fullscreen"
          ? "h-full w-full overflow-auto rounded-xl border border-[var(--border-subtle)] bg-card p-2 sm:p-4"
          : "w-full overflow-auto rounded-xl border border-[var(--border-subtle)] bg-card p-4"
      }
    >
      <div
        ref={ref}
        className={variant === "fullscreen" ? "flex h-full w-full items-center justify-center" : undefined}
      />
    </div>
  );
}
