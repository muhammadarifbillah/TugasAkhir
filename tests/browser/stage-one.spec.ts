import type { Page } from "@playwright/test";
import { fmt } from "../../src/lib/format";
import { BLOG, BLOG_OPEN_STACK, NAME, SIZES, api, createProject, dict, editButton, expect, expectFits, expectFocusInView, expectOnScreen, hydrated, indonesian, open, openStageOne, payloadFor, test } from "./helpers";
import type { Reply } from "./stub-model";

const { studio: s, wizard: w, workspace: ws } = dict;
const f = s.findings;
const b = s.briefSheet;

const LARAVEL = { languages: ["PHP"], framework: "Laravel", database: "MySQL" };
/** A full answer to a check of the whole brief. */
const ANSWER: Reply = {
  idea: {},
  roles: ["Proofreader"],
  recommendedStack: LARAVEL,
  extraRequirements: ["Keep a log of deleted notes for 30 days."],
  dataClassification: [],
  recommendations: [
    { category: "vulnerability", severity: "high", title: "Admins share one login", content: "Give every admin an account of their own.", nistTask: "PW.1.1", basis: ["needs.roles.admin"] },
    { category: "architecture", severity: "low", title: "[innovation] Offline reading", content: "Keep the last notes on the device.", basis: ["feature.posts"] },
  ],
};
/** A full answer in the design stage. */
const DESIGN: Reply = {
  uiDesign: ["A page with all notes."],
  architecture: ["Browser, server and database."],
  threatModel: [{ threat: "Someone guesses a password", likelihood: "medium", impact: "high", mitigation: "Limit login attempts." }],
  mermaid: ["flowchart TD\n  A[Browser] --> B[Server]"],
  databaseSchema: ["notes(id uuid primary key, title text)"],
  erdDiagram: "erDiagram\n  NOTES {\n    uuid id\n  }",
  recommendations: ["Limit login attempts", "Log every login", "Encrypt the backups"].map((title) => ({ category: "architecture", severity: "low", title, content: title, nistTask: "PW.1.1" })),
};
const NOTHING: Reply = { idea: {}, roles: [], recommendedStack: null, extraRequirements: [], dataClassification: [], recommendations: [] };

const briefButton = (page: Page) => page.locator("#use-brief");
const findings = (page: Page) => page.getByRole("region", { name: s.stageSteps.recommendations });
const approval = (page: Page) => page.getByRole("region", { name: s.reviewDialogTitle });
const approvalDialog = (page: Page) => page.getByRole("dialog", { name: s.reviewDialogTitle });
const editDialog = (page: Page) => page.getByRole("dialog", { name: s.editBriefTitle });
const checkButton = (page: Page) => page.locator("#stage-one-check");
const framework = (page: Page) => editDialog(page).getByLabel(w.needs.stack.fields.framework.label);

async function fillFromBrief(page: Page) {
  await briefButton(page).click();
  await expect(page.getByText(b.usedNotice)).toBeVisible();
}

async function check(page: Page) {
  await checkButton(page).click();
  // The first check of a run waits until Next has compiled its route.
  await expect(findings(page).getByText(/^Checked .*\d/)).toBeVisible({ timeout: 60_000 });
}

async function saveEdit(page: Page) {
  await editDialog(page).getByRole("button", { name: s.saveEdit, exact: true }).click();
  await expect(editDialog(page)).toHaveCount(0);
}

async function approve(page: Page, shown?: string) {
  await approval(page).getByRole("button", { name: s.markReviewed }).click();
  if (shown) {
    await approvalDialog(page).locator("[data-part=stack] > summary").click();
    await expect(approvalDialog(page).locator("[data-part=stack]")).toContainText(shown);
  }
  await approvalDialog(page).getByRole("button", { name: s.markReviewed }).click();
  await expect(approvalDialog(page)).toHaveCount(0);
  await expect(approval(page)).toContainText(f.approved);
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

async function complete(page: Page, id: string) {
  await approval(page).getByRole("button", { name: s.completeStage }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: s.completeStage }).click();
  await page.waitForURL(new RegExp(`/en/studio/${id}/design$`));
  await expect(page.getByRole("heading", { level: 1, name: `${NAME} - ${dict.stages.design.name}` })).toBeAttached();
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
  await page.getByRole("region", { name: t.reviewDialogTitle }).getByRole("button", { name: t.markReviewed }).click();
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
  const versions = page.locator("summary").filter({ hasText: s.snapshots });
  await open(page, `/en/studio/${project.id}/development`, versions);
  await versions.click();
  const restore = page.getByRole("button", { name: s.restore, exact: true });
  await expect(restore).toHaveCount(12);
  await expectFocusInView(page, versions, restore.last());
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
