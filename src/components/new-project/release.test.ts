/** A choice can be taken back, by a double click or its button: the wizard as a whole, driven through its real handlers. */
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { fieldLabel } from "@/lib/wizard-detail";
import { loadDraft, saveDraft } from "@/lib/wizard-draft";
import { REQUIRED_CHOICES, resolveWizard, type WizardOverrides, type WizardStep } from "@/lib/wizard-model";
import { OPTION_GROUPS, OPTION_PATHS } from "@/lib/wizard-options";
import { acceptSuggestions } from "@/lib/wizard-suggest";
import { NewProjectDialog } from "../new-project-dialog";
import { documentStub, focused, mountOn, textOf, type Props } from "./test-host";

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
vi.mock("@/components/ui/select", () => ({ Select: () => null, SelectTrigger: () => null, SelectValue: () => null, SelectContent: () => null, SelectItem: () => null }));

const [dict, dictId] = [en, idDict] as unknown as Dictionary[];
const w = dict.wizard;
const USER = "user-1";
const storage = new Map<string, string>();

const mount = (d = dict) => mountOn(() => createElement(NewProjectDialog, { dict: d, help: helpEn as WizardHelp, lang: d === dict ? "en" : "id", userId: USER }));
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
  return loadDraft(USER)!.overrides;
};
/** The groups that offer to be emptied, by their name. */
const clearable = (wizard: Wizard, d = dict) => wizard.all((p) => p["data-clear"] !== undefined).map((p) => String(p["aria-label"]).slice(d.wizard.choice.clear.length + 2));
const said = (wizard: Wizard, text: string) => wizard.all((p) => p.role === "status" && textOf(p.children) === text).length;
const notice = (wizard: Wizard) => textOf(wizard.byId("type-reset").children);

let now = 0;
/** Clicks a card twice as a hand does it; `click` is what a click that is let through does. */
function pressTwice(wizard: Wizard, find: () => Props, click: () => void) {
  const card = {};
  now += 5000;
  for (const detail of [1, 2]) {
    const props = find() as Record<string, (e: object) => void>;
    let dropped = false;
    props.onPointerDownCapture?.({ pointerType: "mouse" });
    props.onClickCapture?.({ currentTarget: card, detail, clientX: 5, clientY: 5, timeStamp: now + detail * 100, preventDefault: () => {}, stopPropagation: () => (dropped = true) });
    if (!dropped) click();
    vi.advanceTimersByTime(0);
    wizard.settle();
  }
}
/** On the card of an option, by the id of its input. */
const twice = (wizard: Wizard, id: string) =>
  pressTwice(wizard, () => wizard.one(`label of ${id}`, (p, type) => type === "label" && p.htmlFor === id && p.onClickCapture !== undefined), () => {
    const { type, checked } = wizard.byId(id);
    if (type === "checkbox" || !checked) wizard.tick(id, !checked);
  });
/** On a card that is a button. */
const twiceOn = (wizard: Wizard, key: string, value: string) => {
  const find = () => wizard.one(value, (p) => p[key] === value);
  pressTwice(wizard, find, () => wizard.act(find(), "onClick"));
};

beforeEach(() => {
  vi.useFakeTimers();
  focused.length = 0;
  storage.clear();
  vi.stubGlobal("fetch", async () => new Response("{}"));
  vi.stubGlobal("window", {
    addEventListener: () => {}, removeEventListener: () => {},
    localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) },
  });
  vi.stubGlobal("document", documentStub());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const shop: WizardOverrides = {
  template: "e-commerce", features: ["cart", "checkout", "promoCodes"], targets: ["web"], layoutId: "visual", name: "Sari",
  ux: { accessibility: { extras: ["highContrast"] } }, needs: { laterFeatures: ["promoCodes"] },
};
/** Every question of every step answered. */
const full = ([1, 2, 3, 4, 5, 6] as WizardStep[]).reduce((o, step) => acceptSuggestions(o, resolveWizard(o, dict), step), shop);
const STEP_OF: Record<string, number> = { design: 3, ux: 4, needs: 5, security: 6 };
const pathsOf = (step: number) =>
  step === 2 ? ["theme", "theme.palette", "layoutId"]
  : [...(step === 1 ? ["features"] : []), ...OPTION_GROUPS.map((group) => OPTION_PATHS[group]).filter((path) => (STEP_OF[path.split(".")[0]] ?? 1) === step)];

