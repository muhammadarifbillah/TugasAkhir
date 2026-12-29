/** Nothing is chosen until the user chooses it: the wizard as a whole, driven through its real handlers. */
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { featuresFor } from "@/lib/site-features";
import { loadDraft, saveDraft } from "@/lib/wizard-draft";
import { resolveWizard, type WizardOverrides } from "@/lib/wizard-model";
import { emptyFields, suggestedFields } from "@/lib/wizard-suggest";
import { NewProjectDialog, type LastChoices } from "../new-project-dialog";
import { documentStub, focused, mountOn, textOf } from "./test-host";

vi.mock("react", async (original) => (await import("./test-host")).hostHooks(await original<typeof import("react")>()));
vi.mock("react-dom", () => ({ createPortal: (node: ReactNode) => node }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => children;
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? children : null),
    DialogContent: pass, DialogHeader: pass, DialogFooter: pass, DialogTitle: pass, DialogDescription: pass,
  };
});
vi.mock("@/components/ui/select", () => ({
  Select: (props: object) => createElement("select", props),
  SelectTrigger: () => null, SelectValue: () => null, SelectContent: () => null, SelectItem: () => null,
}));

const help = helpEn as WizardHelp;
const [dict, dictId] = [en, idDict] as unknown as Dictionary[];
const w = dict.wizard;
const USER = "user-1";
const storage = new Map<string, string>();

const mount = (d = dict, lastChoices?: LastChoices) => mountOn(() => createElement(NewProjectDialog, { dict: d, help, lang: d === dict ? "en" : "id", userId: USER, lastChoices }));
type Wizard = ReturnType<typeof mount>;
function reopen(overrides: WizardOverrides, step: number, d = dict) {
  saveDraft(USER, { step, overrides, visited: [1, 2, 3, 4, 5, 6, 7] });
  const wizard = mount(d);
  wizard.press(d.wizard.draft.resumeButton);
  return wizard;
}
const autosaved = (wizard: Wizard) => {
  wizard.settle();
  vi.advanceTimersByTime(500);
  return loadDraft(USER)?.overrides;
};
const stepNow = (wizard: Wizard) => wizard.one("step", (p) => p["data-wizard-step"] !== undefined)["data-wizard-step"];
/** Every option on screen that counts as chosen; the controls follow from the answers and are no choice. */
const chosen = (wizard: Wizard) => [
  ...wizard.all((p) => p.checked === true && !String(p.id).startsWith("security-controls-")).map((p) => p.id),
  ...wizard.all((p) => p["aria-pressed"] === true && ["data-type-card", "data-theme-id", "data-palette-id", "data-layout-id"].some((key) => key in p)).map((p) => p["data-type-card"] ?? p["data-theme-id"] ?? p["data-palette-id"] ?? p["data-layout-id"]),
];
const status = (wizard: Wizard) => textOf(wizard.byId("suggestions-status").children);
const hasUse = (wizard: Wizard, d = dict) => wizard.all((p) => p.onClick !== undefined && textOf(p.children) === d.wizard.suggest.use).length > 0;

beforeEach(() => {
  vi.useFakeTimers();
  focused.length = 0;
  storage.clear();
  const listen = { addEventListener: () => {}, removeEventListener: () => {} };
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ connected: false, username: null })));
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

describe("a new wizard", () => {
  it("shows nothing as chosen on any step, for any type", () => {
    for (const site of [{}, { template: "e-commerce", features: ["checkout", "promoCodes"] }, { template: "saas", features: ["tenants"] }, { template: "custom" }] as WizardOverrides[]) {
      for (const step of [1, 2, 3, 4, 5, 6]) {
        const wizard = reopen(site, step);
        expect(chosen(wizard), `${site.template} ${step}`).toEqual(step === 1 && site.template ? [site.template] : []);
      }
    }
  });

  it("does not show a type as chosen while only its explanation is open", () => {
    const wizard = mount();
    const card = () => wizard.one("blog", (p) => p["data-type-card"] === "blog");
    wizard.act(card(), "onClick");
    expect([card()["aria-pressed"], card()["aria-expanded"]]).toEqual([false, true]);
  });

  it("says that the preview shows suggestions, until everything in it is chosen", () => {
    const wizard = reopen({ template: "blog", features: ["posts"], targets: ["web"] }, 2);
    expect(wizard.text()).toContain(w.previewSuggested);
    wizard.press(w.suggest.use);
    wizard.press(fmt(w.backToStep, { n: 3, name: w.stepDesign }) + `. ${w.choice.missingTitle}: ${w.design.colorMode.label}, ${w.design.navigation.label}`);
    expect(wizard.text()).toContain(w.previewSuggested);
    wizard.press(w.suggest.use);
    expect(wizard.text()).not.toContain(w.previewSuggested);
  });
});

