import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { DROPPED_TRANSITION_SCRIPT } from "./dropped-transition";

it("drops only the error of a page transition that the browser gave up, before anyone else hears of it", () => {
  const listen = vi.fn();
  new Function("addEventListener", DROPPED_TRANSITION_SCRIPT)(listen);
  const [type, handler] = listen.mock.calls[0];
  expect(type).toBe("unhandledrejection");
  const heard = (reason: unknown) => {
    const event = { reason, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
    handler(event);
    expect(event.preventDefault.mock.calls.length).toBe(event.stopImmediatePropagation.mock.calls.length);
    return event.preventDefault.mock.calls.length === 0;
  };
  const text = "Transition was aborted because of invalid state.";
  for (const why of ["Document hidden", "Viewport size changed"]) expect(heard(new DOMException(`${text} ${why}`, "InvalidStateError"))).toBe(false);
  // Two elements with one transition name are a mistake of the app.
  expect(heard(new DOMException(`${text} Snapshot capture failed`, "InvalidStateError"))).toBe(true);
  expect(heard(new DOMException(`${text} Document hidden`, "AbortError"))).toBe(true);
  for (const reason of [new Error("Document hidden"), "Document hidden", undefined, null]) expect(heard(reason)).toBe(true);
});

it("stands in the head of every page, with the nonce that the security policy asks for", () => {
  const layout = readFileSync("src/app/[lang]/layout.tsx", "utf8");
  expect(layout).toMatch(/<script nonce=\{nonce\}[^>]*DROPPED_TRANSITION_SCRIPT[^>]*>\s*<\/head>/);
  expect(layout.indexOf("<head>")).toBeLessThan(layout.indexOf("<body"));
});
