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
import { useStageOneCheck } from "./use-stage-one-check";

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
const f = s.findings;
const HTTPS = "baseline.httpsHeaders";

const chosen: WizardOverrides = {
  template: "e-commerce",
  features: ["cart", "checkout", "promoCodes"],
  targets: ["web", "mobile"],
  theme: { themeId: "smooth", paletteId: "smooth-peach" },
  design: { colorMode: "light", navigation: "bottomNav" },
  ux: { primaryGoal: "buy", devicePriority: "mobileFirst", contentLanguages: ["en"] },
  needs: { roles: ["guest", "customer"], stack: { mode: "ai" }, laterFeatures: ["promoCodes"] },
  security: { level: "strict", auth: ["emailPassword"], data: ["contact", "payment", "location", "usage"], controls: { [HTTPS]: "waived" } },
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
const events = { saved: vi.fn(), open: vi.fn(), refresh: vi.fn(), busy: vi.fn(), step: vi.fn(), toggle: vi.fn(), complete: vi.fn() };

function edit(brief: EditBriefProject) {
  const dialog = mountOn(() =>
    createElement(StageOneEditBrief, { open: true, onOpenChange: events.open, lang: "en", dict, help, projectId: "p", brief, onSaved: events.saved }),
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

  it("says why it asks for a login once a role is added that logs in", async () => {
    const guests = resolveWizard({ ...chosen, template: "company", features: ["contactForm"], ux: { primaryGoal: "contact", devicePriority: "equal", contentLanguages: ["en"] }, needs: { roles: ["guest"], stack: { mode: "ai" } }, security: { level: "basic", data: ["contact"], auth: ["none"] } }, dict).payload!;
    const dialog = edit({ ...guests, features: guests.features! });
    dialog.tick("needs-roles-admin");
    const why = `(${w.locks.loginRole})`;
    expect(dialog.notice("missing")).toBe(`${s.editBriefMissing}:${w.security.auth.label}${why}`);
    expect(dialog.text()).toContain(`${w.choice.missingTitle}: ${w.security.auth.label} ${why}`);
    await dialog.click();
    expect(focused.at(-1)).toBe('[data-field="security.auth"]');
    dialog.tick("security-auth-emailPassword");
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

describe("closing", () => {
  const asks = (dialog: ReturnType<typeof edit>) => dialog.text().includes(s.editBriefDiscardTitle);

  it("asks first when something was changed, and keeps the edits unless they are discarded", () => {
    const dialog = edit(full);
    dialog.type("editBriefName", "New");
    dialog.press(s.cancelEdit);
    expect([asks(dialog), events.open.mock.calls]).toEqual([true, []]);
    dialog.press(s.editBriefDiscardKeep);
    expect([asks(dialog), events.open.mock.calls, dialog.byId("editBriefName").value]).toEqual([false, [], "New"]);
    dialog.press(s.cancelEdit);
    dialog.press(s.editBriefDiscard);
    expect([events.open.mock.calls, bodies()]).toEqual([[[false]], []]);
  });

  it("goes by what would be saved, not by what was touched", () => {
    const dialog = edit(full);
    dialog.type("editBriefName", "New");
    dialog.type("editBriefName", "Sari");
    dialog.tick("targets-mobile", false);
    dialog.tick("targets-mobile");
    dialog.press(s.cancelEdit);
    expect([asks(dialog), events.open.mock.calls]).toEqual([false, [[false]]]);
    // Suggestions that were taken as they are count as well.
    const first = edit(bare);
    first.press(`${s.editBriefEmptyUse}: ${w.stepDesign}`);
    first.press(s.cancelEdit);
    expect(asks(first)).toBe(true);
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

  it("says nothing any more once every control it reset was decided on again", () => {
    const dialog = edit(full);
    dialog.tick("security-level-basic");
    expect(dialog.text()).toContain(wasReset);
    dialog.tick(`security-controls-${HTTPS.replace(".", "-")}`, false);
    dialog.press(`${w.security.waive.label}: ${names}`);
    expect(dialog.text()).not.toContain(w.security.level.wasReset.split("{")[0]);
    expect(dialog.all((p) => p.onClick !== undefined && textOf(p.children) === w.typeResetUndo)).toEqual([]);
    expect(dialog.notice("follows")).toBe("");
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
  type CardProps = Omit<Parameters<typeof StageOneBrief>[0], "check">;
  const props: CardProps = {
    lang: "en", dict, help, projectId: "p", readOnly: false, hasModel: true, used: true, waiting: null, coverage: analysisCoverage(null, 0), proposal: null,
    additions: { requirements: [], data: [] }, recommendations: [], recommendationError: null, checkedAt: null, fingerprint: "f1", nextStage: "Design",
    stepContent: (step) => ({ title: step, summary: `summary of ${step}`, overview: null, visual: `all of ${step}`, raw: null }),
    analysisReviewed: true, brief: bare, onRefresh: events.refresh, onSaved: events.saved, onOpenStep: events.step, onBusyChange: events.busy,
    onToggleRecommendation: events.toggle, onComplete: events.complete,
  };
  /** The card with the check its page gives it. */
  function Card(page: CardProps) {
    return createElement(StageOneBrief, { ...page, check: useStageOneCheck({ projectId: "p", dict, onRefresh: events.refresh }) });
  }
  /** The card on a page that shows `page` once a refresh has arrived. */
  function card(page: Partial<CardProps>) {
    const mounted = mountOn(() => createElement(Card, { ...props, ...page }));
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
      /** What happened, above the sheet or in the findings panel. */
      said: () => mounted.all((p) => p.id === "stage-one-notice" || p.id === "stage-one-findings-notice").map((p) => textOf(p.children)).join(""),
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
    // Without a connection a refresh would leave the page, and the button is still there to press again.
    expect(events.refresh).not.toHaveBeenCalled();
    expect(sheet.all((p) => p.id === "use-brief")).toHaveLength(1);
  });

  it("says after filling the empty parts what a first use says", async () => {
    const sheet = card({ brief: full, canFill: true, analysisReviewed: false });
    sheet.press(b.use);
    await sheet.answer();
    sheet.arrive({ canFill: false });
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([["/api/projects/p/analysis/brief", "POST"]]);
    expect(sheet.said()).toBe(b.usedNotice);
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
    const mounted = mountOn(() => createElement(Card, { ...props, openEditSignal }));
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

  it.each([
    ["its button, and the page stays there", s.editBrief, []],
    ["the button, and brings it on screen for one who was further down", `${w.summaryEdit}: ${w.stepSecurity}`, [["stage-one-notice"]]],
  ])("puts the result in the sheet under %s", async (_, button, scrolled) => {
    const shown = vi.fn();
    vi.stubGlobal("document", { ...documentStub(), getElementById: (id: string) => ({ scrollIntoView: () => shown(id), focus: () => {} }) });
    const sheet = card({ used: false });
    sheet.press(button);
    sheet.type("editBriefName", "New");
    sheet.act(sheet.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
    await sheet.answer();
    expect(shown).not.toHaveBeenCalled();
    sheet.arrive({});
    expect(shown.mock.calls).toEqual(scrolled);
    const order = sheet.all((p, type) => p.id === "stage-one-notice" || (type === "section" && p["aria-label"] === s.briefCardTitle) || (type === "button" && textOf(p.children) === s.editBrief)).map((p) => p.id ?? p["aria-label"] ?? "edit");
    expect(order).toEqual([s.briefCardTitle, "edit", "stage-one-notice"]);
  });

  it("never asks to run the AI after an edit: the panel says that its check is outdated, and when Stage 1 has not followed", async () => {
    const save = async (page: Partial<CardProps>, next: Partial<CardProps>) => {
      const sheet = card({ ...page });
      sheet.press(s.editBrief);
      sheet.type("editBriefName", "New");
      sheet.act(sheet.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
      await sheet.answer();
      sheet.arrive(next);
      expect(sheet.all((p, type) => type === "section" && p.closeLabel !== undefined)).toEqual([]);
      return sheet;
    };
    const checked = await save({ analysisReviewed: false, checkedAt: "2026-12-27T07:00:00.000Z" }, { checkedAt: null });
    expect(checked.said()).toBe(s.editBriefSaved);
    expect(checked.text()).toContain(f.outdated);
    expect((await save({ analysisReviewed: false }, {})).text()).not.toContain(f.outdated);
    const approved = await save({}, { analysisReviewed: false, waiting: { approved: true, changes: [] } });
    expect(approved.said()).toBe(`${s.editBriefSaved} ${f.savedWaiting}`);
  });

  describe("and the findings", () => {
    const suggestion = { id: "a1", step: "scope" as const, target: "idea.audience" as const, value: "Neighbours" };
    const keys = { id: "r1", step: "security" as const, target: "requirements" as const, value: "Rotate keys" };
    const proposal = { id: "prop", createdAt: "2026-12-27T07:00:00.000Z", items: [suggestion, keys] };
    const requests = () => fetchMock.mock.calls.map(([url, init]) => [url, init.method, init.body && JSON.parse(String(init.body))]);
    const tick = (panel: ReturnType<typeof card>, id: string) => panel.act(panel.one(id, (p, type) => type === "input" && p.value === id), "onChange");
    const answerWith = (body: object, status = 200) => fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

    it("accepts what is ticked, says what became of each, and leads back to the panel", async () => {
      dropFocus();
      const panel = card({ analysisReviewed: false, proposal });
      tick(panel, "a1");
      tick(panel, "r1");
      answerWith({ ok: true, accepted: ["r1"], skipped: ["a1"], releasedRisks: ["access.rbac"] });
      // A second click on what is still on screen sends nothing.
      for (let i = 0; i < 2; i++) panel.press(fmt(f.applyCount, { n: 2 }));
      await panel.answer();
      expect(requests()).toEqual([["/api/projects/p/analysis/proposal", "POST", { proposalId: "prop", accept: ["a1", "r1"] }]]);
      expect(panel.said()).toBe("");
      panel.arrive({ proposal: null, additions: { requirements: ["Rotate keys"], data: [] } });
      const said = [fmt(f.applied, { n: 1 }), fmt(f.skipped, { n: 1 }), fmt(f.released, { names: w.security.controls["access.rbac"].name })].join(" ");
      expect(panel.said()).toBe(said);
      expect(textOf(panel.byId("stage-one-findings-notice").children)).toBe(said);
      expect(focused.at(-1)).toBe("#stage-one-findings");
      expect(events.busy.mock.calls.flat()).toEqual([true, false]);
    });

    it("ignores one, or all", async () => {
      const panel = card({ proposal });
      panel.press(`${f.ignore}: Rotate keys`);
      await panel.answer();
      panel.arrive({ proposal: { ...proposal, items: [suggestion] } });
      expect(panel.said()).toBe(f.ignored);
      panel.arrive({ proposal });
      panel.press(f.ignoreAll);
      await panel.answer();
      panel.arrive({ proposal: null });
      expect(panel.said()).toBe(fmt(f.ignoredCount, { n: 2 }));
      expect(requests()).toEqual([ignoring("r1"), ignoring("a1", "r1")]);
    });

    const ignoring = (...ids: string[]) => ["/api/projects/p/analysis/proposal", "POST", { proposalId: "prop", ignore: ids }];
    const offers = (panel: ReturnType<typeof card>) => panel.all((p, type) => type === "input" && typeof p.value === "string").map((p) => p.value);
    const more = ["Log access", "Hash tokens", "Limit uploads"].map((value, i) => ({ ...keys, id: `m${i}`, value }));
    const long = { ...proposal, items: [suggestion, keys, ...more] };

    it("loses no click: what is ignored while a request runs goes out together after it, also while the page is read again", async () => {
      const scrolled: string[] = [];
      vi.stubGlobal("document", { ...documentStub(), getElementById: (id: string) => ({ focus: () => {}, scrollIntoView: () => void scrolled.push(id) }) });
      const panel = card({ proposal: long });
      panel.press(`${f.ignore}: Rotate keys`);
      // Gone at once, so nobody presses twice.
      expect(offers(panel)).toEqual(["a1", "m0", "m1", "m2"]);
      panel.press(`${f.ignore}: Log access`);
      panel.press(`${f.ignore}: Hash tokens`);
      await panel.answer();
      await panel.answer();
      expect(requests()).toEqual([ignoring("r1"), ignoring("m0", "m1")]);
      // The refresh is still under way.
      expect(offers(panel)).toEqual(["a1", "m2"]);
      panel.press(`${f.ignore}: Limit uploads`);
      await panel.answer();
      expect(requests().at(-1)).toEqual(ignoring("m2"));
      expect(offers(panel)).toEqual(["a1"]);
      panel.arrive({ proposal: { ...long, items: [suggestion] } });
      expect(offers(panel)).toEqual(["a1"]);
      expect(panel.said()).toBe(f.ignored);
      // The page stays at the suggestion that has focus.
      expect(scrolled).toEqual([]);
      expect(events.refresh).toHaveBeenCalledTimes(2);
      // The AI may offer it again later.
      panel.arrive({ proposal: long });
      expect(offers(panel)).toHaveLength(5);
    });

    it("warns before the page is left while something still has to be sent, and not after", async () => {
      const listeners = new Set<(e: object) => void>();
      vi.stubGlobal("window", {
        addEventListener: (type: string, run: (e: object) => void) => type === "beforeunload" && listeners.add(run),
        removeEventListener: (type: string, run: (e: object) => void) => type === "beforeunload" && listeners.delete(run),
      });
      const panel = card({ proposal });
      expect(listeners.size).toBe(0);
      panel.press(`${f.ignore}: Rotate keys`);
      const event = { preventDefault: vi.fn(), returnValue: undefined };
      expect(listeners.size).toBe(1);
      for (const run of listeners) run(event);
      expect([event.preventDefault.mock.calls.length, event.returnValue]).toEqual([1, ""]);
      await panel.answer();
      // It is saved; reading the page again can be cut short.
      expect(listeners.size).toBe(0);
    });

    it("brings back what could not be ignored, and says so", async () => {
      const panel = card({ proposal });
      answerWith({ code: "RATE_LIMITED" }, 429);
      panel.press(`${f.ignore}: Rotate keys`);
      expect(offers(panel)).toEqual(["a1"]);
      await panel.answer();
      expect(offers(panel)).toEqual(["a1", "r1"]);
      expect(panel.all((p) => p.role === "alert").map((p) => textOf(p.children))).toEqual([s.rateLimited]);
    });

    it("removes two additions one after the other, also beside an ignored suggestion", async () => {
      const panel = card({ proposal, additions: { requirements: ["Log access"], data: ["Card number"] } });
      const answers: (() => void)[] = [];
      fetchMock.mockImplementation(() => new Promise((done) => answers.push(() => done(new Response("{}")))));
      const remove = async (text: string) => {
        panel.press(`${f.remove}: ${text}`);
        panel.act(panel.one("confirm", (p) => p.onClick !== undefined && p["aria-label"] === undefined && textOf(p.children) === f.remove), "onClick");
        // The question closes.
        await panel.answer();
      };
      await remove("Log access");
      panel.press(`${f.ignore}: Rotate keys`);
      await remove("Card number");
      expect([panel.text().includes("Log access"), panel.text().includes("Card number"), answers.length]).toEqual([false, false, 1]);
      for (let i = 0; i < 3; i++) {
        answers[i]();
        await panel.answer();
      }
      const additions = "/api/projects/p/analysis/additions";
      expect(requests()).toEqual([[additions, "DELETE", { kind: "requirements", text: "Log access" }], ignoring("r1"), [additions, "DELETE", { kind: "data", text: "Card number" }]]);
      panel.arrive({ additions: { requirements: [], data: [] }, proposal: { ...proposal, items: [suggestion] } });
      expect(panel.said()).toBe([fmt(f.removedCount, { n: 2 }), f.ignored].join(" "));
      expect(events.busy.mock.calls.flat()).toEqual([true, false]);
    });

    it("removes an addition", async () => {
      const panel = card({ additions: { requirements: ["Rotate keys"], data: [] }, checkedAt: "2026-12-27T07:00:00.000Z" });
      panel.press(`${f.remove}: Rotate keys`);
      panel.act(panel.one("confirm", (p) => p.onClick !== undefined && p["aria-label"] === undefined && textOf(p.children) === f.remove), "onClick");
      await panel.answer();
      panel.arrive({ additions: { requirements: [], data: [] }, checkedAt: null });
      // The brief itself is as it was.
      expect([panel.text().includes(f.outdatedContent), panel.text().includes(f.outdated)]).toEqual([true, false]);
      expect(requests()).toEqual([["/api/projects/p/analysis/additions", "DELETE", { kind: "requirements", text: "Rotate keys" }]]);
      expect(panel.said()).toBe(f.removed);
    });

    it.each([
      [409, { code: "PROPOSAL_STALE" }, f.errorStale, true],
      [404, { code: "NO_PROPOSAL" }, f.errorStale, true],
      [409, { code: "BRIEF_NOT_USED" }, f.errorNotUsed, true],
      [422, { code: "BRIEF_UNREADABLE" }, s.briefSheet.unreadableError, false],
      [409, { error: "STAGE_LOCKED", stage: "analysis" }, dict.workspace.stageReadOnly, true],
      [429, { code: "RATE_LIMITED" }, s.rateLimited, false],
      [500, { error: "Failed to save proposal." }, s.requestFailed, false],
    ])("tells about a %s %j in the panel, in the user's language", async (status, body, text, refreshes) => {
      const panel = card({ proposal });
      tick(panel, "a1");
      answerWith(body, status);
      panel.press(fmt(f.applyCount, { n: 1 }));
      await panel.answer();
      if (refreshes) panel.arrive({});
      expect(events.refresh).toHaveBeenCalledTimes(refreshes ? 1 : 0);
      expect(panel.all((p) => p.role === "alert").map((p) => textOf(p.children))).toEqual([text]);
      // The tick is still there to try again.
      expect(panel.button(fmt(f.applyCount, { n: 1 }))["aria-disabled"]).toBe(false);
    });

    it("opens Edit brief at the finding, and tells there that it was saved", async () => {
      dropFocus();
      const panel = card({ analysisReviewed: false, coverage: { ...analysisCoverage(null, 0), stack: "ai" } });
      // A stack Stage 1 has is no finding, although the brief leaves it to the AI.
      expect(panel.text()).not.toContain(f.missingStack);
      panel.press(`${f.fix}: ${fmt(f.missing, { name: w.idea.audience.label })}`);
      panel.act(panel.one("content", (p) => p.onOpenAutoFocus !== undefined), "onOpenAutoFocus");
      expect(focused.at(-1)).toBe("#editBriefIdea-audience");
      panel.type("editBriefIdea-audience", "Neighbours");
      panel.act(panel.one("Save", (p) => p["aria-describedby"] === "edit-brief-missing"), "onClick");
      await panel.answer();
      panel.arrive({ brief: { ...bare, idea: { audience: "Neighbours" } } });
      expect(textOf(panel.byId("stage-one-findings-notice").children)).toBe(s.editBriefSaved);
      expect(focused.at(-1)).toBe("#stage-one-findings");
    });

    it("runs one check at a time, of the whole brief or of the part that is empty", async () => {
      const panel = card({ analysisReviewed: false });
      panel.press(f.check);
      expect(panel.text()).toContain(f.checking);
      panel.act(panel.byId("stage-one-check"), "onClick");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      answerWith({ incomplete: true });
      await panel.answer();
      expect(events.refresh).toHaveBeenCalledTimes(1);
      // The result is not on the page yet, and there is nothing left to stop.
      expect([panel.text().includes(f.checking), panel.all((p) => p.onClick !== undefined && textOf(p.children) === dict.workspace.cancelTurn).length]).toEqual([true, 0]);
      panel.arrive({});
      expect(panel.text()).not.toContain(f.checking);
      panel.press(`${s.briefSheet.askStack}: ${s.stageSteps.stack}`);
      expect(focused.at(-1)).toBe("#stage-one-findings");
      await panel.answer();
      panel.arrive({});
      expect(panel.text()).toContain(f.incomplete);
      expect(requests()).toEqual([["/api/projects/p/analysis", "POST", {}], ["/api/projects/p/analysis", "POST", { step: "stack" }]]);
    });

    it("says why a check failed, or that it was cancelled", async () => {
      const panel = card({ analysisReviewed: false });
      for (const [status, body, text] of [
        [504, { error: "AI_TIMEOUT", message: "The AI provider took too long" }, dict.settings.reasons.AI_TIMEOUT],
        [502, { error: "AI_BAD_RESPONSE" }, dict.settings.reasons.AI_BAD_RESPONSE],
        [409, { error: "Use the brief first.", code: "BRIEF_NOT_USED" }, f.errorNotUsed],
        [500, { error: "AI request failed." }, f.failed],
      ] as const) {
        answerWith(body, status);
        panel.act(panel.byId("stage-one-check"), "onClick");
        await panel.answer();
        if (status === 409) panel.arrive({});
        expect(panel.all((p) => p.role === "alert").map((p) => textOf(p.children))[0]).toContain(text);
      }
      fetchMock.mockImplementation((_, init: RequestInit) => new Promise((_done, fail) => init.signal!.addEventListener("abort", () => fail(new DOMException("aborted", "AbortError")))));
      panel.act(panel.byId("stage-one-check"), "onClick");
      panel.press(dict.workspace.cancelTurn);
      await panel.answer();
      panel.arrive({});
      expect(panel.text()).toContain(f.cancelled);
      expect(panel.all((p) => p.role === "alert")).toEqual([]);
    });
  });

  describe("and the approval", () => {
    const filled = { scope: "brief", stack: "brief", security: "brief", data: "ai", recommendations: "needsAi", missing: ["recommendations"] } as const;
    const ready = { analysisReviewed: false, brief: full, coverage: { ...filled, missing: [...filled.missing] } };
    const rec = { id: "x1", category: "c", severity: "low", title: "Voice search", content: "", suggestedCode: null, filePath: null, isApplied: false, nistControl: null };
    const audience = { id: "a1", step: "scope" as const, target: "idea.audience" as const, value: "Neighbours" };
    const keys = { id: "r1", step: "security" as const, target: "requirements" as const, value: "Rotate keys" };
    const proposal = { id: "prop", createdAt: "", items: [audience, keys] };
    const isOpen = (sheet: ReturnType<typeof card>) => sheet.text().includes(f.dialogContent);
    const confirm = (sheet: ReturnType<typeof card>) => // The one behind the dialog comes first.
      sheet.act(sheet.all((p) => p["aria-busy"] !== undefined && p.id === undefined && textOf(p.children) === s.markReviewed)[1], "onClick");

    it("says what is approved and what is left, and counts a tick that was not applied apart", () => {
      const sheet = card({ ...ready, proposal, recommendations: [rec, { ...rec, id: "x2", isApplied: true }, { ...rec, id: "x3", severity: "high", title: "Weak login" }, { ...rec, id: "x4", severity: "critical", title: "Open admin", isApplied: true }], brief: { ...full, idea: null } });
      sheet.act(sheet.one("a1", (p, type) => type === "input" && p.value === "a1"), "onChange");
      sheet.press(s.markReviewed);
      for (const step of ["scope", "stack", "security", "data"]) for (const part of [`summary of ${step}`, `all of ${step}`]) expect(sheet.text()).toContain(part);
      for (const part of [
        s.reviewDialogTitle,
        fmt(f.dialogHint, { stage: "Design" }),
        fmt(f.restTicked, { n: 1 }),
        fmt(f.restIgnored, { n: 2 }),
        fmt(f.restKept, { kinds: `${fmt(f.changeCount, { n: 1 })}, ${fmt(f.extraCount, { n: 1 })}` }),
        // The stack is left to the AI, but Stage 1 has one: only the two idea fields are left.
        fmt(f.restFindings, { n: 2 }),
        fmt(f.restSerious, { n: 1 }),
        f.approvedLater,
      ]) expect(sheet.text()).toContain(part);
      expect(sheet.text()).not.toContain(f.restNone);
    });

    it("names the controls that were switched off among what is approved, only when some were", () => {
      const off = ["health.encryptFields", "ugc.csp"] as const;
      const said = fmt(f.dialogOff, { n: 2, names: off.map((id) => w.security.controls[id].name).join(", ") });
      for (const [security, shown] of [[{ ...payload.security, off }, true], [payload.security, false], [null, false]] as const) {
        const sheet = card({ ...ready, brief: { ...full, security } });
        sheet.press(s.markReviewed);
        expect(sheet.all((p) => p["data-switched-off"] !== undefined).map((p) => textOf(p.children))).toEqual(shown ? [said] : []);
      }
    });

    it("reads as finished when nothing is left", () => {
      const sheet = card({ ...ready, brief: { ...full, idea: { problem: "p", audience: "a" } } });
      sheet.press(s.markReviewed);
      expect(sheet.text()).toContain(f.restNone);
      expect(sheet.text()).not.toContain(f.showFindings);
    });

    it.each([[false, s.markReviewed], [true, s.completeStage]])("waits, with completing the stage, for what still has to be sent (approved: %s)", async (analysisReviewed, name) => {
      const sheet = card({ ...ready, analysisReviewed, additions: { requirements: ["Rotate keys"], data: [] } });
      const main = () => sheet.one(name, (p) => p.onClick !== undefined && textOf(p.children) === name);
      expect([main()["aria-disabled"], main()["aria-busy"]]).toEqual([false, false]);
      sheet.press(`${f.remove}: Rotate keys`);
      sheet.act(sheet.one("confirm", (p) => p.onClick !== undefined && p["aria-label"] === undefined && textOf(p.children) === f.remove), "onClick");
      const waits = () => {
        expect([main()["aria-disabled"], main()["aria-busy"], Boolean(main().disabled)]).toEqual([true, true, false]);
        sheet.act(main(), "onClick");
        expect([isOpen(sheet), events.complete.mock.calls.length]).toEqual([false, 0]);
      };
      waits();
      await sheet.answer();
      // Also until the page shows what that did to the approval.
      waits();
      expect(events.busy.mock.calls).toEqual([[true]]);
      sheet.arrive({ analysisReviewed: false, additions: { requirements: [], data: [] } });
      expect(events.busy.mock.calls).toEqual([[true], [false]]);
      sheet.press(s.markReviewed);
      expect(isOpen(sheet)).toBe(true);
    });

    it("names what is still empty when the server finds a gap", async () => {
      const sheet = card({ ...ready });
      sheet.press(s.markReviewed);
      fetchMock.mockImplementation(async () => new Response(JSON.stringify({ error: "Stage 1 has empty parts.", code: "GAPS", gaps: ["stack", "data"] }), { status: 422 }));
      confirm(sheet);
      await sheet.answer();
      expect(textOf(sheet.one("error", (p) => p.role === "alert").children)).toBe(fmt(f.approveGaps, { items: `${s.stageSteps.stack}, ${s.stageSteps.data}` }));
      expect(events.refresh).toHaveBeenCalledTimes(1);
    });

    it("is sent once, stays open until the page shows it, and then points to the next step", async () => {
      const sheet = card({ ...ready });
      sheet.press(s.markReviewed);
      confirm(sheet);
      confirm(sheet);
      await sheet.answer();
      expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method, init.body])).toEqual([["/api/projects/p", "PATCH", JSON.stringify({ analysisReviewed: true, stageOne: "f1" })]]);
      expect([events.refresh.mock.calls.length, isOpen(sheet)]).toEqual([1, true]);
      sheet.arrive({ analysisReviewed: true });
      expect(isOpen(sheet)).toBe(false);
      for (const part of [s.reviewed, f.approved, fmt(f.approvedNext, { stage: "Design" }), f.approvedLater]) expect(sheet.text()).toContain(part);
      sheet.press(s.completeStage);
      expect(events.complete).toHaveBeenCalledTimes(1);
      // The dialog gives focus back itself.
      expect(focused).toEqual([]);
    });

    it.each([
      [409, { error: "Use the brief first.", code: "BRIEF_NOT_USED" }, f.errorNotUsed],
      [409, { error: "Apply the changed brief first.", code: "BRIEF_CHANGED" }, f.errorChanged],
      [401, { error: "Unauthorized", code: "SESSION_EXPIRED" }, s.sessionExpired],
      [429, { error: "Too many requests. Slow down.", code: "RATE_LIMITED" }, s.rateLimited],
      [500, { error: "Failed to update project" }, s.requestFailed],
    ])("explains a %s %j in the dialog", async (status, body, text) => {
      const sheet = card({ ...ready });
      sheet.press(s.markReviewed);
      fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
      confirm(sheet);
      await sheet.answer();
      expect(textOf(sheet.one("error", (p) => p.role === "alert").children)).toBe(text);
      expect(events.refresh).toHaveBeenCalledTimes(status === 409 ? 1 : 0);
      if (status === 409) sheet.arrive({});
      sheet.press(s.cancelEdit);
      expect(isOpen(sheet)).toBe(false);
    });

    it("never approves what was not shown: another tab, and a refresh behind the open dialog", async () => {
      const show = (stack: string) => (step: string) => ({ title: step, shown: step === "stack" ? stack : step, overview: null, visual: step === "stack" ? stack : step, raw: null });
      const page = { ...ready, stepContent: show("Laravel") };
      const unfolded = () => sheet.all((p, type) => type === "details" && p["data-part"] !== undefined && p.open === true).map((p) => p["data-part"]);
      const sheet = card(page);
      const alerts = () => sheet.all((p) => p.role === "alert").map((p) => textOf(p.children));
      sheet.press(s.markReviewed);
      fetchMock.mockImplementation(async () => new Response(JSON.stringify({ code: "STAGE_ONE_CHANGED" }), { status: 409 }));
      confirm(sheet);
      await sheet.answer();
      expect(unfolded()).toEqual([]);
      sheet.arrive({ fingerprint: "f2", stepContent: show("Django") });
      // The part that changed is marked and open, so that it is seen before the next click.
      expect([unfolded(), sheet.text().split(f.dialogChanged).length]).toEqual([["stack"], 2]);
      expect([isOpen(sheet), sheet.text().includes("Django"), alerts()]).toEqual([true, true, [f.errorContent]]);
      // Without a request in between it is told as well.
      sheet.press(s.cancelEdit);
      sheet.press(s.markReviewed);
      expect(alerts()).toEqual([]);
      sheet.arrive({ fingerprint: "f3" });
      expect(alerts()).toEqual([f.errorContent]);
      fetchMock.mockImplementation(async () => new Response("{}"));
      confirm(sheet);
      await sheet.answer();
      expect(JSON.parse(String(fetchMock.mock.calls.at(-1)![1].body))).toEqual({ analysisReviewed: true, stageOne: "f3" });
    });

    it("leads to the findings once the dialog is closed", () => {
      const sheet = card({ ...ready, proposal });
      sheet.press(s.markReviewed);
      const content = sheet.one("content", (p) => p.onCloseAutoFocus !== undefined);
      sheet.press(f.showFindings);
      expect(isOpen(sheet)).toBe(false);
      const event = { preventDefault: vi.fn() };
      (content.onCloseAutoFocus as (e: object) => void)(event);
      expect([event.preventDefault.mock.calls.length, events.step.mock.calls]).toEqual([1, [["recommendations"]]]);
      (content.onCloseAutoFocus as (e: object) => void)(event);
      expect(events.step).toHaveBeenCalledTimes(1);
    });

    it("is not offered before it can be given, and says what is needed first", () => {
      const offered = (page: Partial<CardProps>) => card({ ...ready, ...page }).all((p) => p.onClick !== undefined && textOf(p.children) === s.markReviewed).length;
      expect(offered({})).toBe(1);
      const empty = { coverage: { ...ready.coverage, stack: "needsAi" as const, missing: ["stack" as const, "recommendations" as const] } };
      expect(offered(empty)).toBe(0);
      expect(card({ ...ready, ...empty }).text()).toContain(fmt(f.approveGaps, { items: s.stageSteps.stack }));
      const waiting = card({ ...ready, waiting: { approved: true, changes: [] } });
      expect(waiting.text()).toContain(f.approveWaits);
      waiting.press(s.briefSheet.open);
      expect(focused.at(-1)).toBe("#use-brief");
      expect(offered({ waiting: { approved: true, changes: [] } })).toBe(0);
      expect(offered({ readOnly: true, analysisReviewed: true })).toBe(0);
    });

    it("opens when the bar asks for it, once per request", () => {
      let approveSignal: object | undefined = undefined;
      const mounted = mountOn(() => createElement(Card, { ...props, ...ready, approveSignal }));
      expect(mounted.text()).not.toContain(f.dialogContent);
      approveSignal = {};
      mounted.settle();
      expect(mounted.text()).toContain(f.dialogContent);
      mounted.press(s.cancelEdit);
      expect(mounted.text()).not.toContain(f.dialogContent);
    });
  });

  it("opens the dialog again only once the saved brief has arrived", async () => {
    let brief = bare;
    const card = mountOn(() => createElement(Card, { ...props, brief }));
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
