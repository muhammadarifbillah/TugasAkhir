import type { Locator, Page, Request } from "@playwright/test";
import help from "../../src/dictionaries/wizard-help.en.json";
import { fmt } from "../../src/lib/format";
import { SITE_THEMES } from "../../src/lib/site-themes";
import { BLOG, SIZES, closeExplanationsTwice, createProject, dict, editButton, expect, expectFits, expectFocusInView, expectOnScreen, hydrated, indonesian, isFocused, open, pressTwice, pressTwiceSlowly, tabTo, test, withoutFading } from "./helpers";

const { wizard: w, dashboard: d } = dict;
const NAME = "Garden journal";

const field = (page: Page, path: string) => page.locator(`[data-field="${path}"]`);
/** A card of one group, by the value it stands for. */
const card = (page: Page, path: string, value: string) => field(page, path).locator(`input[value="${value}"]`);
/** The reason, in the folded part, that names an option which does not fit. */
const locked = (page: Page, path: string, value: string) => field(page, path).locator("[data-locked] > ul > li").filter({ has: page.locator(`[data-locked-option="${value}"]`) });
const next = (page: Page) => page.locator("[data-wizard-next]");
/** `aria-disabled`, which Playwright waits for and a visitor does not. */
const pressAnyway = (button: Locator) => button.click({ force: true });
const missing = (page: Page) => page.locator("#wizard-missing");
const heading = (page: Page, text: string) => page.getByRole("heading", { level: 2, name: text });
const openWizard = (page: Page) => open(page, "/en/projects/new", next(page));

/** The choices every step needs, in the order they are asked. */
const STEPS: { title: string; choices: [path: string, value: string][] }[] = [
  { title: w.designTitle, choices: [["design.colorMode", "light"], ["design.navigation", "topbar"]] },
  { title: w.uxTitle, choices: [["ux.primaryGoal", "read"], ["ux.contentLanguages", "en"]] },
  { title: w.needsTitle, choices: [["needs.roles", "guest"], ["needs.roles", "admin"], ["needs.stack.mode", "ai"]] },
  { title: w.securityTitle, choices: [["security.level", "standard"], ["security.data", "account"], ["security.auth", "emailPassword"]] },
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
  await expect(page.getByRole("dialog").getByRole("button", { name: w.agree })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: w.chooseCore }).click();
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
      // A web site is never designed for phones first, and says so to everyone.
      for (const value of ["mobileFirst", "equal"]) {
        await expect(card(page, "ux.devicePriority", value)).toHaveCount(0);
        await expect(locked(page, "ux.devicePriority", value)).toContainText(w.locks.needsMobile);
      }
    }
    if (title === w.securityTitle) await expect(locked(page, "security.auth", "none")).toContainText(w.locks.loginRole);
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

test.describe("as a visitor finds it", () => {
  // Opening every row after the page is there moves what is below; WebKit, unlike the others, does not make up for that.
  test.use({ rowsOpen: false });

  for (const [lang, { wizard, dashboard }] of [["en", dict], ["id", indonesian]] as const) {
    test(`nothing is chosen at first, suggestions fill a step in and can be taken back, and Detail leads to what was left, in ${lang}`, async ({ page, user }) => {
      expect(user.email).toBeTruthy();
      await page.setViewportSize(lang === "en" ? { width: 1280, height: 720 } : { width: 390, height: 844 });
      await open(page, `/${lang}/projects/new`, next(page));
      const ticked = page.locator("form [data-choice-card] input:checked:not([id^=security-controls]), [data-type-card][aria-pressed=true], [data-theme-id][aria-pressed=true], [data-palette-id][aria-pressed=true], [data-layout-id][aria-pressed=true]");
      const use = page.getByRole("button", { name: wizard.suggest.use });
      const undo = page.locator("#suggestions-undo");
      const bar = page.getByRole("group", { name: wizard.suggest.label });
      await expect(ticked).toHaveCount(0);
      await page.locator("[data-type-card=blog]").click();
      await expect(ticked).toHaveCount(0);
      await page.locator("[data-info-popover]").getByRole("button").last().click();
      await page.getByRole("dialog").getByRole("button", { name: wizard.chooseCore }).click();
      await page.getByRole("dialog").getByRole("button", { name: wizard.agree }).click();
      await expect(field(page, "features")).toContainText(wizard.features.blog.posts.name);

      const titles = [wizard.typeTitle, wizard.themeTitle, wizard.designTitle, wizard.uxTitle, wizard.needsTitle, wizard.securityTitle];
      for (const [i, title] of titles.entries()) {
        await expect(heading(page, title)).toBeVisible();
        if (i > 0) await expect(ticked, title).toHaveCount(0);
        // The rest of the double click falls on "Undo", which takes the place of the button.
        await pressTwice(page, use);
        await expect(undo).toBeVisible();
        await expect(bar).toBeFocused();
        await expect(missing(page)).toBeEmpty();
        const all = await ticked.count();
        expect(all).toBeGreaterThan(1);
        await expectFits(page);
        await pressTwice(page, undo);
        await expect(ticked, title).toHaveCount(i > 0 ? 0 : 1);
        await expect(bar).toContainText(wizard.suggest.undone);
        await expect(next(page)).toHaveAttribute("aria-disabled", "true");
        // The required ones alone: the others are left open for Detail.
        if (title === wizard.designTitle) for (const [path, value] of STEPS[0].choices) await card(page, path, value).check();
        else await use.click();
        await next(page).click();
      }

      await expect(missing(page)).toContainText(dashboard.name);
      const rows = page.locator("[data-suggested]");
      await expect(rows).toHaveCount(8);
      await expect(rows.first()).toContainText(`${wizard.details.layoutLabel}: ${wizard.details.layoutByAi}`);
      await expect(page.locator("[data-left-empty]")).toHaveCount(2);
      await expectFits(page);
      await page.getByRole("button", { name: `${wizard.details.suggestedChange}: ${wizard.content.label}`, exact: true }).click();
      await expect(field(page, "design.content.source")).toBeFocused();
      await expect(field(page, "design.content.source").locator("[data-row-fold] > summary, legend:not(.sr-only)")).toBeInViewport({ ratio: 1 });
    });
  }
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
  await press(page.getByRole("dialog").getByRole("button", { name: w.chooseCore }), "Enter");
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

test("the button for the last project's choices fits on the smallest phone with the longest type name", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context, { ...BLOG, template: "docs" });
  await page.setViewportSize(SIZES[2]);
  for (const [lang, { wizard, dashboard }] of [["en", dict], ["id", indonesian]] as const) {
    await open(page, `/${lang}/projects/new`, next(page));
    await expect(page.getByRole("button", { name: fmt(wizard.lastProject, { type: dashboard.templateDocs }) })).toBeVisible();
    await expectFits(page);
  }
});

