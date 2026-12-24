import { PixelFrame } from "@/components/pixel/pixel-frame";
import { PixelIcon, type PixelIconName } from "@/components/pixel/pixel-icon";

/** Page head in a pixel window: the page's only h1, a one-line lede, optional icon, actions and a footer row. */
export function PixelPageHead({
  bar,
  title,
  lede,
  icon,
  actions,
  footer,
  children,
}: {
  bar: string;
  title: string;
  lede?: string;
  icon?: PixelIconName;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <PixelFrame title={bar}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3.5">
          {icon && (
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--accent-mid)]">
              <PixelIcon name={icon} size={24} />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="display-type text-2xl text-foreground sm:text-3xl">{title}</h1>
            {lede && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{lede}</p>}
            {children}
          </div>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {footer}
    </PixelFrame>
  );
}
