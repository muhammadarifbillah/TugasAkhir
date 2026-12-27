/** Drives the Edit brief dialog, and the card that opens it, through their real handlers. */
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentStub, finishTransitions, focused, mountOn, node, textOf } from "@/components/new-project/test-host";
import en from "@/dictionaries/en.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { analysisCoverage } from "@/lib/analysis-coverage";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { resolveWizard, type WizardOverrides } from "@/lib/wizard-model";
import { STACK_FIELD } from "./brief-sheet";
import { StageOneBrief } from "./stage-one-brief";
import type { EditBriefProject } from "@/lib/brief-edit";
import { StageOneEditBrief } from "./stage-one-edit-brief";

vi.mock("react", async (original) => (await import("@/components/new-project/test-host")).hostHooks(await original<typeof import("react")>()));
vi.mock("react-dom", () => ({ createPortal: (child: ReactNode) => child, flushSync: (run: () => void) => run() }));
vi.mock("next/link", () => ({ default: () => null }));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => children;
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? children : null),
    DialogContent: (props: object) => createElement("section", props),
    DialogHeader: pass,
    DialogFooter: pass,
    DialogTitle: pass,
    DialogDescription: pass,
  };
});

const dict = en as unknown as Dictionary;
const help = helpEn as WizardHelp;
const { studio: s, wizard: w } = dict;
const HTTPS = "baseline.httpsHeaders";

const chosen: WizardOverrides = {
  template: "e-commerce",
  features: ["cart", "checkout", "promoCodes"],
  targets: ["web", "mobile"],
  theme: { themeId: "smooth", paletteId: "smooth-peach" },
  design: { colorMode: "light", navigation: "bottomNav" },
  ux: { primaryGoal: "buy", devicePriority: "mobileFirst" },
  needs: { roles: ["guest", "customer"], stack: { mode: "ai" }, laterFeatures: ["promoCodes"] },
  security: { level: "strict", auth: ["emailPassword"], controls: { [HTTPS]: "waived" } },
  name: "Sari",
};
const payload = resolveWizard(chosen, dict).payload!;
const full: EditBriefProject = { ...payload, features: payload.features! };
const bare: EditBriefProject = {
  template: "e-commerce", features: [], theme: null, targets: ["web"], needs: null, designPrefs: null, uxPrefs: null, security: null, idea: null,
  name: "Old", description: "", scopeRequirements: "", uiPreferences: "", outputLanguage: "en",
};

const fetchMock = vi.fn();
const bodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)) as Record<string, unknown>);
const events = { saved: vi.fn(), open: vi.fn(), refresh: vi.fn(), busy: vi.fn(), step: vi.fn() };

function edit(brief: EditBriefProject) {
  const dialog = mountOn(() =>
    createElement(StageOneEditBrief, { open: true, onOpenChange: events.open, lang: "en", dict, help, projectId: "p", brief, onSaved: events.saved, onError: () => {} }),
  );
  const tab = (id: string) => dialog.byId(`edit-brief-tab-${id}`);
  const save = () => dialog.one("Save", (p) => p.onClick !== undefined && p["aria-describedby"] === "edit-brief-missing");
  return {
    ...dialog,
    tab,
    save,
    current: () => dialog.one("current tab", (p) => p.role === "tab" && p["aria-selected"] === true).id,
    click: async () => {
      dialog.act(save(), "onClick");
      await new Promise((done) => setTimeout(done));
      dialog.settle();
    },
    notice: (id: "missing" | "follows") => textOf(dialog.byId(`edit-brief-${id}`).children),
    panel: (id: string) => textOf(dialog.byId(`edit-brief-${id}`).children),
  };
}

beforeEach(() => {
  focused.length = 0;
  for (const event of Object.values(events)) event.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("document", documentStub());
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => run());
});
afterEach(() => vi.unstubAllGlobals());

