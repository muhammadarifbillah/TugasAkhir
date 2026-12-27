import type { Locator, Page, Request } from "@playwright/test";
import { fmt } from "../../src/lib/format";
import { SITE_THEMES } from "../../src/lib/site-themes";
import { SIZES, createProject, dict, editButton, expect, expectFits, expectFocusInView, expectOnScreen, hydrated, indonesian, isFocused, open, tabTo, test } from "./helpers";

const { wizard: w, dashboard: d } = dict;
const NAME = "Garden journal";

const field = (page: Page, path: string) => page.locator(`[data-field="${path}"]`);
/** A card of one group, by the value it stands for. */
const card = (page: Page, path: string, value: string) => field(page, path).locator(`input[value="${value}"]`);
const next = (page: Page) => page.locator("[data-wizard-next]");
/** `aria-disabled`, which Playwright waits for and a visitor does not. */
const pressAnyway = (button: Locator) => button.click({ force: true });
const missing = (page: Page) => page.locator("#wizard-missing");
const heading = (page: Page, text: string) => page.getByRole("heading", { level: 2, name: text });
const openWizard = (page: Page) => open(page, "/en/projects/new", next(page));

/** The choices every step needs, in the order they are asked. */
const STEPS: { title: string; choices: [path: string, value: string][] }[] = [
  { title: w.designTitle, choices: [["design.colorMode", "light"], ["design.navigation", "topbar"]] },
  { title: w.uxTitle, choices: [["ux.primaryGoal", "read"], ["ux.devicePriority", "desktopFirst"]] },
  { title: w.needsTitle, choices: [["needs.roles", "guest"], ["needs.roles", "admin"], ["needs.stack.mode", "ai"]] },
  { title: w.securityTitle, choices: [["security.level", "standard"], ["security.auth", "emailPassword"]] },
];

/** Records the requests that create a project. */
function creations(page: Page): Request[] {
  const sent: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/projects") sent.push(request);
  });
  return sent;
}

/** Waits until the draft in the browser has this in it. */
const saved = (page: Page, text: string) =>
  expect.poll(() => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("fuse.projectDraft.")).map(([, value]) => value).join())).toContain(text);

async function chooseBlog(page: Page) {
  await page.locator("[data-type-card=blog]").click();
  await page.getByRole("button", { name: /^Choose features/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: w.agree }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await card(page, "targets", "web").check();
}

test("seven steps with the mouse: Next waits, the preview is what is sent, and two clicks make one project", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  const sent = creations(page);
  await openWizard(page);

  // Next says what is missing and leads there.
  await expect(next(page)).toHaveAttribute("aria-disabled", "true");
  await expect(missing(page)).toContainText(w.targets.label);
  await pressAnyway(next(page));
  await expect(field(page, "template")).toBeFocused();
  await chooseBlog(page);
  await expect(missing(page)).toBeEmpty();
  await next(page).click();

  await expect(heading(page, w.themeTitle)).toBeFocused();
  await expect(missing(page)).toContainText(w.stepTheme);
  await page.locator("[data-theme-id]").first().click();
  await next(page).click();

  for (const { title, choices } of STEPS) {
    await expect(heading(page, title)).toBeFocused();
    await pressAnyway(next(page));
    await expect(heading(page, title), "Next stays while a choice is missing").toBeVisible();
    await expect(field(page, choices[0][0])).toBeFocused();
    if (title === w.uxTitle) {
      // A web site is never designed for phones first.
      await expect(field(page, "ux.devicePriority").locator("input")).toHaveCount(2);
      await expect(card(page, "ux.devicePriority", "mobileFirst")).toHaveCount(0);
    }
    for (const [path, value] of choices) await card(page, path, value).check();
    await expect(missing(page)).toBeEmpty();
    await next(page).click();
  }

  const create = page.getByRole("button", { name: w.createProject });
  await expect(missing(page)).toContainText(d.name);
  await pressAnyway(create);
  expect(sent).toHaveLength(0);
  await page.getByLabel(d.name, { exact: true }).fill(NAME);
  await page.getByText(w.details.payloadTitle, { exact: true }).click();
  const preview = JSON.parse((await page.locator("[data-payload-preview]").textContent())!) as Record<string, unknown>;
  expect(preview).toMatchObject({ name: NAME, template: "blog", targets: ["web"] });

  // Without a stored draft the wizard would be empty afterwards anyway.
  await saved(page, NAME);
  await create.dblclick();
  await page.waitForURL(/\/en\/studio\/[^/]+\/analysis$/);
  await expect(editButton(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 4, name: NAME })).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0].postDataJSON()).toEqual(preview);

  // Back in the wizard there is nothing left that could create it again.
  await page.goBack();
  await hydrated(page, heading(page, w.typeTitle));
  await expect(page.getByText(w.draft.resumeButton)).toHaveCount(0);
  await expect(next(page)).toHaveAttribute("aria-disabled", "true");
});

