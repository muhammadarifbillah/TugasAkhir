"use client";

import { useEffect, useRef } from "react";
import "bpmn-js/dist/assets/diagram-js.css";
import "bpmn-js/dist/assets/bpmn-js.css";

export function BpmnViewer({ xml, height = 260 }: { xml: string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let viewer: { destroy(): void } | null = null;
    let cancelled = false;
    void (async () => {
      const { default: NavigatedViewer } = await import("bpmn-js/lib/NavigatedViewer");
      if (cancelled || !ref.current) return;
      const instance = new NavigatedViewer({ container: ref.current });
      viewer = instance;
      await instance.importXML(xml);
      if (!cancelled) instance.get("canvas").zoom("fit-viewport", "auto");
    })();
    return () => {
      cancelled = true;
      viewer?.destroy();
    };
  }, [xml]);

  // bpmn-js draws black strokes, so the canvas keeps a light paper background in both themes.
  return (
    <div
      ref={ref}
      style={{ height }}
      className="w-full overflow-hidden rounded-lg border border-[#3B507D]/28 bg-[#FCF9F5] text-[#112250]"
    />
  );
}
