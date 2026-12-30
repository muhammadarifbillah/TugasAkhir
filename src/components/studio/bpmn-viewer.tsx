"use client";

import { useEffect, useRef, useState } from "react";
import "bpmn-js/dist/assets/diagram-js.css";
import "bpmn-js/dist/assets/bpmn-js.css";

/** Below this the texts in the diagram cannot be read; a wider one scrolls instead. */
const SMALLEST = 0.8;
const MARGIN = 12;

export function BpmnViewer({ xml, label }: { xml: string; label: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [failedXml, setFailedXml] = useState<string | null>(null);
  const hasError = failedXml === xml;

  useEffect(() => {
    let viewer: { destroy(): void } | null = null;
    let cancelled = false;
    void (async () => {
      try {
        const { default: Viewer } = await import("bpmn-js/lib/Viewer");
        const box = ref.current;
        if (cancelled || !box || !frame.current) return;
        const instance = new Viewer({ container: box });
        viewer = instance;
        await instance.importXML(xml);
        if (cancelled) return;
        const canvas = instance.get("canvas") as { viewbox(box?: object): { inner: { x: number; y: number; width: number; height: number } }; resized(): void };
        const { inner } = canvas.viewbox();
        const [width, height] = [inner.width + MARGIN * 2, inner.height + MARGIN * 2];
        const scale = Math.min(1, Math.max(SMALLEST, frame.current.clientWidth / width));
        box.style.width = `${width * scale}px`;
        box.style.height = `${height * scale}px`;
        canvas.resized();
        canvas.viewbox({ x: inner.x - MARGIN, y: inner.y - MARGIN, width, height });
      } catch {
        if (!cancelled) setFailedXml(xml);
      }
    })();
    return () => {
      cancelled = true;
      viewer?.destroy();
    };
  }, [xml]);

  // bpmn-js draws black strokes, so the canvas keeps a light paper background in both themes.
  return (
    <div
      ref={frame}
      role="region"
      aria-label={label}
      tabIndex={0}
      className="relative min-h-40 w-full overflow-auto rounded-lg border border-[#5A76A3]/30 bg-white text-[#12284C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div ref={ref} className="mx-auto h-40 w-full" />
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center border border-[var(--border-subtle)] bg-card p-4 text-center text-xs text-muted-foreground">
          Unable to render BPMN diagram preview.
        </div>
      )}
    </div>
  );
}