describe("the tabs", () => {
  it("are one stop for the keyboard, tied to their panels, and follow the arrow keys", () => {
    const dialog = edit(full);
    const ids = ["details", "design", "ux", "needs", "security"];
    for (const id of ids) {
      expect(dialog.tab(id)["aria-controls"]).toBe(`edit-brief-${id}`);
      expect(dialog.byId(`edit-brief-${id}`)).toMatchObject({ role: "tabpanel", "aria-labelledby": `edit-brief-tab-${id}`, hidden: id !== "details" });
    }
    expect(ids.map((id) => dialog.tab(id).tabIndex)).toEqual([0, -1, -1, -1, -1]);
    const list = dialog.one("tablist", (p) => p.role === "tablist");
    const currentTarget = { querySelectorAll: () => ids.map((id) => node(id)) };
    dialog.act(list, "onKeyDown", { key: "ArrowLeft", currentTarget });
    expect([dialog.current(), focused.at(-1)]).toEqual(["edit-brief-tab-security", "security"]);
    dialog.act(dialog.one("tablist", (p) => p.role === "tablist"), "onKeyDown", { key: "Home", currentTarget });
    expect([dialog.current(), focused.at(-1)]).toEqual(["edit-brief-tab-details", "details"]);
  });

  it("stay in view: they are not part of what scrolls", () => {
    const dialog = edit(full);
    const scrolling = dialog.all((p) => String(p.className).includes("overflow-y-auto"));
    expect(scrolling.map((p) => p.role)).toEqual(Array(5).fill("tabpanel"));
  });
});

describe("a section that cannot be read", () => {
  const broken: EditBriefProject = { ...full, security: { level: "none" } };
  const names = w.stepSecurity;

  it("can be replaced by the suggestions as they are", async () => {
    const dialog = edit(broken);
    expect(dialog.panel("security")).toBeDefined();
    dialog.press(`${s.editBriefEmptyUse}: ${names}`);
    expect(dialog.text()).toContain(s.editBriefReplaces);
    await dialog.click();
    expect(bodies()).toHaveLength(1);
    expect(Object.keys(bodies()[0])).toEqual(["security"]);
    expect(bodies()[0].security).toMatchObject({ level: expect.any(String), controls: expect.any(Array) });
    expect(events.saved).toHaveBeenCalledTimes(1);
  });

  it("is not passed over in silence when nothing was changed", async () => {
    const dialog = edit(broken);
    const said = fmt(s.editBriefStillUnreadable, { names });
    const alerts = () => dialog.all((p) => p.role === "alert").map((p) => textOf(p.children));
    await dialog.click();
    expect([bodies(), events.open.mock.calls, alerts()]).toEqual([[], [], [said]]);
    expect([dialog.current(), focused.at(-1)]).toEqual(["edit-brief-tab-security", "#edit-brief-security"]);
    dialog.press(`${s.editBriefEmptyUse}: ${names}`);
    expect(alerts()).toEqual([]);
    await dialog.click();
    expect(bodies()).toHaveLength(1);
  });
});

