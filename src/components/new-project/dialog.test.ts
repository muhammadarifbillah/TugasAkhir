/** Drives the whole wizard through its real handlers. */
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { createProjectSchema } from "@/lib/api-schemas";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { featuresFor } from "@/lib/site-features";
import { draftKey, loadDraft, saveDraft } from "@/lib/wizard-draft";
import { resolveWizard, wizardDetail, type WizardOverrides } from "@/lib/wizard-model";
import { NewProjectDialog, type LastChoices } from "../new-project-dialog";
import { documentStub, focused, mountOn, node, textOf } from "./test-host";

vi.mock("react", async (original) => (await import("./test-host")).hostHooks(await original<typeof import("react")>()));
vi.mock("react-dom", () => ({ createPortal: (node: ReactNode) => node }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: () => {} }) }));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => children;
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? children : null),
    // Its handlers stay in reach: closing decides where focus goes.
    DialogContent: (props: object) => createElement("section", props),
    DialogHeader: pass,
    DialogFooter: pass,
    DialogTitle: pass,
    DialogDescription: pass,
  };
});
vi.mock("@/components/ui/select", () => ({
  Select: (props: object) => createElement("select", props),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: () => null,
  SelectItem: () => null,
}));

const dict = en as unknown as Dictionary;
const help = helpEn as WizardHelp;
const w = dict.wizard;
const USER = "user-1";

function mount({ lang = "en", lastChoices, d = lang === "id" ? (idDict as unknown as Dictionary) : dict }: { lang?: string; lastChoices?: LastChoices; d?: Dictionary } = {}) {
  const wizard = mountOn(() => createElement(NewProjectDialog, { dict: d, help, lang, userId: USER, lastChoices }));
  return {
    ...wizard,
    submit: async () => {
      const done = (wizard.one("form", (p) => p.onSubmit !== undefined).onSubmit as (e: object) => Promise<void>)({ preventDefault: () => {} });
      wizard.settle();
      await done;
      wizard.settle();
    },
  };
}
type Wizard = ReturnType<typeof mount>;

/** Reads the number and name of the step from the step list. */
const stepOf = (wizard: Wizard) => Number(wizard.one("step list", (p, type) => type === "ol" && String(p["aria-label"]).startsWith("Step"))["aria-label"]!.toString().match(/\d/)![0]);
const next = (wizard: Wizard) => wizard.one("Continue", (p) => p["data-wizard-next"] !== undefined);
const goOn = (wizard: Wizard) => wizard.act(next(wizard), "onClick");
const stillNeeded = (wizard: Wizard) => textOf(wizard.byId("wizard-missing").children);
const needs = (...labels: string[]) => `${w.choice.missingTitle}: ${labels.join(", ")}`;
/** The same on Detail, where the next thing is creating the project. */
const needsToCreate = (...labels: string[]) => `${w.details.missingTitle}: ${labels.join(", ")}`;

function pickType(wizard: Wizard, code: string, features?: string[]) {
  wizard.act(wizard.one(code, (p) => p["data-type-card"] === code), "onClick");
  if (code === "custom") return wizard.press(help.ui.customNext);
  wizard.press(help.ui.chooseFeatures);
  if (!features) wizard.press(w.chooseCore);
  else {
    for (const box of wizard.all((p) => String(p.id).startsWith("feature-") && p.type === "checkbox"))
      if (Boolean(box.checked) !== features.includes(String(box.value))) wizard.tick(String(box.id), !box.checked);
  }
  wizard.press(w.agree);
}
function pickTheme(wizard: Wizard, id: string) {
  wizard.press(w.themeGroups.all);
  wizard.act(wizard.one(id, (p) => p["data-theme-id"] === id), "onClick");
}

/** Steps 1 to 6 for a company site, choosing only what must be chosen. */
function fillIn(wizard: Wizard, stop = 7) {
  const steps = [
    () => {
      pickType(wizard, "company", ["contactForm"]);
      wizard.tick("targets-web");
    },
    () => pickTheme(wizard, "smooth"),
    () => ["design-colorMode-light", "design-navigation-topbar"].forEach((id) => wizard.tick(id)),
    () => ["ux-primaryGoal-contact", "ux-contentLanguages-en"].forEach((id) => wizard.tick(id)),
    () => ["needs-roles-guest", "needs-stack-mode-ai"].forEach((id) => wizard.tick(id)),
    () => ["security-level-basic", "security-data-contact", "security-auth-none"].forEach((id) => wizard.tick(id)),
  ];
  for (const fill of steps.slice(0, stop - 1)) {
    fill();
    goOn(wizard);
  }
  expect(stepOf(wizard)).toBe(stop);
}

const storage = new Map<string, string>();
const fetchMock = vi.fn();
const bodies = (url: string) => fetchMock.mock.calls.filter(([to, init]) => to === url && init?.method === "POST").map(([, init]) => String(init.body));

beforeEach(() => {
  vi.useFakeTimers();
  focused.length = 0;
  storage.clear();
  push.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) =>
    url === "/api/projects" ? new Response(JSON.stringify({ project: { id: "p1" } }), { status: 201 }) : new Response(JSON.stringify({ connected: false, username: null })),
  );
  const listen = { addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", {
    ...listen,
    localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) },
  });
  vi.stubGlobal("document", documentStub());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const autosaved = (wizard: Wizard) => {
  wizard.settle();
  vi.advanceTimersByTime(500);
  return loadDraft(USER)?.overrides;
};

