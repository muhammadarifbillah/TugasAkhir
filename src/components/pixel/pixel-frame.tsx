import { cn } from "@/lib/utils";

/** Stepped pixel frame with a retro window title bar; the □ ─ ✕ buttons are decoration only. */
export function PixelFrame({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("px-frame", className)}>
      {title && (
        <div className="px-titlebar">
          <span className="truncate">{title}</span>
          <span data-px-controls="" aria-hidden="true" className="flex shrink-0 gap-1">
            <span>─</span>
            <span>□</span>
            <span>✕</span>
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
