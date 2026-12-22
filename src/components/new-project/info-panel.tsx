import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { infoKey, type InfoContent, type InfoItem } from "@/lib/wizard-info";

/** What an info button needs from the wizard: which item is open, the panel id and how to open or close it. */
export type InfoControl = {
  openKey: string | null;
  panelId: string;
  label: (name: string) => string;
  open: (item: InfoItem, trigger: HTMLElement) => void;
  close: () => void;
};

export function InfoButton({ info, item, name, className }: { info: InfoControl; item: InfoItem; name: string; className?: string }) {
  const expanded = info.openKey === infoKey(item);
  return (
    <button
      type="button"
      aria-label={info.label(name)}
      aria-expanded={expanded}
      aria-controls={info.panelId}
      onClick={(e) => info.open(item, e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && expanded) {
          e.stopPropagation();
          info.close();
        }
      }}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-inset)] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none aria-expanded:border-[var(--accent-mid)] aria-expanded:text-foreground",
        className,
      )}
    >
      <Info className="size-4" aria-hidden="true" />
    </button>
  );
}

/** Non-modal explanation: no backdrop, no focus trap; Esc inside it closes it. */
export function InfoPanel({
  id,
  content,
  closeLabel,
  onClose,
  action,
  startRef,
  contained,
}: {
  id: string;
  content: InfoContent;
  closeLabel: string;
  /** Absent for the step 2 default (the chosen theme), which always stays. */
  onClose?: () => void;
  /** Primary button, placed at the top so it is in view as soon as the panel is. */
  action?: ReactNode;
  startRef?: Ref<HTMLDivElement>;
  /** In the right column: scrolls inside itself when taller than the screen. */
  contained?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  // Measured when the content changes and on resize; a scroller must be keyboard reachable.
  const measureKey = `${content.title}|${content.sections.map((s) => s.title).join("|")}`;
  useEffect(() => {
    const el = box.current;
    const measure = () => setOverflow(Boolean(contained && el && el.scrollHeight > el.clientHeight + 1));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [contained, measureKey]);
  return (
    <div
      ref={box}
      id={id}
      role="region"
      aria-labelledby={`${id}-title`}
      tabIndex={overflow ? 0 : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onClose) {
          e.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "grid content-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-inset)] p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        contained && "lg:min-h-0 lg:overflow-y-auto",
      )}
    >
      <div ref={startRef} className="grid gap-2 scroll-mb-4">
        <div className="flex items-start justify-between gap-2">
          <h3 id={`${id}-title`} className="text-sm font-semibold leading-snug text-foreground">{content.title}</h3>
          {onClose && (
            <button
              type="button"
              aria-label={closeLabel}
              onClick={onClose}
              className="-m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {content.lead && <p className="text-xs leading-relaxed text-muted-foreground">{content.lead}</p>}
        {action}
      </div>
      {content.sections.map((s) => (
        <section key={s.title} className="grid gap-1 border-t border-[var(--border-subtle)] pt-3">
          <h4 className="text-xs font-semibold text-foreground">{s.title}</h4>
          {s.text && <p className="text-xs leading-relaxed text-muted-foreground">{s.text}</p>}
          {s.items && (
            <ul className="grid gap-1 text-xs leading-relaxed text-muted-foreground">
              {s.items.map((i) => (
                <li key={i.text} className="flex items-start gap-2">
                  {i.swatch ? (
                    <span aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 rounded-sm border border-[var(--border-strong)]" style={{ background: i.swatch }} />
                  ) : (
                    <span aria-hidden="true" className="mt-[0.55em] size-1 shrink-0 rounded-full bg-current" />
                  )}
                  <span>
                    <span className="text-foreground">{i.text}</span>
                    {i.meta && <span className="block text-[11px]">{i.meta}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {s.link && (
            <a href={s.link.href} className="text-xs font-medium text-foreground underline underline-offset-2 hover:no-underline">
              {s.link.label}
            </a>
          )}
        </section>
      ))}
    </div>
  );
}