describe("the button of a group", () => {
  it("stands at every group with a choice, required ones too, and at no other", () => {
    for (const d of [dict, dictId]) {
      for (const step of [1, 2, 3, 4, 5, 6]) {
        const labels = pathsOf(step).map((path) => fieldLabel(d, path));
        expect(clearable(reopen(full, step, d), d).sort(), `${step}`).toEqual([...labels, ...(step === 1 ? [d.wizard.summaryType] : [])].sort());
        expect(clearable(reopen({ template: "custom" }, step, d), d), `${step}`).toEqual(step === 1 ? [d.wizard.summaryType] : []);
      }
    }
    expect(clearable(reopen({ needs: { customRoles: ["Cashier"], stack: { mode: "custom", framework: "Rails" } } }, 5))).toEqual([w.needs.roles.label, w.needs.stack.label]);
  });

  it("empties the group, moves focus to it and says so once, and again the next time", () => {
    for (const step of [1, 2, 3, 4, 5, 6]) {
      const d = step % 2 ? dict : dictId;
      const wizard = reopen(full, step, d);
      // From the last one: a theme takes its palette along.
      for (const path of pathsOf(step).reverse()) {
        const label = fieldLabel(d, path);
        const text = fmt(d.wizard.choice.cleared, { group: label });
        expect(said(wizard, text)).toBe(0);
        wizard.press(`${d.wizard.choice.clear}: ${label}`);
        expect(focused.at(-1), path).toBe(`[data-field="${path}"]`);
        expect(said(wizard, text), path).toBe(1);
        expect(clearable(wizard, d), path).not.toContain(label);
        expect(resolveWizard(autosaved(wizard), d).meta[path]?.source ?? "auto", path).toBe("auto");
      }
    }
    const wizard = reopen({ ...shop, design: { colorMode: "dark" } }, 3);
    const text = fmt(w.choice.cleared, { group: w.design.colorMode.label });
    for (let i = 0; i < 2; i++) {
      wizard.press(`${w.choice.clear}: ${w.design.colorMode.label}`);
      expect(said(wizard, text)).toBe(1);
      wizard.tick("design-colorMode-light");
      expect(said(wizard, text)).toBe(0);
    }
  });

  /** What a screen reader hears of an action: the live texts that are new after it. */
  const heard = (wizard: Wizard, act: () => void) => {
    const live = () => wizard.all((p) => (p.role === "status" || p["aria-live"] === "polite") && p["aria-live"] !== "off").map((p) => textOf(p.children)).filter(Boolean);
    const before = live();
    act();
    return live().filter((text) => !before.includes(text));
  };

  it("is heard once, with at most the group's own word that it is needed, and not from the footer as well", () => {
    for (const step of [1, 2, 3, 4, 5, 6]) {
      const wizard = reopen(full, step);
      for (const path of pathsOf(step).reverse()) {
        const label = fieldLabel(dict, path);
        const required = REQUIRED_CHOICES.some((r) => r.path === path);
        const texts = heard(wizard, () => wizard.press(`${w.choice.clear}: ${label}`));
        const about = texts.filter((text) => text.includes(label) || text === fmt(w.themeNotChosen, { theme: w.themes[resolveWizard({ ...full, theme: undefined }, dict).theme!.themeId].name }));
        expect(about, path).toHaveLength(required ? 2 : 1);
        if (required) expect(textOf(wizard.byId("wizard-missing").children), path).toContain(label);
      }
    }
    const type = reopen(full, 1);
    expect(heard(type, () => type.press(`${w.choice.clear}: ${w.summaryType}`))).toEqual([notice(type)]);
    // Any other change is told by the footer as before.
    const wizard = reopen({ ...full, targets: undefined }, 1);
    expect(heard(wizard, () => wizard.press(`${w.choice.clear}: ${w.summaryFeatures}`)).some((text) => text.includes(w.targets.label))).toBe(false);
    wizard.tick("targets-web");
    expect(wizard.byId("wizard-missing")["aria-live"]).toBeUndefined();
  });

  it("goes with \"Use suggestions\" and its way back, over a draft as well", () => {
    const own: WizardOverrides = { ...shop, design: { colorMode: "dark", imagery: "minimal" } };
    const wizard = reopen(own, 3);
    const clear = (label: string) => `${w.choice.clear}: ${label}`;
    const text = fmt(w.choice.cleared, { group: w.design.imagery.label });
    wizard.press(clear(w.design.imagery.label));
    const { imagery, ...rest } = own.design!;
    expect([imagery, autosaved(wizard).design]).toEqual(["minimal", rest]);
    wizard.press(w.suggest.use);
    expect(said(wizard, text)).toBe(0);
    expect(autosaved(wizard).design!.imagery).toBe("photo");
    wizard.act(wizard.byId("suggestions-undo"), "onClick");
    // Taking the suggestions back is not emptying the group again.
    expect([autosaved(wizard).design, said(wizard, text)]).toEqual([rest, 0]);

    wizard.press(w.suggest.use);
    wizard.press(clear(w.design.density.label));
    expect(wizard.has("suggestions-undo")).toBe(false);
    expect(autosaved(wizard).design).not.toHaveProperty("density");
    const again = mount();
    again.press(w.draft.resumeButton);
    expect(clearable(again)).not.toContain(w.design.density.label);
    expect(clearable(again)).toContain(w.design.imagery.label);
    again.press(w.suggest.use);
    expect(clearable(again)).toContain(w.design.density.label);
  });

  it("asks a required group again, and lets the preview of a theme say that it shows the suggestion", () => {
    const wizard = reopen(full, 2);
    expect(wizard.text()).not.toContain(w.previewSuggested);
    wizard.press(`${w.choice.clear}: ${w.paletteLabel}`);
    expect(wizard.text()).toContain(w.previewSuggested);
    expect(autosaved(wizard).theme).toEqual({ themeId: full.theme!.themeId, paletteId: "" });
    wizard.press(`${w.choice.clear}: ${w.stepTheme}`);
    expect(wizard.text()).toContain(w.previewSuggested);
    expect(autosaved(wizard)).not.toHaveProperty("theme");
    expect(textOf(wizard.byId("wizard-missing").children)).toBe(`${w.choice.missingTitle}: ${w.stepTheme}`);
  });
});