test("seven steps with the keyboard alone", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  await openWizard(page);
  const press = async (target: Locator, key: string) => {
    await tabTo(page, target);
    await page.keyboard.press(key);
  };
  /** Radio buttons share one tab stop: the arrows go through them. */
  const pick = async (path: string, value: string) => {
    const target = card(page, path, value);
    if ((await target.getAttribute("type")) === "checkbox") return press(target, "Space");
    const all = field(page, path).locator(`input[name="${await target.getAttribute("name")}"]`);
    for (let i = 0; i < 250 && !(await all.evaluateAll((els) => els.includes(document.activeElement as HTMLInputElement))); i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    for (let i = 0; i < (await all.count()) && !(await target.isChecked()); i++) await page.keyboard.press("ArrowDown");
    await expect(target).toBeChecked();
  };

  await press(page.locator("[data-type-card=blog]"), "Enter");
  await expect(page.locator("[data-info-popover] [role=region]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-type-card=blog]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-info-popover] [role=region]")).toBeFocused();
  await press(page.getByRole("button", { name: /^Choose features/ }), "Enter");
  await press(page.getByRole("dialog").getByRole("button", { name: w.agree }), "Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("[data-type-card=blog]")).toBeFocused();
  await pick("targets", "web");
  await press(next(page), "Enter");

  await expect(heading(page, w.themeTitle)).toBeFocused();
  await press(page.locator("[data-theme-id]").first(), "Enter");
  await press(next(page), "Enter");
  for (const { title, choices } of STEPS) {
    await expect(heading(page, title)).toBeFocused();
    for (const [path, value] of choices) await pick(path, value);
    await press(next(page), "Enter");
  }
  await expect(heading(page, w.stepDetails)).toBeFocused();
  await tabTo(page, page.getByLabel(d.name, { exact: true }));
  await page.keyboard.type(NAME);
  await press(page.getByRole("button", { name: w.createProject }), "Enter");
  await page.waitForURL(/\/en\/studio\/[^/]+\/analysis$/);
  await expect(page.getByRole("heading", { level: 4, name: NAME })).toBeVisible();
});

test("a draft goes on after a reload and after the back button", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  // The browser asks before it drops what is not sent yet.
  page.on("dialog", (dialog) => void dialog.accept());
  const resume = page.getByRole("button", { name: w.draft.resumeButton });

  await open(page, "/en/dashboard", page.locator("h1"));
  await openWizard(page);
  await chooseBlog(page);
  await next(page).click();
  await page.locator("[data-theme-id]").first().click();
  await next(page).click();
  await card(page, "design.colorMode", "dark").check();
  await saved(page, '"colorMode":"dark"');

  await page.reload();
  await hydrated(page, resume);
  await resume.click();
  await expect(heading(page, w.designTitle)).toBeFocused();
  await expect(card(page, "design.colorMode", "dark")).toBeChecked();
  await expect(card(page, "design.navigation", "topbar")).not.toBeChecked();
  await expect(missing(page)).toContainText(w.design.navigation.label);
  await card(page, "design.navigation", "sidebar").check();
  await saved(page, '"navigation":"sidebar"');

  await page.goBack();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await hydrated(page, page.locator("h1"));
  await page.goForward();
  await hydrated(page, resume);
  await resume.click();
  await expect(card(page, "design.navigation", "sidebar")).toBeChecked();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 1, name: w.stepType }) }).click();
  await expect(card(page, "targets", "web")).toBeChecked();
});

