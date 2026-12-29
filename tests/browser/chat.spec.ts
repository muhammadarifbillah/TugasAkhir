import type { BrowserContext, Page } from "@playwright/test";
import JSZip from "jszip";
import { BLOG, SIZES, api, approve, complete, dict, expect, expectFits, fillFromBrief, hydrated, open, openStageOne, payloadFor, refreshedBy, test } from "./helpers";
import { BARE_BUILD, DESIGN, LOOSE_BUILD, LOOSE_PLAN, PLAN, QUESTION, SCOPE } from "./stage-answers";

const { studio: s, workspace: ws } = dict;
const TALK = "I would rather talk about the weather.";

const chat = (page: Page) => page.locator("#center-panel-chat");
const input = (page: Page) => page.locator("#chat-input");
const card = (page: Page) => chat(page).locator(".card-elevated-tinted").filter({ hasText: ws.planTitle });
const build = (page: Page) => card(page).getByRole("button", { name: ws.approveBuild });
const notice = (page: Page, text: string) => chat(page).getByRole("group", { name: ws.chatNoticesLabel }).locator("> div").filter({ hasText: text });
const tryAgain = (page: Page) => chat(page).getByRole("group", { name: ws.chatNoticesLabel }).getByRole("button", { name: dict.errors.tryAgain });
const said = (page: Page, text: string) => chat(page).getByText(text, { exact: true });

/** The chat of Stage 2 in a new project. */
async function openChat(page: Page, context: BrowserContext) {
  const { project } = await api<{ project: { id: string; projectStages: { id: string; stageId: number }[] } }>(context, "POST", "/api/projects", payloadFor(BLOG));
  const { id, projectStages } = project;
  await openStageOne(page, id);
  await fillFromBrief(page);
  await approve(page);
  await complete(page, id);
  await page.locator("#center-tab-chat").click();
  return { id, design: projectStages.sort((a, b) => a.stageId - b.stageId)[1].id };
}

async function reload(page: Page) {
  await page.reload();
  await hydrated(page, page.locator("#center-tab-chat"));
  await page.locator("#center-tab-chat").click();
}

async function send(page: Page, text: string) {
  await input(page).fill(text);
  await page.getByRole("button", { name: s.send, exact: true }).click();
}

test("a plan that differs a little from the format can be built, also after a build that failed", async ({ page, context, model }) => {
  const { id } = await openChat(page, context);
  model.answer(LOOSE_PLAN);
  await send(page, "Write down the scope.");
  await expect(card(page).getByRole("listitem")).toHaveCount(2);
  await expect(card(page)).toContainText("scope.json");
  await expect(chat(page)).not.toContainText('"actions"');
  await reload(page);
  await expect(card(page).getByRole("listitem")).toHaveCount(2);

  // The build fails: the plan stays, and so does the way to build it.
  model.answer(TALK);
  // A reload in the middle of the refresh would be reported as an error.
  await refreshedBy(page, () => build(page).click());
  await expect(notice(page, s.structuredFailed)).toBeVisible();
  await expect(build(page)).toBeEnabled();
  await expect(page.getByRole("radio", { name: ws.modeBuild })).toBeChecked();

  // Trying again runs the same plan, and a plan for an answer is no build either.
  const line = ws.buildPromptShown.replace("{summary}", "Write down the scope.");
  await expect(said(page, line)).toHaveCount(1);
  model.answer(PLAN);
  const again = page.waitForRequest("**/api/chat/build");
  await refreshedBy(page, () => tryAgain(page).click());
  expect((await again).postDataJSON()).toMatchObject({ retry: true, approvedPlan: { summary: "Write down the scope." } });
  await expect(notice(page, s.structuredFailed)).toBeVisible();
  await expect(card(page).getByRole("listitem")).toHaveCount(2);
  await expect(said(page, TALK)).toHaveCount(0);
  await reload(page);
  await expect(said(page, line)).toHaveCount(1);
  await expect(card(page).getByRole("listitem")).toHaveCount(2);
  await expect(build(page)).toBeEnabled();

  model.answer(LOOSE_BUILD);
  await refreshedBy(page, () => build(page).click());
  await expect(chat(page).getByText(ws.buildDone)).toBeVisible();
  await expect(chat(page).getByRole("button", { name: /scope\.json/ })).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByRole("radio", { name: ws.modePlan })).toBeChecked();
  await reload(page);
  await expect(said(page, "Write down the scope.")).toBeVisible();
  await expect(card(page)).toHaveCount(0);

  const zip = await JSZip.loadAsync(await (await context.request.get(`/api/export/artifacts?projectId=${id}`)).body());
  expect(await zip.file("scope.json")!.async("string")).toBe(JSON.stringify(SCOPE, null, 2));
});

