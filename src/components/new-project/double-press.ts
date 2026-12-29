import type { MouseEvent, PointerEvent } from "react";

/** The last press on a card, and whether it was chosen before that. There is one pointer, so one state for every card. */
let last: { card: EventTarget; chosen: boolean; x: number; y: number; at: number } | null = null;
/** A pointer that went down, until its click. */
let pointer: string | null = null;

/**
 * For the card of a choice: a double click takes back what was chosen before it, and leaves chosen what was not. The first
 * click counts as any other, the rest is dropped, also when it began elsewhere. Without `onRelease` every click counts.
 */
export function releasable(chosen: boolean, onRelease: (() => void) | false | undefined) {
  if (!onRelease) return {};
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      pointer = e.pointerType || "mouse";
    },
    onMouseDown: (e: MouseEvent) => {
      // Right after a change useMultiClickGuard holds the pointerdown back, also of a new press.
      pointer ??= "mouse";
      // The second press would mark a word.
      if (e.detail > 1) e.preventDefault();
    },
    onClickCapture: (e: MouseEvent) => {
      const by = pointer;
      pointer = null;
      // Without a press it is the click a label passes on to its box, or one from the keyboard or a screen reader.
      if (!by) return;
      const counted = e.detail > 1;
      const since = last?.card === e.currentTarget ? e.timeStamp - last.at : Infinity;
      // Not every browser counts taps; the count of a mouse follows the speed the user has set, which is a second at most.
      const again = counted ? since < 1000 : by !== "mouse" && since < 500 && Math.hypot(e.clientX - last!.x, e.clientY - last!.y) < 24;
      const release = again && last!.chosen;
      last = { card: e.currentTarget, chosen: chosen && !again && !counted, x: e.clientX, y: e.clientY, at: e.timeStamp };
      if (!again && !counted) return;
      e.preventDefault();
      e.stopPropagation();
      // Only once the browser is done with this click: it puts a radio button back the way it found it.
      if (release) setTimeout(onRelease);
    },
  };
}