describe("steps that need an answer", () => {
  it("holds Continue back on each step, says what is missing and leads there", () => {
    const wizard = mount();
    const expected: [string[], string][] = [
      [[w.summaryType, w.targets.label], "template"],
      [[w.stepTheme], "theme"],
      [[w.design.colorMode.label, w.design.navigation.label], "design.colorMode"],
      [[w.ux.primaryGoal.label, w.ux.contentLanguages.label], "ux.primaryGoal"],
      [[w.needs.roles.label, w.needs.stack.label], "needs.roles"],
      [[w.security.level.label, w.security.data.label, w.security.auth.label], "security.level"],
    ];
    for (const [i, [labels, first]] of expected.entries()) {
      const step = i + 1;
      if (i > 0) fillInStep(wizard, i);
      expect(stepOf(wizard)).toBe(step);
      expect(stillNeeded(wizard)).toBe(needs(...labels));
      expect(wizard.byId("wizard-missing").role).toBe("status");
      // Dimmed but reachable: a button that is natively disabled is skipped by the keyboard, and its reason with it.
      expect(next(wizard)["aria-disabled"]).toBe(true);
      expect(next(wizard).disabled).toBeFalsy();
      expect(next(wizard)["aria-describedby"]).toBe("wizard-missing");
      goOn(wizard);
      expect(stepOf(wizard)).toBe(step);
      expect(focused.at(-1)).toBe(`[data-field="${first}"]`);
      // The way back is never closed.
      if (step > 1) expect(wizard.button(w.back)["aria-disabled"]).toBeUndefined();
    }
  });
  /** Answers step n and continues. */
  function fillInStep(wizard: Wizard, n: number) {
    if (n === 1) {
      pickType(wizard, "company", ["contactForm"]);
      wizard.tick("targets-web");
    } else if (n === 2) pickTheme(wizard, "smooth");
    else for (const id of { 3: ["design-colorMode-light", "design-navigation-topbar"], 4: ["ux-primaryGoal-contact", "ux-contentLanguages-en"], 5: ["needs-roles-guest", "needs-stack-mode-ai"] }[n as 3 | 4 | 5]) wizard.tick(id);
    expect(stillNeeded(wizard)).toBe("");
    expect(next(wizard)["aria-disabled"]).toBe(false);
    goOn(wizard);
  }

  it("marks the site type as required in the heading of its step only", () => {
    const wizard = mount();
    const heading = () => textOf(wizard.one("heading", (_, type) => type === "h2").children);
    expect(textOf(wizard.byId("type-required").children)).toBe(w.choice.required);
    expect(heading()).toContain(w.typeTitle);
    fillIn(wizard, 2);
    expect(wizard.has("type-required")).toBe(false);
    expect(heading()).toBe(w.themeTitle);
  });

  it("suggests Web without ticking it, needs one platform and may be emptied again", () => {
    const wizard = mount();
    pickType(wizard, "company");
    expect([wizard.byId("targets-web").checked, wizard.byId("targets-mobile").checked]).toEqual([false, false]);
    expect(textOf(wizard.byId("targets-web-badge").children)).toBe(w.choice.recommended);
    expect(stillNeeded(wizard)).toBe(needs(w.targets.label));
    expect(wizard.text()).not.toContain(w.targets.mobileNote);

    wizard.tick("targets-mobile");
    expect(wizard.text()).toContain(w.targets.mobileNote);
    expect(stillNeeded(wizard)).toBe("");
    wizard.tick("targets-mobile", false);
    expect(stillNeeded(wizard)).toBe(needs(w.targets.label));
  });

  it("shows no theme as chosen until one is, while the preview draws the suggestion", () => {
    const wizard = mount();
    pickType(wizard, "news");
    wizard.tick("targets-web");
    goOn(wizard);
    const pressed = () => wizard.all((p) => p["data-theme-id"] !== undefined && p["aria-pressed"] === true).map((p) => p["data-theme-id"]);
    const suggested = resolveWizard({ template: "news" }, dict).theme!.themeId;
    expect(pressed()).toEqual([]);
    const notice = fmt(w.themeNotChosen, { theme: w.themes[suggested].name });
    expect(wizard.text()).toContain(notice);
    expect(wizard.text()).toContain(fmt(w.previewLabel.split(",")[0], { theme: w.themes[suggested].name }));
    expect(wizard.all((p) => p["data-palette-id"] !== undefined)).toEqual([]);

    pickTheme(wizard, "minimal");
    expect(pressed()).toEqual(["minimal"]);
    expect(wizard.text()).not.toContain(notice);
    expect(wizard.all((p) => p["data-palette-id"] !== undefined)).toHaveLength(3);
    expect(stillNeeded(wizard)).toBe("");
  });

  it("keeps visited steps in reach from the step list, marked while something is missing there", () => {
    const wizard = mount();
    fillIn(wizard, 4);
    const label = fmt(w.backToStep, { n: 3, name: w.stepDesign });
    wizard.press(label);
    expect(stepOf(wizard)).toBe(3);
    wizard.press(fmt(w.backToStep, { n: 1, name: w.stepType }));
    pickType(wizard, "blog");
    wizard.press(`${fmt(w.backToStep, { n: 4, name: w.stepUx })}. ${needs(w.ux.primaryGoal.label, w.ux.contentLanguages.label)}`);
    expect(stepOf(wizard)).toBe(4);
    // What was chosen still fits another type.
    wizard.press(label);
    expect(wizard.byId("design-navigation-topbar").checked).toBe(true);
    expect(wizard.all((p) => p.onClick !== undefined && String(p["aria-label"]).startsWith("Back to step 6"))).toEqual([]);
  });

  it("keeps the layout style that was picked, also when that is leaving it to the AI, and says when the type fixes its pages", () => {
    const layoutFor = (code: string, layoutId?: string) => {
      const wizard = mount();
      pickType(wizard, code);
      wizard.tick("targets-web");
      goOn(wizard);
      const cards = wizard.all((p) => p["data-layout-id"] !== undefined);
      if (layoutId) wizard.act(cards.find((p) => p["data-layout-id"] === layoutId)!, "onClick");
      const draft = autosaved(wizard)?.layoutId;
      storage.clear();
      return { cards: cards.length, draft };
    };
    expect(layoutFor("news", "visual")).toEqual({ cards: 4, draft: "visual" });
    expect(layoutFor("news", "auto")).toEqual({ cards: 4, draft: "auto" });
    expect(layoutFor("news")).toEqual({ cards: 4, draft: undefined });
    expect(layoutFor("saas")).toEqual({ cards: 0, draft: undefined });
    saveDraft(USER, { step: 2, overrides: { template: "saas", layoutId: "visual" } });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    expect(wizard.text()).toContain(w.adjustments.title);
  });

  /** The bars that stick to the bottom of a phone; the page keeps focused fields clear of the ones with the marker. */
  function expectOneBar(wizard: Wizard) {
    const bars = wizard.all((p) => /(^|[\s:])sticky/.test(String(p.className)) && !String(p.className).includes("lg:sticky"));
    expect(bars).toHaveLength(1);
    expect(wizard.all((p) => p["data-wizard-footer"] !== undefined)).toEqual(bars);
  }

  it("has one footer on every step", () => {
    for (const step of [1, 2, 3, 4, 5, 6, 7]) {
      saveDraft(USER, { step, overrides: { template: "company" } });
      const wizard = mount();
      wizard.press(w.draft.resumeButton);
      expect(stepOf(wizard)).toBe(step);
      expectOneBar(wizard);
      expect(wizard.byId("wizard-missing")).toBeDefined();
    }
    // The question about the user's texts takes its place.
    saveDraft(USER, { step: 1, overrides: { template: "company", description: "Mine" } });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    pickType(wizard, "blog");
    expect(wizard.has("wizard-missing")).toBe(false);
    expectOneBar(wizard);
  });

  it("offers no way past the steps", () => {
    expect(JSON.stringify([en.wizard, idDict.wizard])).not.toMatch(/"(skipToDetails|quickDefault)"/);
    const wizard = mount();
    fillIn(wizard, 3);
    expect(wizard.all((p) => p["data-wizard-next"] !== undefined)).toHaveLength(1);
  });
});

