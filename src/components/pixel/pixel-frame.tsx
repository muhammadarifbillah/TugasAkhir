import { cn } from "@/lib/utils";

/** Pixel frame with a compact title bar. */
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
        </div>
      )}
      {children}
    </div>
  );
}
