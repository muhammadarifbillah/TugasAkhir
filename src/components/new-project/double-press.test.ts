import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { releasable } from "./double-press";

type Handlers = Record<"onPointerDownCapture" | "onClickCapture" | "onMouseDown", (e: object) => void>;
interface Press {
  /** What the browser counts. */
  detail?: number;
  /** Null for a click without a press before it. */
  by?: "mouse" | "touch" | "pen" | null;
  at?: number;
  x?: number;
}

/** A card with its choice: a radio button is chosen by a click, a checkbox changes with each. */
function card(type: "radio" | "checkbox", chosen: boolean) {
  const element = {};
  const state = { chosen, released: 0 };
  const press = ({ detail = 1, by = "mouse", at = 0, x = 10 }: Press = {}) => {
    const handlers = releasable(state.chosen, () => {
      state.released++;
      state.chosen = false;
    }) as Handlers;
    if (by) handlers.onPointerDownCapture({ pointerType: by });
    const drop = vi.fn();
    handlers.onClickCapture({ currentTarget: element, detail, clientX: x, clientY: 10, timeStamp: at, preventDefault: drop, stopPropagation: drop });
    expect([0, 2]).toContain(drop.mock.calls.length);
    if (drop.mock.calls.length === 0) state.chosen = type === "radio" || !state.chosen;
    // Not before the browser is done with the click.
    const before = state.released;
    vi.runAllTimers();
    return { counted: drop.mock.calls.length === 0, released: state.released > before };
  };
  return { state, press };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe.each(["radio", "checkbox"] as const)("a %s card", (type) => {
  const pairs: [string, Press, Press][] = [
    ["a double click", {}, { detail: 2, at: 150 }],
    ["one as slow as the user has set", {}, { detail: 2, at: 850 }],
    ["two taps that are counted", { by: "touch" }, { by: "touch", detail: 2, at: 200 }],
    ["two taps that are not", { by: "touch" }, { by: "touch", at: 200, x: 20 }],
    ["two with a pen", { by: "pen" }, { by: "pen", at: 200 }],
  ];
  it.each(pairs)("goes by what was chosen before the first press: %s", (_, first, second) => {
    for (const chosen of [false, true]) {
      const { state, press } = card(type, chosen);
      press(first);
      press(second);
      expect(state.chosen, `${chosen}`).toBe(!chosen);
    }
  });

  it.each<[string, Press, Press]>([
    ["slow clicks", {}, { at: 700 }],
    ["quick clicks the browser does not count as one", {}, { at: 300, x: 40 }],
    ["slow taps", { by: "touch" }, { by: "touch", at: 700 }],
    ["taps at two places", { by: "touch" }, { by: "touch", at: 200, x: 80 }],
  ])("takes two single presses for what they are: %s", (_, first, second) => {
    for (const chosen of [false, true]) {
      const { state, press } = card(type, chosen);
      expect([press(first).counted, press(second).counted]).toEqual([true, true]);
      expect([state.chosen, state.released]).toEqual([type === "radio" || chosen, 0]);
    }
  });

  it("drops the rest of a double click that began elsewhere, and releases nothing", () => {
    for (const chosen of [false, true]) {
      const { state, press } = card(type, chosen);
      expect(press({ detail: 2 }).counted).toBe(false);
      expect([state.chosen, state.released]).toEqual([chosen, 0]);
    }
    // Also when this card was pressed a while ago.
    const { state, press } = card(type, true);
    press({ at: 0 });
    const { chosen } = state;
    press({ detail: 2, at: 5000 });
    expect([state.chosen, state.released]).toEqual([chosen, 0]);
  });

  it("releases once, however often it is pressed on", () => {
    const { state, press } = card(type, true);
    for (const [i, detail] of [1, 2, 3, 4].entries()) press({ detail, at: i * 150 });
    expect(state).toEqual({ chosen: false, released: 1 });
    // A new press is one of its own.
    press({ at: 2000 });
    expect(state.chosen).toBe(true);
  });

  it("leaves the keyboard, a screen reader and the click a label passes on alone", () => {
    const { state, press } = card(type, true);
    for (const [detail, at] of [[0, 0], [0, 100], [1, 200]] as const) expect(press({ detail, by: null, at }).counted).toBe(true);
    expect(state.released).toBe(0);
    // The one passed on comes right after the press itself, and must not count as the second.
    const pressed = card(type, true);
    pressed.press({ by: "touch" });
    expect(pressed.press({ by: null, at: 1 }).counted).toBe(true);
  });
});

it("knows a press with the mouse whose pointerdown was held back", () => {
  const released = vi.fn();
  const card = {};
  const { onMouseDown, onClickCapture } = releasable(true, released) as Handlers;
  for (const detail of [1, 2]) {
    onMouseDown({ detail, preventDefault: () => {} });
    onClickCapture({ currentTarget: card, detail, clientX: 0, clientY: 0, timeStamp: detail * 100, preventDefault: () => {}, stopPropagation: () => {} });
  }
  vi.runAllTimers();
  expect(released).toHaveBeenCalledTimes(1);
});

it("does nothing without something to release, and never marks the text", () => {
  expect([releasable(true, undefined), releasable(true, false)]).toEqual([{}, {}]);
  const { onMouseDown } = releasable(true, () => {}) as Handlers;
  const prevented = vi.fn();
  for (const detail of [1, 2]) onMouseDown({ detail, preventDefault: prevented });
  expect(prevented).toHaveBeenCalledTimes(1);
});