describe("creating the project", () => {
  it("shows exactly the body it sends, for the choices made on every step", async () => {
    const wizard = mount();
    fillIn(wizard);
    const shown = () => wizard.all((p) => p["data-payload-preview"] !== undefined).map((p) => textOf(p.children));
    expect(shown()).toEqual([]);
    expect(wizard.text()).toContain(w.details.payloadBlocked);
    expect(stillNeeded(wizard)).toBe(needsToCreate(dict.dashboard.name));

    wizard.type("name", "  Sari's Bakery ");
    wizard.type("description", "Bread & cake");
    wizard.type("idea-problem", "Queues");
    wizard.type("uiPreferences", "Warm");
    wizard.type("githubPat", "ghp_secret");
    expect(stillNeeded(wizard)).toBe("");
    const [preview] = shown();
    expect(wizard.text()).not.toContain(w.details.payloadBlocked);
    await wizard.submit();

    const [body] = bodies("/api/projects");
    expect(JSON.stringify(JSON.parse(body), null, 2)).toBe(preview);
    expect(preview).not.toMatch(/ghp_secret|github|hosting/i);
    const sent = createProjectSchema.strict().parse(JSON.parse(body));
    expect(sent).toMatchObject({
      name: "Sari's Bakery",
      description: "Bread & cake",
      template: "company",
      features: ["contactForm"],
      targets: ["web"],
      uiPreferences: "Warm",
      outputLanguage: "en",
      theme: { themeId: "smooth", layoutId: "auto" },
      idea: { problem: "Queues" },
    });
    expect(sent.scopeRequirements).toContain(`, for ${w.targets.items.web.name}.`);
    expect(bodies("/api/user/github")).toEqual([JSON.stringify({ pat: "ghp_secret" })]);
    expect(push).toHaveBeenCalledWith("/en/studio/p1/analysis");
  });

  it("clears the draft once the project exists and keeps it when creating fails", async () => {
    const wizard = mount();
    fillIn(wizard);
    wizard.type("name", "Sari");
    expect(autosaved(wizard)?.name).toBe("Sari");
    fetchMock.mockImplementation(async () => new Response("{}", { status: 500 }));
    await wizard.submit();
    expect(wizard.text()).toContain(dict.dashboard.failedCreateProject);
    expect(storage.has(draftKey(USER))).toBe(true);
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ project: { id: "p1" } }), { status: 201 }));
    await wizard.submit();
    expect(storage.has(draftKey(USER))).toBe(false);
    expect(autosaved(wizard)).toBeUndefined();
  });

  describe("only once", () => {
    const alerts = (wizard: Wizard) => wizard.all((p) => p.role === "alert").map((p) => textOf(p.children));
    const ready = () => {
      const wizard = mount();
      fillIn(wizard);
      wizard.type("name", "Sari");
      return wizard;
    };
    const create = (wizard: Wizard) => wizard.one("submit", (p) => p.type === "submit");

    it("sends nothing more after it succeeded, and stays busy while the studio opens", async () => {
      const wizard = ready();
      expect(textOf(create(wizard).children)).toBe(w.createProject);
      await wizard.submit();
      expect([create(wizard)["aria-disabled"], create(wizard)["aria-busy"]]).toEqual([true, true]);
      await wizard.submit();
      expect(bodies("/api/projects")).toHaveLength(1);
      expect(push).toHaveBeenCalledTimes(1);
    });

    it("sends nothing more while it is still running", async () => {
      const wizard = ready();
      await Promise.all([wizard.submit(), wizard.submit()]);
      expect(bodies("/api/projects")).toHaveLength(1);
      wizard.settle();
      expect([create(wizard)["aria-disabled"], create(wizard)["aria-busy"]]).toEqual([true, true]);
    });

    it("can be tried again after any failure, which is announced in the footer", async () => {
      const wizard = ready();
      wizard.type("githubPat", "ghp_x");
      const ok = fetchMock.getMockImplementation()!;
      const failures: [string, string][] = [
        ["/api/user/github", dict.studio.requestFailed],
        ["/api/projects", dict.dashboard.failedCreateProject],
      ];
      for (const [url, message] of failures) {
        fetchMock.mockImplementation(async (to: string, init?: RequestInit) => (to === url && init?.method === "POST" ? new Response("{}", { status: 500 }) : ok(to, init)));
        await wizard.submit();
        expect(alerts(wizard)).toEqual([message]);
        const footer = wizard.one("footer", (p) => p["data-wizard-footer"] !== undefined);
        expect(textOf(footer.children)).toContain(message);
        expect([create(wizard)["aria-disabled"], create(wizard)["aria-busy"]]).toEqual([false, false]);
      }
      fetchMock.mockImplementation(ok);
      await wizard.submit();
      expect(alerts(wizard)).toEqual([]);
      expect(bodies("/api/projects")).toHaveLength(2);
      expect(push).toHaveBeenCalledTimes(1);
    });

    it("leads on to the project when only connecting the repo failed, from every step", async () => {
      const wizard = ready();
      wizard.act(wizard.one("connect now", (p) => p.role === "radio" && textOf(p.children) === dict.dashboard.githubRepoNow), "onClick");
      wizard.type("githubNewRepo", "sari");
      const ok = fetchMock.getMockImplementation()!;
      fetchMock.mockImplementation(async (to: string, init?: RequestInit) => (to === "/api/projects/p1/github" ? new Response("{}", { status: 500 }) : ok(to, init)));
      await wizard.submit();
      const footer = () => textOf(wizard.one("footer", (p) => p["data-wizard-footer"] !== undefined).children);
      expect(alerts(wizard)).toEqual([dict.dashboard.githubRepoFailed.replace("{error}", dict.studio.requestFailed)]);
      expect(footer()).toContain(alerts(wizard)[0]);
      expect(focused.at(-1)).toBe("[data-wizard-footer]");
      await wizard.submit();
      expect(bodies("/api/projects")).toHaveLength(1);
      wizard.press(fmt(w.backToStep, { n: 3, name: w.stepDesign }));
      expect(footer()).toContain(dict.dashboard.githubRepoContinue);
      wizard.press(dict.dashboard.githubRepoContinue);
      expect(push).toHaveBeenCalledWith("/en/studio/p1/analysis");
    });
  });

  it("sends nothing before Detail or while something is missing, not even the token", async () => {
    const wizard = mount();
    await wizard.submit();
    fillIn(wizard, 3);
    await wizard.submit();
    expect(focused).not.toContain('[data-field="details.missing"]');
    ["design-colorMode-light", "design-navigation-topbar"].forEach((id) => wizard.tick(id));
    goOn(wizard);
    wizard.press(fmt(w.backToStep, { n: 1, name: w.stepType }));

    const unfinished = mount({ lastChoices: { ...LAST, targets: [] } });
    unfinished.press(fmt(w.lastProject, { type: dict.dashboard.templateCompany }));
    unfinished.type("name", "Sari");
    unfinished.type("githubPat", "ghp_secret");
    const create = unfinished.one("submit", (p) => p.type === "submit");
    expect([create["aria-disabled"], create["aria-describedby"]]).toEqual([true, "wizard-missing"]);
    await unfinished.submit();
    expect(focused.at(-1)).toBe('[data-field="details.missing"]');
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toEqual([]);
    unfinished.press(fmt(w.details.missingLink, { step: w.stepType }));
    expect(stepOf(unfinished)).toBe(1);
  });

  it("starts the content language from the interface, and sends the last project's when its choices are used", () => {
    const last = fmt(idDict.wizard.lastProject, { type: idDict.dashboard.templateCompany });
    const languageOf = (wizard: Wizard) => wizard.one("language", (p, type) => type === "select" && p.name === "outputLanguage").value;
    saveDraft(USER, { step: 7, overrides: { template: "blog" } });
    const own = mount({ lang: "id" });
    own.press(idDict.wizard.draft.resumeButton);
    expect(languageOf(own)).toBe("id");
    // Not a choice of the user's, so not in the draft either.
    expect(autosaved(own)).toEqual({ template: "blog" });

    const again = mount({ lang: "id", lastChoices: { ...LAST, outputLanguage: "en" } });
    again.press(last);
    expect(languageOf(again)).toBe("en");
  });
});

