import { randomInt, randomUUID } from "node:crypto";
import { test as base, expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import en from "../../src/dictionaries/en.json";
import idDict from "../../src/dictionaries/id.json";
import help from "../../src/dictionaries/wizard-help.en.json";
import type { Dictionary } from "../../src/lib/i18n";
import { draftKey, DRAFT_VERSION } from "../../src/lib/wizard-draft";
import { overridesFromSaved, resolveWizard, type CreateProjectPayload, type WizardOverrides } from "../../src/lib/wizard-model";
import { acceptSuggestions } from "../../src/lib/wizard-suggest";
import { startStubModel, type StubModel } from "./stub-model";

export { expect };
export const dict = en as unknown as Dictionary;
export const indonesian = idDict as unknown as Dictionary;

export const NAME = "Team notes";
/** A complete set of choices for a blog, with a stack of the user's own. */
export const BLOG: WizardOverrides = {
  template: "blog",
  targets: ["web"],
  theme: { themeId: "editorial", paletteId: "" },
  design: { colorMode: "light", navigation: "topbar" },
  ux: { primaryGoal: "read", devicePriority: "desktopFirst" },
  needs: { roles: ["guest", "admin"], stack: { mode: "custom", language: "TypeScript", framework: "Next.js", database: "PostgreSQL" } },
  security: { level: "standard", auth: ["emailPassword", "mfa"] },
  idea: { problem: "Notes get lost in chats.", audience: "A small team." },
  name: NAME,
};
/** The same, with the stack left to the AI. */
export const BLOG_OPEN_STACK: WizardOverrides = { ...BLOG, needs: { roles: ["guest", "admin"], stack: { mode: "ai" } } };

/** What the wizard would send for these choices, with the suggestions for the other questions. */
export function payloadFor(overrides: WizardOverrides): CreateProjectPayload {
  const all = ([1, 2, 3, 4, 5, 6] as const).reduce((o, step) => acceptSuggestions(o, resolveWizard(o, dict), step), overrides);
  const { payload, missing } = resolveWizard(all, dict);
  if (!payload) throw new Error(`These choices are not complete: ${missing.join(", ")}`);
  return payload;
}

/** A request of the signed-in user, with the CSRF token once a page has set one. */
export async function api<T>(context: BrowserContext, method: "POST" | "PATCH", path: string, data: unknown): Promise<T> {
  const token = (await context.cookies()).find((cookie) => cookie.name === "csrf_token")?.value;
  const res = await context.request.fetch(path, { method, data, headers: token ? { "X-CSRF-Token": token } : {}, timeout: 120_000 });
  expect(res.status(), `${method} ${path}: ${await res.text()}`).toBeLessThan(300);
  return (await res.json()) as T;
}

/** A project of the signed-in user, made without the wizard. */
export async function createProject(context: BrowserContext, choices: WizardOverrides | { name: string; template: string } = BLOG): Promise<string> {
  const body = "description" in choices || "theme" in choices ? payloadFor(choices) : choices;
  const { project } = await api<{ project: { id: string } }>(context, "POST", "/api/projects", body);
  return project.id;
}

/** Opens a page and waits until React answers to it: a click before that would be lost. */
export async function open(page: Page, path: string, ready: Locator) {
  await page.goto(path);
  await hydrated(page, ready);
}
/** Whether React has taken over the whole page, the parts that were streamed in later as well. */
export async function hydrated(page: Page, ready: Locator) {
  await expect(ready.first()).toBeVisible({ timeout: 60_000 });
  // WebKit reports the parts that are still loading as errors when the test goes on to another page.
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(
    () => {
      interface Fiber {
        child: Fiber | null;
        sibling: Fiber | null;
        stateNode: { current: Fiber };
        memoizedState: { isDehydrated?: boolean; dehydrated?: unknown } | null;
      }
      const key = Object.keys(document).find((name) => name.startsWith("__reactContainer$"));
      if (!key) return false;
      const root = (document as unknown as Record<string, Fiber>)[key].stateNode.current;
      if (root.memoizedState?.isDehydrated) return false;
      const todo: (Fiber | null)[] = [root.child];
      while (todo.length > 0) {
        const fiber = todo.pop();
        if (!fiber) continue;
        if (fiber.memoizedState?.dehydrated) return false;
        todo.push(fiber.child, fiber.sibling);
      }
      return true;
    },
    undefined,
    { timeout: 60_000 },
  );
}

/** Goes on, on Detail, with a draft that answers every question but the name: every step can be opened then. */
export async function answered(page: Page, overrides: WizardOverrides = BLOG) {
  const { user } = (await (await page.context().request.get("/api/auth/session")).json()) as { user: { id: string } };
  const chosen = overridesFromSaved({ ...payloadFor(overrides), name: null, description: null, scopeRequirements: null, idea: null });
  const draft = JSON.stringify({ v: DRAFT_VERSION, savedAt: Date.now(), step: 7, overrides: chosen, visited: [1, 2, 3, 4, 5, 6, 7] });
  // What the page is still about to save must not come after it.
  await page.waitForTimeout(600);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [draftKey(user.id), draft]);
  await page.reload();
  const { wizard } = page.url().includes("/id/") ? indonesian : dict;
  const resume = page.getByRole("button", { name: wizard.draft.resumeButton });
  await hydrated(page, resume);
  await resume.click();
}