describe("saving", () => {
  const cases: [string, (dialog: ReturnType<typeof edit>) => void, string, string, string][] = [
    ["a name", (d) => d.type("editBriefName", "  "), dict.dashboard.name, "details", "#editBriefName"],
    ["a platform", (d) => ["targets-web", "targets-mobile"].forEach((id) => d.tick(id, false)), w.targets.label, "details", '[data-field="targets"]'],
    ["a content language", (d) => d.tick("ux-contentLanguages-en", false), w.ux.contentLanguages.label, "ux", '[data-field="ux.contentLanguages"]'],
    ["a role", (d) => ["needs-roles-guest", "needs-roles-customer"].forEach((id) => d.tick(id, false)), w.needs.roles.label, "needs", '[data-field="needs.roles"]'],
    ["a login", (d) => d.tick("security-auth-emailPassword", false), w.security.auth.label, "security", '[data-field="security.auth"]'],
  ];
  it.each(cases)("needs %s: says so and leads there", async (_, empty, label, tab, field) => {
    const dialog = edit(full);
    expect([dialog.save()["aria-disabled"], dialog.notice("missing")]).toEqual([false, ""]);
    empty(dialog);
    expect(dialog.save()["aria-disabled"]).toBe(true);
    expect(dialog.save().disabled).toBeFalsy();
    expect(dialog.notice("missing")).toBe(`${s.editBriefMissing}:${label}`);
    if (tab !== "design") dialog.act(dialog.tab("design"), "onClick");
    await dialog.click();
    expect(bodies()).toEqual([]);
    expect([dialog.current(), focused.at(-1)]).toEqual([`edit-brief-tab-${tab}`, field]);
    dialog.act(dialog.tab("design"), "onClick");
    const name = dialog.all((p) => p.role === "tab" && p.id === `edit-brief-tab-${tab}`).map((p) => textOf(p.children))[0];
    dialog.press(`${fmt(w.details.missingLink, { step: name })}: ${label}`);
    expect([dialog.current(), focused.at(-1)]).toEqual([`edit-brief-tab-${tab}`, field]);
  });

  it("takes a role of the user's own instead of an offered one", async () => {
    const dialog = edit({ ...full, needs: { ...payload.needs, roles: [], customRoles: ["Cashier"] } });
    dialog.act(dialog.button(`${w.needs.roles.remove}: Cashier`), "onClick");
    expect(dialog.notice("missing")).toBe(`${s.editBriefMissing}:${w.needs.roles.label}`);
    dialog.tick("needs-roles-guest");
    expect(dialog.notice("missing")).toBe("");
  });

  it("closes without a request when nothing was changed", async () => {
    const dialog = edit(full);
    await dialog.click();
    expect(bodies()).toEqual([]);
    expect(events.open).toHaveBeenCalledWith(false);
    expect(events.saved).not.toHaveBeenCalled();
  });

  it("is not held up by a list that was already empty, which only shows what it lacks", async () => {
    const dialog = edit({ ...full, security: { ...payload.security, auth: [] } });
    expect([dialog.save()["aria-disabled"], dialog.notice("missing")]).toEqual([false, ""]);
    expect(dialog.text()).toContain(`${w.choice.missingTitle}: ${w.security.auth.label}`);
    dialog.type("editBriefName", "New");
    await dialog.click();
    expect(bodies()).toEqual([{ name: "New" }]);
  });

  it("is never held up by choices the project did not store, and writes none of them", async () => {
    const dialog = edit(bare);
    expect(dialog.save()["aria-disabled"]).toBe(false);
    dialog.type("editBriefName", "New");
    await dialog.click();
    expect(bodies()).toEqual([{ name: "New" }]);
    expect(events.saved).toHaveBeenCalledTimes(1);
    expect(events.open).toHaveBeenCalledWith(false);
  });

  it("happens once per press, and can be tried again after an error", async () => {
    const dialog = edit(full);
    dialog.type("editBriefName", "New");
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ code: "PROMPT_REJECTED" }), { status: 400 }));
    dialog.act(dialog.save(), "onClick");
    expect([dialog.save()["aria-disabled"], dialog.save()["aria-busy"]]).toEqual([true, true]);
    await dialog.click();
    expect(bodies()).toHaveLength(1);
    expect(dialog.one("error", (p) => p.role === "alert").children).toBe(s.promptRejected);
    expect(events.saved).not.toHaveBeenCalled();
    fetchMock.mockImplementation(async () => new Response("{}"));
    await dialog.click();
    expect(bodies()).toHaveLength(2);
    expect(events.saved).toHaveBeenCalledTimes(1);
  });
});