describe("the feature list", () => {
  const boxes = (wizard: Wizard) => wizard.all((p) => String(p.id).startsWith("feature-") && p.type === "checkbox" && p.checked === true).map((p) => p.value);
  const core = featuresFor("blog").filter((f) => f.core).map((f) => f.id);

  it("starts empty, says that one is needed, and takes the core features with one press", () => {
    const wizard = mount();
    wizard.act(wizard.one("blog", (p) => p["data-type-card"] === "blog"), "onClick");
    wizard.press(help.ui.chooseFeatures);
    expect(boxes(wizard)).toEqual([]);
    expect(wizard.button(w.agree).disabled).toBe(true);
    expect(textOf(wizard.byId("feature-pick-hint").children)).toBe(w.pickOneFeature);
    wizard.tick("feature-blog-rssFeed");
    wizard.press(w.chooseCore);
    expect(boxes(wizard)).toEqual(expect.arrayContaining([...core, "rssFeed"]));
    expect(wizard.text()).toContain(fmt(w.coreChosen, { n: core.length }));
    wizard.press(w.agree);
    expect(autosaved(wizard)?.features).toEqual(featuresFor("blog").map((f) => f.id).filter((id) => core.includes(id) || id === "rssFeed"));
  });

  it("opens from step 1 with what was chosen, and is asked for where a draft has a type alone", () => {
    const wizard = reopen({ template: "blog", targets: ["web"] }, 1);
    expect(textOf(wizard.byId("wizard-missing").children)).toBe(`${w.choice.missingTitle}: ${w.summaryFeatures}`);
    wizard.act(wizard.one("next", (p) => p["data-wizard-next"] !== undefined), "onClick");
    expect(focused.at(-1)).toBe('[data-field="features"]');
    wizard.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    expect(boxes(wizard)).toEqual([]);
    wizard.tick("feature-blog-posts");
    wizard.press(w.agree);
    expect(textOf(wizard.byId("wizard-missing").children)).toBe("");
    wizard.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    expect(boxes(wizard)).toEqual(["posts"]);
    expect(reopen({ template: "custom" }, 1).all((p) => p["data-field"] === "features")).toEqual([]);
  });
});

describe("the suggestions for a step", () => {
  const own: WizardOverrides = { template: "blog", features: ["posts"], targets: ["web"], design: { imagery: "minimal" } };

  it("fill in what is open, are shown as chosen, and can be taken back at once", () => {
    for (const d of [dict, dictId]) {
      const wizard = reopen(own, 3, d);
      expect(chosen(wizard)).toEqual(["design-imagery-minimal"]);
      expect(status(wizard)).toBe("");
      wizard.press(d.wizard.suggest.use);
      expect(chosen(wizard)).toHaveLength(9);
      expect(chosen(wizard)).toContain("design-imagery-minimal");
      const { design } = d.wizard;
      expect(status(wizard)).toBe(fmt(d.wizard.suggest.used, {
        names: [design.colorMode, design.navigation, design.iconStyle, design.density, design.textScale, design.motionLevel, design.brand.logo, d.wizard.content].map(({ label }) => label).join(", "),
      }));
      expect(wizard.byId("suggestions-status").role).toBe("status");
      // The button is gone: focus stays in its place, which has a name.
      expect(focused.at(-1)).toBe("trigger ^ [data-suggestions]");
      expect(hasUse(wizard, d)).toBe(false);
      expect(autosaved(wizard)?.design?.density).toBeTruthy();

      wizard.act(wizard.byId("suggestions-undo"), "onClick");
      expect(chosen(wizard)).toEqual(["design-imagery-minimal"]);
      expect(status(wizard)).toBe(d.wizard.suggest.undone);
      expect(focused.at(-1)).toBe("trigger ^ [data-suggestions]");
      expect(autosaved(wizard)).toEqual(own);
      expect(hasUse(wizard, d)).toBe(true);
    }
  });

  it("offer no way back that would take a later choice along", () => {
    const wizard = reopen(own, 3);
    wizard.press(w.suggest.use);
    wizard.tick("design-density-compact");
    expect(wizard.has("suggestions-undo")).toBe(false);
    expect(status(wizard)).toBe("");
    const other = reopen(own, 3);
    other.press(w.suggest.use);
    other.act(other.one("next", (p) => p["data-wizard-next"] !== undefined), "onClick");
    expect(stepNow(other)).toBe(4);
    expect([other.has("suggestions-undo"), status(other)]).toEqual([false, ""]);
  });

  it("leave Next closed where there is nothing to suggest", () => {
    const wizard = reopen({ template: "custom", targets: ["web"] }, 6);
    wizard.press(w.suggest.use);
    expect(textOf(wizard.byId("wizard-missing").children)).toBe(`${w.choice.missingTitle}: ${w.security.data.label}`);
    expect(hasUse(wizard)).toBe(false);
    wizard.tick("security-data-not-needed");
    expect(wizard.one("next", (p) => p["data-wizard-next"] !== undefined)["aria-disabled"]).toBe(false);
  });

  it("are not offered on Detail", () => {
    expect(hasUse(reopen(own, 7))).toBe(false);
  });
});

