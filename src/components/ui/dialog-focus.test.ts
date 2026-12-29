/**
 * Opens and closes the app's real dialogs through their own buttons, on a small page that keeps track of focus. Only Radix is
 * replaced, by the rules of its FocusScope: it leaves an open dialog alone when a child took focus with autoFocus, and asks
 * where focus should go only after the dialog has left the page.
 */
import { createElement, useEffect, useRef, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { mountOn, type Props } from "@/components/new-project/test-host";
import { CommandPalette } from "@/components/studio/command-palette";
import { ReopenStageDialog } from "@/components/studio/reopen-stage-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { Dialog, DialogContent, DialogTitle } from "./dialog";

interface Element {
  name: string;
  parentElement: Element | null;
  dataset: Record<string, string>;
  tabIndex: number | undefined;
  hidden: boolean;
  readonly isConnected: boolean;
  focus: () => void;
  leave: () => void;
  addEventListener: (type: string, run: () => void) => void;
  removeAttribute: () => void;
  hasAttribute: () => boolean;
  /** Off the page, and focus with it when it was inside. */
  remove: () => void;
}
const page = vi.hoisted(() => ({ active: null as unknown, body: null as unknown, opened: false, dialogs: [] as unknown[] }));

function element(name: string, parentElement: Element | null = null, { focusable = true } = {}): Element {
  const leaving: (() => void)[] = [];
  let removed = false;
  const self: Element = {
    name, parentElement, dataset: {}, tabIndex: focusable ? 0 : undefined, hidden: false,
    get isConnected() {
      return !removed && (parentElement ? parentElement.isConnected : self === page.body);
    },
    focus() {
      if (!self.isConnected || self.hidden || self.tabIndex === undefined) return;
      const before = page.active as Element;
      page.active = self;
      if (before !== self) before?.leave();
    },
    leave: () => leaving.splice(0).forEach((run) => run()),
    addEventListener: (_, run) => void leaving.push(run),
    removeAttribute: () => void (self.tabIndex = undefined),
    hasAttribute: () => self.tabIndex !== undefined,
    remove() {
      removed = true;
      if (!(page.active as Element).isConnected) page.active = page.body;
    },
  };
  return self;
}

vi.mock("react", async (original) => (await import("@/components/new-project/test-host")).hostHooks(await original<typeof import("react")>()));
vi.mock("@radix-ui/react-dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => children;
  let open = false;
  return {
    Root: (props: { open: boolean; children?: ReactNode }) => {
      open = props.open;
      return props.children;
    },
    Portal: ({ children }: { children?: ReactNode }) => (open ? children : null),
    Overlay: () => null,
    Trigger: pass, Title: pass, Description: pass, Close: pass,
    Content: (props: Props & { onOpenAutoFocus?: (e: Event) => void; onCloseAutoFocus?: (e: Event) => void }) => {
      const callbacks = useRef(props);
      callbacks.current = props;
      useEffect(() => {
        const content = element("dialog", page.body as Element);
        content.dataset.dialog = String(callbacks.current["data-dialog"]);
        page.dialogs.push(content);
        const inside = element("inside the dialog", content);
        if (screen!.all((p, type) => p.autoFocus === true && typeof type === "string").length > 0) page.active = inside;
        else {
          callbacks.current.onOpenAutoFocus?.(new Event("open", { cancelable: true }));
          page.active = inside;
        }
        return () => {
          content.remove();
          setTimeout(() => {
            const event = new Event("close", { cancelable: true });
            callbacks.current.onCloseAutoFocus?.(event);
            if (!event.defaultPrevented) page.active = page.body;
          }, 0);
        };
      }, []);
      return createElement("div", { role: props.role as string }, props.children);
    },
  };
});

let screen: ReturnType<typeof mountOn> | null = null;
const focus = () => (page.active as Element).name;
const tick = () => new Promise((done) => setTimeout(done, 1));
let main: Element;
let bar: Element;
let opener: Element;
let heading: Element;

beforeEach(() => {
  const body = element("body");
  page.body = page.active = body;
  main = element("main", body, { focusable: false });
  heading = element("h1", main, { focusable: false });
  bar = element("bar", main, { focusable: false });
  opener = element("opener", bar);
  vi.stubGlobal("document", {
    get activeElement() {
      return page.active;
    },
    body,
    querySelector: (selector: string) => (selector.includes("h1") ? heading : null),
  });
  opener.focus();
});
afterEach(() => vi.unstubAllGlobals());

/** A page with one dialog, opened after the page is there, as a click does. */
function show(dialog: (open: boolean, close: () => void) => ReactElement) {
  let open = false;
  screen = null;
  const mounted = mountOn(() => dialog(open, () => (open = false)));
  screen = mounted;
  const set = (next: boolean) => {
    open = next;
    mounted.settle();
  };
  set(true);
  return { ...mounted, close: () => set(false) };
}

const plain = (open: boolean) => createElement(Dialog, { open }, createElement(DialogContent, { closeLabel: "x" }, createElement(DialogTitle, null, "t")));
const dict = en as unknown as Dictionary;
const reopen = (open: boolean, close: () => void, extra: object = {}) =>
  createElement(ReopenStageDialog, { dict, stageName: "s", laterStageNames: [], version: "1", open, onOpenChange: close, onConfirm: () => {}, busy: false, ...extra });
const confirm = (open: boolean, close: () => void, variant?: "destructive") =>
  createElement(ConfirmDialog, { open, onOpenChange: close, title: "t", confirmLabel: "yes", cancelLabel: "no", closeLabel: "x", variant, onConfirm: () => {} });
