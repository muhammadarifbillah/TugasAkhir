/**
 * Drives components through their real handlers. There is no DOM in the tests, so this small host runs the
 * components: it keeps the state of their hooks, renders until nothing changes and lists the elements on screen.
 * A test file hands it React with `vi.mock("react", async (original) => (await import("…/test-host")).hostHooks(await original()))`.
 */
import type { ReactElement, ReactNode } from "react";
import { expect } from "vitest";

type React = typeof import("react");
type Cell = { value?: unknown; deps?: readonly unknown[]; cleanup?: (() => void) | void };
export type Props = Record<string, unknown> & { children?: ReactNode };

/** The dialog and the parts split out of it: what one of them must not contain, none may. */
export const WIZARD_FILES = [
  "src/components/new-project-dialog.tsx",
  "src/components/new-project/type-step.tsx",
  "src/components/new-project/theme-step.tsx",
  "src/components/new-project/step-list.tsx",
  "src/components/new-project/suggestion-bar.tsx",
  "src/components/new-project/use-wizard-draft.ts",
  "src/components/new-project/use-create-project.ts",
  "src/components/new-project/use-info-popover.ts",
];

let react: React;
const host = { cells: new Map<string, Cell[]>(), at: "", next: 0, dirty: false, effects: [] as (() => void)[], transitions: [] as (() => void)[] };

export const finishTransitions = () => host.transitions.splice(0).forEach((end) => end());

export function hostHooks(original: React) {
  react = original;
  const cell = (): Cell => {
    if (!host.cells.has(host.at)) host.cells.set(host.at, []);
    return (host.cells.get(host.at)![host.next++] ??= {});
  };
  const same = (a?: readonly unknown[], b?: readonly unknown[]) => a !== undefined && b !== undefined && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const useEffect = (run: () => void | (() => void), deps?: readonly unknown[]) => {
    const c = cell();
    if (!same(c.deps, deps)) host.effects.push(() => {
      c.cleanup?.();
      c.cleanup = run();
    });
    c.deps = deps;
  };
  return {
    ...original,
    useState: (init: unknown) => {
      const c = cell();
      if (!("value" in c)) c.value = typeof init === "function" ? init() : init;
      const set = (next: unknown) => {
        c.value = typeof next === "function" ? next(c.value) : next;
        host.dirty = true;
      };
      return [c.value, set];
    },
    useMemo: (make: () => unknown, deps: readonly unknown[]) => {
      const c = cell();
      if (!same(c.deps, deps)) c.value = make();
      c.deps = deps;
      return c.value;
    },
    useRef: (current: unknown) => (cell().value ??= { current }),
    useId: () => `${host.at}:${host.next++}`,
    // Stays pending until the test ends it with finishTransitions().
    useTransition: () => {
      const c = cell();
      const set = (pending: boolean) => {
        c.value = pending;
        host.dirty = true;
      };
      const start = (run: () => void) => {
        set(true);
        host.transitions.push(() => set(false));
        run();
      };
      return [c.value ?? false, start];
    },
    useSyncExternalStore: (_: unknown, snapshot: () => unknown) => snapshot(),
    useEffect,
    useLayoutEffect: useEffect,
  };
}

export const textOf = (node: ReactNode): string =>
  react.Children.toArray(node)
    .map((child) => (react.isValidElement<Props>(child) ? textOf(child.props.children) : String(child)))
    .join("")
    .trim();

/** What asked for focus, by id or selector, latest last. */
export const focused: string[] = [];
export const node = (name: string): object => ({
  isConnected: true,
  focus: () => void focused.push(name),
  closest: (selector: string) => node(`${name} ^ ${selector}`),
  querySelector: (selector: string) => node(`${name} ${selector}`),
  contains: () => false,
  scrollIntoView: () => {},
});
/** Stands in for `document`: whatever is looked up exists and reports focus. */
export const documentStub = () => ({
  addEventListener: () => {},
  removeEventListener: () => {},
  cookie: "",
  body: {},
  getElementById: (id: string) => node(`#${id}`),
  querySelector: (selector: string) => node(selector),
});

export function mountOn(make: () => ReactElement) {
  host.cells.clear();
  host.effects = [];
  let screen: { type: unknown; props: Props }[] = [];
  let words: string[] = [];

  function draw() {
    const seen = new Set<string>();
    screen = [];
    words = [];
    const expand = (children: ReactNode, path: string): void => {
      let i = 0;
      react.Children.forEach(children, (child) => {
        const at = `${path}/${react.isValidElement(child) ? (child.key ?? i) : i}`;
        i++;
        if (!react.isValidElement<Props>(child)) return void (child != null && typeof child !== "boolean" && words.push(String(child)));
        if (typeof child.type !== "function") {
          screen.push({ type: child.type, props: child.props });
          return expand(child.props.children, at);
        }
        const own = `${at}<${child.type.name}>`;
        seen.add(own);
        host.at = own;
        host.next = 0;
        expand((child.type as (props: Props) => ReactNode)(child.props), own);
      });
    };
    expand(make(), "");
    for (const [path, cells] of host.cells) {
      if (seen.has(path)) continue;
      // An id takes a place without a cell.
      for (const c of cells) c?.cleanup?.();
      host.cells.delete(path);
    }
  }
  function settle() {
    do {
      host.dirty = false;
      draw();
      const effects = host.effects;
      host.effects = [];
      for (const run of effects) run();
    } while (host.dirty);
  }
  settle();

  const all = (match: (props: Props, type: unknown) => boolean) => screen.filter((e) => match(e.props, e.type)).map((e) => e.props);
  const one = (what: string, match: (props: Props, type: unknown) => boolean) => {
    const found = all(match);
    expect(found, what).toHaveLength(1);
    return found[0];
  };
  const byId = (id: string) => one(`#${id}`, (p) => p.id === id);
  const button = (name: string) => one(`button "${name}"`, (p) => p.onClick !== undefined && (p["aria-label"] ?? textOf(p.children)) === name);
  const act = (props: Props, event: string, payload: object = {}) => {
    expect(props.disabled, "natively disabled").toBeFalsy();
    (props[event] as (e: object) => void)({ currentTarget: node("trigger"), preventDefault: () => {}, stopPropagation: () => {}, ...payload });
    settle();
  };
  return {
    all,
    one,
    byId,
    button,
    settle,
    has: (id: string) => all((p) => p.id === id).length > 0,
    text: () => words.join(" ").replace(/\s+/g, " "),
    press: (name: string) => act(button(name), "onClick"),
    tick: (id: string, checked = true) => act(byId(id), "onChange", { target: { checked } }),
    type: (id: string, value: string) => act(byId(id), "onChange", { target: { value } }),
    act,
  };
}
