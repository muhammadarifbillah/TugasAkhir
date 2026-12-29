import type { Page } from "@playwright/test";
import { fmt } from "../../src/lib/format";
import { SIZES, api, approval, approve, briefButton, createProject, dict, editButton, expect, expectFits, fillFromBrief, hydrated, indonesian, open, openStageOne, payloadFor, refreshedBy, test, BLOG } from "./helpers";
import { NOTHING, PLAN } from "./stage-answers";

const { studio: s, workspace: ws } = dict;
const c = s.stageOneChat;
const TALK = "The site is for a small team.";

const chat = (page: Page) => page.locator("#center-panel-chat");
const input = (page: Page) => page.locator("#chat-input");
const sendButton = (page: Page, d = dict) => page.locator("#studio-center").getByRole("button", { name: d.studio.send, exact: true });
const notices = (page: Page) => chat(page).getByRole("group", { name: ws.chatNoticesLabel });
const findings = (page: Page, d = dict) => page.getByRole("region", { name: d.studio.stageSteps.recommendations });
const box = (page: Page, name: string) => findings(page).getByRole("checkbox", { name });
const openChat = (page: Page) => page.locator("#center-tab-chat").click();
const modes = (page: Page) => page.locator("#studio-center").getByText(new RegExp(`^(${ws.modePlan}|${ws.modeBuild})$`));

async function send(page: Page, text: string) {
  await input(page).fill(text);
  await refreshedBy(page, () => sendButton(page).click());
}

/** Prose with the suggestions after it, as the prompt asks for. */
const suggests = (extraRequirements: string[], recommendations: object[] = []) => `I would add this.\n\n\`\`\`json\n${JSON.stringify({ extraRequirements, recommendations })}\n\`\`\``;
const IDEA = { category: "architecture", severity: "low", title: "Offline reading", content: "Keep the last notes on the device." };

/** Every message that is sent to the chat, by its address. */
function sentTo(page: Page): string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/chat")) paths.push(new URL(request.url()).pathname);
  });
  return paths;
}

test("before the brief is used the chat says why it waits, and keeps a message that came back", async ({ page, context, model }) => {
  const id = await createProject(context);
  await openStageOne(page, id);
  // One that was sent and never answered.
  await page.evaluate(([key, value]) => sessionStorage.setItem(key, value), [`fuse.unsentPrompt.${id}.analysis`, JSON.stringify({ prompt: "Who is it for?", asked: 0 })]);
  await page.reload();
  await hydrated(page, editButton(page));
  await openChat(page);
  const sent = sentTo(page);

  await expect(input(page)).toHaveValue("Who is it for?");
  await expect(input(page)).toHaveAttribute("aria-disabled", "true");
  await expect(input(page)).toHaveAccessibleDescription(c.useBriefFirst);
  await expect(sendButton(page)).toBeDisabled();
  await expect(modes(page)).toHaveCount(0);
  await input(page).press("Control+Enter");
  await input(page).pressSequentially("x");
  await expect(input(page)).toHaveValue("Who is it for?");
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expectFits(page, "#studio-center");
  }

  await page.locator("#studio-center").getByRole("button", { name: s.briefSheet.open }).click();
  await expect(briefButton(page)).toBeFocused();
  expect(sent).toEqual([]);
  await fillFromBrief(page);
  await openChat(page);
  await expect(input(page)).toHaveValue("Who is it for?");
  await expect(input(page)).not.toHaveAttribute("aria-disabled");
  model.answer(TALK);
  await refreshedBy(page, () => sendButton(page).click());
  await expect(chat(page).getByText(TALK)).toBeVisible();
});