/** Does what makes the page fetch itself again, and waits for that. The load state would not do: once idle, it stays idle. */
export async function refreshedBy(page: Page, act: () => Promise<void>) {
  const { pathname } = new URL(page.url());
  const refresh = page.waitForResponse((res) => {
    const url = new URL(res.url());
    return url.pathname === pathname && url.searchParams.has("_rsc") && !res.request().headers()["next-router-prefetch"];
  });
  await act();
  await (await refresh).finished();
}

export const stageOne = (id: string) => `/en/studio/${id}/analysis`;
export const editButton = (page: Page) => page.getByRole("button", { name: dict.studio.editBrief, exact: true });
export const openStageOne = (page: Page, id: string) => open(page, stageOne(id), editButton(page));

export const briefButton = (page: Page) => page.locator("#use-brief");
export const approval = (page: Page) => page.getByRole("region", { name: dict.studio.parts.approvalTitle });
export const approvalDialog = (page: Page) => page.getByRole("dialog", { name: dict.studio.reviewDialogTitle });

export async function fillFromBrief(page: Page) {
  await briefButton(page).click();
  // The first one of a run waits until Next has compiled its route.
  await expect(page.getByText(dict.studio.briefSheet.usedNotice)).toBeVisible({ timeout: 60_000 });
}

export async function approve(page: Page, shown?: string) {
  await approval(page).getByRole("button", { name: dict.studio.markReviewed }).click();
  if (shown) {
    await approvalDialog(page).locator("[data-part=stack] > summary").click();
    await expect(approvalDialog(page).locator("[data-part=stack]")).toContainText(shown);
  }
  await approvalDialog(page).getByRole("button", { name: dict.studio.markReviewed }).click();
  await expect(approvalDialog(page)).toHaveCount(0);
  await expect(approval(page)).toContainText(dict.studio.findings.approved);
}

/** Completes Stage 1, which leads to Stage 2. */
export async function complete(page: Page, id: string) {
  await approval(page).getByRole("button", { name: dict.studio.completeStage }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: dict.studio.completeStage }).click();
  await page.waitForURL(new RegExp(`/en/studio/${id}/design$`));
  await expect(page.getByRole("heading", { level: 1, name: `${NAME} - ${dict.stages.design.name}` })).toBeAttached();
}

