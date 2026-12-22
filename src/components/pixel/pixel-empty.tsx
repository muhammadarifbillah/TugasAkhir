import { PixelIcon, type PixelIconName } from "@/components/pixel/pixel-icon";
import { cn } from "@/lib/utils";

/** Empty state in a pixel frame: what is missing, then what to do next. */
export function PixelEmpty({
  icon,
  text,
  next,
  action,
  className,
}: {
  icon: PixelIconName;
  text: string;
  next?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("px-frame flex flex-col items-center gap-3 px-6 py-10 text-center", className)}>
      <PixelIcon name={icon} size={32} className="text-[var(--accent-mid)]" />
      <p className="max-w-md text-sm font-medium text-foreground">{text}</p>
      {next && <p className="max-w-md text-sm text-muted-foreground">{next}</p>}
      {action}
    </div>
  );
}
