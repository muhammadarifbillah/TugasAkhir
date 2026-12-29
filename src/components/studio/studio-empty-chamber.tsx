import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Corak } from "@/components/landing/corak";
import { cn } from "@/lib/utils";

export function StudioEmptyChamber({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title?: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex w-full items-center justify-center p-4", !compact && "h-full min-h-[260px]")}>
      <div
        className="relative flex w-full max-w-lg flex-col items-center gap-3 overflow-hidden rounded-[14px] border bg-card p-7 text-center shadow-[var(--fuse-shadow-soft)] border-[var(--border-subtle)]"
        style={{ "--corak-foil": "var(--accent-mid)", "--corak-mist": "var(--border)" } as CSSProperties}
      >
        <Corak variant="lipat" base={false} className="pointer-events-none absolute inset-0 opacity-55" />
        <span className="relative flex size-11 items-center justify-center rounded-xl border bg-primary shadow-[var(--fuse-shadow-soft)] border-[var(--accent-ring)] bg-[linear-gradient(135deg,var(--primary)_0%,var(--primary-hover)_100%)] text-primary-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {title && <h3 className="relative font-wide text-base text-foreground">{title}</h3>}
        <p className="relative max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
        {action && <div className="relative mt-1">{action}</div>}
      </div>
    </div>
  );
}