const saved = resolveWizard(
  {
    template: "company",
    features: ["contactForm"],
    targets: ["web"],
    theme: { themeId: "smooth", paletteId: "smooth-peach" },
    layoutId: "editorial",
    design: { colorMode: "dark", navigation: "sidebar", brand: { name: "Old brand", tagline: "Old line", logo: "later" } },
    ux: { primaryGoal: "contact", devicePriority: "equal", contentLanguages: ["en"], tone: "casual" },
    needs: { roles: ["guest"], customRoles: ["Baker"], stack: { mode: "ai" } },
    security: { level: "standard", data: ["contact"], auth: ["emailPassword"], controls: { "baseline.httpsHeaders": "waived" }, aiNotes: ["Rotate keys"] },
    name: "Old",
  },
  dict,
).payload!;
const LAST: LastChoices = { ...saved, theme: saved.theme };

describe("the last project's choices", () => {
  const use = (last: LastChoices) => {
    const wizard = mount({ lastChoices: last });
    wizard.press(fmt(w.lastProject, { type: dict.dashboard.templateCompany }));
    return wizard;
  };

  it("bring the preferences to Detail without the brand, texts, accepted risks and AI notes", () => {
    const wizard = use(LAST);
    expect(stepOf(wizard)).toBe(7);
    expect(stillNeeded(wizard)).toBe(needsToCreate(dict.dashboard.name));
    wizard.type("name", "New");
    const sent = JSON.parse(textOf(wizard.one("payload", (p) => p["data-payload-preview"] !== undefined).children));
    expect(sent.designPrefs).toEqual({ ...saved.designPrefs, brand: { name: "", tagline: "", logo: "later" } });
    expect([sent.uxPrefs, sent.needs, sent.theme]).toEqual([saved.uxPrefs, saved.needs, saved.theme]);
    expect(sent.security.waived).toEqual([]);
    expect(sent.security.controls).toContain("baseline.httpsHeaders");
    expect(sent.security.aiNotes).toEqual([]);
    // Written from the choices anew, never taken from that project.
    expect(sent.idea).toMatchObject({ problem: expect.any(String), mvp: expect.any(String) });
    expect(sent.idea).not.toHaveProperty("value");
    expect(JSON.stringify(sent)).not.toMatch(/Old|Rotate/);
  });

  it("list what is missing with a link per step", () => {
    const wizard = use({ ...LAST, designPrefs: null, security: null });
    expect(stillNeeded(wizard)).toBe(needsToCreate(w.design.colorMode.label, w.design.navigation.label, w.security.level.label, w.security.data.label, w.security.auth.label, dict.dashboard.name));
    // What is still open is not passed off as an automatic answer.
    const row = wizard.one("row", (p) => p["data-detail-row"] === "design.colorMode");
    expect(textOf(row.children)).toContain(w.notFilled);
    wizard.press(fmt(w.details.missingLink, { step: dict.dashboard.name }));
    expect(focused.at(-1)).toBe("#name");
    wizard.press(fmt(w.details.missingLink, { step: w.stepSecurity }));
    expect(stepOf(wizard)).toBe(6);
  });
});