describe("Details", () => {
  it("keeps to the limits of the server", () => {
    const dialog = edit(full);
    const limits = { editBriefName: 120, editBriefDescription: 2000, editBriefRequirements: 4000, editBriefUi: 10000, "editBriefIdea-problem": 500, "editBriefIdea-mvp": 500 };
    for (const [id, max] of Object.entries(limits)) expect(dialog.byId(id).maxLength, id).toBe(max);
    const long = edit({ ...full, scopeRequirements: "x".repeat(4100) });
    const over = fmt(s.editBriefTooLong, { n: 90, max: 4000 });
    expect(long.text()).not.toContain(over);
    long.type("editBriefRequirements", "x".repeat(4090));
    expect(long.text()).toContain(over);
  });

  it("names the features, and the ones that are dropped leave the later phase", async () => {
    const dialog = edit(full);
    const names = w.features.ecommerce;
    expect(dialog.panel("details")).toContain([names.cart.name, names.checkout.name, names.promoCodes.name].join(", "));
    dialog.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    dialog.act(dialog.one("box", (p) => p.type === "checkbox" && p.value === "promoCodes" && String(p.id).startsWith("feature-")), "onChange", { target: { checked: false } });
    dialog.press(w.agree);
    expect(dialog.panel("details")).not.toContain(names.promoCodes.name);
    expect(dialog.notice("follows")).toContain(`${s.editBriefFollows}:${w.stepNeeds}`);
    await dialog.click();
    expect(bodies()[0]).toMatchObject({ features: ["cart", "checkout"], needs: { laterFeatures: [] } });
  });

  it("changes nothing when the feature list is agreed to as it was", async () => {
    const dialog = edit({ ...full, features: ["promoCodes", "cart", "checkout"] });
    dialog.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    dialog.press(w.agree);
    await dialog.click();
    expect(bodies()).toEqual([]);
  });

  it("does not pass Web off as stored when no platform is", async () => {
    const dialog = edit({ ...bare, targets: [] });
    expect(dialog.byId("targets-web").checked).toBe(false);
    expect(dialog.text()).toContain(s.editBriefNoPlatform);
    expect(dialog.text()).toContain(`${w.choice.missingTitle}: ${w.targets.label}`);
    expect(dialog.save()["aria-disabled"]).toBe(false);
    dialog.tick("targets-web");
    dialog.tick("targets-web", false);
    expect(dialog.text()).toContain(s.editBriefNoPlatform);
    expect(dialog.save()["aria-disabled"]).toBe(false);
    dialog.tick("targets-web");
    expect(dialog.text()).not.toContain(s.editBriefNoPlatform);
    await dialog.click();
    expect(bodies()).toEqual([{ targets: ["web"] }]);
  });

  it("shows before saving what another platform changes, with the way there", async () => {
    const dialog = edit(full);
    expect(dialog.notice("follows")).toBe("");
    dialog.tick("targets-mobile", false);
    expect(dialog.notice("follows")).toBe(`${s.editBriefFollows}:${w.stepDesign}${w.stepUx}`);
    dialog.press(fmt(w.details.missingLink, { step: w.stepUx }));
    expect([dialog.current(), focused.at(-1)]).toEqual(["edit-brief-tab-ux", "#edit-brief-ux"]);
    expect(dialog.panel("ux")).toBeDefined();
    expect(dialog.text()).toContain(w.adjustments.title);
    // The requirements were still automatic, so they follow at once.
    expect(String(dialog.byId("editBriefRequirements").value)).toContain("Platform: Web\n");
    await dialog.click();
    expect(bodies()[0]).toMatchObject({ targets: ["web"], designPrefs: { navigation: "hamburger" }, uxPrefs: { devicePriority: "desktopFirst" } });
    expect(bodies()[0]).not.toHaveProperty("scopeRequirements");
  });
});

describe("a stored choice that no longer fits", () => {
  const old: EditBriefProject = { ...full, targets: ["web"], designPrefs: { ...payload.designPrefs, navigation: "topbar" } };

  it("is shown as stored, and changed only by asking for the suggestion", async () => {
    const dialog = edit(old);
    expect(dialog.byId("ux-devicePriority-mobileFirst").checked).toBe(true);
    expect(dialog.text()).toContain(s.editBriefStale);
    expect(dialog.notice("follows")).toBe("");
    dialog.press(`${w.warnings.apply}: ${w.ux.devicePriority.label}`);
    expect(dialog.byId("ux-devicePriority-desktopFirst").checked).toBe(true);
    expect(dialog.text()).not.toContain(s.editBriefStale);
    await dialog.click();
    expect(bodies()).toEqual([{ uxPrefs: { ...payload.uxPrefs, devicePriority: "desktopFirst" } }]);
  });

  it("leaves a control whose reason is gone to the same button", async () => {
    const security = { ...payload.security, controls: [...payload.security.controls, "health.encryptFields"] };
    const dialog = edit({ ...full, security });
    dialog.press(`${w.warnings.apply}: ${w.security.controls["health.encryptFields"].name}`);
    dialog.act(dialog.tab("security"), "onClick");
    await dialog.click();
    expect(bodies()).toEqual([{ security: payload.security }]);
  });
});

describe("a section without stored choices", () => {
  it("says that its suggestions are not saved, and offers to save them", async () => {
    const dialog = edit(bare);
    expect(dialog.all((p) => textOf(p.children) === s.editBriefEmptyUse && p.onClick !== undefined)).toHaveLength(4);
    dialog.press(`${s.editBriefEmptyUse}: ${w.stepDesign}`);
    expect(dialog.panel("design")).toBeDefined();
    expect(dialog.text()).toContain(s.editBriefFirst);
    await dialog.click();
    expect(bodies()[0].designPrefs).toMatchObject({ colorMode: "light", navigation: "topbar" });
    expect(Object.keys(bodies()[0])).toEqual(["designPrefs"]);
  });

  it("is empty again once its only edit is undone", () => {
    const dialog = edit(bare);
    const notes = () => dialog.text().split(s.editBriefEmpty).length - 1;
    expect(notes()).toBe(4);
    dialog.type("design-brand-name", "Sari");
    expect(notes()).toBe(3);
    dialog.type("design-brand-name", "");
    expect(notes()).toBe(4);
  });
});