const palette = (open: boolean, close: () => void, run = () => {}) =>
  createElement(CommandPalette, { open, onOpenChange: close, commands: [{ id: "c", group: "g", label: "Focus chat", run }], labels: { title: "t", placeholder: "p", empty: "e", footer: "f" } });

describe("focus after a dialog closes", () => {
  it.each([
    ["a plain one", plain, false],
    ["ConfirmDialog", confirm, true],
    ["a destructive ConfirmDialog", (open: boolean, close: () => void) => confirm(open, close, "destructive"), false],
    ["ReopenStageDialog", reopen, true],
    ["CommandPalette", palette, true],
  ] as const)("goes back to what opened it: %s", async (_, dialog, autoFocus) => {
    const shown = show(dialog);
    expect(focus()).toBe("inside the dialog");
    expect(shown.all((p, type) => p.autoFocus === true && typeof type === "string").length > 0).toBe(autoFocus);
    shown.close();
    await tick();
    expect(focus()).toBe("opener");
  });

  it("stays where a command of the palette put it", async () => {
    const chat = element("chat", main);
    const shown = show((open, close) => palette(open, close, () => chat.focus()));
    shown.act(shown.one("search", (p) => p.role === "combobox"), "onKeyDown", { key: "Enter" });
    await tick();
    await tick();
    expect(focus()).toBe("chat");
  });

  it("is left to a dialog that decides itself", async () => {
    const title = element("title", main);
    const shown = show((open, close) => reopen(open, close, { onCloseAutoFocus: (e: Event) => (e.preventDefault(), title.focus()) }));
    shown.close();
    await tick();
    expect(focus()).toBe("title");
  });

  it("goes to the nearest place that is left when the opener is gone, and that place takes focus only for now", async () => {
    const shown = show(confirm);
    opener.remove();
    shown.close();
    await tick();
    expect([focus(), bar.tabIndex]).toEqual(["bar", -1]);
    heading.tabIndex = -1;
    heading.focus();
    expect(bar.tabIndex).toBeUndefined();
  });

  it("skips what is hidden or disabled by now", async () => {
    const shown = show(confirm);
    opener.hidden = bar.hidden = true;
    shown.close();
    await tick();
    expect([focus(), bar.tabIndex]).toEqual(["main", undefined]);
  });

  it("leaves the tabindex a hidden container has of its own", async () => {
    const shown = show(confirm);
    opener.hidden = bar.hidden = true;
    bar.tabIndex = 0;
    shown.close();
    await tick();
    expect([focus(), bar.tabIndex]).toEqual(["main", 0]);
  });

  it.each(["at once", "after the palette has given focus back"])("goes back to what had focus before the palette whose command opened the dialog: %s", async (when) => {
    let step = "none";
    screen = null;
    const next = () => {
      step = "confirm";
      mounted.settle();
    };
    const mounted = mountOn(() =>
      createElement("div", null,
        createElement("div", { key: "palette" }, palette(step === "palette", () => (step = "none"), () => (when === "at once" ? next() : void setTimeout(next, 5)))),
        createElement("div", { key: "confirm" }, confirm(step === "confirm", () => (step = "none"))),
      ),
    );
    screen = mounted;
    step = "palette";
    mounted.settle();
    mounted.act(mounted.one("search", (p) => p.role === "combobox"), "onKeyDown", { key: "Enter" });
    // The closed palette asks for focus back first: that must not take it from the dialog.
    await tick();
    await vi.waitFor(() => expect([step, focus()]).toEqual(["confirm", "inside the dialog"]));
    step = "none";
    mounted.settle();
    await tick();
    expect(focus()).toBe("opener");
  });

  it("goes back past a dialog that is still fading out, whose focused field is gone already", async () => {
    let open = [true, false];
    screen = null;
    const one = (i: number) => createElement(Dialog, { open: open[i], key: i }, createElement(DialogContent, { closeLabel: "x" }, "t"));
    let shown = [false, false];
    const mounted = mountOn(() => createElement("div", null, ...[0, 1].map((i) => shown[i] && createElement("div", { key: i }, one(i)))));
    screen = mounted;
    shown = [true, false];
    mounted.settle();
    page.active = page.body;
    open = [true, true];
    shown = [true, true];
    mounted.settle();
    for (shown of [[false, true], [false, false]]) {
      mounted.settle();
      await tick();
      expect(focus()).toBe(shown[1] ? "inside the dialog" : "opener");
    }
  });

  it("does not go back to where an earlier dialog came from", async () => {
    const first = show(confirm);
    first.close();
    await tick();
    page.active = page.body;
    const second = show(confirm);
    second.close();
    await tick();
    expect(focus()).toBe("h1");
  });

  it("goes to the main heading when nothing around the opener is left, or nothing had focus", async () => {
    const elsewhere = element("menu item", element("menu", page.body as Element));
    for (const start of [elsewhere, page.body as Element]) {
      page.active = start;
      const shown = show(confirm);
      elsewhere.parentElement!.remove();
      shown.close();
      await tick();
      expect(focus()).toBe("h1");
    }
  });

  it("goes back past a dialog it was opened from, once that is closed", async () => {
    // As the review of Stage 1 closes itself and opens Edit brief.
    let step = "none";
    const one = (name: string) => createElement(Dialog, { open: step === name, key: name }, createElement(DialogContent, { closeLabel: "x" }, name));
    screen = null;
    const mounted = mountOn(() => createElement("div", null, one("review"), one("edit")));
    screen = mounted;
    for (step of ["review", "edit"]) {
      mounted.settle();
      await tick();
      expect(focus()).toBe("inside the dialog");
    }
    step = "none";
    mounted.settle();
    await tick();
    expect(focus()).toBe("opener");
  });
});
