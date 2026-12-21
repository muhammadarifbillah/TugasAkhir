import type { CSSProperties, HTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import { cn } from "@/lib/utils";

interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

/** Consistent empty state: icon chip, copy and an optional CTA. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  style,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "card-elevated relative isolate flex flex-col items-center gap-3 overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-card px-6 py-12 text-center text-foreground",
        className,
      )}
      style={{ ...style } as CSSProperties}
      {...props}
    >
      <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-45" />
      {Icon && (
        <span className="relative z-10 flex size-11 items-center justify-center rounded-xl border border-[var(--accent-ring)] bg-[var(--accent-soft)] text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      {title && <p className="relative z-10 font-wide text-sm font-semibold text-foreground">{title}</p>}
      {description && <p className="relative z-10 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="relative z-10">{action}</div>}
    </div>
  );
}