describe("another protection level", () => {
  const names = w.security.controls[HTTPS].name;
  const wasReset = fmt(w.security.level.wasReset, { names });

  it("says above the levels that it resets the controls, and afterwards that it did, also beside Save", async () => {
    const dialog = edit(full);
    const order = () => dialog.all((p, type) => p.id === "security-level-basic" || (type === "span" && [fmt(w.security.level.resets, { n: 1 }), wasReset].includes(textOf(p.children)))).map((p) => p.id ?? "note");
    expect(order()).toEqual(["note", "security-level-basic"]);
    expect(dialog.notice("follows")).toBe("");
    dialog.tick("security-level-standard");
    expect(dialog.text()).toContain(wasReset);
    expect(order()).toEqual(["note", "security-level-basic"]);
    expect(dialog.notice("follows")).toBe(`${s.editBriefFollows}:${w.stepSecurity}`);
  });

  it("can be undone after other edits too, back to the level and controls from before", async () => {
    const dialog = edit(full);
    dialog.tick("security-level-standard");
    // A choice made since, on this tab or another, does not take the way back away.
    dialog.tick("security-controls-baseline-backups", false);
    dialog.act(dialog.tab("details"), "onClick");
    dialog.type("editBriefName", "New");
    expect(dialog.text()).toContain(wasReset);
    dialog.press(w.typeResetUndo);
    expect(dialog.text()).not.toContain(wasReset);
    expect(dialog.notice("follows")).toBe("");
    await dialog.click();
    expect(bodies()).toEqual([{ name: "New" }]);
  });
});