test("a question in plan mode is answered with a button, and the answer goes on in plan mode", async ({ page, context, model }) => {
  await openChat(page, context);
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/chat")) asked.push(new URL(request.url()).pathname);
  });
  model.answer(QUESTION);
  await send(page, "Plan the site.");
  const pick = chat(page).getByRole("button", { name: `${s.choicePick}: Email` });
  await expect(pick).toBeVisible();
  await expect(chat(page).getByText("How do visitors sign in?")).toBeVisible();
  await expect(chat(page)).not.toContainText('"choices"');
  await expect(chat(page).getByRole("group", { name: ws.chatNoticesLabel })).toHaveCount(0);
  await expect(card(page)).toHaveCount(0);
  expect(model.chats).toHaveLength(1);

  await reload(page);
  await page.setViewportSize(SIZES[2]);
  await expectFits(page, "#center-panel-chat");
  // An answer with a detail of one's own.
  await chat(page).getByRole("button", { name: `${s.choiceCustomize}: Google` }).click();
  await chat(page).getByLabel(s.choiceCustomPlaceholder).fill("only for staff");
  await chat(page).getByLabel(s.choiceCustomPlaceholder).press("Enter");
  await expect(said(page, "Google - only for staff")).toBeVisible();
  await expect(pick).toBeVisible();

  model.answer(PLAN);
  await pick.click();
  await expect(card(page)).toBeVisible();
  await expect(pick).toHaveCount(0);
  expect(asked).toEqual(Array(3).fill("/api/chat/plan"));
  // The model is told what it asked.
  expect(model.chats.at(-1)!.map(({ role }) => role)).toEqual(["system", "user", "assistant", "user", "assistant", "user"]);
  expect(model.chats.at(-1)!.at(-2)!.content).toContain("How do visitors sign in?");
  expect(model.chats.at(-1)!.at(-1)!.content).toContain("Use email and password.");
});

test("an answer without a plan is told once, and trying again asks the same question once", async ({ page, context, model, problems }) => {
  await openChat(page, context);
  model.answer(PLAN);
  await send(page, "Plan the site.");
  await expect(card(page)).toBeVisible();

  // The old plan is not the newest answer any more. Conversation costs no second call.
  model.answer(TALK);
  await send(page, "What would you do first?");
  await expect(notice(page, s.noPlanReply)).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: s.noPlanReply })).toHaveCount(1);
  await expect(card(page)).toHaveCount(0);
  expect(model.chats).toHaveLength(2);

  // Nobody answers: the message, the answer and the way to try again are all still there.
  await page.route("**/api/chat/plan", (route) => route.abort());
  await tryAgain(page).click();
  await expect(notice(page, s.networkError)).toBeVisible();
  await expect(tryAgain(page)).toBeEnabled();
  await expect(said(page, TALK)).toBeVisible();
  await expect(input(page)).toHaveValue("");
  await page.unroute("**/api/chat/plan");
  problems.splice(0, problems.length, ...problems.filter((problem) => !/\/api\/chat\/plan\)$/.test(problem)));

  await input(page).fill("Still typing.");
  const release = model.hold();
  model.answer(PLAN);
  await tryAgain(page).click();
  await expect(chat(page).getByText(s.thinking)).toBeVisible();
  await expect(tryAgain(page)).toBeDisabled();
  release();
  await expect(card(page)).toBeVisible();
  await expect(notice(page, s.noPlanReply)).toHaveCount(0);
  await expect(input(page)).toHaveValue("Still typing.");
  expect(model.chats).toHaveLength(3);
  expect(model.chats[2]).toEqual(model.chats[1]);

  for (const again of [false, true]) {
    if (again) await reload(page);
    await expect(said(page, "What would you do first?")).toHaveCount(1);
    await expect(said(page, TALK)).toHaveCount(0);
    await expect(card(page)).toBeVisible();
  }

  // An explanation is shown whole, with its example, and a plan without actions as what it says.
  model.answer('One note has a route, `/api/notes/{id}`:\n\n```json\n{ "id": 1, "title": "Milk" }\n```\n\nThat is all.');
  await send(page, "What does the API send?");
  await expect(chat(page)).toContainText('"title": "Milk"');
  await expect(said(page, "That is all.")).toBeVisible();
  model.answer({ type: "plan", summary: "There is nothing to change.", actions: [] });
  await send(page, "Plan the rest.");
  await expect(said(page, "There is nothing to change.")).toBeVisible();
  expect(model.chats).toHaveLength(5);
});

test("a message cancelled while the AI tries once more is not in the chat twice", async ({ page, context, model }) => {
  await openChat(page, context);
  model.answer("{");
  const release = model.hold(1);
  await send(page, "Plan the site.");
  await expect.poll(() => model.chats.length).toBe(2);
  await page.getByRole("button", { name: ws.cancelTurnLabel }).click();
  await expect(input(page)).toHaveValue("Plan the site.");
  // The server has heard of it as well, and stopped its own request.
  await expect.poll(() => model.brokenOff()).toBe(1);
  release();

  model.answer(PLAN);
  await page.getByRole("button", { name: s.send, exact: true }).click();
  await expect(card(page)).toBeVisible();
  expect(model.chats.at(-1)!.map(({ role }) => role)).toEqual(["system", "user"]);
  await reload(page);
  await expect(card(page)).toBeVisible();
  await expect(said(page, "Plan the site.")).toHaveCount(1);
});