test("from the second step on, the title is one line and the step's heading is high on the page", async ({ page, context, user }) => {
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
    await expect(banner).toBeHidden();
    // On the line of the link back.
    const title = (await page.getByRole("heading", { level: 1, name: d.newProject }).boundingBox())!;
    const back = (await main.getByRole("link", { name: dict.studio.back, exact: true }).boundingBox())!;
    expect(title.x, name).toBeGreaterThan(back.x + back.width);
    expect(Math.abs(title.y + title.height / 2 - back.y - back.height / 2), name).toBeLessThan(1);
    expect(title.height, name).toBeLessThanOrEqual(back.height);
    await expect(note).toHaveCount(1);
    await expect(stages).toHaveCount(0);
  }
});

test("a resumed draft never shows a later step under the whole banner", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  page.on("dialog", (dialog) => void dialog.accept());
  await createProject(context);
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  const resume = page.getByRole("button", { name: w.draft.resumeButton });
  for (const [n, name] of [[2, w.stepTheme], [5, w.stepNeeds]] as const) {
    await page.getByRole("button", { name: fmt(w.backToStep, { n, name }) }).click();
    await saved(page, `"step":${n}`);
    await page.reload();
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
    expect(frames.at(-1)![0]).toBe(String(n));
    expect(frames.filter(([step, height]) => step !== "1" && height > 0)).toEqual([]);
  }
});

test("a double click that changes the step does nothing more, and the next click counts", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await page.setViewportSize({ width: 1280, height: 850 });
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByLabel(d.name, { exact: true }).fill(NAME);
  const titles = [w.typeTitle, w.themeTitle, ...STEPS.map(({ title }) => title), w.stepDetails];
  const names = [w.stepType, w.stepTheme, w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity, w.stepDetails];
  const answers = () => page.locator("[data-payload-preview]").textContent();
  const before = await answers();
  const twice = async (target: Locator, step: number) => {
    await pressTwice(page, target);
    await expect(page.locator("[data-wizard-step]")).toHaveAttribute("data-wizard-step", String(step));
    await expect(heading(page, titles[step - 1])).toBeFocused();
    await expect(page.locator("[data-info-popover], [role=dialog]")).toHaveCount(0);
  };
  const listed = (n: number) => page.getByRole("button", { name: fmt(w.backToStep, { n, name: names[n - 1] }) });

  await twice(listed(1), 1);
  for (let n = 2; n <= 7; n++) {
    await twice(listed(n), n);
    await twice(listed(1), 1);
  }
  for (let n = 2; n <= 7; n++) await twice(next(page), n);
  expect(await answers()).toBe(before);
  for (let n = 6; n >= 1; n--) await twice(page.locator("[data-wizard-footer]").getByRole("button", { name: w.back, exact: true }), n);
  await twice(listed(7), 7);
  expect(await answers()).toBe(before);
  await expect(page).toHaveURL(/\/en\/projects\/new$/);

  await twice(listed(3), 3);
  await page.locator('label[for="design-colorMode-dark"]').click();
  await expect(card(page, "design.colorMode", "dark")).toBeChecked();
  // A double click of its own is not the rest of another one.
  await page.locator('label[for="design-colorMode-light"]').dblclick();
  await expect(card(page, "design.colorMode", "light")).toBeChecked();
});

/** Whether a card counts as chosen, for the visitor and for the browser. */
const isChosen = (target: Locator) => target.evaluate((el) => (el instanceof HTMLInputElement ? el.checked : el.getAttribute("aria-pressed") === "true"));
const label = (page: Page, path: string, value: string) => field(page, path).locator(`label:has(input[value="${value}"])`);

