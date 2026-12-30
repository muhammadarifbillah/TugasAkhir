import type { Page } from "@playwright/test";
import { fmt } from "../../src/lib/format";
import { BLOG, BLOG_OPEN_STACK, SIZES, api, approval, approvalDialog, approve, briefButton, complete, createProject, dict, editButton, expect, expectFits, expectFocusInView, expectOnScreen, fillFromBrief, hydrated, indonesian, open, openStageOne, payloadFor, refreshedBy, test } from "./helpers";
import { ANSWER, DESIGN, DEVELOPMENT, HANDOVER, NOTHING, PLAN, TESTING } from "./stage-answers";

const { studio: s, wizard: w, workspace: ws } = dict;
const f = s.findings;
const b = s.briefSheet;

const findings = (page: Page) => page.getByRole("region", { name: s.stageSteps.recommendations });
const editDialog = (page: Page) => page.getByRole("dialog", { name: s.editBriefTitle });
const checkButton = (page: Page) => page.locator("#stage-one-check");
const framework = (page: Page) => editDialog(page).getByLabel(w.needs.stack.fields.framework.label);

async function check(page: Page) {
  await checkButton(page).click();
  // The first check of a run waits until Next has compiled its route.
  await expect(findings(page).getByText(/^Checked .*\d/)).toBeVisible({ timeout: 60_000 });
}

async function saveEdit(page: Page) {
  await editDialog(page).getByRole("button", { name: s.saveEdit, exact: true }).click();
  await expect(editDialog(page)).toHaveCount(0);
}

/** Adds the mobile platform to an approved brief, applies it and approves again. */
async function changeAfterApproval(page: Page) {
  await editButton(page).click();
  await editDialog(page).locator('[data-field="targets"] input[value="mobile"]').check();
  await saveEdit(page);
  await expect(page.getByRole("heading", { name: b.changedTitle })).toBeVisible();
  await expect(approval(page)).toContainText(f.approveWaits);
  await briefButton(page).click();
  await expect(page.getByText(b.appliedNotice)).toBeVisible();
  await expect(page.getByRole("heading", { name: b.changedTitle })).toHaveCount(0);
}

const LARGE = { width: 1918, height: 837 };

const PHONE = SIZES[1];
/** A window with little height, and LARGE at 200% zoom. */
const SHORT = [{ width: 1280, height: 500 }, { width: 959, height: 418 }];

/**
 * From a tablet up the page itself does not scroll: every part of it scrolls by itself. In a short window the part below
 * the bar scrolls as a whole, down to the last thing in it, so that the view in the center keeps some height.
 */
const expectNoOverflow = (page: Page, when: string) =>
  expect
    .poll(
      () =>
        page.locator("#main").evaluate((main) => {
          const center = document.querySelector("#studio-center")!;
          const body = center.parentElement!;
          const end = center.getBoundingClientRect().bottom - body.getBoundingClientRect().top + body.scrollTop;
          const view = [...center.querySelectorAll("[role=tabpanel]")].find((el) => el.checkVisibility())!;
          return {
            page: main.scrollHeight - main.clientHeight,
            blank: Math.floor(Math.abs(body.scrollHeight - Math.max(end, body.clientHeight))),
            reachable: body.scrollHeight <= body.clientHeight || getComputedStyle(body).overflowY === "auto",
            viewIsUsable: view.clientHeight >= 120,
          };
        }),
      when,
    )
    .toEqual({ page: 0, blank: 0, reachable: true, viewIsUsable: true });

/** Every view of the center ends at the edge of the page; on a phone, where the page scrolls, at the last thing in it. */
async function expectInFrame(page: Page, when: string) {
  for (const size of [LARGE, SIZES[0], ...SHORT, PHONE]) {
    await page.setViewportSize(size);
    for (const tab of await page.getByRole("tablist", { name: ws.centerTabs }).getByRole("tab").all()) {
      await tab.click();
      await page.locator("#studio-center details").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
      const at = `${when}: ${await tab.textContent()} at ${size.width}x${size.height}`;
      if (size !== PHONE) {
        await expectNoOverflow(page, at);
        continue;
      }
      const below = () =>
        page.locator("#main").evaluate((el) => {
          const last = document.querySelector("#studio-center")!.lastElementChild!.getBoundingClientRect();
          const end = last.bottom - el.getBoundingClientRect().top + el.scrollTop;
          return Math.floor(Math.abs(el.scrollHeight - Math.max(end, el.clientHeight)));
        });
      await expect.poll(below, at).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), at).toBe(0);
    }
  }
  await page.setViewportSize(LARGE);
  await page.locator("#center-tab-workspace").click();
}