describe("another site type or other features", () => {
  const own: WizardOverrides = {
    template: "e-commerce",
    features: ["cart", "checkout", "promoCodes"],
    targets: ["web"],
    theme: { themeId: "minimal", paletteId: "minimal-ink" },
    layoutId: "visual",
    design: { colorMode: "dark" },
    ux: { tone: "casual" },
    needs: { roles: ["guest"], laterFeatures: ["promoCodes"] },
    security: { level: "strict" },
    idea: { problem: "Queues" },
    name: "Sari",
    outputLanguage: "id",
  };
  const reopen = (overrides: WizardOverrides, step: number) => {
    saveDraft(USER, { step, overrides, visited: [1, 2, 3, 4, 5, 6, 7] });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    return wizard;
  };
  const kept = { targets: own.targets, theme: own.theme, layoutId: own.layoutId, idea: own.idea, name: own.name, outputLanguage: own.outputLanguage };

  it("start the roles and the security step over and keep the rest", () => {
    const wizard = reopen(own, 1);
    pickType(wizard, "blog");
    const { security, ...rest } = own;
    expect(security).toBeDefined();
    // What does not fit a blog is left out by the resolver, so it is there again when it fits.
    expect(autosaved(wizard)).toEqual({ ...rest, needs: { laterFeatures: ["promoCodes"] }, template: "blog", features: featuresFor("blog").filter((f) => f.core).map((f) => f.id) });
    wizard.press(fmt(w.backToStep, { n: 3, name: w.stepDesign }) + `. ${needs(w.design.navigation.label)}`);
    expect(wizard.byId("design-colorMode-dark").checked).toBe(true);
    wizard.press(`${fmt(w.backToStep, { n: 5, name: w.stepNeeds })}. ${needs(w.needs.roles.label, w.needs.stack.label)}`);
    expect(wizard.byId("needs-roles-guest").checked).toBe(false);
    wizard.press(`${fmt(w.backToStep, { n: 6, name: w.stepSecurity })}. ${needs(w.security.level.label, w.security.data.label, w.security.auth.label)}`);
    expect(wizard.all((p) => p.name === "security-level" && p.checked === true)).toEqual([]);

    // Other features of the same type clear nothing: what no longer fits is only left out, and reported.
    const other = reopen(own, 1);
    pickType(other, "e-commerce", ["cart"]);
    expect(autosaved(other)).toEqual({ ...own, features: ["cart"] });
    expect(other.has("type-reset-undo")).toBe(false);

    const same = reopen(own, 1);
    pickType(same, "e-commerce", own.features);
    expect(autosaved(same)).toEqual(own);
  });

  describe("the notice of what another type changed", () => {
    /** One choice does not fit a blog or the news, and roles and security were chosen. */
    const said = `${w.typeReset} ${fmt(w.typeDropped, { n: 1 })} ${fmt(w.typeRolesCleared, { names: "Guest" })} ${w.typeSecurityCleared}`;
    const notice = (wizard: Wizard) => textOf(wizard.byId("type-reset").children);
    const undo = (wizard: Wizard) => wizard.act(wizard.byId("type-reset-undo"), "onClick");

    it("says so and takes it back, over several types if need be", () => {
      const wizard = reopen(own, 1);
      expect([wizard.byId("type-reset").role, notice(wizard)]).toEqual(["status", ""]);
      pickType(wizard, "blog");
      expect(notice(wizard)).toBe(said);
      pickType(wizard, "news");
      expect(notice(wizard)).toBe(said);
      wizard.tick("targets-mobile");
      undo(wizard);
      // The platform was changed afterwards, so it stays.
      expect(autosaved(wizard)).toEqual({ ...own, targets: ["web", "mobile"] });
      expect(notice(wizard)).toBe(w.typeRestored);
      expect(wizard.has("type-reset-undo")).toBe(false);
      // Focus went to the bar, which says what it is.
      expect(focused.at(-1)).toBe("[data-wizard-footer]");
      const target = wizard.one("bar", (p) => p["data-wizard-footer"] !== undefined);
      expect([target.role, target["aria-label"], target.tabIndex]).toEqual(["group", w.footerLabel, -1]);
      // Said once: the next change or step has news of its own.
      pickType(wizard, "blog");
      expect(notice(wizard)).toBe(said);
      undo(wizard);
      goOn(wizard);
      wizard.press(fmt(w.backToStep, { n: 1, name: w.stepType }));
      expect(notice(wizard)).toBe("");
    });

    it("names every choice that no longer fits with its reason, as its step does, and brings back accepted risks too", () => {
      const full: WizardOverrides = {
        ...own, ux: { tone: "casual", primaryGoal: "buy" }, needs: { roles: ["guest", "customer"], customRoles: ["Cashier"], integrations: ["payment"], laterFeatures: ["promoCodes"] },
        security: { level: "strict", auth: ["emailPassword"], controls: { "baseline.httpsHeaders": "waived" } },
      };
      const wizard = reopen(full, 1);
      expect(wizard.has("type-reset-list")).toBe(false);
      pickType(wizard, "blog");
      const list = textOf(wizard.byId("type-reset-list").children);
      expect(notice(wizard)).toContain(fmt(w.typeRolesCleared, { names: "Guest, Customer, Cashier" }));
      const { ux, needs: n, locks, features } = w;
      const payment = fmt(w.adjustments.kept, { names: n.integrations.items.payment.name });
      expect(notice(wizard)).toContain(payment);
      const texts = [
        `${ux.primaryGoal.label}: ${ux.primaryGoal.items.buy.name} → ${ux.primaryGoal.items.read.name} (Choose the feature ${features.common.qrisPayment.name})`,
        `${n.later.label}: ${features.ecommerce.promoCodes.name} → ${w.details.noValue} (${locks.laterFeature})`,
      ];
      for (const text of [...texts, fmt(w.typeResetList, { n: 2 })]) expect(list).toContain(text);
      expect(list).not.toContain(ux.tone.label);
      undo(wizard);
      expect(wizard.has("type-reset-list")).toBe(false);
      expect(autosaved(wizard)).toEqual(full);

      pickType(wizard, "blog");
      wizard.act(wizard.one("step 5", (p) => String(p["aria-label"]).startsWith(fmt(w.backToStep, { n: 5, name: w.stepNeeds }))), "onClick");
      for (const text of [w.adjustments.title, texts[1]]) expect(wizard.text()).toContain(text);
      expect(wizard.text()).not.toContain(payment);
      const detail = reopen({ ...full, template: "blog", features: ["posts"] }, 7);
      expect(detail.text()).toContain(payment);
    });

    it("is left out when nothing went, and only says what did", () => {
      const nothing = reopen({ template: "e-commerce", targets: ["web"], theme: own.theme, design: own.design, ux: { flows: [] } }, 1);
      pickType(nothing, "blog");
      expect(notice(nothing)).toBe("");
      expect(nothing.has("type-reset-undo")).toBe(false);

      // A list that was emptied is a choice.
      const cleared = reopen({ template: "e-commerce", security: { ops: [] } }, 1);
      pickType(cleared, "blog");
      expect(notice(cleared)).toBe(`${w.typeReset} ${w.typeSecurityCleared}`);
      expect(cleared.has("type-reset-list")).toBe(false);

      const dropped = reopen({ template: "e-commerce", ux: { primaryGoal: "buy" } }, 1);
      pickType(dropped, "blog");
      expect(notice(dropped)).toBe(`${w.typeReset} ${fmt(w.typeDropped, { n: 1 })}`);
      // Back at the first type everything fits again.
      pickType(dropped, "e-commerce");
      expect(notice(dropped)).toBe("");
    });

    it("says at the first type again what is still empty, and brings it back", () => {
      const wizard = reopen(own, 1);
      pickType(wizard, "blog");
      pickType(wizard, "e-commerce", own.features);
      expect(notice(wizard)).toBe(`${w.typeBack} ${fmt(w.typeRolesEmpty, { names: "Guest" })} ${w.typeSecurityEmpty}`);
      undo(wizard);
      expect(autosaved(wizard)).toEqual(own);
    });

    it("brings back the platform an API took away, and leaves one that was changed since", () => {
      const phone: WizardOverrides = { ...own, targets: ["mobile"] };
      const wizard = reopen(phone, 1);
      pickType(wizard, "rest-api");
      wizard.tick("targets-web");
      undo(wizard);
      expect(autosaved(wizard)).toEqual(phone);
      // Also over another type after it.
      pickType(wizard, "rest-api");
      wizard.tick("targets-web");
      pickType(wizard, "blog");
      undo(wizard);
      expect(autosaved(wizard)).toEqual(phone);
      // Ticked where nothing forced it, so it stays.
      pickType(wizard, "rest-api");
      pickType(wizard, "blog");
      wizard.tick("targets-web");
      undo(wizard);
      expect(autosaved(wizard)?.targets).toEqual(["mobile", "web"]);

      const both = reopen({ ...own, targets: ["web", "mobile"] }, 1);
      pickType(both, "rest-api");
      undo(both);
      expect(autosaved(both)?.targets).toEqual(["web", "mobile"]);
      // Unticked by the user on the way: undo does not bring it back.
      pickType(both, "rest-api");
      pickType(both, "blog");
      both.tick("targets-mobile", false);
      undo(both);
      expect(autosaved(both)).toEqual({ ...own, targets: ["web"] });
    });

    it("goes away when dismissed or when step 1 is left", () => {
      const wizard = reopen(own, 1);
      pickType(wizard, "blog");
      wizard.act(wizard.byId("type-reset-dismiss"), "onClick");
      expect(notice(wizard)).toBe("");
      expect(autosaved(wizard)?.template).toBe("blog");
      pickType(wizard, "news");
      expect(notice(wizard)).toBe("");

      const left = reopen(own, 1);
      pickType(left, "blog");
      goOn(left);
      left.press(fmt(w.backToStep, { n: 1, name: w.stepType }));
      expect(notice(left)).toBe("");
    });

    it("stands beside the question about the texts, and taking it back answers that too", () => {
      const texts: WizardOverrides = { ...own, description: "Mine", requirements: "My list" };
      const wizard = reopen(texts, 1);
      pickType(wizard, "blog");
      expect(wizard.text()).toContain(w.replaceDescConfirm);
      expect(notice(wizard)).toBe(said);
      undo(wizard);
      expect(wizard.text()).not.toContain(w.replaceDescConfirm);
      expect(autosaved(wizard)).toEqual(texts);

      // Answered first: the notice stays until the user goes on, and still brings the replaced texts back.
      pickType(wizard, "blog");
      wizard.press(w.replaceDescReplace);
      expect(stepOf(wizard)).toBe(1);
      expect(autosaved(wizard)).not.toHaveProperty("description");
      undo(wizard);
      expect(autosaved(wizard)).toEqual(texts);
    });
  });

  it("move focus to the question about the texts once the feature list has closed", () => {
    const wizard = reopen({ ...own, description: "Mine" }, 1);
    wizard.act(wizard.one("blog", (p) => p["data-type-card"] === "blog"), "onClick");
    wizard.press(help.ui.chooseFeatures);
    const { onCloseAutoFocus } = wizard.one("dialog", (p) => p.onCloseAutoFocus !== undefined);
    expect(onCloseAutoFocus).toBeDefined();
    wizard.press(w.chooseCore);
    wizard.press(w.agree);
    const prevented = vi.fn();
    (onCloseAutoFocus as (e: object) => void)({ preventDefault: prevented });
    expect(focused.at(-1)).toBe("[data-replace-keep]");
    expect(prevented).toHaveBeenCalled();
    expect(wizard.one("keep", (p) => p["data-replace-keep"] !== undefined).children).toBe(w.replaceDescKeep);
  });

  it("from Detail only change the features; what no longer fits is reported", () => {
    const wizard = reopen(own, 7);
    wizard.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    for (const box of wizard.all((p) => p.type === "checkbox" && p.value === "promoCodes")) wizard.tick(String(box.id), false);
    wizard.press(w.agree);
    expect(stepOf(wizard)).toBe(7);
    expect(autosaved(wizard)).toEqual({ ...own, features: ["cart", "checkout"] });
    expect(wizard.text()).toContain(w.adjustments.title);
    expect(wizard.text().split(w.adjustments.title)).toHaveLength(2);
  });

  it("say on Detail what each choice needs that no longer fits, and bring it back with the platform or feature", () => {
    const full: WizardOverrides = {
      ...own, targets: ["web", "mobile"], design: { ...own.design, navigation: "bottomNav" }, ux: { ...own.ux, primaryGoal: "buy", flows: ["guestCheckout"] },
    };
    const wizard = reopen(full, 1);
    // Its label goes on with what is missing there.
    const goTo = (n: number, name: string) => wizard.act(wizard.one(name, (p) => String(p["aria-label"]).startsWith(fmt(w.backToStep, { n, name }))), "onClick");
    expect(wizard.text()).not.toContain(w.adjustments.title);
    wizard.tick("targets-mobile", false);
    pickType(wizard, "e-commerce", ["cart"]);
    goTo(7, w.stepDetails);
    const { ecommerce } = w.features;
    const flow = w.ux.flows.items.guestCheckout.name;
    for (const text of [
      `${w.design.navigation.items.bottomNav.name} → ${w.design.navigation.items.hamburger.name} (${w.locks.needsMobile})`,
      `${w.ux.flows.label}: ${flow} → ${w.details.noValue} (Choose the feature ${ecommerce.checkout.name} or ${ecommerce.orders.name})`,
      `${w.needs.later.label}: ${ecommerce.promoCodes.name} → ${w.details.noValue} (${w.locks.laterFeature})`,
    ]) expect(wizard.text()).toContain(text);
    expect(autosaved(wizard)).toEqual({ ...full, targets: ["web"], features: ["cart"] });

    goTo(1, w.stepType);
    wizard.tick("targets-mobile");
    pickType(wizard, "e-commerce", own.features);
    goTo(7, w.stepDetails);
    expect(wizard.text()).not.toContain(w.adjustments.title);
    expect(autosaved(wizard)).toEqual(full);
  });

  it("follow the preset text until the user writes their own, and then ask before replacing it", () => {
    const wizard = mount();
    pickType(wizard, "company");
    // The type's own text is worked out, not stored as if the user had written it.
    expect(autosaved(wizard)).not.toHaveProperty("description");
    pickType(wizard, "blog");
    expect(wizard.text()).not.toContain(w.replaceDescConfirm);

    for (const [answer, description, requirements] of [[w.replaceDescKeep, "Mine", "My list"], [w.replaceDescReplace, undefined, undefined]] as const) {
      const typed = reopen({ ...kept, template: "e-commerce", description: "Mine", requirements: "My list" }, 1);
      pickType(typed, "blog");
      expect(typed.text()).toContain(w.replaceDescConfirm);
      expect(autosaved(typed)).toMatchObject({ template: "blog", description: "Mine", requirements: "My list" });
      expect(typed.all((p) => p["data-wizard-next"] !== undefined)).toEqual([]);
      typed.press(answer);
      expect(stepOf(typed)).toBe(2);
      const after = autosaved(typed);
      expect([after?.description, after?.requirements]).toEqual([description, requirements]);
    }
  });

  it("do not carry an unanswered platform question past step 1", () => {
    const wizard = reopen({ ...own, targets: [], description: "Mine" }, 1);
    pickType(wizard, "blog");
    wizard.press(w.replaceDescKeep);
    expect(stepOf(wizard)).toBe(1);
    expect(focused.at(-1)).toBe('[data-field="targets"]');
  });
});