/** Every kind of card, each pressed twice while it is chosen and while it is not. */
const releaseEverywhere = async (page: Page, touch: boolean) => {
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  const step = async (n: number, name: string) => {
    await page.getByRole("button", { name: new RegExp(`^${fmt(w.backToStep, { n, name })}`) }).click();
    await expect(page.locator("[data-wizard-step]")).toHaveAttribute("data-wizard-step", String(n));
    // Half a second later a tap is one of its own.
    if (touch) await page.waitForTimeout(600);
  };
  /** `where` is pressed, `state` holds what is chosen; it ends the other way round, twice. */
  const twice = async (where: Locator, state = where) => {
    const name = `${where}`;
    for (let i = 0; i < 2; i++) {
      const before = await isChosen(state);
      // On a phone the bar with Next lies over the end of the screen.
      await where.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await pressTwice(page, where, touch);
      await expect.poll(() => isChosen(state), { message: `${name} was ${before ? "chosen" : "open"}` }).toBe(!before);
      // Counted from here: the second tap itself can come late.
      if (touch) await page.waitForTimeout(600);
    }
  };
  const group = async (path: string, value: string) => {
    await twice(label(page, path, value), card(page, path, value));
    await twice(card(page, path, value));
  };

  await step(3, w.stepDesign);
  await group("design.colorMode", "light");
  await group("design.imagery", "minimal");
  await group("design.density", "standard");
  await step(4, w.stepUx);
  await group("ux.primaryGoal", "read");
  await group("ux.contentLanguages", "en");
  await group("ux.help", "faq");
  await group("ux.flows", "not-needed");
  await step(5, w.stepNeeds);
  await group("needs.roles", "admin");
  await group("needs.integrations", "analytics");
  await group("needs.stack.mode", "custom");
  // Its fields went along, so the combination that was there is chosen anew.
  await expect(card(page, "needs.stack.mode", "next-fullstack")).not.toBeChecked();
  await group("needs.stack.mode", "next-fullstack");
  await step(6, w.stepSecurity);
  await group("security.level", "standard");
  await group("security.data", "account");

  await step(2, w.stepTheme);
  await twice(page.locator("[data-palette-id]").first());
  await page.locator('[data-layout-id="visual"]').click();
  if (touch) await page.waitForTimeout(600);
  await twice(page.locator('[data-layout-id="visual"]'));
  await page.getByRole("button", { name: w.themeGroups.all, exact: true }).click();
  await twice(page.locator('[data-theme-id="editorial"]'));
  await pressTwice(page, page.locator('[data-theme-id="editorial"]'), touch);
  // "Undo" goes as soon as something is changed, which counts as other content: the first press must change nothing.
  await page.getByRole("button", { name: w.suggest.use }).click();
  if (touch) await page.waitForTimeout(600);
  const suggested = page.locator('[data-theme-id][aria-pressed="true"]');
  await expect(suggested).toHaveCount(1);
  await pressTwice(page, suggested, touch);
  await expect(suggested).toHaveCount(0);
  await expect(page.locator("[data-palette-id]")).toHaveCount(0);
  await expect(field(page, "theme")).toBeFocused();
  await expect(page.getByText(w.previewSuggested)).toBeVisible();

  await step(1, w.stepType);
  await group("targets", "web");
  const [blog, news] = [page.locator("[data-type-card=blog]"), page.locator("[data-type-card=news]")];
  // A type is chosen in its explanation, which a double click leaves open.
  await pressTwice(page, news, touch);
  await expect(page.locator("[data-info-popover]")).toBeVisible();
  await expect(news).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await pressTwice(page, blog, touch);
  await expect(blog).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-info-popover], [role=dialog]")).toHaveCount(0);
  await expect(field(page, "template")).toBeFocused();
  await expect(page.locator("#type-reset")).toContainText(`${fmt(w.choice.cleared, { group: w.summaryType })}. ${w.typeReleasedFeatures}`);
  await expect(page.locator("#type-reset")).toContainText(w.typeReleasedSecurity);
  await expect(next(page)).toHaveAttribute("aria-disabled", "true");
  await expectFits(page);
  await page.locator("#type-reset-undo").click();
  await expect(blog).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "features")).toContainText(w.features.blog.posts.name);

  // In the list the ticks are changed with a double click too.
  await page.getByRole("button", { name: `${w.summaryEdit}: ${w.summaryFeatures}` }).click();
  if (touch) await page.waitForTimeout(600);
  const posts = page.getByRole("dialog").locator('input[value="posts"]');
  await twice(page.getByRole("dialog").locator('label:has(input[value="posts"])'), posts);
  await twice(posts);
};

test("a double click takes an active choice back and leaves an inactive one chosen, on every kind of card", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await releaseEverywhere(page, false);
});

/** The things on a card that are pressed twice and must not take the choice back. */
const keepChosen = async (page: Page, touch: boolean) => {
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 3, name: w.stepDesign }) }).click();
  if (touch) await page.waitForTimeout(600);
  const light = card(page, "design.colorMode", "light");
  await pressTwice(page, field(page, "design.colorMode").getByRole("button", { name: `Info: ${w.design.colorMode.items.light.name}`, exact: true }), touch);
  await expect(light).toBeChecked();
  await page.keyboard.press("Escape");

  // Two slow ones are two of their own.
  const press = (target: Locator) => (touch ? target.tap() : target.click());
  for (let i = 0; i < 2; i++) {
    await press(label(page, "design.colorMode", "light"));
    await page.waitForTimeout(700);
  }
  await expect(light).toBeChecked();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 4, name: w.stepUx }) }).click();
  const faq = card(page, "ux.help", "faq");
  await expect(faq).toBeChecked();
  await page.waitForTimeout(600);
  await press(label(page, "ux.help", "faq"));
  await expect(faq).not.toBeChecked();
  await page.waitForTimeout(700);
  await press(label(page, "ux.help", "faq"));
  await expect(faq).toBeChecked();
};