describe("the brief card", () => {
  type CardProps = Parameters<typeof StageOneBrief>[0];
  const props: CardProps = {
    lang: "en", dict, help, projectId: "p", readOnly: false, hasModel: true, used: true, waiting: null, coverage: analysisCoverage(null, 0), proposal: null,
    analysisReviewed: true, brief: bare, onRefresh: events.refresh, onSaved: events.saved, onOpenStep: events.step, onBusyChange: events.busy,
  };
  /** The card on a page that shows `page` once a refresh has arrived. */
  function card(page: Partial<CardProps>) {
    const mounted = mountOn(() => createElement(StageOneBrief, { ...props, ...page }));
    return {
      ...mounted,
      answer: async () => {
        await new Promise((done) => setTimeout(done));
        mounted.settle();
      },
      arrive: (next: Partial<CardProps>) => {
        Object.assign(page, next);
        finishTransitions();
        mounted.settle();
      },
      said: () => mounted.all((p) => p.role === "status").map((p) => textOf(p.children)).join(""),
      tab: () => mounted.one("current tab", (p) => p.role === "tab" && p["aria-selected"] === true).id,
    };
  }
  const b = s.briefSheet;
  /** The browser puts focus on <body> when the focused button leaves the page. */
  const dropFocus = () => {
    const doc = documentStub();
    vi.stubGlobal("document", { ...doc, activeElement: doc.body });
  };

  it("sends one request to use the brief, then says what happened and leads to what was filled", async () => {
    dropFocus();
    const sheet = card({ used: false, brief: full });
    const use = () => sheet.button(b.use);
    sheet.act(use(), "onClick");
    expect(use()).toMatchObject({ "aria-disabled": true, "aria-busy": true });
    sheet.act(use(), "onClick");
    await sheet.answer();
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([["/api/projects/p/analysis/brief", "POST"]]);
    expect(events.refresh).toHaveBeenCalledTimes(1);
    // Until the filled page is there the button waits, and nothing is announced.
    sheet.act(use(), "onClick");
    expect([fetchMock.mock.calls.length, use()["aria-busy"], sheet.said()]).toEqual([1, true, ""]);
    expect(focused).toEqual([]);
    sheet.arrive({ used: true });
    expect(sheet.said()).toBe(b.usedNotice);
    expect(focused).toEqual(["#stage-one-content"]);
    expect(events.busy.mock.calls.flat()).toEqual([true, false]);
  });

  it("applies a waiting change the same way", async () => {
    const sheet = card({ waiting: { approved: true, changes: [{ step: "stack", added: ["framework: Django"], removed: [] }] } });
    sheet.press(b.apply);
    await sheet.answer();
    sheet.arrive({ waiting: null });
    expect(sheet.said()).toBe(b.appliedNotice);
    expect(sheet.text()).not.toContain(b.changedTitle);
    // The focused element is still there, so focus is left alone.
    expect(focused).toEqual([]);
  });

  it.each([
    [422, { code: "BRIEF_UNREADABLE", error: "The brief could not be read." }, b.unreadableError],
    [409, { error: "STAGE_LOCKED", stage: "analysis" }, dict.workspace.stageReadOnly],
    [429, { code: "RATE_LIMITED", error: "Slow" }, s.rateLimited],
    [401, { code: "SESSION_EXPIRED", error: "Unauthorized" }, s.sessionExpired],
    [500, { error: "Failed to use the brief." }, s.requestFailed],
  ])("answers a %s in the user's language beside the button, which works again", async (status, body, text) => {
    const sheet = card({ used: false, brief: full });
    fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
    sheet.press(b.use);
    await sheet.answer();
    if (status === 409) sheet.arrive({});
    expect(textOf(sheet.one("error", (p) => p.role === "alert").children)).toBe(text);
    expect(sheet.said()).toBe("");
    fetchMock.mockImplementation(async () => new Response("{}"));
    sheet.press(b.use);
    expect(sheet.all((p) => p.role === "alert")).toEqual([]);
    await sheet.answer();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tells about a lost connection", async () => {
    const sheet = card({ used: false });
    fetchMock.mockRejectedValue(new TypeError("offline"));
    sheet.press(b.use);
    await sheet.answer();
    expect(textOf(sheet.one("error", (p) => p.role === "alert").children)).toBe(s.networkError);
  });

  it("opens Edit brief on the part that is meant", () => {
    const own = card({ hasModel: false });
    own.press(b.ownStack);
    expect(own.tab()).toBe("edit-brief-tab-needs");
    // At the question itself: the roles above it fill the screen.
    const start = vi.fn();
    own.act(own.one("content", (p) => p.onOpenAutoFocus !== undefined), "onOpenAutoFocus", { preventDefault: start });
    expect([start.mock.calls.length, focused.at(-1)]).toEqual([1, '[data-field="needs.stack.mode"]']);
    expect(own.all((p) => p["data-field"] === "needs.stack.mode")).toHaveLength(1);
    const idea = card({ used: false });
    idea.press(`${w.summaryEdit}: ${w.idea.audience.label}`);
    idea.act(idea.one("content", (p) => p.onOpenAutoFocus !== undefined), "onOpenAutoFocus");
    expect(focused.at(-1)).toBe("#editBriefIdea-audience");
    expect(idea.has("editBriefIdea-audience")).toBe(true);
    const empty = card({ used: false });
    empty.press(`${w.summaryEdit}: ${w.stepSecurity}`);
    expect(empty.tab()).toBe("edit-brief-tab-security");
    const unread = card({ brief: { ...full, uxPrefs: "broken" }, waiting: { approved: false, changes: null } });
    unread.press(b.fix);
    expect(unread.tab()).toBe("edit-brief-tab-ux");
    const whole = card({});
    whole.press(s.editBrief);
    expect(whole.tab()).toBe("edit-brief-tab-details");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("leads to the main button when the filled part leaves the sheet of an unused brief", async () => {
    dropFocus();
    vi.stubGlobal("document", { ...document, getElementById: (id: string) => (id === "use-brief" ? node(id) : null) });
    const sheet = card({ used: false });
    sheet.press(`${w.summaryEdit}: ${w.stepSecurity}`);
    sheet.type("editBriefName", "New");
    sheet.act(sheet.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
    await sheet.answer();
    focused.length = 0;
    sheet.arrive({});
    expect(focused).toEqual(["use-brief"]);
  });

  it("counts the stack of the old content only while the brief still gives it", () => {
    const stack = `${w.summaryEdit}: ${w.coverage.stack}`;
    const coverage = { ...analysisCoverage(null, 0), stack: "brief" as const };
    const left = { ...full, needs: { ...payload.needs, stack: { mode: "ai" } } };
    const waiting = { approved: true, changes: [] };
    const offers = (page: Partial<CardProps>) => card({ brief: left, ...page }).all((p) => p["aria-label"] === stack).length > 0;
    expect(offers({ coverage })).toBe(false);
    expect(offers({ coverage, waiting })).toBe(true);
    expect(offers({ coverage: { ...coverage, stack: "ai" }, waiting })).toBe(false);
  });

  it("opens the result of every filled sub-step, also while a change waits or the stage is finished", () => {
    const coverage = { ...analysisCoverage(null, 0), scope: "partial" as const, security: "brief" as const, data: "ai" as const };
    const view = (step: keyof typeof s.stageSteps) => fmt(dict.workspace.viewStepResult, { step: s.stageSteps[step] });
    for (const page of [{}, { readOnly: true }, { waiting: { approved: true, changes: [] } }]) {
      events.step.mockReset();
      const sheet = card({ coverage, ...page });
      for (const step of ["scope", "security", "data"] as const) sheet.press(view(step));
      expect(events.step.mock.calls).toEqual([["scope"], ["security"], ["data"]]);
      expect(sheet.all((p) => p["aria-label"] === view("stack"))).toEqual([]);
    }
  });

  it("opens Edit brief at the place the page asks for, once per request", () => {
    let openEditSignal: CardProps["openEditSignal"];
    const mounted = mountOn(() => createElement(StageOneBrief, { ...props, openEditSignal }));
    const tab = () => mounted.all((p) => p.role === "tab" && p["aria-selected"] === true).map((p) => p.id);
    expect(tab()).toEqual([]);
    openEditSignal = { tab: "needs", field: STACK_FIELD };
    mounted.settle();
    expect(tab()).toEqual(["edit-brief-tab-needs"]);
    mounted.act(mounted.one("content", (p) => p.onOpenAutoFocus !== undefined), "onOpenAutoFocus");
    expect(focused.at(-1)).toBe(STACK_FIELD);
    mounted.press(s.cancelEdit);
    expect(tab()).toEqual([]);
    openEditSignal = {};
    mounted.settle();
    expect(tab()).toEqual(["edit-brief-tab-details"]);
  });

  it("puts the result above the sheet and on screen", async () => {
    const shown = vi.fn();
    vi.stubGlobal("document", { ...documentStub(), getElementById: (id: string) => ({ scrollIntoView: () => shown(id), focus: () => {} }) });
    const sheet = card({ used: false });
    sheet.press(s.editBrief);
    sheet.type("editBriefName", "New");
    sheet.act(sheet.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
    await sheet.answer();
    expect(shown).not.toHaveBeenCalled();
    sheet.arrive({});
    expect(shown.mock.calls).toEqual([["stage-one-notice"]]);
    const order = sheet.all((p) => p.id === "stage-one-notice" || p["aria-label"] === s.briefCardTitle).map((p) => p.id ?? "sheet");
    expect(order).toEqual(["stage-one-notice", "sheet"]);
  });

  it("asks to run the AI again only where it can", async () => {
    for (const [page, asks] of [[{ used: false }, false], [{ analysisReviewed: true }, false], [{ analysisReviewed: false, hasModel: false }, false], [{ analysisReviewed: false }, true]] as const) {
      const sheet = card({ ...page });
      sheet.press(s.editBrief);
      sheet.type("editBriefName", "New");
      sheet.act(sheet.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
      await sheet.answer();
      expect(sheet.text().includes(s.rerunAsk), JSON.stringify(page)).toBe(asks);
      sheet.arrive({});
      expect(sheet.said()).toBe(s.editBriefSaved);
    }
  });

  it("opens the dialog again only once the saved brief has arrived", async () => {
    let brief = bare;
    const card = mountOn(() => createElement(StageOneBrief, { ...props, brief }));
    const name = () => card.all((p) => p.id === "editBriefName").map((p) => p.value);
    card.press(s.editBrief);
    expect(name()).toEqual(["Old"]);
    card.type("editBriefName", "New");
    card.act(card.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
    await new Promise((done) => setTimeout(done));
    card.settle();
    expect(events.saved).toHaveBeenCalledTimes(1);
    expect(name()).toEqual([]);

    card.press(s.editBrief);
    expect(name()).toEqual([]);
    expect(card.button(s.editBrief)["aria-busy"]).toBe(true);
    brief = { ...bare, name: "New" };
    finishTransitions();
    card.settle();
    expect(name()).toEqual(["New"]);
    expect(card.button(s.editBrief)["aria-busy"]).toBe(false);
  });
});