for (const size of SIZES) {
  test(`every step fits at ${size.width}px${size.walk ? ", and focus is never behind the bar" : ""}`, async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await page.setViewportSize(size);
    await openWizard(page);
    await expectFits(page);
    // The last project's choices open every step at once.
    await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
    await expect(heading(page, w.stepDetails)).toBeFocused();
    await page.getByLabel(d.name, { exact: true }).fill(NAME);
    await page.getByRole("button", { name: w.details.openAll }).click();
    await page.getByText(w.details.payloadTitle, { exact: true }).click();
    await expectFits(page);
    if (size.walk) await expectFocusInView(page, page.getByLabel(d.name, { exact: true }), page.getByRole("button", { name: w.createProject }));

    const names = [w.stepType, w.stepTheme, w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity];
    for (const [i, name] of names.entries()) {
      await page.getByRole("button", { name: fmt(w.backToStep, { n: i + 1, name }) }).click();
      await expect(page.locator("form h2")).toBeFocused();
      if (name === w.stepSecurity) for (const group of await page.locator("[data-control-group] > summary").all()) await group.click();
      await expectFits(page);
      // The bar is the same everywhere: the walk is over the step with the largest cards and the longest one.
      if (!size.walk || (name !== w.stepType && name !== w.stepSecurity)) continue;
      const first = page.locator("form h2 ~ * :is(button, input:not([type=radio]), a)").first();
      await expectFocusInView(page, first, next(page));
    }
  });
}

test("the longer Indonesian texts fit on the smallest phone", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  const { wizard, dashboard } = indonesian;
  await createProject(context);
  await page.setViewportSize(SIZES[2]);
  await open(page, "/id/projects/new", next(page));
  await expectFits(page);
  await page.getByRole("button", { name: fmt(wizard.lastProject, { type: dashboard.templateBlog }) }).click();
  await page.getByRole("button", { name: wizard.details.openAll }).click();
  await expectFits(page);
  for (const [i, name] of [wizard.stepTheme, wizard.stepDesign, wizard.stepUx, wizard.stepNeeds, wizard.stepSecurity].entries()) {
    await page.getByRole("button", { name: fmt(wizard.backToStep, { n: i + 2, name }) }).click();
    await expect(page.locator("form h2")).toBeFocused();
    await expectFits(page);
  }
});

test("from the second step on, the banner is one line and the step's heading is high on the page", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await page.setViewportSize({ width: 1280, height: 850 });
  await openWizard(page);
  const note = page.locator("#main").getByRole("paragraph").filter({ hasText: dict.app.frameworkNote }).filter({ visible: true });
  const stages = page.getByRole("list").filter({ hasText: dict.stages.handover.name }).filter({ visible: true });
  const banner = page.locator("[data-wizard-banner]");
  const step = (n: number, name: string) => page.getByRole("button", { name: fmt(w.backToStep, { n, name }) });
  const main = page.locator("#main");
  const whole = await banner.boundingBox();
  await expect(note).toHaveCount(1);
  await expect(stages).toHaveCount(1);

  // From the end of the long first step: what has focus is in view on the next one.
  await chooseBlog(page);
  expect(await banner.boundingBox(), "a choice moves nothing above it").toMatchObject({ height: whole!.height });
  await next(page).click();
  await expect(heading(page, w.themeTitle)).toBeFocused();
  await expect(heading(page, w.themeTitle)).toBeInViewport({ ratio: 1 });
  await step(1, w.stepType).click();
  await expect(heading(page, w.typeTitle)).toBeInViewport({ ratio: 1 });
  expect(await banner.boundingBox()).toMatchObject({ height: whole!.height });

  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  for (const [n, name] of [[7, w.stepDetails], [2, w.stepTheme], [3, w.stepDesign], [4, w.stepUx], [5, w.stepNeeds], [6, w.stepSecurity]] as const) {
    if (n < 7) await step(n, name).click();
    await expect(page.locator("form h2")).toBeInViewport({ ratio: 1 });
    await main.evaluate((el) => el.scrollTo(0, 0));
    const box = (await page.locator("form h2").boundingBox())!;
    expect(box.y + box.height, name).toBeLessThan(260);
    expect((await banner.boundingBox())!.height, name).toBeLessThan(48);
    await expect(page.getByRole("heading", { level: 1, name: d.newProject })).toBeVisible();
    await expect(note).toHaveCount(1);
    await expect(stages).toHaveCount(0);
  }
});

test("a resumed draft never shows a later step under the whole banner", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  page.on("dialog", (dialog) => void dialog.accept());
  await openWizard(page);
  await chooseBlog(page);
  await next(page).click();
  await page.locator("[data-theme-id]").first().click();
  await saved(page, '"step":2');
  await page.reload();
  const resume = page.getByRole("button", { name: w.draft.resumeButton });
  await hydrated(page, resume);
  const frames = await resume.evaluate(async (button) => {
    const seen: [step: string, height: number][] = [];
    (button as HTMLButtonElement).click();
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      const step = document.querySelector("[data-wizard-step]")!.getAttribute("data-wizard-step")!;
      seen.push([step, document.querySelector("[data-wizard-banner]")!.getBoundingClientRect().height]);
    }
    return seen;
  });
  expect(frames.at(-1)![0]).toBe("2");
  expect(frames.filter(([step, height]) => step !== "1" && height >= 48)).toEqual([]);
});