test("two slow clicks, a double click on the info button and one that began elsewhere take nothing back", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await keepChosen(page, false);
  const goal = label(page, "ux.primaryGoal", "read");
  await goal.scrollIntoViewIfNeeded();
  const box = (await goal.boundingBox())!;
  // The first press on the frame of the group, the second a hair further down on the card.
  await page.mouse.click(box.x + 60, box.y - 3);
  await page.mouse.move(box.x + 60, box.y + 3);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(card(page, "ux.primaryGoal", "read")).toBeChecked();
  await expect(field(page, "ux.primaryGoal").getByRole("button", { name: `${w.choice.clear}: ${w.ux.primaryGoal.label}` })).toBeVisible();
});

test("the keyboard takes a choice back with the button of its group, not on the choice itself", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 3, name: w.stepDesign }) }).click();
  const light = card(page, "design.colorMode", "light");
  await light.focus();
  for (const key of ["Space", "Space", "Enter", "Enter"]) await page.keyboard.press(key);
  await expect(light).toBeChecked();
  await expect(heading(page, w.designTitle)).toBeVisible();

  const { label: name } = w.design.colorMode;
  const clear = field(page, "design.colorMode").getByRole("button", { name: `${w.choice.clear}: ${name}` });
  await heading(page, w.designTitle).focus();
  await tabTo(page, clear);
  const { width, height } = (await clear.boundingBox())!;
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(32);
  await page.keyboard.press("Enter");
  await expect(field(page, "design.colorMode")).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect(light).not.toBeChecked();
  await expect(page.getByRole("status").filter({ hasText: new RegExp(`^${fmt(w.choice.cleared, { group: name })}$`) })).toHaveCount(1);
  await expect(missing(page)).toContainText(name);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(field(page, "design.colorMode").locator("input:checked")).toHaveCount(1);
});

test("the hint is there once something can be taken back, in words that fit the device", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  await openWizard(page);
  const hint = page.locator("[data-clear-hint]");
  await expect(hint).toHaveCount(0);
  await card(page, "targets", "web").check();
  const fine = await page.evaluate(() => matchMedia("(any-pointer: fine)").matches);
  await expect(hint).toHaveText(fine ? w.choice.clearHint : w.choice.clearHintTouch, { useInnerText: true });
});

test.describe("on a phone", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "only Chromium takes on the pointer of a phone here");
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the hint speaks of taps, a card does not zoom, and a swipe over the cards scrolls and chooses nothing", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await openWizard(page);
    await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).tap();
    await page.getByRole("button", { name: fmt(w.backToStep, { n: 3, name: w.stepDesign }) }).tap();
    await expect(page.locator("[data-clear-hint]")).toHaveText(w.choice.clearHintTouch, { useInnerText: true });
    const chosen = () => page.locator("form input:checked").evaluateAll((els) => els.map((el) => el.id));
    const before = await chosen();
    const dark = label(page, "design.colorMode", "dark");
    await expect(dark).toHaveCSS("touch-action", "manipulation");
    await page.waitForTimeout(600);
    const top = async () => (await dark.boundingBox())!.y;
    const { x, width } = (await dark.boundingBox())!;
    const cdp = await context.newCDPSession(page);
    const finger = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: x + width / 2, y }] });
    await dark.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const start = await top();
    await finger("touchStart", start + 20);
    for (let moved = 20; moved <= 240; moved += 20) await finger("touchMove", start + 20 - moved);
    await finger("touchEnd");
    await expect.poll(async () => start - (await top())).toBeGreaterThan(150);
    expect(await chosen()).toEqual(before);
    await pressTwice(page, dark, true);
    await expect(card(page, "design.colorMode", "dark")).toBeChecked();
    expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
  });
});

