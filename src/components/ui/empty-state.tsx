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
        "relative isolate flex flex-col items-center gap-3 overflow-hidden rounded-[14px] border border-[#3B507D]/34 bg-[#FCF9F5] px-6 py-12 text-center shadow-[var(--fuse-shadow-soft)] dark:border-[#E0C58E]/50 dark:bg-[linear-gradient(160deg,#1C3163_0%,#112250_58%,#0A1533_100%)]",
        className,
      )}
      style={{ "--corak-foil": "#E0C58E", "--corak-mist": "#3B507D", ...style } as CSSProperties}
      {...props}
    >
      <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-55" />
      {Icon && (
        <span className="relative z-10 flex size-11 items-center justify-center rounded-xl border border-[#7A5A22]/35 bg-[#112250] text-[#E0C58E] shadow-xs dark:border-[#F0DCAD]/60 dark:bg-[linear-gradient(135deg,#F0DCAD_0%,#E0C58E_100%)] dark:text-[#0A1533]">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      {title && <p className="relative z-10 font-wide text-sm font-semibold text-foreground">{title}</p>}
      {description && <p className="relative z-10 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="relative z-10">{action}</div>}
    </div>
  );
}
