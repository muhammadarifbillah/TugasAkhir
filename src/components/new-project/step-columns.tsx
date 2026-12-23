import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Wizard step layout: options on the left, a ~350px column on the right (preview, info panel) that
 * stays in view from lg up. On small screens the right column follows the options. Without an aside
 * there is no right column at all.
 */
export function StepColumns({ aside, children }: { aside?: ReactNode; children?: ReactNode }) {
  // One element tree with and without aside: opening the info panel must not remount the options (focus would fall to <body>).
  return (
    <div className={cn("grid min-w-0 gap-5", aside && "lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start")}>
      <div className="grid min-w-0 gap-5">{children}</div>
      {/* The page scrolls inside <main>, below the site header, so a small offset suffices; the info panel inside scrolls when too tall. */}
      {aside && <div className="lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col">{aside}</div>}
    </div>
  );
}
