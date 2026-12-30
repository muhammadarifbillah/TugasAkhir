import type { Locator, Page } from "@playwright/test";
import { IDEA_FIELDS } from "../../src/lib/project-idea";
import { NAME, SIZES, approval, approvalDialog, closeExplanationsTwice, createProject, dict, editButton, expect, expectFits, expectFocusInView, expectOnScreen, fillFromBrief, hydrated, indonesian, open, openStageOne, pressTwice, pressTwiceSlowly, test, withoutFading } from "./helpers";

const { studio: s, wizard: w, dashboard: d } = dict;

const dialog = (page: Page) => page.getByRole("dialog", { name: s.editBriefTitle });
const tab = (page: Page, name: string) => dialog(page).getByRole("tab", { name, exact: true });
const nameField = (page: Page) => dialog(page).getByLabel(d.name, { exact: true });
const requirements = (page: Page) => dialog(page).locator("#editBriefRequirements");
const card = (page: Page, path: string, value: string) => dialog(page).locator(`[data-field="${path}"] input[value="${value}"]`);
const control = (page: Page, id: string) => dialog(page).locator(`[data-control="${id}"]`);

/** With the keyboard: WebKit, like Safari, gives a button no focus when it is clicked, so there would be none to give back. */
async function edit(page: Page, name?: string) {
  await editButton(page).press("Enter");
  await expect(dialog(page)).toBeVisible();
  if (name) await tab(page, name).click();
}

/** Saves, and gives back what was sent. */
async function save(page: Page): Promise<Record<string, unknown>> {
  const sent = page.waitForRequest((request) => request.method() === "PATCH");
  await dialog(page).getByRole("button", { name: s.saveEdit, exact: true }).click();
  const body = (await sent).postDataJSON() as Record<string, unknown>;
  await expect(dialog(page)).toHaveCount(0);
  return body;
}

test("a new name alone is sent alone, and is there at once and after a reload", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page);
  await nameField(page).fill("Shared notes");
  expect(await save(page)).toEqual({ name: "Shared notes" });

  // Right after saving: what opens is the saved brief, not the one from before.
  await edit(page);
  await expect(nameField(page)).toHaveValue("Shared notes");
  await page.keyboard.press("Escape");
  await expect(editButton(page)).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: s.editBriefSaved })).toHaveCount(0);

  await page.reload();
  await hydrated(page, editButton(page));
  await expect(page.getByRole("heading", { level: 4, name: "Shared notes" })).toBeVisible();
  await edit(page);
  await expect(nameField(page)).toHaveValue("Shared notes");
});

test("a role that was typed but not added is saved, and the automatic description follows it", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page, w.stepNeeds);
  // Taking what is only advised against removes its button: focus stays in the question.
  const integrations = dialog(page).locator('[data-field="needs.integrations"]');
  await integrations.locator("[data-locked]").evaluate((el) => ((el as HTMLDetailsElement).open = true));
  await integrations.getByRole("button", { name: `${w.choice.lockedUse}: ${w.needs.integrations.items.crm.name}` }).click();
  await expect(integrations).toBeFocused();
  await expect(card(page, "needs.integrations", "crm")).toBeChecked();

  await dialog(page).locator("#needs-customRole").fill("Proofreader");
  expect((await save(page)).needs).toMatchObject({ customRoles: ["Proofreader"], integrations: expect.arrayContaining(["crm"]) });
  await edit(page);
  await expect(dialog(page).locator("#editBriefDescription")).toHaveValue(/Proofreader/);
});

