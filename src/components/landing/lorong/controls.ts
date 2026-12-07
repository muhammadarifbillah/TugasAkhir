export type Look = -1 | 0 | 1;

export type Action =
  | { type: "step"; dir: -1 | 1 }
  | { type: "look"; look: Look }
  | { type: "strafe"; dir: -1 | 1 }
  | { type: "page"; dir: -1 | 1 }
  | { type: "closeBook" }
  | { type: "leaveBook" }
  | { type: "closeInspect" };

function stepOf(key: string): Action | null {
  if (key === "ArrowDown" || key === "PageDown" || key === "w" || key === "W") return { type: "step", dir: 1 };
  if (key === "ArrowUp" || key === "PageUp" || key === "s" || key === "S") return { type: "step", dir: -1 };
  return null;
}

/**
 * Keyboard map. A close-up owns Esc (and keeps ↑/↓ for walking); a book being read owns
 * ←/→, and Esc closes it, then steps back from its lectern; otherwise ←/→ slide and Q/E turn the head one notch.
 */
export function keyAction(
  key: string,
  state: { bookOpen: boolean; look: Look; inspecting?: boolean; reading?: boolean },
): Action | null {
  if (state.inspecting) {
    if (key === "Escape") return { type: "closeInspect" };
    return stepOf(key);
  }
  const step = stepOf(key);
  if (step) return step;
  if (state.bookOpen || state.reading) {
    if (key === "ArrowRight") return { type: "page", dir: 1 };
    if (key === "ArrowLeft") return { type: "page", dir: -1 };
    if (key === "Escape") return state.bookOpen ? { type: "closeBook" } : { type: "leaveBook" };
    return null;
  }
  // A/D and ←/→ slide sideways; they never turn the head or change the stage.
  if (key === "a" || key === "A" || key === "ArrowLeft") return { type: "strafe", dir: -1 };
  if (key === "d" || key === "D" || key === "ArrowRight") return { type: "strafe", dir: 1 };
  // Q/E turn the head, so the keyboard still reaches an exhibit without a mouse.
  if (key === "q" || key === "Q") return { type: "look", look: Math.max(-1, state.look - 1) as Look };
  if (key === "e" || key === "E") return { type: "look", look: Math.min(1, state.look + 1) as Look };
  if (key === "Escape" && state.look !== 0) return { type: "look", look: 0 };
  return null;
}
