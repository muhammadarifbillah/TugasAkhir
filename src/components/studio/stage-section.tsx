import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One part of a stage page: a frame of its own with a title, what it is for in one sentence, and its buttons at the right. */
export function StageSection({ id, number, title, purpose, badge, action, className, bodyClassName = "p-4", children }: {
  /** Of the heading, which can take focus. */
  id: string;
  number?: number;
  title: string;
  purpose: string;
  badge?: ReactNode;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    // Clipped, not hidden: that would be the box that sticky buttons inside it stick to.
    <section data-stage-section={id} aria-label={title} className={cn("card-elevated min-w-0 overflow-clip rounded-[12px] border border-[var(--border-subtle)] bg-card", className)}>
      <div className="fuse-card-header flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex min-w-0 flex-1 basis-56 items-start gap-2.5">
          {number && (
            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--accent-ring)] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-ink)]">
              {number}
            </span>
          )}
          <div className="grid min-w-0 gap-0.5">
            <span className="flex flex-wrap items-center gap-2">
              <h3 id={id} tabIndex={-1} className="-mx-1 scroll-mt-3 rounded-sm px-1 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {title}
              </h3>
              {badge}
            </span>
            <p className="text-xs leading-relaxed text-muted-foreground">{purpose}</p>
          </div>
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