test("from the brief to a completed stage, with the AI", async ({ page, context, model }) => {
  model.answer(ANSWER);
  const id = await createProject(context, BLOG_OPEN_STACK);
  await openStageOne(page, id);
  await fillFromBrief(page);
  await expect(approval(page)).toContainText(fmt(f.approveGaps, { items: s.stageSteps.stack }));
  await check(page);
  expect(model.prompts).toHaveLength(1);

  // Only the ticked one is applied; the others stay.
  await findings(page).getByRole("checkbox", { name: /Laravel/ }).check();
  await findings(page).getByRole("button", { name: fmt(f.applyCount, { n: 1 }) }).click();
  await expect(findings(page).getByText(fmt(f.applied, { n: 1 }))).toBeVisible();
  await expect(findings(page).getByRole("checkbox", { name: /Laravel/ })).toHaveCount(0);
  await expect(findings(page).getByRole("checkbox", { name: /Proofreader/ })).not.toBeChecked();
  await expect(approval(page)).toContainText(f.approveReady);

  // What was accepted is in the brief, where it can still be changed.
  await editButton(page).click();
  await editDialog(page).getByRole("tab", { name: w.stepNeeds }).click();
  await expect(framework(page)).toHaveValue("Laravel");
  await framework(page).fill("Symfony");
  await saveEdit(page);
  await approve(page, "Symfony");

  await changeAfterApproval(page);
  await approve(page, "Symfony");
  await complete(page, id);

  // Back: the stage is there, finished and closed.
  await page.goBack();
  await hydrated(page, page.getByText(ws.nextActionDone));
  await expect(editButton(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: ws.reopenStage })).toBeVisible();
});

test("from the brief to a completed stage, without an AI key", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  const id = await createProject(context, BLOG_OPEN_STACK);
  await openStageOne(page, id);
  await fillFromBrief(page);
  await expect(checkButton(page)).toBeDisabled();
  await expect(findings(page)).toContainText(b.aiOptional);

  // Without AI the way on is a stack of the user's own.
  await page.locator("#studio-center").getByRole("button", { name: b.ownStack }).click();
  await expect(editDialog(page).locator('[data-field="needs.stack.mode"]')).toBeFocused();
  await editDialog(page).locator('[data-field="needs.stack.mode"] input[value="custom"]').check();
  await editDialog(page).locator("#needs-stack-preset-next-fullstack").check();
  await saveEdit(page);
  await approve(page, "Next.js");
  await changeAfterApproval(page);
  await approve(page);
  await complete(page, id);
});

test("an answer that is late, useless or incomplete is told, and the brief stays the same", async ({ page, context, model, problems }) => {
  await openStageOne(page, await createProject(context));
  await fillFromBrief(page);

  const release = model.hold();
  await checkButton(page).click();
  await expect(findings(page).getByText(f.checking)).toBeVisible();
  await expect(checkButton(page)).toHaveAttribute("aria-busy", "true");
  await findings(page).getByRole("button", { name: ws.cancelTurn }).click();
  await expect(findings(page).getByText(f.cancelled)).toBeVisible();
  await expect(checkButton(page)).toBeFocused();
  release();

  model.answer("I am sorry, I would rather talk about the weather.");
  await checkButton(page).click();
  await expect(findings(page).getByRole("alert")).toBeVisible();
  // The browser reports the refused request by itself.
  await expect(checkButton(page)).toHaveAttribute("aria-busy", "false");
  problems.splice(0, problems.length, ...problems.filter((problem) => !/502.*\/analysis\)$/.test(problem)));

  model.answer({ roles: [] });
  await checkButton(page).click();
  await expect(findings(page).getByText(f.incomplete)).toBeVisible();

  model.answer(NOTHING);
  await checkButton(page).click();
  await expect(findings(page).getByText(/Nothing needs to change/)).toBeVisible();
  await approve(page, "Next.js");
});