describe("the draft", () => {
  it("holds only the user's own choices and the way back, never the token", () => {
    const wizard = mount();
    expect(autosaved(wizard)).toBeUndefined();
    fillIn(wizard, 3);
    wizard.tick("design-navigation-topbar");
    expect(autosaved(wizard)).toEqual({
      template: "company",
      features: ["contactForm"],
      targets: ["web"],
      // The palette was not picked, so it is not the user's.
      theme: { themeId: "smooth", paletteId: "" },
      design: { navigation: "topbar" },
    });
    expect(loadDraft(USER)).toMatchObject({ step: 3, visited: [1, 2, 3] });

    const again = mount();
    again.press(w.draft.resumeButton);
    expect(stepOf(again)).toBe(3);
    // The colour mode was never chosen.
    expect(stillNeeded(again)).toBe(needs(w.design.colorMode.label));
  });

  it("never stores the token", () => {
    const wizard = mount({ lastChoices: LAST });
    wizard.press(fmt(w.lastProject, { type: dict.dashboard.templateCompany }));
    wizard.type("name", "New");
    wizard.type("githubPat", "ghp_secret");
    expect(autosaved(wizard)?.name).toBe("New");
    expect([...storage.values()].join()).not.toContain("ghp_secret");
  });

  it("brings the bottom bar back when Mobile is switched on again after resuming", () => {
    saveDraft(USER, { step: 3, overrides: { template: "company", features: ["profile"], targets: ["web"], design: { navigation: "bottomNav" } }, visited: [1, 2, 3] });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    expect(wizard.byId("design-navigation-hamburger").checked).toBe(true);
    wizard.press(fmt(w.backToStep, { n: 1, name: w.stepType }));
    wizard.tick("targets-mobile");
    wizard.press(`${fmt(w.backToStep, { n: 3, name: w.stepDesign })}. ${needs(w.design.colorMode.label)}`);
    expect(wizard.byId("design-navigation-bottomNav").checked).toBe(true);
  });

  it("keeps emptied content languages, and an accepted risk", () => {
    const own: WizardOverrides = { template: "company", ux: { contentLanguages: [], tone: "casual", primaryGoal: "contact" }, security: { controls: { "baseline.httpsHeaders": "waived" } } };
    saveDraft(USER, { step: 4, overrides: own, visited: [4] });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    expect(stillNeeded(wizard)).toBe(needs(w.ux.contentLanguages.label));
    expect([wizard.byId("ux-tone-casual").checked, wizard.byId("ux-primaryGoal-contact").checked]).toEqual([true, true]);
    expect(autosaved(wizard)).toEqual(own);
  });

  it("is left alone until the user decides, says so, and is gone after Start new", () => {
    saveDraft(USER, { step: 2, overrides: { template: "blog" } });
    const wizard = mount();
    expect(wizard.text()).toContain(w.draft.unsaved);
    pickType(wizard, "company");
    expect(autosaved(wizard)).toEqual({ template: "blog" });
    wizard.press(w.draft.startNew);
    expect(autosaved(wizard)?.template).toBe("company");
    const fresh = mount();
    fresh.press(w.draft.startNew);
    expect(storage.size).toBe(0);
  });
});