describe("a double click", () => {
  it("on an active card empties a single choice, unticks a box, and leaves an inactive one chosen", () => {
    const wizard = reopen({ ...shop, design: { colorMode: "dark" } }, 3);
    twice(wizard, "design-colorMode-dark");
    expect([autosaved(wizard).design ?? {}, focused.at(-1)]).toEqual([{}, '[data-field="design.colorMode"]']);
    expect(said(wizard, fmt(w.choice.cleared, { group: w.design.colorMode.label }))).toBe(1);
    twice(wizard, "design-colorMode-light");
    expect(autosaved(wizard).design).toEqual({ colorMode: "light" });

    const lists = reopen({ ...shop, ux: { help: ["faq", "helpCenter"], flows: [] } }, 4);
    twice(lists, "ux-help-faq");
    twice(lists, "ux-flows-not-needed");
    expect(autosaved(lists).ux).toEqual({ help: ["helpCenter"] });
    twice(lists, "ux-help-helpCenter");
    twice(lists, "ux-help-not-needed");
    twice(lists, "ux-flows-inlineValidation");
    expect(autosaved(lists).ux).toEqual({ help: [], flows: ["inlineValidation"] });
  });

  it("does the same on themes, palettes and layout styles, where a single click on the active one changes nothing", () => {
    const wizard = reopen({ ...shop, theme: { themeId: "minimal", paletteId: "minimal-ink" } }, 2);
    const before = autosaved(wizard);
    for (const [key, value] of [["data-theme-id", "minimal"], ["data-palette-id", "minimal-ink"], ["data-layout-id", "visual"]]) wizard.act(wizard.one(value, (p) => p[key] === value), "onClick");
    expect(autosaved(wizard)).toEqual(before);

    twiceOn(wizard, "data-palette-id", "minimal-paper");
    expect(autosaved(wizard).theme?.paletteId).toBe("minimal-paper");
    twiceOn(wizard, "data-palette-id", "minimal-paper");
    expect(autosaved(wizard).theme).toEqual({ themeId: "minimal", paletteId: "" });
    twiceOn(wizard, "data-layout-id", "editorial");
    expect(autosaved(wizard).layoutId).toBe("editorial");
    twiceOn(wizard, "data-layout-id", "editorial");
    expect(autosaved(wizard)).not.toHaveProperty("layoutId");
    twiceOn(wizard, "data-theme-id", "minimal");
    expect(autosaved(wizard)).not.toHaveProperty("theme");
    wizard.press(w.themeGroups.all);
    twiceOn(wizard, "data-theme-id", "neon");
    expect(autosaved(wizard).theme).toEqual({ themeId: "neon", paletteId: "" });
  });

  it("empties the fields of a ready-made stack, and asks about a required control as one click does", () => {
    const stack = reopen({ ...shop, needs: { stack: { mode: "custom", language: "PHP", framework: "Laravel", database: "MySQL" } } }, 5);
    twice(stack, "needs-stack-preset-laravel-mysql");
    expect(autosaved(stack).needs).toEqual({ stack: { mode: "custom" } });

    const security = reopen({ template: "company", features: ["profile"], security: { level: "standard" } }, 6);
    twice(security, "security-controls-baseline-httpsHeaders");
    expect(security.text()).toContain(fmt(w.security.waive.ask, { name: w.security.controls["baseline.httpsHeaders"].name }));
    expect(autosaved(security).security).toEqual({ level: "standard" });
    twice(security, "security-controls-baseline-backups");
    expect(autosaved(security).security).toEqual({ level: "standard", controls: { "baseline.backups": false } });
  });

  it("unticks a feature in the list, which still needs one", () => {
    const wizard = reopen(shop, 1);
    wizard.press(`${w.summaryEdit}: ${w.summaryFeatures}`);
    for (const feature of shop.features!) twice(wizard, `feature-ecommerce-${feature}`);
    expect(wizard.button(w.agree).disabled).toBe(true);
    twice(wizard, "feature-ecommerce-orders");
    wizard.press(w.agree);
    expect(autosaved(wizard).features).toEqual(["orders"]);
  });
});

