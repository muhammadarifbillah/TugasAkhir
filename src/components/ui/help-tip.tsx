"use client";

import { useId, useState } from "react";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const WIDTH = 224; // w-56

/**
 * Small "what does this do?" affordance next to a control. A click popover
 * (not a hover tooltip) so it also works on touch and with a keyboard.
 *
 * The popover is measured from the trigger: it prefers the right edge of the
 * button (opening to the left) and is clamped inside the viewport, so a trigger
 * near the edge of a narrow panel no longer clips its text.
 */
export function HelpTip({
  text,
  label,
  className,
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const open = pos !== null;
  const id = useId();

  function toggle(button: HTMLButtonElement) {
    if (open) {
      setPos(null);
      return;
    }
    const rect = button.getBoundingClientRect();
    const left = Math.min(
      Math.max(8, rect.right - WIDTH),
      Math.max(8, window.innerWidth - WIDTH - 8),
    );
    setPos({ left, top: rect.bottom + 4 });
  }

  return (
    <span className={cn("relative inline-flex", className)}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(e) => toggle(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setPos(null);
        }}
        className="rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <HelpCircle className="size-3.5" aria-hidden="true" />
      </button>
      {pos && (
        <>
          <span className="fixed inset-0 z-40" aria-hidden="true" onClick={() => setPos(null)} />
          <span
            id={id}
            role="tooltip"
            style={{ left: pos.left, top: pos.top }}
            className="fixed z-50 w-56 rounded-md border bg-popover p-2 text-xs font-normal leading-relaxed text-popover-foreground shadow-md"
          >
            {text}
          </span>
        </>
      )}
    </span>
  );
}