test("platform and stack are saved one after the other without undoing each other", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page);
  await card(page, "targets", "mobile").check();
  const platforms = await save(page);
  expect(platforms.targets).toEqual(["web", "mobile"]);
  expect(platforms).not.toHaveProperty("needs");

  await edit(page, w.stepNeeds);
  await dialog(page).locator("#needs-stack-preset-laravel-mysql").check();
  await expect(dialog(page).getByLabel(w.needs.stack.fields.framework.label)).toHaveValue("Laravel");
  await dialog(page).getByLabel(w.needs.stack.fields.database.label).fill("MariaDB");
  const stack = await save(page);
  expect(stack).not.toHaveProperty("targets");
  expect(stack.needs).toMatchObject({ stack: { mode: "custom", language: "PHP", framework: "Laravel", database: "MariaDB" } });

  for (const reload of [false, true]) {
    if (reload) {
      await page.reload();
      await hydrated(page, editButton(page));
    }
    await edit(page);
    await expect(card(page, "targets", "mobile")).toBeChecked();
    await tab(page, w.stepNeeds).click();
    await expect(dialog(page).getByLabel(w.needs.stack.fields.framework.label)).toHaveValue("Laravel");
    await expect(dialog(page).getByLabel(w.needs.stack.fields.database.label)).toHaveValue("MariaDB");
    await page.keyboard.press("Escape");
  }
});

test("another protection level with an accepted risk, and requirements in the user's own words", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page, w.stepSecurity);
  await card(page, "security.level", "strict").check();
  await dialog(page).locator("[data-control-group=auth] > summary").click();
  const box = control(page, "auth.passwordHash").getByRole("checkbox");
  await box.click();
  await expect(box, "it stays on until the risk is accepted").toBeChecked();
  await control(page, "auth.passwordHash").getByRole("button", { name: w.security.waive.label }).click();
  await expect(box).not.toBeChecked();
  await expect(box).toBeFocused();
  const sent = await save(page);
  expect(Object.keys(sent)).toEqual(["security"]);
  expect(sent.security).toMatchObject({ level: "strict", waived: ["auth.passwordHash"] });

  const own = "Notes can be exported as Markdown.\nNobody outside the team can read them.";
  await edit(page);
  await requirements(page).fill(own);
  expect(await save(page)).toEqual({ scopeRequirements: own });

  for (const reload of [false, true]) {
    if (reload) {
      await page.reload();
      await hydrated(page, editButton(page));
    }
    await edit(page);
    await expect(requirements(page)).toHaveValue(own);
    await tab(page, w.stepSecurity).click();
    await expect(card(page, "security.level", "strict")).toBeChecked();
    if (reload) await dialog(page).locator("[data-control-group=auth] > summary").click();
    else if (!(await control(page, "auth.passwordHash").isVisible())) await dialog(page).locator("[data-control-group=auth] > summary").click();
    await expect(control(page, "auth.passwordHash")).toContainText(w.choice.status.waived);
    await expect(control(page, "auth.passwordHash").getByRole("checkbox")).not.toBeChecked();
    await page.keyboard.press("Escape");
  }
});

test("a double click that closes an explanation, or opens or closes the feature list, changes nothing and keeps the dialog open", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page);
  await nameField(page).fill("Not saved yet");
  await tab(page, w.stepSecurity).click();
  await closeExplanationsTwice(page, dialog(page));
  // The next click and the keyboard count as ever.
  await dialog(page).locator('label[for="security-level-strict"]').click();
  await expect(card(page, "security.level", "strict")).toBeChecked();
  await tab(page, w.stepDetails).press("Enter");
  await expect(nameField(page)).toHaveValue("Not saved yet");

  await withoutFading(page);
  await pressTwice(page, dialog(page).getByRole("button", { name: `${w.summaryEdit}: ${w.summaryFeatures}` }));
  const list = page.getByRole("dialog").filter({ has: page.locator("[data-feature-scroll]") });
  await pressTwice(page, list.getByRole("button", { name: w.agree }));
  await expect(list).toHaveCount(0);
  expect(Object.keys(await save(page)).sort()).toEqual(["name", "security"]);
});