/** The feature list opens and closes over the cards of step 1. */
const pressFeatureListTwice = async (page: Page, touch: boolean) => {
  await openWizard(page);
  await withoutFading(page);
  // Under "Agree" lie, depending on the type and the screen, another type and a platform.
  for (const type of ["e-commerce", "event"]) {
    await page.locator(`[data-type-card="${type}"]`).click();
    await pressTwice(page, page.getByRole("button", { name: /^Choose features/ }), touch);
    const list = page.getByRole("dialog");
    await expect(list.getByRole("checkbox", { checked: true }), type).toHaveCount(0);
    await pressTwice(page, list.getByRole("button", { name: w.chooseCore }), touch);
    await expect(list.locator("li", { hasText: w.core }).getByRole("checkbox", { checked: false }), type).toHaveCount(0);
    await pressTwice(page, list.getByRole("button", { name: w.agree }), touch);
    await expect(page.locator("[data-info-popover], [role=dialog]"), type).toHaveCount(0);
    await expect(page.locator(`[data-type-card="${type}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(field(page, "targets").locator("input:checked"), type).toHaveCount(0);
  }
};

/** "Use Custom" closes the explanation over the cards, and nothing else opens or asks. */
const pressCustomTwice = async (page: Page, touch: boolean) => {
  await openWizard(page);
  const custom = page.locator("[data-type-card=custom]");
  // Low on a phone's screen the explanation opens above the card, with its button over another type.
  await custom.evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
  await custom.click();
  await expect(page.locator("[data-info-popover]")).toHaveAttribute("data-side", "above");
  await pressTwice(page, page.getByRole("button", { name: help.ui.customNext }), touch);
  await expect(page.locator("[data-info-popover], [role=dialog]")).toHaveCount(0);
  await expect(custom).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "targets").locator("input:checked")).toHaveCount(0);
  // The next press is one of its own.
  const web = page.locator('label[for="targets-web"]');
  await (touch ? web.tap() : web.click());
  await expect(card(page, "targets", "web")).toBeChecked();
};

/** Another type empties the security step, and asks about a text of the user's own. */
const pressNoticesTwice = async (page: Page, touch: boolean) => {
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.locator("#description").fill("In my own words.");
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 1, name: w.stepType }) }).click();
  const undo = page.locator("#type-reset-undo");
  const nothingElse = async (type: string) => {
    await expect(page.locator("[data-wizard-step]")).toHaveAttribute("data-wizard-step", "1");
    await expect(page.locator("[data-info-popover], [role=dialog]")).toHaveCount(0);
    await expect(page.locator(`[data-type-card="${type}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(card(page, "targets", "web")).toBeChecked();
    await expect(card(page, "targets", "mobile")).not.toBeChecked();
  };
  for (const name of [w.replaceDescReplace, w.replaceDescKeep]) {
    await page.locator("[data-type-card=company]").click();
    await page.getByRole("button", { name: /^Choose features/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: w.chooseCore }).click();
    await page.getByRole("dialog").getByRole("button", { name: w.agree }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const answer = page.getByRole("button", { name, exact: true });
    await pressTwice(page, answer, touch);
    await expect(answer).toHaveCount(0);
    await expect(undo).toBeVisible();
    await nothingElse("company");
    await pressTwice(page, undo, touch);
    await expect(undo).toHaveCount(0);
    await nothingElse("blog");
  }
};

/** On the step with the most answers under the explanations. */
const closeSecurityExplanations = async (page: Page, touch: boolean) => {
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 6, name: w.stepSecurity }) }).click();
  await closeExplanationsTwice(page, page.locator("form"), touch);
  await expect(page.locator("[data-wizard-step]")).toHaveAttribute("data-wizard-step", "6");
  // The next press is one of its own.
  const strict = page.locator('label[for="security-level-strict"]');
  await (touch ? strict.tap() : strict.click());
  await expect(card(page, "security.level", "strict")).toBeChecked();
};

test("a double click on the X of an explanation changes no answer, and the next click counts", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await closeSecurityExplanations(page, false);
});

test("an explanation still closes by its button, Escape and a click outside, which counts too", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 6, name: w.stepSecurity }) }).click();
  const info = field(page, "security.level").getByRole("button", { name: /^Info:/ }).first();
  const panel = page.locator("[data-info-popover]");
  for (const close of [() => info.click(), () => page.keyboard.press("Escape")]) {
    await info.click();
    await expect(panel.getByRole("region")).toBeFocused();
    await close();
    await expect(panel).toHaveCount(0);
    await expect(info).toBeFocused();
  }
  await info.click();
  await expect(panel.getByRole("region")).toBeFocused();
  await page.locator('label[for="security-auth-social"]').click();
  await expect(panel).toHaveCount(0);
  await expect(card(page, "security.auth", "social")).toBeChecked();
});

test("a double click on the X of an explanation leaves the feature list open, with its ticks", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  await openWizard(page);
  await page.locator("[data-type-card=blog]").click();
  await page.getByRole("button", { name: /^Choose features/ }).click();
  const list = page.getByRole("dialog");
  const box = list.locator('input[value="rssFeed"]');
  await box.check();
  await closeExplanationsTwice(page, list);
  // Neither the keyboard nor a new click is taken for the rest of it.
  await box.press("Space");
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  await page.mouse.click(5, 5);
  await expect(list).toHaveCount(0);
});

test("a double click in or on the feature list does nothing to what is behind it", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  await page.setViewportSize({ width: 1280, height: 850 });
  await pressFeatureListTwice(page, false);
});

test("a double click on Use Custom does nothing to what is behind it, and the next click counts", async ({ page, user }) => {
  expect(user.email).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await pressCustomTwice(page, false);
});

test("a double click on the answer about the texts, or on Undo, does nothing more", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context);
  // In a wider window nothing lies under Undo.
  await page.setViewportSize({ width: 390, height: 844 });
  await pressNoticesTwice(page, false);
});