describe("Detail", () => {
  const open = (overrides: WizardOverrides) => {
    saveDraft(USER, { step: 7, overrides });
    const wizard = mount();
    wizard.press(w.draft.resumeButton);
    return wizard;
  };
  const complete: WizardOverrides = { ...resolveOverrides(), name: "Sari" };
  function resolveOverrides(): WizardOverrides {
    return {
      template: "company",
      features: ["contactForm"],
      targets: ["web"],
      theme: { themeId: "smooth", paletteId: "smooth-peach" },
      design: { colorMode: "light", navigation: "topbar" },
      ux: { primaryGoal: "contact", contentLanguages: ["en"] },
      needs: { roles: ["guest"], stack: { mode: "ai" } },
      security: { level: "basic", data: ["contact"], auth: ["none"] },
    };
  }

  it("shows every value of every section with its source, and the reason only for automatic ones", () => {
    const wizard = open(complete);
    const sections = wizardDetail(resolveWizard(complete, dict), dict);
    const source = { user: w.details.sourceUser, auto: w.details.sourceAuto, adjusted: w.details.sourceAdjusted };
    expect(wizard.all((p) => p["data-detail-section"] !== undefined).map((p) => p["data-detail-section"])).toEqual(sections.map((s) => s.id));
    for (const row of sections.flatMap((s) => s.rows)) {
      const text = textOf(wizard.one(row.key, (p) => p["data-detail-row"] === row.key).children);
      expect(text, row.key).toContain(row.label);
      expect(text, row.key).toContain(row.value.length > 140 ? row.value.slice(0, 60).split("\n")[0] : row.value.replaceAll("\n", " · "));
      expect(text, row.key).toContain(source[row.source]);
      if (row.source === "auto" && row.reason) expect(text, row.key).toContain(row.reason);
    }
  });

  it("folds the sections, each with a line that sums it up, and opens them all at once", () => {
    const wizard = open(complete);
    const details = () => wizard.all((p) => p["data-detail-section"] !== undefined);
    expect(details().every((p) => p.open === false)).toBe(true);
    const summary = (id: string) => textOf(wizard.one(id, (p) => p["data-detail-brief"] === id).children);
    expect(summary("design")).toBe(`${w.design.colorMode.items.light.name} · ${w.design.navigation.items.topbar.name}`);
    expect(summary("theme")).toContain(w.themes.smooth.name);
    wizard.press(w.details.openAll);
    expect(details().every((p) => p.open === true)).toBe(true);
    wizard.press(w.details.closeAll);
    expect(details().every((p) => p.open === false)).toBe(true);
  });

  it("leads from each section to where it is changed", () => {
    const { sections } = w.details;
    for (const [title, step] of [[sections.basics, 1], [sections.theme, 2], [sections.design, 3], [sections.ux, 4], [sections.needs, 5], [sections.security, 6]] as const) {
      const wizard = open(complete);
      wizard.press(`${w.summaryEdit}: ${title}`);
      expect(stepOf(wizard), title).toBe(step);
    }
    const wizard = open(complete);
    wizard.press(`${w.summaryEdit}: ${sections.notes}`);
    expect([stepOf(wizard), focused.at(-1)]).toEqual([7, "#scopeRequirements"]);
  });

  it("shortens a long text in the overview and keeps all of it in the field", () => {
    const long = "Lorem ipsum ".repeat(40);
    const wizard = open({ ...complete, requirements: long });
    const row = textOf(wizard.one("requirements", (p) => p["data-detail-row"] === "requirements").children);
    expect(row).toContain("…");
    expect(row.length).toBeLessThan(260);
    expect(wizard.byId("scopeRequirements").value).toBe(long);
  });

  it("gives a changed or cleared description back to the site type", () => {
    const wizard = open(complete);
    const automatic = resolveWizard(complete, dict).description;
    const reset = `${w.choice.reset}: ${dict.dashboard.description}`;
    expect(wizard.all((p) => p["aria-label"] === reset)).toEqual([]);
    wizard.type("description", "");
    expect(wizard.byId("description").value).toBe("");
    wizard.press(reset);
    expect(wizard.byId("description").value).toBe(automatic);
    expect(autosaved(wizard)).not.toHaveProperty("description");
    // A custom site has no text to go back to.
    const custom = open({ ...complete, template: "custom", features: undefined, description: "Mine" });
    expect(custom.all((p) => p["aria-label"] === reset)).toEqual([]);
  });

  it("asks for the name first, marked as required", () => {
    const wizard = open({ ...complete, name: undefined });
    expect(textOf(wizard.byId("name-badge").children)).toBe(w.choice.required);
    const order = wizard.all((p) => p.id === "name" || p.id === "detail-title" || p.id === "detail-missing").map((p) => p.id);
    expect(order).toEqual(["detail-missing", "name", "detail-title"]);
    expect(textOf(wizard.byId("detail-missing").children)).toBe(w.details.missingTitle);
  });

  it("leaves the palette open as long as the theme is", () => {
    const wizard = open({ ...complete, theme: undefined });
    const row = textOf(wizard.one("palette", (p) => p["data-detail-row"] === "theme.palette").children);
    expect(row).toContain(w.notFilled);
    expect(textOf(wizard.one("theme", (p) => p["data-detail-brief"] === "theme").children)).toBe(`${w.notFilled} · ${w.layouts.auto.name}`);
  });

  it("counts the stack as settled when the user left it to the AI", () => {
    const edit = `${w.summaryEdit}: ${w.coverage.stack}`;
    expect(open(complete).all((p) => p["aria-label"] === edit)).toEqual([]);
    expect(open({ ...complete, needs: { roles: ["guest"] } }).all((p) => p["aria-label"] === edit)).toHaveLength(1);
    expect(open({ ...complete, needs: { roles: ["guest"], stack: { mode: "custom" } } }).all((p) => p["aria-label"] === edit)).toHaveLength(1);
  });

  it("wraps a value without spaces instead of cutting it off", () => {
    const wizard = open({ ...complete, name: "x".repeat(120) });
    const value = wizard.one("name value", (p) => p["data-detail-value"] === "name");
    expect(value.className).toMatch(/min-w-0.*wrap-anywhere/);
    // `break-words` would still let the longest word set the width of the page.
    expect(wizard.one("payload", (p) => p["data-payload-preview"] !== undefined).className).toContain("wrap-anywhere");
  });

  it("follows the choices with the requirements until the user writes their own, also for a custom site", () => {
    for (const overrides of [complete, { ...complete, template: "custom", features: undefined }]) {
      const wizard = open(overrides);
      const field = () => String(wizard.byId("scopeRequirements").value);
      const automatic = resolveWizard(overrides, dict).requirements;
      expect(automatic).toContain(w.targets.items.web.name);
      expect(field()).toBe(automatic);
      const reset = `${w.choice.reset}: ${dict.dashboard.requirements}`;
      expect(wizard.all((p) => p["aria-label"] === reset)).toEqual([]);

      wizard.type("scopeRequirements", "Only mine");
      expect([field(), autosaved(wizard)?.requirements]).toEqual(["Only mine", "Only mine"]);
      wizard.type("scopeRequirements", "");
      expect([field(), autosaved(wizard)?.requirements]).toEqual(["", ""]);
      wizard.press(reset);
      expect(field()).toBe(automatic);
      expect(autosaved(wizard)).not.toHaveProperty("requirements");
    }
  });

  it("limits the texts to what the server keeps", () => {
    const wizard = open(complete);
    const limits = { name: 120, description: 2000, scopeRequirements: 10000, uiPreferences: 10000, "idea-problem": 500, "idea-mvp": 500 };
    for (const [id, max] of Object.entries(limits)) expect(wizard.byId(id).maxLength, id).toBe(max);
  });

  it("says that the name is needed once it was emptied", () => {
    const wizard = open({ ...complete, name: undefined });
    expect(wizard.byId("name")["aria-invalid"]).toBe(false);
    wizard.type("name", "S");
    wizard.type("name", " ");
    expect(wizard.byId("name")["aria-invalid"]).toBe(true);
    expect(textOf(wizard.byId(String(wizard.byId("name")["aria-describedby"])).children)).toBe(needsToCreate(dict.dashboard.name));
  });

  it("applies the fix of a warning and shows each warning once", () => {
    const wizard = open({ ...complete, design: { ...complete.design, textScale: "large", density: "compact" } });
    expect(wizard.text().split(w.warnings.largeTextCompact)).toHaveLength(2);
    wizard.press(w.warnings.apply);
    expect(autosaved(wizard)?.design?.density).toBe("standard");
    expect(wizard.text()).not.toContain(w.warnings.largeTextCompact);
  });
});