test("a question is answered in prose with one call and no notice", async ({ page, context, model }) => {
  const id = await createProject(context);
  await openStageOne(page, id);
  await fillFromBrief(page);
  // The closed bar offers the same.
  await expect(modes(page)).toHaveCount(0);
  await page.locator("#studio-center").getByRole("button", { name: c.placeholder }).click();
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveAttribute("placeholder", c.placeholder);
  await openChat(page);
  await expect(modes(page)).toHaveCount(0);

  const sent = sentTo(page);
  // An example only fills the composer; another one takes its place, and what was typed stays.
  const example = (n: number) => chat(page).getByRole("button", { name: c.examples[n], exact: true });
  await expect(chat(page)).toContainText(c.empty);
  await example(0).click();
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue(c.examples[0]);
  await example(1).click();
  await expect(input(page)).toHaveValue(c.examples[1]);
  await input(page).fill("My own words.");
  await example(2).click();
  await expect(input(page)).toHaveValue(`My own words.\n\n${c.examples[2]}`);
  expect(sent).toEqual([]);

  model.answer(TALK);
  await send(page, "Who is it for?");
  await expect(chat(page).getByText(TALK, { exact: true })).toBeVisible();
  await expect(notices(page)).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: /\S/ })).toHaveCount(0);
  await expect(chat(page).getByRole("button", { name: s.findings.showFindings })).toHaveCount(0);
  expect(model.chats).toHaveLength(1);
  expect(model.chats[0][0].content).toContain("most messages need no JSON");

  // A plan is no answer here: it is asked for once more, told, and tried again in the same chat.
  model.answer(PLAN);
  await send(page, "Plan it.");
  await expect(notices(page)).toContainText(s.structuredFailed);
  await page.keyboard.press("Control+Shift+Enter");
  model.answer("There is no plan in Stage 1.");
  await refreshedBy(page, () => notices(page).getByRole("button", { name: dict.errors.tryAgain }).click());
  await expect(chat(page).getByText("There is no plan in Stage 1.")).toBeVisible();
  await expect(chat(page).getByText("Plan it.", { exact: true })).toHaveCount(1);
  await expect(notices(page)).toHaveCount(0);

  // The answer to a question goes the same way.
  model.answer(`Which one?\n${JSON.stringify({ choices: { question: "Which login?", options: [{ label: "Email", recommended: true }, { label: "Google" }] } })}`);
  await send(page, "Which login fits?");
  model.answer(TALK);
  await refreshedBy(page, () => chat(page).getByRole("button", { name: `${s.choicePick}: Email` }).click());
  await expect(chat(page).getByText("Email", { exact: true })).toBeVisible();
  expect(sent).toEqual(Array(5).fill("/api/chat"));
  await expect(chat(page).locator(".card-elevated-tinted")).toHaveCount(0);
});