test("a double click takes no saved choice back, and the way back to the suggestion is the one it was", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await edit(page, w.stepDesign);
  for (const [path, value] of [["design.colorMode", "light"], ["design.navigation", "topbar"]]) {
    await pressTwice(page, dialog(page).locator(`[data-field="${path}"] label:has(input[value="${value}"])`));
    await expect(card(page, path, value)).toBeChecked();
  }
  await expect(dialog(page).locator("[data-clear], [data-clear-hint]")).toHaveCount(0);
  await expect(dialog(page).locator('[data-field="design.colorMode"] [data-reset]')).toHaveCount(0);
  await expect(dialog(page).getByRole("button", { name: `${w.choice.reset}: ${w.design.imagery.label}` })).toBeVisible();
  await tab(page, w.stepNeeds).click();
  const admin = card(page, "needs.roles", "admin");
  await pressTwice(page, admin);
  await expect(admin).toBeChecked();
});

const question = (page: Page) => page.getByRole("alertdialog", { name: s.editBriefDiscardTitle });
const closeButton = (scope: Locator) => scope.getByRole("button", { name: dict.common.close, exact: true });
const cancelButton = (page: Page) => dialog(page).getByRole("button", { name: s.cancelEdit, exact: true });
/** Beside both dialogs, in the corner of the screen. */
const pressOutside = (page: Page) => page.mouse.click(5, 5);

test("asks before unsaved changes go, whichever way the dialog is closed, and not without changes", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  const ways: [string, () => Promise<void>][] = [
    ["Escape", () => page.keyboard.press("Escape")],
    ["X", () => closeButton(dialog(page)).click()],
    ["Cancel", () => cancelButton(page).click()],
    ["a press outside", () => pressOutside(page)],
  ];
  const keep = question(page).getByRole("button", { name: s.editBriefDiscardKeep });
  // Each of these answers the question with "no".
  const back = [() => page.keyboard.press("Escape"), () => pressOutside(page), () => keep.click(), () => closeButton(question(page)).click()];
  for (const [i, [name, close]] of ways.entries()) {
    await edit(page);
    await nameField(page).fill("Not saved");
    await nameField(page).fill(NAME);
    await close();
    await expect(page.locator("[role=dialog], [role=alertdialog]"), `${name}, with the same content as before`).toHaveCount(0);
    await expect(editButton(page), name).toBeFocused();

    await edit(page);
    await nameField(page).fill("Not saved");
    await close();
    await expect(question(page), name).toBeVisible();
    await expect(keep, name).toBeFocused();
    await back[i]();
    await expect(question(page), name).toHaveCount(0);
    await expect(nameField(page), name).toHaveValue("Not saved");
    await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[role=dialog]"))), name).toBe(true);

    await close();
    await question(page).getByRole("button", { name: s.editBriefDiscard, exact: true }).press("Enter");
    await expect(page.locator("[role=dialog], [role=alertdialog]"), name).toHaveCount(0);
    await expect(editButton(page), name).toBeFocused();
    await expect(page.getByRole("heading", { level: 4, name: NAME })).toBeVisible();
  }
});

