"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { infoKey, type InfoContent, type InfoItem } from "@/lib/wizard-info";
import { contentSwapped } from "./multi-click-guard";

/** What an info button needs from the wizard: which item is open, the panel id and how to open or close it. */
export type InfoControl = {
  openKey: string | null;
  panelId: string;
  label: (name: string) => string;
  open: (item: InfoItem, trigger: HTMLElement) => void;
  close: () => void;
};

/** Popover width; narrow viewports clamp it to the viewport with an 8px margin on each side. */
export const INFO_POPOVER_WIDTH = 352;
const POPOVER_GAP = 10;
const VIEWPORT_MARGIN = 8;

export type PopoverPlacement = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  side: "right" | "left" | "below" | "above";
};

/**
 * Places the explanation next to the clicked card or button: right/left when there is room,
 * otherwise below/above, always clamped inside the viewport. Pure so the layout can be unit tested.
 */
export function placePopover(
  trigger: { left: number; top: number; right: number; bottom: number },
  natural: { width: number; height: number },
  viewport: { width: number; height: number },
  gap = POPOVER_GAP,
  margin = VIEWPORT_MARGIN,
): PopoverPlacement {
  const width = Math.min(natural.width || INFO_POPOVER_WIDTH, Math.max(0, viewport.width - margin * 2));
  const fullHeight = Math.max(0, viewport.height - margin * 2);
  const height = Math.min(Math.max(natural.height, 0), fullHeight);
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
  const top = clamp(trigger.top, margin, viewport.height - margin - height);

  if (viewport.width - margin - (trigger.right + gap) >= width) {
    return { left: trigger.right + gap, top, width, maxHeight: fullHeight, side: "right" };
  }
  if (trigger.left - gap - margin >= width) {
    return { left: trigger.left - gap - width, top, width, maxHeight: fullHeight, side: "left" };
  }

  const centerLeft = clamp(trigger.left + (trigger.right - trigger.left) / 2 - width / 2, margin, viewport.width - margin - width);
  const belowTop = trigger.bottom + gap;
  const belowSpace = viewport.height - margin - belowTop;
  const aboveSpace = trigger.top - gap - margin;
  const below = belowSpace >= aboveSpace;
  const space = below ? belowSpace : aboveSpace;
  if (space >= 160) {
    return below
      ? { left: centerLeft, top: belowTop, width, maxHeight: Math.min(fullHeight, belowSpace), side: "below" }
      : {
          left: centerLeft,
          top: margin + Math.max(0, aboveSpace - height),
          width,
          maxHeight: Math.min(fullHeight, aboveSpace),
          side: "above",
        };
  }
  return { left: centerLeft, top, width, maxHeight: fullHeight, side: below ? "below" : "above" };
}

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Offset of a fixed child's containing block: the viewport, or the transformed dialog it sits in. */
function containingOrigin(el: HTMLElement | null): { left: number; top: number } {
  let node = el?.parentElement ?? null;
  while (node && node !== document.body && node !== document.documentElement) {
    const s = getComputedStyle(node);
    if (
      s.transform !== "none" ||
      s.translate !== "none" ||
      s.rotate !== "none" ||
      s.scale !== "none" ||
      s.filter !== "none" ||
      s.perspective !== "none" ||
      s.contain.includes("paint") ||
      s.willChange.includes("transform")
    ) {
      const r = node.getBoundingClientRect();
      return { left: r.left + node.clientLeft, top: r.top + node.clientTop };
    }
    node = node.parentElement;
  }
  return { left: 0, top: 0 };
}

export function InfoButton({ info, item, name, className }: { info: InfoControl; item: InfoItem; name: string; className?: string }) {
  const expanded = info.openKey === infoKey(item);
  return (
    <button
      type="button"
      aria-label={info.label(name)}
      aria-expanded={expanded}
      aria-controls={info.panelId}
      onClick={(e) => (expanded ? info.close() : info.open(item, e.currentTarget))}
      onKeyDown={(e) => {
        if (e.key === "Escape" && expanded) {
          e.stopPropagation();
          info.close();
        }
      }}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-inset)] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none aria-expanded:border-[var(--accent-mid)] aria-expanded:text-foreground",
        className,
      )}
    >
      <Info className="size-4" aria-hidden="true" />
    </button>
  );
}

/** The name on a card whose InfoButton lies over the end of this row. The float keeps its place: a word too long to fit beside it goes below. */
export function CardName({ children }: { children: string }) {
  return (
    <span className="flow-root min-h-8 pt-1.5 text-[13px] font-semibold leading-snug text-foreground">
      <span className="float-right -mt-1.5 size-8" />
      {children}
    </span>
  );
}

/** Changes when the panel's height can: the content object is new on every render. */
function contentKey(content: InfoContent, preview: ReactNode): string {
  return [content.title, ...content.sections.map((s) => s.title), ...(preview ? ["preview"] : [])].join("|");
}

