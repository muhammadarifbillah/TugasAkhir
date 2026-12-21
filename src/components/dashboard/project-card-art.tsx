"use client";

import { useCallback, useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import type { ProjectCardDesign } from "@/components/project-list";
import { DesignScreen } from "@/components/studio/design-screen";

const designKey = (projectId: string) => `fuse.cardScreen.${projectId}`;

/** The card screen once Stage 2 has generated the project's own mockups (the card shows a blank sheet before that). */
export function ProjectCardArt({
  projectId,
  design: designs,
}: {
  projectId: string;
  design: ProjectCardDesign[];
}) {
  const subscribeStore = useCallback((cb: () => void) => {
    window.addEventListener("storage", cb);
    window.addEventListener("fuse-card-art-store", cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener("fuse-card-art-store", cb);
    };
  }, []);
  // Read from localStorage without synchronous setState in useEffect; the server render always starts on designs[0], the home screen picked server-side.
  const savedDesignId = useSyncExternalStore(
    subscribeStore,
    () => window.localStorage.getItem(designKey(projectId)),
    () => null,
  );
  const designId = savedDesignId && designs.some((s) => s.id === savedDesignId) ? savedDesignId : designs[0]?.id;
  const screen = designs.find((s) => s.id === designId) ?? designs[0];

  function pickDesign(id: string) {
    window.localStorage.setItem(designKey(projectId), id);
    window.dispatchEvent(new Event("fuse-card-art-store"));
  }

  // Static and sandboxed (no scripts, opaque origin), scaled to the card through the same viewer the Studio uses.
  return (
    <>
      <div className="project-card-art aspect-[16/10] w-full" aria-hidden="true" inert>
        <DesignScreen html={screen.html} title={screen.name} device={screen.device} fill className="h-full" />
      </div>
      {designs.length > 1 && (
        // Native select: its chosen label renders on the server (Radix's Value does not).
        <div
          data-card-part="screen-picker"
          className="absolute right-2 top-2 z-10 flex max-w-[70%] items-center rounded-md border border-[#9FB3D4]/25 bg-[#091122] shadow-[0_2px_6px_-2px_rgb(9_17_34/0.5)]"
        >
          <select
            aria-label="Halaman desain"
            value={screen.id}
            onChange={(e) => pickDesign(e.target.value)}
            className="h-7 min-w-0 cursor-pointer appearance-none truncate rounded-md bg-transparent py-0 pl-2 pr-6 text-[10px] font-medium text-[#F4F7FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F7FC]"
          >
            {designs.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#111C33] text-[#F4F7FC]">
                {s.name}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1 size-3 text-[#F4F7FC]" />
        </div>
      )}
    </>
  );
}