describe("the explanation beside an option", () => {
  const popup = (wizard: Wizard) => wizard.all((p) => p["data-info-popover"] !== undefined);

  it("draws the option with the current choices and gives focus back when closed", () => {
    const wizard = mount();
    fillIn(wizard, 3);
    const name = fmt(help.ui.infoFor, { name: w.design.navigation.items.sidebar.name });
    wizard.press(name);
    expect(popup(wizard)).toHaveLength(1);
    // Once on its card, once in the explanation.
    expect(wizard.all((p) => p["data-preview"] === "navigation:sidebar")).toHaveLength(2);
    wizard.press(help.ui.close);
    expect(popup(wizard)).toEqual([]);
    expect(focused.at(-1)).toBe("trigger");
  });

  it("draws a layout style on its card and in its explanation, in the theme on screen", () => {
    const wizard = mount();
    fillIn(wizard, 2);
    const drawn = (id: string) => wizard.all((p) => p["data-preview"] === `layouts:${id}`);
    for (const id of ["auto", "visual", "editorial", "focused"]) expect(drawn(id), id).toHaveLength(1);
    for (const id of ["auto", "visual"] as const) {
      wizard.press(fmt(help.ui.infoFor, { name: w.layouts[id].name }));
      expect(drawn(id), id).toHaveLength(2);
      wizard.press(help.ui.close);
    }
  });

  it("draws a feature in the feature list, for the type being picked", () => {
    const wizard = mount();
    wizard.act(wizard.one("blog", (p) => p["data-type-card"] === "blog"), "onClick");
    wizard.press(help.ui.chooseFeatures);
    expect(wizard.all((p) => String(p["data-preview"]).startsWith("features:"))).toEqual([]);
    wizard.press(fmt(help.ui.infoFor, { name: w.features.blog.comments.name }));
    expect(wizard.all((p) => p["data-preview"] === "features:comments")).toHaveLength(1);
  });

  it("gives focus to what is left of the question when the button itself is gone", () => {
    vi.stubGlobal("document", { ...document, querySelector: (selector: string) => (selector.includes("aria-expanded") ? null : node(selector)) });
    const gone = { currentTarget: { ...node("trigger"), isConnected: false } };
    for (const [step, name, target] of [
      [2, w.themes.smooth.name, '[data-info-fallback="theme"] [aria-pressed="true"]'],
      [2, w.palettes["smooth-peach"], '[data-info-fallback="theme"] [aria-pressed="true"]'],
      [2, w.layouts.visual.name, '[data-info-fallback="layout"] [aria-pressed="true"]'],
      [3, w.design.navigation.items.sidebar.name, '[data-preview^="navigation:"] ^ [data-field]'],
      [5, w.needs.stack.presets["next-fullstack"].name, '[data-field="needs.stack.mode"]'],
      [6, w.security.controls["baseline.backups"].name, '[data-field="security.controls"]'],
    ] as const) {
      saveDraft(USER, { step, overrides: { template: "company", theme: { themeId: "smooth", paletteId: "smooth-peach" }, needs: { stack: { mode: "custom" } } } });
      const wizard = mount();
      wizard.press(w.draft.resumeButton);
      wizard.act(wizard.button(fmt(help.ui.infoFor, { name })), "onClick", gone);
      wizard.press(help.ui.close);
      expect(focused.at(-1), name).toBe(target);
    }
    // A type card that the filter hides leaves focus to the search box.
    storage.clear();
    const wizard = mount();
    wizard.act(wizard.one("blog", (p) => p["data-type-card"] === "blog"), "onClick", gone);
    wizard.press(help.ui.close);
    expect(focused.at(-1)).toBe(`#${wizard.one("search", (p) => p.type === "search").id}`);
  });
});