test.describe("with a finger", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a double tap on Next goes one step and creates nothing", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    const sent = creations(page);
    await createProject(context);
    await openWizard(page);
    await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
    await page.getByLabel(d.name, { exact: true }).fill(NAME);
    await page.getByRole("button", { name: fmt(w.backToStep, { n: 5, name: w.stepNeeds }) }).click();
    // On phones Next stays where it is, and "Create project" takes its place on the last step.
    for (const title of [w.securityTitle, w.stepDetails]) {
      // Half a second later it is a tap of its own.
      await page.waitForTimeout(600);
      const box = (await next(page).boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(600);
      await expect(heading(page, title)).toBeFocused();
    }
    expect(sent).toHaveLength(0);
    await expect(page).toHaveURL(/\/en\/projects\/new$/);
  });

  test("a double tap takes an active choice back and leaves an inactive one chosen, on every kind of card", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await releaseEverywhere(page, true);
  });

  test("two slow taps and a double tap on the info button take nothing back", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await keepChosen(page, true);
  });

  test("a double tap on the X of an explanation changes no answer, and the next tap counts", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await closeSecurityExplanations(page, true);
  });

  test("right after a tap, a press with the keyboard or a screen reader counts", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await openWizard(page);
    await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
    for (const scrolled of [false, true]) {
      await page.getByRole("button", { name: fmt(w.backToStep, { n: 4, name: w.stepUx }) }).click();
      await page.waitForTimeout(600);
      // At the same place, as soon as the tap has changed the step: such a click has the count 0.
      await page.evaluate((touched) => {
        const click = (e: MouseEvent) => {
          window.removeEventListener("click", click);
          setTimeout(() => {
            const button = document.querySelector("[data-wizard-next]")!;
            const at = { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY };
            if (touched) {
              // A finger that only scrolled ends without a click.
              button.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType: "touch" }));
              button.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            }
            button.dispatchEvent(new MouseEvent("click", { ...at, detail: 0 }));
          }, 50);
        };
        window.addEventListener("click", click);
      }, scrolled);
      const box = (await next(page).boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator("[data-wizard-step]"), `${scrolled}`).toHaveAttribute("data-wizard-step", "6");
    }
  });

  test("a double tap in or on the feature list does nothing to what is behind it", async ({ page, user }) => {
    expect(user.email).toBeTruthy();
    await pressFeatureListTwice(page, true);
  });

  test("the second tap ticks nothing in a feature list that is slow to open", async ({ page, user }) => {
    expect(user.email).toBeTruthy();
    await openWizard(page);
    await page.locator('[data-type-card="e-commerce"]').tap();
    expect(await pressTwiceSlowly(page, page.getByRole("button", { name: /^Choose features/ }), "data-feature-scroll", "true")).toBe(false);
    await expect(page.getByRole("dialog").getByRole("checkbox", { checked: true })).toHaveCount(0);
    // The next one counts.
    await page.waitForTimeout(600);
    const cart = page.getByRole("dialog").locator('input[value="cart"]');
    await cart.tap();
    await expect(cart).toBeChecked();
  });

  test("a double tap on Use Custom does nothing to what is behind it, and the next tap counts", async ({ page, user }) => {
    expect(user.email).toBeTruthy();
    await pressCustomTwice(page, true);
  });

  test("a double tap on the answer about the texts, or on Undo, does nothing more", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await pressNoticesTwice(page, true);
  });

  for (const width of [360, 390]) {
    test(`a second tap on Continue draft opens no other step, at ${width}px`, async ({ page, context, user }) => {
      expect(user.email).toBeTruthy();
      const { wizard, dashboard } = indonesian;
      page.on("dialog", (dialog) => void dialog.accept());
      await createProject(context);
      await page.setViewportSize({ width, height: 844 });
      await open(page, "/id/projects/new", next(page));
      // Every step has been visited, so all of them can be opened from the list.
      await page.getByRole("button", { name: fmt(wizard.lastProject, { type: dashboard.templateBlog }) }).click();
      await page.getByRole("button", { name: fmt(wizard.backToStep, { n: 1, name: wizard.stepType }) }).click();
      await saved(page, '"step":1');
      await page.reload();
      const resume = page.getByRole("button", { name: wizard.draft.resumeButton });
      await hydrated(page, resume);
      const box = (await resume.boundingBox())!;
      // The step list comes to lie where the button was; a tap lands anywhere on it.
      for (const part of [0.2, 0.5, 0.8]) {
        await page.touchscreen.tap(box.x + box.width * part, box.y + box.height / 2);
        await page.waitForTimeout(250);
        await page.touchscreen.tap(box.x + box.width * part, box.y + box.height / 2);
        await page.waitForTimeout(600);
        await expect(resume).toHaveCount(0);
        await expect(page.locator("[data-wizard-step]"), `${part}`).toHaveAttribute("data-wizard-step", "1");
        await page.reload();
        await hydrated(page, resume);
      }
    });
  }
});

test("a double click on Start new does not press what takes its place", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  page.on("dialog", (dialog) => void dialog.accept());
  await createProject(context);
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "/id/projects/new", next(page));
  await page.locator("[data-type-card=blog]").click();
  await page.locator("[data-info-popover]").getByRole("button").last().click();
  await page.getByRole("dialog").getByRole("button", { name: indonesian.wizard.chooseCore }).click();
  await page.getByRole("dialog").getByRole("button", { name: indonesian.wizard.agree }).click();
  await saved(page, "blog");
  await page.reload();
  const start = page.getByRole("button", { name: indonesian.wizard.draft.startNew });
  await hydrated(page, start);
  const box = (await start.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.dblclick(x, y);
  await expect(start).toHaveCount(0);
  await expect(page.locator("[data-wizard-step]")).toHaveAttribute("data-wizard-step", "1");
  await expect(page.locator("form h2")).toBeFocused();
  await expect(page.locator("[data-type-card][aria-pressed=true]")).toHaveCount(0);
});

