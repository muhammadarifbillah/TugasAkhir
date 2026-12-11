"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import mermaid from "mermaid";
import { sanitizeMermaid } from "@/lib/mermaid";

interface MermaidDiagramProps {
  code: string;
  id: string;
  /** "fullscreen" makes the rendered SVG scale to fill the available area. */
  variant?: "inline" | "fullscreen";
}

function fuseMermaidVars(isDark: boolean) {
  return isDark
    ? {
        darkMode: true,
        background: "#112250",
        primaryColor: "#1C3163",
        primaryTextColor: "#F5F0EA",
        primaryBorderColor: "#E0C58E",
        lineColor: "#B9C3D8",
        secondaryColor: "#112250",
        secondaryTextColor: "#F5F0EA",
        tertiaryColor: "#0A1533",
        tertiaryTextColor: "#F5F0EA",
        nodeBorder: "#E0C58E",
        clusterBkg: "#0A1533",
        clusterBorder: "#67779B",
        edgeLabelBackground: "#112250",
        textColor: "#F5F0EA",
      }
    : {
        darkMode: false,
        background: "#FCF9F5",
        primaryColor: "#F5F0EA",
        primaryTextColor: "#112250",
        primaryBorderColor: "#112250",
        lineColor: "#3B507D",
        secondaryColor: "#EAE2D7",
        secondaryTextColor: "#112250",
        tertiaryColor: "#FCF9F5",
        tertiaryTextColor: "#112250",
        nodeBorder: "#3B507D",
        clusterBkg: "#EAE2D7",
        clusterBorder: "#67779B",
        edgeLabelBackground: "#FCF9F5",
        textColor: "#112250",
      };
}

export function MermaidDiagram({ code, id, variant = "inline" }: MermaidDiagramProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const isDark = resolvedTheme ? resolvedTheme === "dark" : document.documentElement.classList.contains("dark");
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      fontFamily: "var(--font-inter)",
      theme: "base",
      themeVariables: fuseMermaidVars(isDark),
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
  }, [code, id, variant, resolvedTheme]);

  return (
    <div
      className={
        variant === "fullscreen"
          ? "h-full w-full overflow-auto rounded-xl border border-border/25 bg-card p-2 sm:p-4"
          : "w-full overflow-auto rounded-xl border border-border/25 bg-card p-4"
      }
    >
      <div
        ref={ref}
        className={variant === "fullscreen" ? "flex h-full w-full items-center justify-center" : undefined}
      />
    </div>
  );
}