for (const [lang, { wizard, dashboard }] of [["en", dict], ["id", indonesian]] as const) {
  test(`an info button covers nothing on its card, in ${lang}`, async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    for (const { width, height } of [SIZES[0], SIZES[2]]) {
      await page.setViewportSize({ width, height });
      await open(page, `/${lang}/projects/new`, next(page));
      await page.getByRole("button", { name: fmt(wizard.lastProject, { type: dashboard.templateBlog }) }).click();
      await page.getByRole("button", { name: fmt(wizard.backToStep, { n: 2, name: wizard.stepTheme }) }).click();
      await page.getByRole("button", { name: wizard.themeGroups.all, exact: true }).click();
      await expect(page.locator("[data-theme-id]")).toHaveCount(SITE_THEMES.length);
      const wrong = await page.locator(":is([data-theme-id], [data-palette-id], [data-layout-id])").evaluateAll((cards) =>
        cards.flatMap((card) => {
          const info = card.parentElement!.querySelector("button[aria-expanded]")!;
          const box = info.getBoundingClientRect();
          const name = info.getAttribute("aria-label");
          const found = box.width < 32 || box.height < 32 ? [`${name}: ${box.width} by ${box.height}`] : [];
          if (card.contains(info)) found.push(`${name}: a button in a button`);
          // The words themselves: the box of their element is wider than they are.
          const words = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
          const parts: [string, DOMRect][] = [...card.querySelectorAll("[data-theme-swatch], [data-preview], .rounded-full")].map((el) => [el.textContent || "drawing", el.getBoundingClientRect()]);
          while (words.nextNode()) {
            const range = document.createRange();
            range.selectNodeContents(words.currentNode);
            for (const rect of range.getClientRects()) parts.push([words.currentNode.textContent!, rect]);
          }
          const edge = card.getBoundingClientRect();
          for (const [what, rect] of parts) {
            if (rect.right > box.left && rect.left < box.right && rect.bottom > box.top && rect.top < box.bottom) found.push(`${name} covers "${what}"`);
            if (rect.right > edge.right || rect.left < edge.left) found.push(`"${what}" leaves the card of ${name}`);
          }
          return found;
        }),
      );
      expect(wrong, `${width}px`).toEqual([]);
    }
  });
}

test("the large preview ends where its pages end", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  // A panel fades from one theme to the next, and is not there yet when it is measured.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 2, name: w.stepTheme }) }).click();
  await page.getByRole("button", { name: w.themeGroups.all, exact: true }).click();
  for (const theme of ["minimal", "glass", "riso"]) {
    await page.locator(`[data-theme-id="${theme}"]`).click();
    for (const layout of ["auto", "visual", "editorial", "focused"]) {
      await page.locator(`[data-layout-id="${layout}"]`).click();
      const frames = await page.locator("figure [data-device-frame]").evaluateAll((els) =>
        els.map((frame) => {
          const { bottom, height } = frame.getBoundingClientRect();
          const drawn = [...frame.querySelectorAll("[data-pattern] *")].filter((el) => {
            const { backgroundColor, borderBottomWidth } = getComputedStyle(el);
            return el.tagName === "svg" || backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(borderBottomWidth) > 0;
          });
          const end = Math.max(...drawn.map((el) => el.getBoundingClientRect().bottom));
          return { height, empty: (bottom - end) / height };
        }),
      );
      expect(frames).toHaveLength(2);
      expect(Math.abs(frames[0].height - frames[1].height), `${theme} ${layout}`).toBeLessThan(1);
      for (const { empty } of frames) {
        expect(empty, `${theme} ${layout}`).toBeLessThan(0.25);
        expect(empty, `${theme} ${layout}: cut off`).toBeGreaterThanOrEqual(0);
      }
    }
  }
});

test("explanations stay on the screen and give focus back", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 3, name: w.stepDesign }) }).click();
  await expect(field(page, "design.colorMode")).toMatchAriaSnapshot({ name: "color-mode.aria.yml" });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const path of ["design.colorMode", "design.motionLevel"]) {
      const info = field(page, path).getByRole("button", { name: /^Info:/ }).last();
      await info.click();
      const panel = page.locator("[data-info-popover]");
      await expectOnScreen(page, panel);
      await expect(panel.getByRole("region")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      expect(await isFocused(info)).toBe(true);
    }
  }
});