/** Non-modal explanation: no backdrop, no focus trap; Esc inside it closes it. */
export function InfoPanel({
  id,
  content,
  closeLabel,
  onClose,
  action,
  preview,
  contained,
}: {
  id: string;
  content: InfoContent;
  closeLabel: string;
  /** Absent for a panel that is not dismissible. */
  onClose?: () => void;
  /** Primary button, placed at the top so it is in view as soon as the panel is. */
  action?: ReactNode;
  /** A decorative drawing of the option; nothing in it may take focus. */
  preview?: ReactNode;
  /** Inside a popover: scrolls inside itself when taller than the available space. */
  contained?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  /** By its X, which lies over the page. So does `action`, which sees to that itself; any other way of closing leaves nothing under the pointer that was not there. */
  const closed = useRef(false);
  useEffect(
    () => () => {
      if (closed.current) contentSwapped();
    },
    [],
  );
  // Measured when the content changes and on resize; a scroller must be keyboard reachable.
  const measureKey = contentKey(content, preview);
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
      tabIndex={overflow ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onClose) {
          e.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "grid content-start gap-3 rounded-xl border border-[var(--border-strong)] bg-popover p-4 text-popover-foreground shadow-[var(--fuse-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        contained && "max-h-[inherit] overflow-y-auto",
      )}
    >
      <div className="grid gap-2 scroll-mb-4">
        <div className="flex items-start justify-between gap-2">
          <h3 id={`${id}-title`} className="text-sm font-semibold leading-snug text-foreground">{content.title}</h3>
          {onClose && (
            <button
              type="button"
              aria-label={closeLabel}
              onClick={() => {
                closed.current = true;
                onClose();
              }}
              className="-m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {content.lead && <p className="text-xs leading-relaxed text-muted-foreground">{content.lead}</p>}
        {action}
        {preview && <div data-info-preview>{preview}</div>}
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

/**
 * Floating explanation anchored to the card or button that opened it. Portaled to <body> by default
 * so an overflow-hidden shell cannot clip it; dialogs render it inline so Radix keeps focus inside.
 */
export function InfoPopover({
  id,
  content,
  closeLabel,
  onClose,
  onDismiss,
  action,
  preview,
  anchor,
  portal = true,
}: {
  id: string;
  content: InfoContent;
  closeLabel: string;
  onClose?: () => void;
  /** Closes without moving focus (outside click). */
  onDismiss?: () => void;
  action?: ReactNode;
  preview?: ReactNode;
  anchor: HTMLElement | null;
  portal?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<PopoverPlacement | null>(null);
  const dismiss = useRef(onDismiss);
  const close = useRef(onClose);
  useEffect(() => {
    dismiss.current = onDismiss;
    close.current = onClose;
  });
  const measureKey = contentKey(content, preview);

  useIsoLayoutEffect(() => {
    const el = wrap.current;
    if (!el || !anchor) return;
    let cancelled = false;
    const place = () => {
      if (cancelled) return;
      if (!anchor.isConnected) {
        dismiss.current?.();
        return;
      }
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const r = anchor.getBoundingClientRect();
      const panel = el.firstElementChild as HTMLElement | null;
      const width = Math.min(INFO_POPOVER_WIDTH, Math.max(0, vw - VIEWPORT_MARGIN * 2));
      const naturalHeight = (panel ? panel.scrollHeight + 2 : el.scrollHeight) || 160;
      const placed = placePopover(
        { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        { width, height: naturalHeight },
        { width: vw, height: vh },
      );
      // A fixed child inside a transformed dialog is positioned from that dialog's own box.
      const origin = containingOrigin(el);
      const next: PopoverPlacement = { ...placed, left: placed.left - origin.left, top: placed.top - origin.top };
      setPos((prev) =>
        prev &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.maxHeight === next.maxHeight &&
        prev.side === next.side
          ? prev
          : next,
      );
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    // A dialog's entrance animation scales its box briefly; place again once it settles.
    document.addEventListener("animationend", place, true);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(place);
      if (el.firstElementChild) observer.observe(el.firstElementChild);
    }
    return () => {
      cancelled = true;
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("animationend", place, true);
      observer?.disconnect();
    };
  }, [anchor, measureKey]);

  // Keyboard users land in the explanation once it is visible; Escape closes it and returns focus to the trigger.
  // Focus waits for `pos` because the wrapper starts hidden and hidden elements cannot take focus.
  const ready = pos !== null;
  useEffect(() => {
    if (!ready) return;
    const panel = wrap.current?.querySelector<HTMLElement>('[role="region"]');
    panel?.focus({ preventScroll: true });
  }, [anchor, measureKey, ready]);

  useEffect(() => {
    if (!anchor) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrap.current?.contains(target) || anchor.contains(target)) return;
      dismiss.current?.();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [anchor]);

  useEffect(() => {
    if (!portal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as Node | null;
      if (target && wrap.current?.contains(target)) return;
      e.stopPropagation();
      (close.current ?? dismiss.current)?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [portal]);

  const style: CSSProperties = {
    position: "fixed",
    left: pos?.left ?? 0,
    top: pos?.top ?? 0,
    width: pos?.width ?? `min(${INFO_POPOVER_WIDTH}px, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
    maxHeight: pos?.maxHeight ?? "calc(100dvh - 16px)",
    visibility: pos ? "visible" : "hidden",
    zIndex: 40,
  };
  const body = (
    <div ref={wrap} data-info-popover data-side={pos?.side} style={style}>
      <InfoPanel id={id} content={content} closeLabel={closeLabel} onClose={onClose} action={action} preview={preview} contained />
    </div>
  );
  if (!portal) return body;
  return typeof document !== "undefined" ? createPortal(body, document.body) : null;
}
