import type { ReactNode } from "react";

/**
 * Wizard step layout: options on the left, a ~350px column on the right (preview, info panel) that
 * stays in view from lg up. On small screens the right column follows the options.
 */
export function StepColumns({ aside, children }: { aside: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid min-w-0 gap-5">{children}</div>
      {/* The page scrolls inside <main>, below the site header, so a small offset suffices. */}
      <div className="lg:sticky lg:top-4">{aside}</div>
    </div>
  );
}
