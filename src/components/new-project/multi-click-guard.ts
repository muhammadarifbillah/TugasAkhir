import { useEffect, useLayoutEffect } from "react";

// The rest of a double click falls on whatever is there by then: it must not choose, create, close or lead away.

/** The last press put something else on the page; there is one pointer, so one state for every place that uses it. */
let swapped = false;
let swappedAt = 0;

/** To be called when a press has put other content where it was, or taken away what lay over the page. */
export function contentSwapped() {
  swapped = true;
  swappedAt = performance.now();
}

/** For within a dialog with much in it, which on a slow phone comes on the page long after it was asked for. */
export function SwappedOnMount() {
  // Not a plain effect, which can wait until after the page is painted.
  useLayoutEffect(contentSwapped, []);
  return null;
}

/**
 * Drops the rest of a multi-click after `contentSwapped()`, while the component is on the page. On the window, because
 * that can fall anywhere. A new click starts with the count 1. Some browsers do not count taps, and a pointerdown has no
 * count at all: there it is a second one at the same place, less than half a second after the change. A click without a
 * press before it comes from the keyboard or a screen reader and always counts.
 */
export function useMultiClickGuard() {
  useEffect(() => {
    let pressed: "tap" | "mouse" | null = null;
    let last: { x: number; y: number } | null = null;
    const again = (e: MouseEvent) => last !== null && e.timeStamp - swappedAt < 500 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24;
    const onPointer = (e: PointerEvent) => {
      pressed = e.pointerType === "touch" || e.pointerType === "pen" ? "tap" : "mouse";
      // A dialog takes a press outside it as a wish to close, now or with the next click it hears of.
      if (swapped && again(e)) e.stopPropagation();
    };
    const onMouse = (e: MouseEvent) => {
      if (swapped && (e.detail > 1 || (pressed === "tap" && again(e)))) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        swapped = false;
        if (e.type === "click" && pressed) last = { x: e.clientX, y: e.clientY };
      }
      if (e.type === "click") pressed = null;
    };
    const onKey = () => {
      pressed = null;
      last = null;
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("mousedown", onMouse, true);
    window.addEventListener("click", onMouse, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("mousedown", onMouse, true);
      window.removeEventListener("click", onMouse, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);
}