describe("a protection level taken back", () => {
  const HTTPS = "baseline.httpsHeaders";
  const clear = `${w.choice.clear}: ${w.security.level.label}`;
  const own = (level: "basic" | "strict"): WizardOverrides => ({ ...full, security: { ...full.security, level, controls: { [HTTPS]: "waived", "ugc.csp": false } } });

  it("resets the controls as another level does, unless it was the suggested one", () => {
    expect(resolveWizard(full, dict).security.level).toBe("strict");
    const same = reopen(own("strict"), 6);
    same.press(clear);
    expect(autosaved(same).security!.controls).toEqual({ [HTTPS]: "waived", "ugc.csp": false });
    const other = reopen(own("basic"), 6);
    other.press(clear);
    expect(autosaved(other).security!.controls).toEqual({ "ugc.csp": false });
  });
});

describe("a site type taken back", () => {
  const cleared = `${fmt(w.choice.cleared, { group: w.summaryType })}.`;
  const names = [...full.needs!.roles!].map((role) => w.needs.roles.items[role as "guest"].name).join(", ");

  it("goes with its features, the roles and the security step, says so, and can be undone", () => {
    for (const release of [(wizard: Wizard) => twiceOn(wizard, "data-type-card", "e-commerce"), (wizard: Wizard) => wizard.press(`${w.choice.clear}: ${w.summaryType}`)]) {
      const wizard = reopen(full, 1);
      release(wizard);
      const { template, features, security, needs, ...rest } = full;
      expect([template, features?.length, security?.level]).toEqual(["e-commerce", 3, "strict"]);
      expect(autosaved(wizard)).toEqual({ ...rest, needs: { ...needs, roles: undefined } });
      expect(notice(wizard)).toContain(`${cleared} ${w.typeReleasedFeatures} `);
      expect(notice(wizard)).toContain(`${fmt(w.typeReleasedRoles, { names })} ${w.typeReleasedSecurity}`);
      // What no other type can have is named with it.
      expect(textOf(wizard.byId("type-reset-list").children)).toContain(w.features.ecommerce.promoCodes.name);
      expect(wizard.all((p) => p.role === "status" && textOf(p.children).includes(cleared.slice(0, -1)))).toHaveLength(1);
      expect([focused.at(-1), wizard.all((p) => p["data-info-popover"] !== undefined)]).toEqual(['[data-field="template"]', []]);
      expect(wizard.one("next", (p) => p["data-wizard-next"] !== undefined)["aria-disabled"]).toBe(true);
      wizard.act(wizard.byId("type-reset-undo"), "onClick");
      expect(autosaved(wizard)).toEqual(full);
      expect(notice(wizard)).toBe(w.typeRestored);
    }
  });

  it("is told with its way back also when nothing went along, and in Indonesian", () => {
    const wizard = reopen({ template: "custom", targets: ["web"] }, 1, dictId);
    wizard.press(`${dictId.wizard.choice.clear}: ${dictId.wizard.summaryType}`);
    expect(notice(wizard)).toBe("Pilihan Jenis situs dihapus.");
    wizard.act(wizard.byId("type-reset-undo"), "onClick");
    expect(autosaved(wizard)).toEqual({ template: "custom", targets: ["web"] });
  });

  it("leaves the other steps in reach, and the way back still leads to the first type after the next one", () => {
    const wizard = reopen(full, 1);
    wizard.press(`${w.choice.clear}: ${w.summaryType}`);
    const steps = () => wizard.all((p) => p.onClick !== undefined && String(p["aria-label"]).startsWith("Back to step")).length;
    expect(steps()).toBe(6);
    wizard.act(wizard.one("blog", (p) => p["data-type-card"] === "blog"), "onClick");
    wizard.press((helpEn as WizardHelp).ui.chooseFeatures);
    wizard.press(w.chooseCore);
    wizard.press(w.agree);
    expect(notice(wizard)).toContain(w.typeReset);
    wizard.act(wizard.byId("type-reset-undo"), "onClick");
    expect(autosaved(wizard)).toEqual(full);
  });

  it("comes back with undo also when it was the first one and took a choice from before it", () => {
    for (const web of [false, true]) {
      storage.clear();
      const wizard = mount();
      wizard.tick("targets-mobile");
      wizard.act(wizard.one("REST API", (p) => p["data-type-card"] === "rest-api"), "onClick");
      wizard.press((helpEn as WizardHelp).ui.chooseFeatures);
      wizard.press(w.chooseCore);
      wizard.press(w.agree);
      expect(notice(wizard)).toContain(w.typeReset);
      // Ticked because an API has no other platform: it belongs to the type, so it comes back with it.
      if (web) wizard.tick("targets-web");
      const before = autosaved(wizard);
      expect(before.template).toBe("rest-api");
      wizard.press(`${w.choice.clear}: ${w.summaryType}`);
      expect(autosaved(wizard)).not.toHaveProperty("template");
      expect(notice(wizard)).toContain(`${cleared} ${w.typeReleasedFeatures}`);
      wizard.act(wizard.byId("type-reset-undo"), "onClick");
      expect(autosaved(wizard)).toEqual(before);
      expect(notice(wizard)).toBe(w.typeRestored);
    }
  });

  it("answers the question about the texts, which was about that type", () => {
    const wizard = reopen({ ...full, description: "Mine" }, 1);
    wizard.act(wizard.one("custom", (p) => p["data-type-card"] === "custom"), "onClick");
    wizard.press((helpEn as WizardHelp).ui.customNext);
    expect(wizard.text()).toContain(w.replaceDescConfirm);
    twiceOn(wizard, "data-type-card", "custom");
    expect(wizard.text()).not.toContain(w.replaceDescConfirm);
    expect(autosaved(wizard).description).toBe("Mine");
  });
});

describe("the hint", () => {
  const hints = (wizard: Wizard) => wizard.all((p) => p["data-clear-hint"] !== undefined).length;

  it("stands once on each step, on the first one only when something is chosen, and not on Detail", () => {
    for (const step of [1, 2, 3, 4, 5, 6, 7]) expect(hints(reopen(full, step)), `${step}`).toBe(step === 7 ? 0 : 1);
    expect(hints(mount())).toBe(0);
    expect([hints(reopen({ template: "blog" }, 1)), hints(reopen({ targets: ["web"] }, 1)), hints(reopen({ layoutId: "visual" }, 1))]).toEqual([1, 1, 0]);
  });
});
