"use client";

import { useEffect, useRef, useState } from "react";
import "bpmn-js/dist/assets/diagram-js.css";
import "bpmn-js/dist/assets/bpmn-js.css";

export function BpmnViewer({ xml, height = 260 }: { xml: string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failedXml, setFailedXml] = useState<string | null>(null);
  const hasError = failedXml === xml;

  useEffect(() => {
    let viewer: { destroy(): void } | null = null;
    let cancelled = false;
    void (async () => {
      try {
        const { default: NavigatedViewer } = await import("bpmn-js/lib/NavigatedViewer");
        if (cancelled || !ref.current) return;
        const instance = new NavigatedViewer({ container: ref.current });
        viewer = instance;
        await instance.importXML(xml);
        if (!cancelled) instance.get("canvas").zoom("fit-viewport", "auto");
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
      style={{ height }}
      className="relative w-full overflow-hidden rounded-lg border border-[#5A76A3]/30 bg-[#F4F7FC] text-[#12284C]"
    >
      <div ref={ref} className="h-full w-full" />
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center border border-[var(--border-subtle)] bg-card p-4 text-center text-xs text-muted-foreground">
          Unable to render BPMN diagram preview.
        </div>
      )}
    </div>
  );
}
