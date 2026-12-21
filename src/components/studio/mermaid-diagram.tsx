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

/** Diagram colours from the app palette: Starlight navy (dark) or Porcelain Citadel (light) with Cobalt borders. */
const FUSE_MERMAID_DARK = {
  darkMode: true,
  background: "#111C33",
  primaryColor: "#1A2947",
  primaryTextColor: "#F4F7FC",
  primaryBorderColor: "#6AA8FF",
  lineColor: "#9FB3D4",
  secondaryColor: "#111C33",
  secondaryTextColor: "#F4F7FC",
  tertiaryColor: "#091122",
  tertiaryTextColor: "#F4F7FC",
  nodeBorder: "#6AA8FF",
  clusterBkg: "#091122",
  clusterBorder: "#5A76A3",
  edgeLabelBackground: "#111C33",
  textColor: "#F4F7FC",
  actorBkg: "#1A2947",
  actorBorder: "#6AA8FF",
  actorTextColor: "#F4F7FC",
  signalColor: "#9FB3D4",
  signalTextColor: "#F4F7FC",
  noteBkgColor: "#163A82",
  noteBorderColor: "#6AA8FF",
  noteTextColor: "#F4F7FC",
  labelBoxBkgColor: "#111C33",
  labelBoxBorderColor: "#5A76A3",
  labelTextColor: "#F4F7FC",
};

const FUSE_MERMAID_LIGHT = {
  darkMode: false,
  background: "#FCFDFF",
  primaryColor: "#E4EEFC",
  primaryTextColor: "#12284C",
  primaryBorderColor: "#1D4ED8",
  lineColor: "#3D5478",
  secondaryColor: "#F4F7FC",
  secondaryTextColor: "#12284C",
  tertiaryColor: "#EDF3FC",
  tertiaryTextColor: "#12284C",
  nodeBorder: "#1D4ED8",
  clusterBkg: "#EDF3FC",
  clusterBorder: "#5A76A3",
  edgeLabelBackground: "#FCFDFF",
  textColor: "#12284C",
  actorBkg: "#E4EEFC",
  actorBorder: "#1D4ED8",
  actorTextColor: "#12284C",
  signalColor: "#3D5478",
  signalTextColor: "#12284C",
  noteBkgColor: "#EDF3FC",
  noteBorderColor: "#1D4ED8",
  noteTextColor: "#12284C",
  labelBoxBkgColor: "#FCFDFF",
  labelBoxBorderColor: "#5A76A3",
  labelTextColor: "#12284C",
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