test("suggestions of the chat are counted once and wait in the findings, also in an approved stage", async ({ page, context, model }) => {
  const texts = Array.from({ length: 9 }, (_, i) => `Extra rule number ${i + 1}.`);
  await openStageOne(page, await createProject(context));
  await fillFromBrief(page);
  model.answer(NOTHING);
  await page.locator("#stage-one-check").click();
  await expect(findings(page).getByText(/^Checked .*\d/)).toBeVisible({ timeout: 60_000 });
  await approve(page);
  await openChat(page);
  // The check is no part of the conversation.
  await expect(chat(page)).not.toContainText("Check the Stage 1");
  model.answer(suggests([texts[0]], [IDEA]));
  await send(page, "What is missing?");
  expect(model.chats.at(-1)!.map(({ role }) => role)).toEqual(["system", "user"]);
  const added = chat(page).getByText(fmt(c.added, { n: 2 }));
  await expect(added).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: fmt(c.added, { n: 2 }) })).toHaveCount(1);
  await expect(chat(page)).toContainText(s.findings.changesApproved);
  await expect(chat(page)).not.toContainText("extraRequirements");
  expect(model.chats.at(-1)![0].content).toContain("Stage 1 is approved.");
  await expect(notices(page)).toHaveCount(0);
  await chat(page).getByRole("button", { name: s.findings.showFindings }).click();
  await expect(box(page, texts[0])).toBeFocused();
  await expect(box(page, texts[0])).toBeInViewport({ ratio: 1 });
  await expect(box(page, IDEA.title)).toBeVisible();
  // The approval stands until the user applies one.
  await expect(approval(page)).toContainText(s.findings.approved);

  // The same again is nothing new.
  await openChat(page);
  await send(page, "Anything else?");
  await expect(chat(page).getByText("I would add this.")).toHaveCount(2);
  await expect(chat(page).getByRole("button", { name: s.findings.showFindings })).toHaveCount(1);

  // On a phone, after a reload, and for one that the list has folded away.
  model.answer(suggests(texts));
  await send(page, "All of them, please.");
  await expect(chat(page).getByText(fmt(c.added, { n: 8 }))).toBeVisible();
  await page.setViewportSize(SIZES[2]);
  await expectFits(page, "#center-panel-chat");
  model.answer(suggests(["A rule for the end of the list."]));
  await send(page, "One more.");
  await page.reload();
  await hydrated(page, page.locator("#center-tab-chat"));
  await openChat(page);
  await expect(chat(page).getByText(c.addedOne)).toBeVisible();
  await chat(page).getByRole("button", { name: s.findings.showFindings }).last().click();
  await expect(box(page, "A rule for the end of the list.")).toBeFocused();
  await expect(box(page, "A rule for the end of the list.")).toBeInViewport({ ratio: 1 });

  await box(page, "A rule for the end of the list.").check();
  await findings(page).getByRole("button", { name: fmt(s.findings.applyCount, { n: 1 }) }).click();
  // The first one of a run waits until Next has compiled its route.
  await expect(findings(page).getByText(fmt(s.findings.applied, { n: 1 }))).toBeVisible({ timeout: 60_000 });
  await expect(approval(page)).not.toContainText(s.findings.approved);
});

test("without an AI model the chat leads to the settings", async ({ page, context, user }) => {
  expect(user.email).toBeTruthy();
  await openStageOne(page, await createProject(context));
  await fillFromBrief(page);
  await openChat(page);
  await expect(input(page)).toHaveAccessibleDescription(`${s.noModel} ${s.briefSheet.aiOptional}`);
  await expect(page.locator("#studio-center").getByRole("link", { name: s.addApiKey })).toHaveAttribute("href", "/en/settings");
  await expect(sendButton(page)).toBeDisabled();
  await expect(chat(page)).toContainText(c.empty);
  await expect(chat(page).getByRole("button")).toHaveCount(0);
});

test("the Indonesian texts of the chat fit on the smallest phone", async ({ page, context, model }) => {
  const t = indonesian.studio;
  const { project } = await api<{ project: { id: string; projectStages: { id: string; stageId: number }[] } }>(context, "POST", "/api/projects", payloadFor(BLOG));
  await page.setViewportSize(SIZES[2]);
  await open(page, `/id/studio/${project.id}/analysis`, page.getByRole("button", { name: t.editBrief, exact: true }));
  await openChat(page);
  await expect(page.getByText(t.stageOneChat.useBriefFirst)).toBeVisible();
  await expectFits(page, "#studio-center");
  await page.getByRole("button", { name: t.briefSheet.open }).last().click();
  await briefButton(page).click();
  await expect(page.getByText(t.briefSheet.usedNotice)).toBeVisible();
  await openChat(page);
  await expect(page.getByRole("button", { name: t.stageOneChat.examples[0] })).toBeVisible();
  await expectFits(page, "#studio-center");
  model.answer(suggests(["Catat setiap ekspor data."], [IDEA]));
  await input(page).fill("Apa yang kurang?");
  await refreshedBy(page, () => sendButton(page, indonesian).click());
  await expect(chat(page).getByText("2 usulan masuk ke Temuan")).toBeVisible();
  await expectFits(page, "#studio-center");
  await chat(page).getByRole("button", { name: t.findings.showFindings }).click();
  await expect(findings(page, indonesian).getByRole("checkbox", { name: /ekspor data/ })).toBeFocused();
});