test("two tabs: what the other one changed is shown before it can be approved", async ({ page, context, user, problems }) => {
  expect(user.email).toBeTruthy();
  const id = await createProject(context);
  await openStageOne(page, id);
  await fillFromBrief(page);
  await approval(page).getByRole("button", { name: s.markReviewed }).click();
  await expect(approvalDialog(page)).toBeVisible();

  const other = await context.newPage();
  await openStageOne(other, id);
  await editButton(other).click();
  await editDialog(other).getByRole("tab", { name: w.stepNeeds }).click();
  await framework(other).fill("Remix");
  await saveEdit(other);
  await expect(other.getByText(s.editBriefSaved)).toBeVisible();

  await approvalDialog(page).getByRole("button", { name: s.markReviewed }).click();
  await expect(approvalDialog(page).getByRole("alert")).toContainText(f.errorContent);
  await expect(approvalDialog(page).locator("[data-part=stack]")).toContainText(f.dialogChanged);
  await expect(approvalDialog(page).locator("[data-part=stack]")).toContainText("Remix");
  problems.splice(0, problems.length, ...problems.filter((problem) => !new RegExp(`409.*/api/projects/${id}\\)$`).test(problem)));
  await approvalDialog(page).getByRole("button", { name: s.markReviewed }).click();
  await expect(approval(page)).toContainText(f.approved);
});

test("decisions made quickly are all kept, also when the page is reloaded meanwhile", async ({ page, context, model }) => {
  const texts = ["one", "two", "three", "four"].map((n) => `Extra rule number ${n}.`);
  model.answer({ ...(NOTHING as object), extraRequirements: texts });
  await openStageOne(page, await createProject(context));
  await fillFromBrief(page);
  await check(page);

  // The first decision is still on its way while the next ones are made.
  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  const sent: { ignore: string[] }[] = [];
  await page.route("**/analysis/proposal", async (route) => {
    sent.push(route.request().postDataJSON() as { ignore: string[] });
    await held;
    await route.continue();
  });
  for (const text of texts.slice(0, 3)) await findings(page).getByRole("button", { name: `${f.ignore}: ${text}` }).click();
  await expect(findings(page).getByRole("checkbox")).toHaveCount(1);
  await expect(findings(page).getByRole("checkbox", { name: texts[3] })).toBeFocused();

  // The browser asks first, and staying loses nothing.
  const asked = page.waitForEvent("dialog");
  await page.evaluate(() => void setTimeout(() => location.reload()));
  const question = await asked;
  expect(question.type()).toBe("beforeunload");
  await question.dismiss();
  send();
  await expect(findings(page).getByText(fmt(f.ignoredCount, { n: 3 }))).toBeVisible();
  expect(sent.map(({ ignore }) => ignore.length)).toEqual([1, 2]);

  await page.reload();
  await hydrated(page, editButton(page));
  await expect(findings(page).getByRole("checkbox")).toHaveCount(1);
  await expect(findings(page).getByRole("checkbox", { name: texts[3] })).toBeVisible();
});

test("Edit brief waits for a decision that is still on its way, so nothing typed in it is lost", async ({ page, context, model, problems }) => {
  const texts = ["one", "two"].map((n) => `Extra rule number ${n}.`);
  model.answer({ ...(NOTHING as object), extraRequirements: texts });
  const id = await createProject(context);
  await openStageOne(page, id);
  await fillFromBrief(page);
  await check(page);

  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  await page.route("**/analysis/proposal", async (route) => {
    await held;
    await route.continue();
  });
  await findings(page).getByRole("button", { name: `${f.ignore}: ${texts[0]}` }).click();
  await editButton(page).click();
  await expect(editButton(page)).toHaveAttribute("aria-busy", "true");
  await expect(editDialog(page)).toHaveCount(0);
  send();
  await expect(editDialog(page)).toBeVisible();
  await editDialog(page).getByRole("tab", { name: w.stepNeeds }).click();
  await framework(page).fill("Remix");
  await page.waitForLoadState("networkidle");
  await expect(framework(page)).toHaveValue("Remix");
  await saveEdit(page);

  // Without a connection a reload would end at an error page of the browser.
  await page.unroute("**/analysis/proposal");
  await page.route("**/analysis/proposal", (route) => route.abort());
  let reloads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(`/studio/${id}/analysis`)) reloads++;
  });
  await findings(page).getByRole("button", { name: `${f.ignore}: ${texts[1]}` }).click();
  await expect(findings(page).getByText(s.networkError)).toBeVisible();
  await expect(findings(page).getByRole("checkbox", { name: texts[1] })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(reloads).toBe(0);
  problems.splice(0, problems.length, ...problems.filter((problem) => !/\/analysis\/proposal\)$/.test(problem)));
});