/** The page does not scroll sideways, and nothing in it is cut off or outside the screen. */
export async function expectFits(page: Page, root = "body") {
  const wrong = await page.evaluate((selector) => {
    const width = document.documentElement.clientWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > width) found.push(`the page is ${document.documentElement.scrollWidth}px wide`);
    const say = (el: Element) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || el.id).trim().slice(0, 50)}"`;
    for (const el of document.querySelectorAll(`${selector} *`)) {
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1 || !el.checkVisibility() || el.closest("[aria-hidden=true], [role=progressbar], svg, .sr-only")) continue;
      const { overflowX } = getComputedStyle(el);
      // A box that scrolls down scrolls sideways as well as soon as something in it is too wide.
      if (["auto", "scroll"].includes(overflowX) && el.scrollWidth > el.clientWidth + 1 && !el.classList.contains("overflow-x-auto")) {
        found.push(`${say(el)} scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);
      }
      if (el.childElementCount > 0 && !el.matches("button, a, label, summary")) continue;
      let edge = { left: 0, right: width, name: "the screen" };
      for (let up = el.parentElement; up; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (up.classList.contains("overflow-x-auto") || style.textOverflow === "ellipsis") {
          edge = { left: -Infinity, right: Infinity, name: "" };
          break;
        }
        if (!["hidden", "clip"].includes(style.overflowX)) continue;
        const { left, right } = up.getBoundingClientRect();
        if (right < edge.right || left > edge.left) edge = { left: Math.max(left, edge.left), right: Math.min(right, edge.right), name: say(up) };
      }
      if (box.right > edge.right + 1 || box.left < edge.left - 1) found.push(`${say(el)} is cut off by ${edge.name}`);
    }
    return found;
  }, root);
  expect(wrong).toEqual([]);
}

/**
 * Whether focus is on `end`, and why the control that has it cannot be seen: behind a bar that stays in view, or out of
 * view. Without a reason it can.
 */
async function focusNow(end: Element | null): Promise<{ there: boolean; why: string | null }> {
  const el = document.activeElement;
  const there = el === end;
  if (!el || el === document.body) return { there, why: null };
  let why: string | null = null;
  // WebKit scrolls to a text field a moment after it has focus.
  for (let frame = 0; frame < 60; frame++) {
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) return { there, why: null };
    let [top, bottom] = [Math.max(box.top, 0), Math.min(box.bottom, window.innerHeight)];
    for (let up = el.parentElement; up; up = up.parentElement) {
      if (getComputedStyle(up).overflowY === "visible") continue;
      const edge = up.getBoundingClientRect();
      [top, bottom] = [Math.max(top, edge.top), Math.min(bottom, edge.bottom)];
    }
    let seen = 0;
    let bar: Element | null = null;
    for (let y = Math.ceil(top); y < bottom; y += 2) {
      let over = document.elementFromPoint(Math.min(box.left + box.width / 2, window.innerWidth - 1), y);
      while (over && !over.contains(el) && !["sticky", "fixed"].includes(getComputedStyle(over).position)) over = over.parentElement;
      if (over && !over.contains(el)) bar = over;
      else seen += 2;
    }
    // Browsers leave a control where it is as long as part of it is in view.
    if (seen >= Math.min(box.height / 2, 24)) return { there, why: null };
    const name = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || el.id).trim().slice(0, 50)}"`;
    why = `${name}: ${seen}px of ${Math.round(box.height)}px in view${bar ? `, behind ${bar.tagName.toLowerCase()}.${bar.className.slice(0, 40)}` : ""}`;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  return { there, why };
}

/** Goes from `from` to `to` with the keyboard, and back again; every control on the way has to be in view. */
export async function expectFocusInView(page: Page, from: Locator, to: Locator) {
  const hidden = new Set<string>();
  await from.focus();
  for (const [key, end] of [["Tab", to], ["Shift+Tab", from]] as const) {
    const target = await end.elementHandle();
    for (let i = 0; ; i++) {
      if (i === 250) throw new Error(`${key} does not lead to ${end}.`);
      await page.keyboard.press(key);
      const { there, why } = await page.evaluate(focusNow, target);
      if (why) hidden.add(`${key}: ${why}`);
      if (there) break;
    }
  }
  expect([...hidden]).toEqual([]);
}
export const isFocused = (locator: Locator) => locator.evaluate((el) => el === document.activeElement);

/** Presses Tab until the control has focus, as someone without a mouse does. */
export async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 250; i++) {
    if (await isFocused(target)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab does not lead to ${target}.`);
}

/** Presses twice at one place, as a hand does it: the second press goes to whatever is there by then. */
export async function pressTwice(page: Page, target: Locator, touch = false) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (!touch) return page.mouse.dblclick(x, y);
  if (page.context().browser()!.browserType().name() === "chromium") {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  } else {
    // These do not count taps, so the second one has to be in time. Sent from here it comes too late on a slow computer.
    await page.evaluate(([clientX, clientY]) => {
      const second = () => {
        const at = { bubbles: true, cancelable: true, composed: true, clientX, clientY };
        const target = document.elementFromPoint(clientX, clientY)!;
        target.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType: "touch" }));
        for (const type of ["mousedown", "mouseup", "click"]) target.dispatchEvent(new MouseEvent(type, { ...at, detail: 1 }));
      };
      window.addEventListener("click", () => setTimeout(second, 100), { once: true });
    }, [x, y]);
    await page.touchscreen.tap(x, y);
  }
  // Half a second later it is a tap of its own.
  await page.waitForTimeout(600);
}

/**
 * Presses twice where the first press opens something heavy on a slow phone: making the element with this attribute takes
 * 700 ms, and the second press is made as soon as it is on the page. Gives back whether that one got through.
 */
export async function pressTwiceSlowly(page: Page, target: Locator, attribute: string, value: string): Promise<boolean> {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const through = page.evaluate(
    ([attribute, value, clientX, clientY]) =>
      new Promise<boolean>((done) => {
        const second = () => {
          // A press is dated when the finger comes down, however long the page takes to get to it.
          const timeStamp = { value: performance.now() };
          let reached = false;
          document.addEventListener("click", () => (reached = true), { capture: true, once: true });
          const at = { bubbles: true, cancelable: true, composed: true, clientX, clientY };
          const target = document.elementFromPoint(clientX, clientY)!;
          const events = [new PointerEvent("pointerdown", { ...at, pointerType: "touch" }), ...["mousedown", "mouseup", "click"].map((type) => new MouseEvent(type, { ...at, detail: 1 }))];
          for (const event of events) target.dispatchEvent(Object.defineProperty(event, "timeStamp", timeStamp));
          done(reached);
        };
        const { setAttribute } = Element.prototype;
        // React makes the elements before it puts them on the page.
        Element.prototype.setAttribute = function (name, to) {
          setAttribute.call(this, name, to);
          if (name !== attribute || String(to) !== value) return;
          Element.prototype.setAttribute = setAttribute;
          const until = performance.now() + 700;
          while (performance.now() < until);
        };
        const seen = new MutationObserver(() => {
          if (!document.querySelector(`[${attribute}="${value}"]`)) return;
          seen.disconnect();
          second();
        });
        seen.observe(document, { childList: true, subtree: true });
      }),
    [attribute, value, x, y] as const,
  );
  await page.touchscreen.tap(x, y);
  return through;
}

/** What is closed is gone by the second press then, however slow the computer is. */
export const withoutFading = (page: Page) =>
  page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync("[data-state] { animation: none !important }");
    document.adoptedStyleSheets.push(sheet);
  });

/** Closes the explanation of every option in view with a double click on its X: no answer changes, and focus goes back. */
export async function closeExplanationsTwice(page: Page, scope: Locator, touch = false) {
  const infos = scope.getByRole("button", { name: /^Info:/ });
  const answers = () => scope.locator("input").evaluateAll((els) => els.filter((el) => (el as HTMLInputElement).checked).map((el) => el.id));
  const before = await answers();
  const total = await infos.count();
  expect(total).toBeGreaterThan(5);
  for (let i = 0; i < total; i++) {
    const info = infos.nth(i);
    const name = `${await info.getAttribute("aria-label")}`;
    // A key leaves the page where it is, and the explanation opens beside its button.
    await info.scrollIntoViewIfNeeded();
    await info.press("Enter");
    const panel = page.locator("[data-info-popover]");
    await expect(panel.getByRole("region")).toBeFocused();
    await pressTwice(page, panel.getByRole("button", { name: help.ui.close, exact: true }), touch);
    await expect(panel, name).toHaveCount(0);
    expect(await answers(), name).toEqual(before);
    await expect(info, name).toBeFocused();
  }
}

/** The panel lies within the screen, once it has grown or moved into place. */
export async function expectOnScreen(page: Page, panel: Locator) {
  await expect(async () => {
    const box = (await panel.boundingBox({ timeout: 1000 }))!;
    const { width, height } = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
  }).toPass({ timeout: 10_000 });
}

/** The widths everything has to work at; the slow walks with the Tab key leave the smallest out. */
export const SIZES = [
  { width: 1280, height: 720, walk: true },
  { width: 390, height: 844, walk: true },
  { width: 360, height: 740, walk: false },
];

/** Messages that say nothing about the app, each with where it comes from. */
const NOISE: RegExp[] = [];

export const test = base.extend<{ user: { email: string }; model: StubModel; problems: string[]; rowsOpen: boolean }>({
  /** The optional questions of the wizard are folded; most tests are about what is in them. */
  rowsOpen: [true, { option: true }],

  /** Everything the browser complained about; the test fails on it. */
  problems: [
    async ({ context, rowsOpen }, provide) => {
      if (rowsOpen)
        await context.addInitScript(() => {
          const openRows = () => document.querySelectorAll<HTMLDetailsElement>("[data-row-fold]:not([open])").forEach((row) => (row.open = true));
          new MutationObserver(openRows).observe(document, { childList: true, subtree: true });
        });
      // The badge of the development server lies over the page. A style sheet without an element leaves the HTML alone.
      await context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync("nextjs-portal { display: none }");
        document.adoptedStyleSheets.push(sheet);
      });
      const problems: string[] = [];
      context.on("console", (message) => {
        if (message.type() !== "error" || NOISE.some((noise) => noise.test(message.text()))) return;
        problems.push(`console: ${message.text()} (${message.location().url})`);
      });
      context.on("weberror", (problem) => problems.push(`uncaught: ${problem.error().stack ?? problem.error().message}`));
      await provide(problems);
      expect(problems, "errors in the browser console").toEqual([]);
    },
    { auto: true },
  ],

  /** A new account, signed in through the app: every test has its own projects, models and rate limits. */
  user: async ({ context }, provide) => {
    const email = `${randomUUID()}@browser.test`;
    const password = randomUUID();
    const headers = { "X-Forwarded-For": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` };
    const timeout = 120_000;
    const registered = await context.request.post("/api/auth/register", { headers, timeout, data: { name: "Browser test", email, password } });
    expect(registered.status(), await registered.text()).toBe(201);
    const { csrfToken } = (await (await context.request.get("/api/auth/csrf", { timeout })).json()) as { csrfToken: string };
    await context.request.post("/api/auth/callback/credentials", { headers, timeout, form: { csrfToken, email, password }, maxRedirects: 0 });
    const session = (await (await context.request.get("/api/auth/session", { timeout })).json()) as { user?: { email?: string } } | null;
    expect(session?.user?.email).toBe(email);
    await provide({ email });
  },

  /** The user's own AI model, on this computer. */
  model: async ({ context, user }, provide) => {
    const model = await startStubModel();
    expect(user.email).toBeTruthy();
    const key = await api<{ id: string }>(context, "POST", "/api/keys", { providerCode: "custom", apiKey: "stub-key", baseUrl: model.url });
    await api(context, "POST", "/api/models", { providerCode: "custom", apiKeyId: key.id, modelName: "stub" });
    await provide(model);
    await model.close();
  },
});