test("the two badges of a theme stay apart", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await createProject(context, { ...BLOG, theme: { themeId: "minimal", paletteId: "" } });
  await openWizard(page);
  await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
  await page.getByRole("button", { name: fmt(w.backToStep, { n: 2, name: w.stepTheme }) }).click();
  await page.getByRole("button", { name: w.themeGroups.professional, exact: true }).click();
  const chosen = page.locator('[data-theme-id="minimal"]');
  for (const width of [1280, 1000, 900, 360]) {
    await page.setViewportSize({ width, height: 850 });
    const [a, b] = [(await chosen.getByText(w.themeGroups.recommended, { exact: true }).boundingBox())!, (await chosen.getByText(w.themeYourChoice, { exact: true }).boundingBox())!];
    expect(Math.max(b.x - a.x - a.width, b.y - a.y - a.height), `${width}px`).toBeGreaterThanOrEqual(3);
  }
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

/** The tallest band of a page without a bar, a picture or an icon, as a part of its frame: an empty card is no content. */
const blankBand = (frame: Element) => {
  const { height, right, bottom } = frame.getBoundingClientRect();
  const page = frame.querySelector("[data-pattern]")!;
  const edge = page.getBoundingClientRect();
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  /** How light the colours are when they lie on each other. */
  const light = (colours: string[]) => {
    for (const colour of colours) {
      canvas.fillStyle = colour;
      canvas.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Whether the line around a field stands out from what is behind it. */
  const seen = (el: Element) => {
    const behind: string[] = [];
    for (let up: Element | null = el; up && frame.contains(up); up = up.parentElement) behind.unshift(getComputedStyle(up).backgroundColor);
    const [a, b] = [light(behind), light([...behind, getComputedStyle(el).borderBottomColor])];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 1.5;
  };
  const drawn = [...page.querySelectorAll("*")].filter((el) => {
    if (el.tagName === "svg" || el.matches("[data-picture]")) return true;
    if (el.childElementCount > 0 || el.closest("svg")) return false;
    // A bar, a bar of the chart, or a field of the form.
    const { backgroundColor, borderBottomWidth, opacity } = getComputedStyle(el);
    const high = el.getBoundingClientRect().height;
    return (backgroundColor !== "rgba(0, 0, 0, 0)" && (high <= 12 || Number(opacity) < 1)) || (parseFloat(borderBottomWidth) > 0 && high <= 22 && seen(el));
  });
  const boxes = drawn.map((el) => el.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0).sort((a, b) => a.top - b.top);
  let [end, band] = [edge.top, 0];
  for (const box of boxes) {
    band = Math.max(band, box.top - end);
    end = Math.max(end, box.bottom);
  }
  const shapes = [...page.querySelectorAll("[data-picture]")].map((el) => el.getBoundingClientRect()).map((box) => box.width / box.height);
  return { height, strip: shapes.find((shape) => shape < 0.49 || shape > 4.05), band: Math.max(band, edge.bottom - end) / height, cut: boxes.some((box) => box.right > right + 1 || box.bottom > bottom + 1) };
};

for (const [name, template, label, targets] of [
  ["a home and a list page", "blog", d.templateBlog, ["web"]],
  ["a home and a detail page", "rest-api", d.templateRestApi, ["web"]],
  ["a dashboard and a form", "saas", d.templateSaas, ["web"]],
  ["a window and a phone", "blog", d.templateBlog, ["web", "mobile"]],
] as const) {
  test(`the large preview has no big blank area and fits beside the options: ${name}`, async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context, { ...BLOG, template, targets: [...targets] });
    // A panel fades from one look to the next, and is not there yet when it is measured.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 768 });
    await openWizard(page);
    await page.getByRole("button", { name: fmt(w.lastProject, { type: label }) }).click();
    const step = (n: number, title: string) => page.getByRole("button", { name: fmt(w.backToStep, { n, name: title }) }).click();
    const wrong: string[] = [];
    const measure = async (at: string) => {
      const frames = await page.locator("figure [data-device-frame]").evaluateAll((els, source) => els.map(new Function(`return ${source}`)() as (el: Element) => ReturnType<typeof blankBand>), blankBand.toString());
      expect(frames).toHaveLength(2);
      expect(Math.abs(frames[0].height - frames[1].height), at).toBeLessThan(1);
      for (const { band, cut, strip } of frames) {
        if (band > 0.25 || cut) wrong.push(`${at}: ${Math.round(band * 100)}% blank${cut ? ", cut off" : ""}`);
        if (strip) wrong.push(`${at}: a picture ${strip.toFixed(2)} times as wide as high`);
      }
      const column = await page.locator("figure").evaluate((el) => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el.parentElement!).maxHeight)]);
      if (column[0] > column[1]) wrong.push(`${at}: ${column[0]}px high in ${column[1]}px`);
    };
    // The dashboard and the form look the same in every layout; the form is empty but for the lines a theme gives it.
    for (const look of template === "saas" ? ["minimal", "glass", "smooth", "neumorphic"] : ["auto", "visual", "editorial", "focused"]) {
      await step(2, w.stepTheme);
      if (template === "saas") {
        await page.getByRole("button", { name: w.themeGroups.all, exact: true }).click();
        await page.locator(`[data-theme-id="${look}"]`).click();
      } else await page.locator(`[data-layout-id="${look}"]`).click();
      await step(3, w.stepDesign);
      // The sizes are the same in the dark, but a line can get lost there: one look per theme or layout is enough.
      await card(page, "design.colorMode", "dark").check();
      await card(page, "design.density", "comfortable").check();
      await measure(`${look} dark`);
      await card(page, "design.colorMode", "light").check();
      for (const navigation of ["topbar", "sidebar"]) {
        await card(page, "design.navigation", navigation).check();
        for (const density of ["comfortable", "standard", "compact"]) {
          await card(page, "design.density", density).check();
          // The pages of an API are only its documentation.
          for (const imagery of template === "rest-api" ? ["iconic", "minimal"] : ["photo", "illustration", "iconic", "minimal"]) {
            await card(page, "design.imagery", imagery).check();
            await measure(`${look} ${navigation} ${density} ${imagery}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });
}

test("another type keeps what fits and names the rest, a feature that leaves says what it takes along, and both can be taken back", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  const { wizard, dashboard } = indonesian;
  await createProject(context, { ...BLOG, ux: { ...BLOG.ux, flows: ["saveProgress"] } });
  await page.setViewportSize(SIZES[2]);
  await open(page, "/id/projects/new", next(page));
  await page.getByRole("button", { name: fmt(wizard.lastProject, { type: dashboard.templateBlog }) }).click();
  // The name goes on with what is missing there.
  const step = (n: number, name: string) => page.getByRole("button", { name: new RegExp(`^${fmt(wizard.backToStep, { n, name })}`) }).click();
  const chooseFeatures = async (type: string, change?: () => Promise<void>) => {
    await page.locator(`[data-type-card="${type}"]`).click();
    await page.locator("[data-info-popover]").getByRole("button").last().click();
    if (change) await change();
    else await page.getByRole("dialog").getByRole("button", { name: wizard.chooseCore }).click();
    await page.getByRole("dialog").getByRole("button", { name: wizard.agree }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };

  await step(1, wizard.stepType);
  await chooseFeatures("company");
  const reset = page.locator("#type-reset-list");
  await reset.locator("summary").click();
  await expect(reset.getByRole("listitem")).toHaveText([`${wizard.ux.flows.label}: ${wizard.ux.flows.items.saveProgress.name} → ${wizard.details.noValue} (Perlu fitur dengan akun, misalnya ${wizard.features.common.signIn.name})`]);
  await expect(page.locator("#type-reset")).toContainText(wizard.typeSecurityCleared);
  await expect(page.locator("#type-reset")).toContainText(fmt(wizard.typeRolesCleared, { names: `${wizard.needs.roles.items.guest.name}, Admin` }));
  await expectFits(page);
  await step(5, wizard.stepNeeds);
  await expect(field(page, "needs.roles").locator("input:checked")).toHaveCount(0);
  await expect(card(page, "needs.stack.mode", "custom")).toBeChecked();
  // Usual for a company, and only advised against where no feature uses it.
  await expect(card(page, "needs.integrations", "storage")).toHaveAccessibleDescription(wizard.needs.integrations.items.storage.desc);
  await expect(locked(page, "needs.integrations", "maps")).toContainText(`${wizard.locks.soft.unused}. `);
  await step(6, wizard.stepSecurity);
  await expect(missing(page)).toContainText(wizard.security.level.label);
  await expect(field(page, "security.level").locator("input:checked")).toHaveCount(0);

  // Going on is a decision, so the way back is only there right after another type.
  await step(1, wizard.stepType);
  await expect(page.locator("#type-reset-undo")).toHaveCount(0);
  await step(6, wizard.stepSecurity);
  await card(page, "security.level", "strict").check();
  await step(1, wizard.stepType);
  await chooseFeatures("portfolio");
  await page.locator("#type-reset-undo").click();
  await expect(page.locator('[data-type-card="company"]')).toHaveAttribute("aria-pressed", "true");
  await step(6, wizard.stepSecurity);
  await expect(card(page, "security.level", "strict")).toBeChecked();
  await step(1, wizard.stepType);
  await chooseFeatures("blog");

  // Without the posts nobody has an account to save progress in.
  await chooseFeatures("blog", async () => page.getByRole("dialog").locator('input[value="posts"]').uncheck());
  await step(4, wizard.stepUx);
  const changed = page.getByRole("status").filter({ hasText: wizard.adjustments.title });
  await expect(changed).toContainText(`${wizard.ux.flows.items.saveProgress.name} → ${wizard.details.noValue} (Perlu fitur dengan akun`);
  await expect(card(page, "ux.flows", "saveProgress")).toHaveCount(0);
  await expectFits(page);
  await step(1, wizard.stepType);
  await chooseFeatures("blog", async () => page.getByRole("dialog").locator('input[value="posts"]').check());
  await step(4, wizard.stepUx);
  await expect(changed).toHaveCount(0);
  await expect(card(page, "ux.flows", "saveProgress")).toBeChecked();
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

test.describe("folded questions", () => {
  test.use({ rowsOpen: false });

  test("what is optional is one row that opens, what does not fit is folded with its reason, and a choice says what it changes", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await createProject(context);
    await openWizard(page);
    await page.getByRole("button", { name: fmt(w.lastProject, { type: d.templateBlog }) }).click();
    await page.getByRole("button", { name: new RegExp(`^${fmt(w.backToStep, { n: 3, name: w.stepDesign })}`) }).click();
    const row = field(page, "design.density").locator("[data-row-fold] > summary");
    await expect(card(page, "design.density", "compact")).toBeHidden();
    await row.click();
    await card(page, "design.density", "compact").check();
    await expect(field(page, "design.density").locator("[data-effects]")).toContainText(w.choice.optionImpact.density.compact);
    await expect(row).toContainText(w.design.density.items.compact.name);
    // Every card of the step is as wide as the others.
    await page.locator("[data-row-fold]").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
    const widths = await page.locator("form [data-choice-card]").evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width)));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);

    // The way to open what does not fit leads to the question that decides it.
    await field(page, "design.navigation").locator("[data-locked] > summary").click();
    await expect(locked(page, "design.navigation", "bottomNav")).toContainText(w.locks.needsMobile);
    await locked(page, "design.navigation", "bottomNav").getByRole("button").click();
    await expect(heading(page, w.typeTitle)).toBeVisible();
    await expect(field(page, "targets")).toBeFocused();
  });
});
