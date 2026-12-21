"use client";

import type { ReactNode } from "react";

/** Mobile contents list that folds itself away once a section link is tapped. */
export function TocDetails({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <details
      className={className}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) event.currentTarget.open = false;
      }}
    >
      {children}
    </details>
  );
}