for (const size of SIZES) {
  test(`Stage 1 fits at ${size.width}px${size.walk ? " and keeps focus in view" : ""}`, async ({ page, context, model }) => {
    model.answer(ANSWER);
    const id = await createProject(context, BLOG_OPEN_STACK);
    await page.setViewportSize(size);
    await openStageOne(page, id);
    await expectFits(page);
    await fillFromBrief(page);
    await check(page);
    await expectFits(page);
    if (size.walk) await expectFocusInView(page, editButton(page), findings(page).getByRole("button", { name: f.ignoreAll }));

    // Focus on the studio's bar, which stays in view, does not move the page under it.
    const main = page.locator("#main");
    await main.evaluate((el) => el.scrollTo(0, 600));
    const scrolled = await main.evaluate((el) => el.scrollTop);
    await page.locator("[data-studio-bar]").getByRole("link", { name: s.back, exact: true }).focus();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await main.evaluate((el) => el.scrollTop)).toBe(scrolled);

    await findings(page).getByRole("checkbox", { name: /Laravel/ }).check();
    await findings(page).getByRole("button", { name: fmt(f.applyCount, { n: 1 }) }).click();
    const opener = approval(page).getByRole("button", { name: s.markReviewed });
    // WebKit, like Safari, gives a button no focus when it is clicked.
    await opener.press("Enter");
    await expectOnScreen(page, approvalDialog(page));
    for (const part of await approvalDialog(page).locator("details > summary").all()) await part.click();
    await expectFits(page, "[role=dialog]");
    await page.keyboard.press("Escape");
    await expect(approvalDialog(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

test("the longer Indonesian texts of Stage 1 fit on the smallest phone", async ({ page, context, model }) => {
  model.answer(ANSWER);
  const id = await createProject(context);
  const t = indonesian.studio;
  await page.setViewportSize(SIZES[2]);
  const edit = page.getByRole("button", { name: t.editBrief, exact: true });
  await open(page, `/id/studio/${id}/analysis`, edit);
  await expectFits(page);
  await briefButton(page).click();
  await expect(page.getByText(t.briefSheet.usedNotice)).toBeVisible();
  await checkButton(page).click();
  await expect(page.getByRole("button", { name: t.findings.ignoreAll })).toBeVisible();
  await expectFits(page);
  await edit.press("Enter");
  for (const tab of await page.getByRole("dialog").getByRole("tab").all()) {
    await tab.click();
    await expectFits(page, "[role=dialog]");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("region", { name: t.parts.approvalTitle }).getByRole("button", { name: t.markReviewed }).click();
  await expectOnScreen(page, page.getByRole("dialog", { name: t.reviewDialogTitle }));
  await expectFits(page, "[role=dialog]");
});

test("on a phone focus stays in view in a list that scrolls by itself", async ({ page, context, model }) => {
  model.answer(DESIGN);
  const { project } = await api<{ project: { id: string; projectStages: { id: string; stageId: number }[] } }>(context, "POST", "/api/projects", payloadFor(BLOG));
  const [, design, development] = project.projectStages.sort((a, b) => a.stageId - b.stageId).map((stage) => stage.id);
  await openStageOne(page, project.id);
  await fillFromBrief(page);
  await approve(page);
  await complete(page, project.id);
  await api(context, "POST", "/api/chat", { projectId: project.id, projectStageId: design, prompt: "Design the site." });
  await api(context, "POST", "/api/stages/complete", { projectStageId: design });
  for (let n = 1; n <= 12; n++) {
    await api(context, "PATCH", `/api/projects/${project.id}/artifacts`, { projectStageId: development, files: { "src/index.ts": `export const version = ${n};` } });
  }

  await page.setViewportSize(SIZES[1]);
  const versions = page.getByRole("region", { name: s.results.versions, exact: true });
  await open(page, `/en/studio/${project.id}/development`, versions);
  const restore = page.getByRole("button", { name: s.restore, exact: true });
  await expect(restore).toHaveCount(12);
  await expectFocusInView(page, restore.first(), restore.last());
});

const r = s.results;
const SECTIONS = [
  [r.ui, r.structure, r.threats],
  [r.code, r.versions],
  [r.audit, r.findings, r.fixes, r.code, r.versions],
  [r.ready, dict.deliverables.downloadsTitle, r.documents, r.github],
];

/** The results are these parts, all with a frame of their own, equally far apart, and nothing is outside them or cut off. */
async function expectSections(page: Page, titles: string[]) {
  const panel = page.locator("#center-panel-workspace");
  for (const size of [LARGE, SIZES[0], SIZES[1], { width: 360, height: 800 }]) {
    await page.setViewportSize(size);
    const found = await panel.evaluate((root) => {
      const parts = [...root.querySelectorAll("[data-stage-section]")];
      const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const outside: string[] = [];
      while (texts.nextNode()) {
        const el = texts.currentNode.parentElement!;
        if (texts.currentNode.textContent!.trim() && !el.closest("[data-stage-section]") && el.checkVisibility()) outside.push(texts.currentNode.textContent!);
      }
      const boxes = parts.map((part) => part.getBoundingClientRect());
      return {
        titles: parts.map((part) => part.getAttribute("aria-label")),
        headings: parts.map((part) => part.querySelectorAll("h3").length),
        gaps: [...new Set(boxes.slice(1).map((box, i) => Math.round(box.top - boxes[i].bottom)))],
        outside,
      };
    });
    expect(found, `${titles[0]} at ${size.width}px`).toEqual({ titles, headings: titles.map(() => 1), gaps: [16], outside: [] });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
  await page.setViewportSize(LARGE);
}

/** The process is drawn with its lanes and can be read, and a wide one scrolls in its own frame. */
async function expectProcess(page: Page) {
  const diagram = page.getByRole("region", { name: "Publish a note", exact: true }).last();
  for (const text of ["Admin", "System", "Guest", "Is it valid?", "Yes", "No", "notes"]) await expect(diagram).toContainText(text);
  const text = await diagram.locator("svg .djs-visual text").first().evaluate((el) => el.getBoundingClientRect().height);
  expect(text).toBeGreaterThan(8);
  await page.getByRole("button", { name: `${s.bpmnLarge}: Publish a note` }).click();
  const large = page.getByRole("dialog", { name: "Publish a note" });
  await expect(large).toContainText("Is it valid?");
  await expectFits(page, "[role=dialog]");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(large).toHaveCount(0);
}

test("no page scrolls past its bottom edge", async ({ page, context, model }) => {
  const { project } = await api<{ project: { id: string; projectStages: { id: string; stageId: number }[] } }>(context, "POST", "/api/projects", payloadFor(BLOG));
  const stageIds = project.projectStages.sort((a, b) => a.stageId - b.stageId).map((stage) => stage.id);
  await openStageOne(page, project.id);
  await expectInFrame(page, "Stage 1, brief not used");
  model.answer(ANSWER);
  await fillFromBrief(page);
  await expectInFrame(page, "Stage 1, brief used");
  await check(page);
  await expectInFrame(page, "Stage 1, checked");
  await expectSections(page, [s.briefCardTitle, s.parts.checkTitle, s.parts.approvalTitle]);

  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (const name of [ws.focusCanvas, ws.restorePanels, ws.toggleStepsPanel, s.securityPanel]) {
    await button(name).first().click();
    await expectNoOverflow(page, `after "${name}"`);
  }
  await button(ws.toggleStepsPanel).click();
  await button(s.securityPanel).first().click();
  for (const name of [ws.resizeStepsPanel, ws.resizeSecurityPanel]) {
    await page.getByRole("separator", { name }).press("ArrowRight");
    await expectNoOverflow(page, `after "${name}"`);
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    window.dispatchEvent(new Event("offline"));
  });
  await expect(page.getByText(dict.app.offline)).toBeVisible();
  await expectInFrame(page, "Stage 1, offline");

  await page.reload();
  await hydrated(page, editButton(page));
  await approve(page);
  await complete(page, project.id);
  for (const [i, answer] of [DESIGN, DEVELOPMENT, TESTING, HANDOVER].entries()) {
    const code = ["design", "development", "testing", "handover"][i];
    await open(page, `/en/studio/${project.id}/${code}`, page.locator("#center-tab-chat"));
    if (code === "design") {
      // The quick start says what it builds on, and what the AI is told holds it.
      await page.locator("#center-tab-chat").click();
      await page.locator("#center-panel-chat").getByRole("button", { name: dict.stages.design.steps.ui.label, exact: true }).click();
      await expect(page.locator("#chat-input")).toHaveValue(new RegExp(ws.stepPromptBasis));
      model.answer(PLAN);
      await page.getByRole("button", { name: s.send, exact: true }).click();
      await expect(page.locator("#center-panel-chat")).toContainText("Build the pages one by one.");
      const told = model.chats.at(-1)!.map(({ content }) => content).join("\n");
      for (const part of ["baseline of this stage", "Next.js", "PostgreSQL", "A small team.", '"securityRequirements"', '"dataClassification"']) expect(told, part).toContain(part);
    }
    await expectInFrame(page, `${code}, empty`);
    model.answer(answer);
    await api(context, "POST", "/api/chat", { projectId: project.id, projectStageId: stageIds[i + 1], prompt: "Do this stage." });
    await page.reload();
    await hydrated(page, page.locator("#center-tab-chat"));
    await expectInFrame(page, `${code}, with a result`);
    await expectSections(page, SECTIONS[i]);
    if (code === "design") await expectProcess(page);
    if (code !== "handover") await api(context, "POST", "/api/stages/complete", { projectStageId: stageIds[i + 1] });
  }
});

test("a plan is shown whole, and what the chat reports comes after it", async ({ page, context, model, problems }) => {
  const id = await createProject(context);
  await openStageOne(page, id);
  await fillFromBrief(page);
  await approve(page);
  await complete(page, id);

  const send = async (button: string) => {
    await page.locator("#chat-input").fill("Plan the site.");
    await page.getByRole("button", { name: button, exact: true }).click();
  };
  const chat = page.locator("#center-panel-chat");
  const plan = chat.locator(".card-elevated-tinted").filter({ hasText: ws.planTitle });
  const notices = chat.getByRole("group", { name: ws.chatNoticesLabel });
  const warning = notices.locator("> div").filter({ hasText: s.structuredFailed });
  const error = notices.locator("> div").filter({ hasText: s.networkError });
  const tryAgain = warning.getByRole("button", { name: dict.errors.tryAgain });
  const dismiss = (notice: typeof error) => notice.getByRole("button", { name: ws.dismiss });
  const input = page.locator("#chat-input");
  const openChat = page.getByRole("button", { name: ws.openChat, exact: true });
  const isAfterPlan = async () => {
    // Both at once: the chat may still be scrolling.
    const gap = await plan.evaluate((above, below) => below!.getBoundingClientRect().top - above.getBoundingClientRect().bottom, await warning.elementHandle());
    expect(gap).toBeGreaterThanOrEqual(0);
  };

  await page.setViewportSize(LARGE);
  await page.locator("#center-tab-chat").click();
  model.answer(PLAN);
  await send(s.send);
  await expect(plan).toBeVisible();
  expect(await plan.locator("ol").evaluate((el) => [getComputedStyle(el).overflowY, el.scrollHeight - el.clientHeight])).toEqual(["visible", 0]);

  // A build that failed leaves its plan, and is told under it.
  model.answer("I would rather talk about the weather.");
  await refreshedBy(page, () => plan.getByRole("button", { name: ws.approveBuild }).click());
  await expect(warning).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("status").filter({ hasText: s.structuredFailed })).toHaveCount(1);
  for (const size of [LARGE, PHONE]) {
    await page.setViewportSize(size);
    for (const top of [0, 100_000]) {
      await chat.evaluate((el, y) => el.scrollTo(0, y), top);
      await isAfterPlan();
    }
    await expectFits(page, "#center-panel-chat");
    const [icon, text, button] = await Promise.all(
      [warning.locator("svg").first(), warning.getByText(s.structuredFailed), tryAgain].map(async (part) => (await part.boundingBox())!),
    );
    if (size === PHONE) {
      expect(button.y).toBeGreaterThanOrEqual(text.y + text.height + 4);
      const { y, height } = (await warning.boundingBox())!;
      expect(y + height).toBeGreaterThanOrEqual(button.y + button.height + 6);
      continue;
    }
    const middle = (box: typeof icon) => box.y + box.height / 2;
    expect(Math.abs(middle(icon) - middle(text))).toBeLessThanOrEqual(1.5);
    expect(Math.abs(middle(button) - middle(text))).toBeLessThanOrEqual(1.5);
    expect(button.x).toBeGreaterThanOrEqual(text.x + text.width + 8);
  }
  await warning.getByText(s.structuredFailed).click();
  await expect(notices).not.toBeFocused();

  // Its button works, and what that reports is brought into view as well.
  await page.setViewportSize({ width: 1280, height: 720 });
  await chat.evaluate((el) => el.scrollTo(0, 0));
  await page.route("**/api/chat/build", (route) => route.abort());
  await tryAgain.press("Enter");
  await expect(error).toBeInViewport({ ratio: 1 });
  await expect(warning).toBeInViewport({ ratio: 1 });
  await isAfterPlan();
  await page.unroute("**/api/chat/build");
  problems.splice(0, problems.length, ...problems.filter((problem) => !/\/api\/chat\/build\)$/.test(problem)));

  // The other tabs keep their room, also with two notices and an open composer, and going there says nothing again.
  await input.fill("Still typing.");
  await expectInFrame(page, "with two notices");
  await page.evaluate(() => {
    const live = "[role=alert], [role=status], [aria-live]";
    const seen = () => [...document.querySelectorAll(live)].filter((el) => el.textContent && el.checkVisibility()).length;
    let before = seen();
    const count = { announced: 0 };
    new MutationObserver((changes) => {
      for (const { target, addedNodes } of changes) {
        for (const node of [target, ...addedNodes]) {
          const el = node instanceof Element ? node : node.parentElement;
          if (el?.closest(live)?.textContent || (node !== target && el?.querySelector(live)?.textContent)) count.announced++;
        }
      }
      // One that comes out of hiding is announced as well.
      if (seen() > before) count.announced++;
      before = seen();
    }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
    Object.assign(window, { count });
  });
  for (const tab of ["chat", "workspace", "chat", "workspace"]) {
    await page.locator(`#center-tab-${tab}`).click();
    await expect(openChat).toHaveCount(tab === "chat" ? 0 : 1);
  }
  expect(await page.evaluate(() => (window as unknown as { count: { announced: number } }).count.announced)).toBe(0);

  // The way to the notices, and out of them: to the next one, and after the last one to the composer.
  await openChat.press("Enter");
  await expect(notices).toBeFocused();
  await expect(warning).toBeInViewport({ ratio: 1 });
  await dismiss(error).press("Enter");
  await expect(error).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(tryAgain).toBeFocused();
  await dismiss(warning).press("Enter");
  await expect(notices).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Still typing.");

  // On a phone a failure is told in view, wherever the reader is, and nothing moves.
  await page.setViewportSize(PHONE);
  const release = model.hold();
  await send(ws.modeBuild);
  await expect(chat.getByText(s.thinking)).toBeVisible();
  await page.locator("#center-tab-workspace").click();
  const main = page.locator("#main");
  await main.evaluate((el) => el.scrollTo(0, 0));
  release();
  await expect(openChat).toBeInViewport({ ratio: 1 });
  expect(await main.evaluate((el) => el.scrollTop)).toBe(0);
  expect((await openChat.locator("..").boundingBox())!.height).toBeLessThanOrEqual(36);
  await page.getByRole("tab", { name: s.subSteps }).click();
  await expect(openChat).toBeInViewport({ ratio: 1 });
  await openChat.click();
  await expect(warning).toBeInViewport({ ratio: 1 });
  const bar = (await page.locator("[data-studio-bar]").boundingBox())!;
  expect((await warning.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  await expect(openChat).toHaveCount(0);
});

test("the findings and the approval as a screen reader hears them", async ({ page, context, model }) => {
  model.answer(ANSWER);
  await openStageOne(page, await createProject(context, BLOG_OPEN_STACK));
  await fillFromBrief(page);
  await check(page);
  await expect(findings(page)).toMatchAriaSnapshot({ name: "findings.aria.yml" });
  await findings(page).getByRole("checkbox", { name: /Laravel/ }).check();
  await findings(page).getByRole("button", { name: fmt(f.applyCount, { n: 1 }) }).click();
  await approval(page).getByRole("button", { name: s.markReviewed }).click();
  await expect(approvalDialog(page)).toMatchAriaSnapshot({ name: "approval.aria.yml" });
});