describe("Detail", () => {
  const own: WizardOverrides = { template: "e-commerce", features: ["checkout", "promoCodes"], targets: ["web"], theme: { themeId: "neon", paletteId: "" }, name: "Shop" };
  const rows = (wizard: Wizard) => wizard.all((p) => p["data-suggested"] !== undefined);

  it("lists what uses the suggestion, by step, and leads from each row to its question", () => {
    const list = suggestedFields(resolveWizard(own, dict), dict);
    const wizard = reopen(own, 7);
    expect(rows(wizard).map((p) => p["data-suggested"])).toEqual(list.map(({ path }) => path));
    for (const { path, label, value } of list) expect(textOf(wizard.one(path, (p) => p["data-suggested"] === path).children), path).toBe(`${label}:${value}${w.details.suggestedChange}`);
    // What stays empty uses nothing, so it stands apart with a number of its own.
    const empty = emptyFields(resolveWizard(own, dict), dict);
    expect(empty.map(({ path }) => path)).toEqual(["ux.accessibility.extras", "needs.laterFeatures"]);
    expect(wizard.all((p) => p["data-left-empty"] !== undefined).map((p) => p["data-left-empty"])).toEqual(empty.map(({ path }) => path));
    expect(textOf(wizard.byId("suggested-title").children)).toBe(`${w.details.suggestedTitle} (${list.length})`);
    expect(textOf(wizard.byId("left-empty-title").children)).toBe(`${w.details.emptyTitle} (${empty.length})`);
    // As many as these are folded, each step with its number.
    const groups = wizard.all((p) => p["data-suggested-step"] !== undefined);
    expect(groups.map((p) => [p["data-suggested-step"], p.open])).toEqual([2, 3, 4, 5, 6].map((step) => [step, false]));
    for (const { step, path, label } of [...list, ...empty]) {
      const from = reopen(own, 7);
      from.press(`${w.details.suggestedChange}: ${label}`);
      expect([stepNow(from), focused.at(-1)], path).toEqual([step, `[data-field="${path}"]`]);
      expect(from.all((p) => p["data-field"] === path), path).toHaveLength(1);
    }
  });

  it("opens a short list, and has none once everything is chosen", () => {
    const every = [2, 3, 4, 5, 6].reduce((overrides, step) => {
      const wizard = reopen(overrides, step);
      wizard.press(w.suggest.use);
      return autosaved(wizard)!;
    }, own);
    const short = reopen({ ...every, ux: { ...every.ux, tone: undefined } }, 7);
    expect(rows(short).map((p) => p["data-suggested"])).toEqual(["layoutId", "ux.tone"]);
    expect(short.all((p) => p["data-suggested-step"] !== undefined).every((p) => p.open === true)).toBe(true);
    const none = reopen({ ...every, layoutId: "auto", ux: { ...every.ux, accessibility: { level: "AA", extras: ["highContrast"] } }, needs: { ...every.needs, laterFeatures: ["promoCodes"] } }, 7);
    expect(rows(none)).toEqual([]);
    for (const title of [w.details.suggestedTitle, w.details.emptyTitle]) expect(none.text()).not.toContain(title);
  });

  it("names the answers that are asked for now in a draft from before, and keeps its choices", () => {
    const old: WizardOverrides = {
      template: "company", features: ["contactForm"], targets: ["web"], theme: { themeId: "smooth", paletteId: "smooth-peach" }, design: { colorMode: "light", navigation: "topbar" },
      ux: { primaryGoal: "contact", devicePriority: "desktopFirst" }, needs: { roles: ["guest"], stack: { mode: "ai" } }, security: { level: "basic", auth: ["none"] }, name: "Sari",
    };
    const wizard = reopen(old, 7);
    expect(textOf(wizard.byId("wizard-missing").children)).toBe(`${w.details.missingTitle}: ${w.ux.contentLanguages.label}, ${w.security.data.label}`);
    expect(autosaved(wizard)).toEqual(old);
  });

  it("takes everything in the last project for chosen", () => {
    const payload = resolveWizard({
      ...own, design: { colorMode: "dark", navigation: "topbar" }, ux: { primaryGoal: "buy", contentLanguages: ["en"], flows: [] },
      needs: { roles: ["customer"], stack: { mode: "ai" }, integrations: ["payment"] }, security: { level: "strict", auth: ["emailPassword"], data: ["payment"], ops: [] },
    }, dict).payload!;
    const wizard = mount(dict, payload);
    wizard.press(fmt(w.lastProject, { type: dict.dashboard.templateEcommerce }));
    expect([stepNow(wizard), rows(wizard)]).toEqual([7, []]);
    expect(textOf(wizard.byId("wizard-missing").children)).toBe(`${w.details.missingTitle}: ${dict.dashboard.name}`);
    wizard.press(fmt(w.backToStep, { n: 6, name: w.stepSecurity }));
    expect(chosen(wizard)).toContain("security-ops-not-needed");
  });
});