test("a build cancelled while the AI is asked for recommendations is finished, not lost", async ({ page, context, model }) => {
  await openChat(page, context);
  model.answer(LOOSE_PLAN);
  await send(page, "Write down the scope.");
  await expect(card(page)).toBeVisible();

  model.answer(BARE_BUILD);
  const release = model.hold(1);
  await build(page).click();
  await expect.poll(() => model.chats.length).toBe(3);
  await refreshedBy(page, () => page.getByRole("button", { name: ws.cancelTurnLabel }).click());
  await expect.poll(() => model.brokenOff()).toBe(1);
  release();

  const line = ws.buildPromptShown.replace("{summary}", "Write down the scope.");
  for (const again of [false, true]) {
    if (again) await reload(page);
    await expect(said(page, line)).toHaveCount(1);
    await expect(card(page)).toHaveCount(0);
    await expect(input(page)).toHaveValue("");
    await expect(page.getByRole("radio", { name: ws.modePlan })).toBeChecked();
    await expect(chat(page)).not.toContainText("codeArtifacts");
  }
});

test("a message is not lost by a reload or a lost connection before the answer", async ({ page, context, model, problems }) => {
  await openChat(page, context);
  model.answer(PLAN);
  const release = model.hold();
  await send(page, "Plan the site.");
  await expect(chat(page).getByText(s.thinking)).toBeVisible();
  await reload(page);
  release();
  await expect(input(page)).toHaveValue("Plan the site.");
  await expect(said(page, "Plan the site.")).toHaveCount(0);

  // The connection breaks while the next message is typed.
  let lose = () => {};
  const lost = new Promise<void>((resolve) => (lose = resolve));
  await page.route("**/api/chat/plan", async (route) => {
    await lost;
    await route.abort();
  });
  await page.getByRole("button", { name: s.send, exact: true }).click();
  await expect(input(page)).toHaveValue("");
  await input(page).fill("Use blue.");
  lose();
  await expect(input(page)).toHaveValue("Plan the site.\n\nUse blue.");
  await page.unroute("**/api/chat/plan");
  problems.splice(0, problems.length, ...problems.filter((problem) => !/\/api\/chat\/plan\)$/.test(problem)));

  await page.getByRole("button", { name: s.send, exact: true }).click();
  await expect(card(page)).toBeVisible();
  await reload(page);
  await expect(card(page)).toBeVisible();
  await expect(input(page)).toHaveValue("");
});

test("an empty answer and an unfinished build say what they are", async ({ page, context, model }) => {
  const { id, design } = await openChat(page, context);
  model.answer(DESIGN);
  await api(context, "POST", "/api/chat", { projectId: id, projectStageId: design, prompt: "Design the site." });
  await api(context, "POST", "/api/stages/complete", { projectStageId: design });
  // Only Development makes files.
  await open(page, `/en/studio/${id}/development`, page.locator("#center-tab-chat"));
  await page.locator("#center-tab-chat").click();
  model.answer("");
  await send(page, "Plan the site.");
  await expect(said(page, ws.emptyReplyNote)).toBeVisible();
  await expect(notice(page, s.noPlanReply)).toBeVisible();
  model.answer(PLAN);
  await tryAgain(page).click();
  await expect(card(page)).toBeVisible();
  await expect(said(page, ws.emptyReplyNote)).toHaveCount(0);

  model.answer(LOOSE_BUILD);
  await refreshedBy(page, () => build(page).click());
  await expect(chat(page).getByText(/^Built, but 8 files from the plan are still missing: .*0\.tsx, .*4\.tsx, \+3$/)).toBeVisible();
  await page.setViewportSize(SIZES[2]);
  await expectFits(page, "#center-panel-chat");
});

test("Start Stage asks for the result of the stage, not for a plan", async ({ page, context, model }) => {
  await openChat(page, context);
  await page.locator("#center-tab-workspace").click();
  // A result that holds next to nothing is stored as well, and its JSON is not for the chat.
  model.answer({ summary: "I renamed the page." });
  await refreshedBy(page, () => page.getByRole("button", { name: s.startStage, exact: true }).click());
  await expect(chat(page)).toContainText(/results above are saved|sudah tersimpan/);
  await expect(chat(page)).not.toContainText('"summary"');
  await page.locator("#center-tab-workspace").click();
  model.answer("{");
  await refreshedBy(page, () => page.getByRole("button", { name: s.startStage, exact: true }).click());
  await expect(notice(page, s.structuredFailed)).toBeVisible();
  model.answer(DESIGN);
  await refreshedBy(page, () => tryAgain(page).click());
  await expect(notice(page, s.structuredFailed)).toHaveCount(0);
  await expect(chat(page).getByText(/^Produce the STRIDE threat model/)).toHaveCount(2);
  expect(model.chats.at(-1)![0].content).toContain("stage_result");
  expect(model.chats.at(-1)![0].content).not.toContain("PLAN MODE");
  await page.locator("#center-tab-workspace").click();
  await expect(page.locator("#center-panel-workspace")).toContainText("Someone guesses a password");
});