test("does not close or ask while it is saving", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/api/projects/*", async (route) => {
    await held;
    await route.continue();
  });
  await edit(page);
  await nameField(page).fill("Saved");
  await dialog(page).getByRole("button", { name: s.saveEdit, exact: true }).click();
  await expect(cancelButton(page)).toBeDisabled();
  for (const close of [() => page.keyboard.press("Escape"), () => closeButton(dialog(page)).click(), () => pressOutside(page)]) {
    await close();
    await expect(question(page)).toHaveCount(0);
    await expect(dialog(page)).toBeVisible();
  }
  answer();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 4, name: "Saved" })).toBeVisible();
});

for (const touch of [false, true]) {
  test.describe(touch ? "with a finger" : "with a mouse", () => {
    test.use(touch ? { hasTouch: true, viewport: { width: 390, height: 844 } } : {});

    test("a double press on X or Cancel asks once, and discards nothing", async ({ page, context, user }) => {
      expect(user.email).toBeTruthy();
      await openStageOne(page, await createProject(context));
      await withoutFading(page);
      await edit(page);
      await nameField(page).fill("Not saved");
      const discard = question(page).getByRole("button", { name: s.editBriefDiscard, exact: true });
      for (const button of [closeButton(dialog(page)), cancelButton(page)]) {
        await pressTwice(page, button, touch);
        await expect(question(page)).toBeVisible();
        await expect(discard).toBeEnabled();
        // The answer has to be a press of its own, and one on "Keep editing" goes no further either.
        await pressTwice(page, question(page).getByRole("button", { name: s.editBriefDiscardKeep }), touch);
        await expect(question(page)).toHaveCount(0);
        await expect(nameField(page)).toHaveValue("Not saved");
      }
      // Under the pointer lies the page once both are gone.
      await cancelButton(page).click();
      const pressed = page.evaluate(() => {
        const seen: string[] = [];
        document.addEventListener("click", (e) => seen.push((e.target as Element).textContent ?? ""));
        return new Promise<string[]>((done) => setTimeout(() => done(seen), 3000));
      });
      await pressTwice(page, discard, touch);
      expect(await pressed).toEqual([s.editBriefDiscard]);
      await expect(page.locator("[role=dialog], [role=alertdialog]")).toHaveCount(0);
    });
  });
}

test.describe("on a slow phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("the second tap on Edit brief, or on the button to approve, presses nothing in the dialog that opens", async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    await openStageOne(page, await createProject(context));
    await fillFromBrief(page);
    expect(await pressTwiceSlowly(page, editButton(page), "id", "edit-brief-details")).toBe(false);
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    expect(await pressTwiceSlowly(page, approval(page).getByRole("button", { name: s.markReviewed }), "data-part", "stack")).toBe(false);
    await expect(approvalDialog(page)).toBeVisible();
    // The next one counts.
    await page.waitForTimeout(600);
    await approvalDialog(page).getByRole("button", { name: s.cancelEdit, exact: true }).tap();
    await expect(approvalDialog(page)).toHaveCount(0);
  });
});

for (const { width, height } of SIZES) {
  test(`the mouse finds "Edit brief" where it was, right after saving, at ${width}px`, async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    const id = await createProject(context);
    await page.setViewportSize({ width, height });
    await openStageOne(page, id);
    const box = (await editButton(page).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const notice = page.locator("#stage-one-notice");
    for (const name of ["First", "Second"]) {
      await page.mouse.click(x, y);
      await nameField(page).fill(name);
      await save(page);
      // What was closed fades out first.
      await expect(page.locator("[role=dialog]")).toHaveCount(0);
      if (name === "First") {
        await page.mouse.click(x, y);
        await expect(nameField(page)).toHaveValue(name);
        await page.keyboard.press("Escape");
        await expect(page.locator("[role=dialog]")).toHaveCount(0);
      }
    }
    await expect(notice).toHaveText(s.editBriefSaved);
    await expect(notice).toHaveRole("status");
    await expect(notice).toBeInViewport({ ratio: 1 });
    expect(await editButton(page).boundingBox()).toEqual(box);
    await expectFits(page);
    await page.mouse.click(x, y);
    await expect(nameField(page)).toHaveValue("Second");
  });
}

for (const { width, height } of SIZES.slice(1)) {
  for (const [lang, t] of [["en", dict], ["id", indonesian]] as const) {
    test(`the mouse finds it there after an approved brief is saved too, at ${width}px in ${lang}`, async ({ page, context, user }) => {
      expect(user.email).toBeTruthy();
      const id = await createProject(context);
      const button = page.getByRole("button", { name: t.studio.editBrief, exact: true });
      const popup = page.locator("[role=dialog]");
      await page.setViewportSize({ width, height });
      await open(page, `/${lang}/studio/${id}/analysis`, button);
      await page.locator("#use-brief").click();
      const approval = page.getByRole("region", { name: t.studio.parts.approvalTitle });
      await expect(approval).toBeVisible({ timeout: 60_000 });
      await approval.getByRole("button", { name: t.studio.markReviewed }).click();
      await popup.getByRole("button", { name: t.studio.markReviewed }).click();
      await expect(approval).toContainText(t.studio.findings.approved);

      await page.locator("#main").evaluate((el) => el.scrollTo(0, 0));
      const box = (await button.boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const description = page.locator("#editBriefDescription");
      await page.mouse.click(x, y);
      await description.fill("Notes for the whole team.");
      await popup.getByRole("button", { name: t.studio.saveEdit, exact: true }).click();
      await expect(popup).toHaveCount(0);
      await page.mouse.click(x, y);
      await expect(description).toHaveValue("Notes for the whole team.");
      await page.keyboard.press("Escape");
      await expect(popup).toHaveCount(0);

      // The page now says that the change waits, and the button is still under the pointer.
      await expect(page.getByRole("heading", { name: t.studio.briefSheet.changedTitle })).toBeVisible();
      expect(await button.boundingBox()).toEqual(box);
      await page.mouse.click(x, y);
      await expect(description).toBeVisible();
    });
  }
}

test("a project without choices has none after a new name either", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context, { name: "From before", template: "blog" }));
  const empty = [w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity];
  const stillEmpty = async () => {
    const ideas = [w.idea.problem.label, w.idea.audience.label];
    for (const name of [...empty, ...ideas]) await expect(page.getByRole("button", { name: `${w.summaryEdit}: ${name}`, exact: true })).toBeVisible();
    for (const label of ideas) await expect(page.getByRole("term").filter({ hasText: label })).toHaveCount(0);
  };
  await stillEmpty();
  await edit(page);
  await nameField(page).fill("Renamed");
  expect(await save(page)).toEqual({ name: "Renamed" });
  // The page is up to date before it is left.
  await expect(page.getByText(s.editBriefSaved)).toBeVisible();

  await page.reload();
  await hydrated(page, editButton(page));
  await expect(page.getByRole("heading", { level: 4, name: "Renamed" })).toBeVisible();
  await stillEmpty();
  await edit(page);
  for (const field of IDEA_FIELDS) await expect(dialog(page).getByLabel(w.idea[field].label, { exact: true })).toHaveValue("");
  for (const name of empty) {
    await tab(page, name).click();
    await expect(dialog(page).getByText(s.editBriefEmpty).filter({ visible: true })).toHaveCount(1);
  }
});

for (const size of SIZES) {
  test(`the dialog fits at ${size.width}px${size.walk ? ", keeps focus in view" : ""} and gives it back`, async ({ page, context, user }) => {
    expect(user.email).toBeTruthy();
    const id = await createProject(context);
    await page.setViewportSize(size);
    await openStageOne(page, id);
    await edit(page);
    await expectOnScreen(page, dialog(page));
    for (const name of [w.stepDetails, w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity]) {
      await tab(page, name).click();
      await expectFits(page, "[role=dialog]");
    }
    await tab(page, w.stepNeeds).click();
    const saveButton = dialog(page).getByRole("button", { name: s.saveEdit, exact: true });
    if (size.walk) await expectFocusInView(page, tab(page, w.stepNeeds), saveButton);

    // Escape closes the explanation first, then the dialog.
    const info = dialog(page).locator('[data-field="needs.stack.mode"]').getByRole("button", { name: /^Info:/ }).first();
    await info.scrollIntoViewIfNeeded();
    await info.press("Enter");
    await expectOnScreen(page, page.locator("[data-info-popover]"));
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-info-popover]")).toHaveCount(0);
    await expect(info).toBeFocused();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(editButton(page)).toBeFocused();
  });
}
