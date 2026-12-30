import { Children, createElement, isValidElement, type ComponentType, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { parseNeeds } from "@/lib/project-needs";
import { CONTROL_GROUPS, parseSecurity } from "@/lib/security-controls";
import { featuresFor } from "@/lib/site-features";
import { STACK_PRESETS, stackPresetsFor } from "@/lib/stack-presets";
import { sanitizeOverrides } from "@/lib/wizard-draft";
import { overridesFromSaved, previewContext, resolveWizard, type WizardDefaults, type WizardOverrides } from "@/lib/wizard-model";
import { OPTION_GROUPS, OPTION_PATHS, optionCopy, optionSelection, optionsFor, type OptionGroup } from "@/lib/wizard-options";
import { withType } from "@/lib/wizard-type";
import { DesignStep } from "./design-step";
import type { InfoControl } from "./info-panel";
import { NeedsStep } from "./needs-step";
import { ChoiceCard } from "./option-card";
import { CARD_GRID, OptionFieldset, type WizardStepProps } from "./option-group";
import { ControlCard, SecurityStep } from "./security-step";
import { UxStep } from "./ux-step";

const LANGS = { en, id } as unknown as Record<"en" | "id", Dictionary>;
const help = helpEn as WizardHelp;
const info = (openKey: string | null = null): InfoControl => ({
  openKey,
  panelId: "info-p",
  label: (name) => fmt(help.ui.infoFor, { name }),
  open: () => {},
  close: () => {},
});

interface Setup {
  dict?: Dictionary;
  mode?: WizardStepProps["mode"];
  openKey?: string;
  keep?: WizardDefaults["keep"];
}
const renderStep =
  (Step: ComponentType<WizardStepProps>) =>
  (overrides: WizardOverrides = {}, { dict = LANGS.en, mode, openKey, keep }: Setup = {}) =>
    renderToStaticMarkup(
      createElement(Step, { dict, help, info: info(openKey), resolved: resolveWizard(overrides, dict, { keep }), overrides, onChange: () => {}, mode, keep }),
    );
const design = renderStep(DesignStep);
const ux = renderStep(UxStep);
const needs = renderStep(NeedsStep);
const security = renderStep(SecurityStep);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
/** The cards of a group by value. */
const cards = (html: string, group: string) =>
  new Map(
    html
      .split("<div data-choice-card")
      .slice(1)
      .flatMap((card): [string, string][] => {
        const value = card.match(new RegExp(`data-preview="${group}:([^"]+)"`))?.[1];
        return value ? [[value, card.slice(0, card.indexOf("</button>") + 9)]] : [];
      }),
  );
const input = (card: string) => card.match(/<input[^>]*>/)![0];
/** The options that can be picked. */
const open = (html: string, group: string) => [...cards(html, group)].filter(([, card]) => !input(card).includes('disabled=""')).map(([value]) => value);
const checked = (html: string, group: string) => [...cards(html, group)].filter(([, card]) => input(card).includes('checked=""')).map(([value]) => value);
const fieldset = (html: string, path: string) => html.split("<fieldset").find((part) => part.includes(`data-field="${path}"`)) ?? "";
const missing = (html: string, path: string) => fieldset(html, path).match(/<p[^>]*role="status"[^>]*>([^<]*)<\/p>/)?.[1];
const missingText = (label: string, dict = LANGS.en) => `${dict.wizard.choice.missingTitle}: ${esc(label)}`;

type Handlers = {
  id?: string;
  "aria-label"?: string;
  children?: ReactNode;
  onClick?: (e: unknown) => void;
  onChange?: (e: unknown) => void;
  onKeyDown?: (e: unknown) => void;
  onToggle?: (e: unknown) => void;
  "data-control-group"?: string;
};
/** The overrides after using one control of a step: its elements are collected during a render, as there is no DOM here. */
function operate(
  Step: ComponentType<WizardStepProps>,
  overrides: WizardOverrides,
  find: (props: Handlers) => boolean,
  act: (props: Handlers) => void,
  { dict = LANGS.en, mode, keep, control = info() }: Setup & { control?: InfoControl } = {},
): WizardOverrides {
  let next = overrides;
  const found: Handlers[] = [];
  const collect = (node: ReactNode): void =>
    Children.forEach(node, (child) => {
      if (!isValidElement<Handlers>(child)) return;
      if (typeof child.type === "function") return collect((child.type as (props: object) => ReactNode)(child.props));
      if (find(child.props)) found.push(child.props);
      collect(child.props.children);
    });
  const Probe = () => {
    const resolved = resolveWizard(overrides, dict, { keep });
    collect(createElement(Step, { dict, help, info: control, resolved, overrides, onChange: (update) => (next = update(next)), mode, keep }));
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  expect(found).toHaveLength(1);
  act(found[0]);
  return next;
}
const tick = (Step: ComponentType<WizardStepProps>, overrides: WizardOverrides, id: string, checked = true, setup?: Setup) =>
  operate(Step, overrides, (p) => p.id === id && p.onChange !== undefined, (p) => p.onChange!({ target: { checked } }), setup);
const press = (Step: ComponentType<WizardStepProps>, overrides: WizardOverrides, name: string, setup?: Setup) =>
  operate(Step, overrides, (p) => p["aria-label"] === name || p.children === name, (p) => p.onClick!({ currentTarget: { closest: () => null } }), setup);

const DESIGN_KEYS = ["colorMode", "navigation"] as const;
const DESIGN_AUTO = ["imagery", "iconStyle", "density", "textScale", "motionLevel", "logo", "contentSource"] as const;
const UX_KEYS = ["primaryGoal", "contentLanguages"] as const;
const KEY_FIELDS: Partial<Record<OptionGroup, [path: string, label: (dict: Dictionary) => string]>> = {
  colorMode: ["design.colorMode", (d) => d.wizard.design.colorMode.label],
  navigation: ["design.navigation", (d) => d.wizard.design.navigation.label],
  primaryGoal: ["ux.primaryGoal", (d) => d.wizard.ux.primaryGoal.label],
  contentLanguages: ["ux.contentLanguages", (d) => d.wizard.ux.contentLanguages.label],
  roles: ["needs.roles", (d) => d.wizard.needs.roles.label],
  stackMode: ["needs.stack.mode", (d) => d.wizard.needs.stack.label],
  securityLevel: ["security.level", (d) => d.wizard.security.level.label],
  data: ["security.data", (d) => d.wizard.security.data.label],
  auth: ["security.auth", (d) => d.wizard.security.auth.label],
};
const UX_AUTO = ["devicePriority", "accessibilityLevel", "accessibilityExtras", "tone", "flows", "help", "connection"] as const;
const NEEDS_GROUPS = ["roles", "stackMode", "integrations", "laterFeatures", "scaleUsers", "scaleRelease"] as const;
const SECURITY_GROUPS = ["securityLevel", "data", "auth", "regulations", "ops", "retention"] as const;
const keysOf = (groups: readonly OptionGroup[]) => groups.filter((group) => group in KEY_FIELDS);

describe.each([
  ["DesignStep", design, [...DESIGN_KEYS, ...DESIGN_AUTO]],
  ["UxStep", ux, [...UX_KEYS, ...UX_AUTO]],
  ["NeedsStep", needs, NEEDS_GROUPS],
  ["SecurityStep", security, SECURITY_GROUPS],
] as [string, typeof design, OptionGroup[]][])("%s", (_name, render, groups) => {
  it("offers every option as a card with its drawing and an info button outside the label", () => {
    for (const template of ["e-commerce", "company", "custom"]) {
      const overrides: WizardOverrides = { template, targets: ["web", "mobile"] };
      const html = render(overrides);
      const context = previewContext(resolveWizard(overrides, LANGS.en));
      for (const group of groups) {
        const found = cards(html, group);
        const all = optionsFor(group, context);
        expect([...found.keys()], group).toEqual(all.filter((o) => !o.lock).map((o) => o.value));
        // What does not fit is named in the folded part, without a card.
        for (const { value } of all.filter((o) => o.lock)) expect(fieldset(html, OPTION_PATHS[group]), `${group} ${value}`).toContain(`data-locked-option="${value}"`);
        for (const [value, card] of found) {
          const { name } = optionCopy(LANGS.en, group, value, context.category);
          expect(card.indexOf("<button"), value).toBeGreaterThan(card.indexOf("</label>"));
          expect(card, value).toContain(`aria-label="${esc(fmt(help.ui.infoFor, { name }))}"`);
        }
      }
    }
  });

  it("gives every input its own id and every group its own name", () => {
    const html = render({ template: "e-commerce", targets: ["web", "mobile"], features: ["cart", "checkout", "promoCodes"] });
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    const names = groups.map((group) => new Set([...cards(html, group).values()].map((card) => input(card).match(/ name="([^"]+)"/)![1])));
    for (const [i, name] of names.entries()) expect(name.size, groups[i]).toBe(1);
    expect(new Set(names.map((n) => [...n][0])).size).toBe(groups.length);
    // No label points nowhere, no description is missing.
    for (const [, refs] of html.matchAll(/(?:for|aria-describedby|aria-labelledby)="([^"]+)"/g))
      for (const ref of refs.split(" ")) expect(ids, ref).toContain(ref);
  });

  it("puts the key choices first, under a heading of their own", () => {
    const html = render();
    const at = (text: string) => html.indexOf(`>${esc(text)}<`);
    const { keyTitle, otherTitle } = LANGS.en.wizard.choice;
    expect(at(keyTitle)).toBeGreaterThan(-1);
    expect(at(keyTitle)).toBeLessThan(html.indexOf(`data-preview="${groups[0]}:`));
    // The data stand before the login, which goes by them.
    const last = groups.indexOf(keysOf(groups).at(-1)!);
    expect(at(otherTitle)).toBeGreaterThan(html.indexOf(`data-preview="${groups[last]}:`));
    expect(at(otherTitle)).toBeLessThan(html.indexOf(`data-preview="${groups[last + 1]}:`));
  });

  it("suggests a key choice with its reason but leaves it open, and says so", () => {
    for (const dict of Object.values(LANGS)) {
      const html = render({ template: "company" }, { dict });
      for (const group of keysOf(groups)) {
        expect(checked(html, group), group).toEqual([]);
        const suggested = [...cards(html, group).values()].filter((card) => card.includes(`>${dict.wizard.choice.recommended}<`));
        if (optionSelection(group) === "radio") expect(suggested, group).toHaveLength(1);
        else expect(suggested.length, group).toBeGreaterThan(0);
        const [path, label] = KEY_FIELDS[group]!;
        // A list gives the reason once for the whole group.
        const [place, before] = optionSelection(group) === "checkbox" ? [fieldset(html, path), " "] : [suggested[0], ">"];
        expect(Object.values(dict.wizard.reasons).some((text) => place.includes(`${before}${esc(text)}<`)), group).toBe(true);
        expect(missing(html, path), path).toBe(missingText(label(dict), dict));
        expect(fieldset(html, path)).toContain(`>${dict.wizard.choice.required}<`);
      }
    }
  });

  it("shows the effective key choices as chosen in brief mode, without asking again", () => {
    const html = render({ template: "company" }, { mode: "brief" });
    for (const group of keysOf(groups)) expect(checked(html, group).length, group).toBeGreaterThan(0);
    expect(html).not.toContain(LANGS.en.wizard.choice.missingTitle);
  });

  it("shows no optional choice as made either, and says what is used instead", () => {
    for (const dict of Object.values(LANGS)) {
      const { choice } = dict.wizard;
      const overrides: WizardOverrides = { template: "e-commerce", features: ["checkout", "promoCodes"], targets: ["web"] };
      const html = render(overrides, { dict });
      const resolved = resolveWizard(overrides, dict);
      const inputs = html.split("data-control-group")[0].match(/<input[^>]*>/g)!;
      expect(inputs.filter((tag) => tag.includes('checked=""'))).toEqual([]);
      expect(html).not.toContain(`>${choice.automatic}<`);
      for (const group of groups.filter((g) => !(g in KEY_FIELDS))) {
        const names = optionsFor(group, previewContext(resolved)).filter((o) => o.recommended).map((o) => optionCopy(dict, group, o.value, resolved.category).name);
        const said = names.length > 0 ? fmt(choice.usesSuggestion, { names: names.join(", ") }) : choice.noSuggestion;
        expect(fieldset(html, OPTION_PATHS[group]), group).toMatch(new RegExp(`<span id="([^"]+)-state"[^>]*>${esc(said).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</span>`));
        expect(fieldset(html, OPTION_PATHS[group]), group).toMatch(/^[^>]*aria-describedby="[^"]*-state/);
      }
      // A saved project's values are its own.
      const brief = render(overrides, { dict, mode: "brief" });
      expect(brief).not.toContain(choice.noSuggestion);
      expect(brief).not.toContain(choice.usesSuggestion.split("{")[0]);
    }
  });
});

describe("OptionFieldset", () => {
  type Props = { value?: string; children?: ReactNode; onChange?: (checked: boolean) => void };
  const cardsIn = (node: ReactNode): ReactElement<Props>[] =>
    Children.toArray(node).flatMap((child) => (isValidElement<Props>(child) ? (child.type === ChoiceCard ? [child] : cardsIn(child.props.children)) : []));
  /** The overrides after ticking or unticking one card. */
  const pick = (overrides: WizardOverrides, group: OptionGroup, path: string, value: string, on = true, mode?: WizardStepProps["mode"]) => {
    let next = overrides;
    const step: WizardStepProps = { dict: LANGS.en, help, info: info(), resolved: resolveWizard(overrides, LANGS.en), overrides, onChange: (update) => (next = update(next)), mode };
    cardsIn(OptionFieldset({ step, group, path, label: "" })).find((card) => card.props.value === value)!.props.onChange!(on);
    return next;
  };

  it("writes one choice and leaves every other one alone", () => {
    const before: WizardOverrides = { template: "blog", design: { density: "compact", brand: { name: "Sari" } }, ux: { tone: "casual" } };
    const after = pick(before, "logo", "design.brand.logo", "later");
    expect(after).toEqual({ ...before, design: { density: "compact", brand: { name: "Sari", logo: "later" } } });
    expect(after.ux).toBe(before.ux);
  });

  it("starts every list from nothing, and hands it back to the suggestion with the last tick", () => {
    expect(pick({}, "help", "ux.help", "helpCenter").ux).toEqual({ help: ["helpCenter"] });
    const two: WizardOverrides = { ux: { help: ["faq", "helpCenter"], contentLanguages: ["en"] } };
    const one = pick(two, "help", "ux.help", "faq", false);
    expect(one.ux).toEqual({ help: ["helpCenter"], contentLanguages: ["en"] });
    const none = pick(one, "help", "ux.help", "helpCenter", false);
    expect(none.ux).toEqual({ contentLanguages: ["en"] });
    expect(resolveWizard(none, LANGS.en).meta["ux.help"].source).toBe("auto");
    expect(resolveWizard(pick(none, "contentLanguages", "ux.contentLanguages", "en", false), LANGS.en).missingByStep[4]).toContain("contentLanguages");
    // In a saved project an emptied list is what the user wants stored.
    expect(pick(one, "help", "ux.help", "helpCenter", false, "brief").ux!.help).toEqual([]);
    expect(pick({}, "help", "ux.help", "helpCenter", true, "brief").ux).toEqual({ help: ["faq", "contactForm", "emptyStateGuides", "helpCenter"] });
  });

  describe("\"Not needed\"", () => {
    const GROUPS = ["integrations", "flows", "help", "data", "regulations", "ops"] as const;
    const at = (overrides: WizardOverrides, path: string) => path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], overrides);
    const idOf = (group: OptionGroup) => `${OPTION_PATHS[group].replaceAll(".", "-")}-not-needed`;
    const show = (overrides: WizardOverrides, group: OptionGroup, mode?: WizardStepProps["mode"], dict = LANGS.en) => {
      const step: WizardStepProps = { dict, help, info: info(), resolved: resolveWizard(overrides, dict), overrides, onChange: () => {}, mode };
      return renderToStaticMarkup(createElement(OptionFieldset, { step, group, path: OPTION_PATHS[group], label: "L" }));
    };
    const box = (html: string, group: OptionGroup) => html.match(new RegExp(`<input[^>]*id="${idOf(group)}"[^>]*>`))?.[0];
    const press = (overrides: WizardOverrides, group: OptionGroup, on: boolean, mode?: WizardStepProps["mode"]) => {
      let next = overrides;
      const step: WizardStepProps = { dict: LANGS.en, help, info: info(), resolved: resolveWizard(overrides, LANGS.en), overrides, onChange: (update) => (next = update(next)), mode };
      (cardsIn(OptionFieldset({ step, group, path: OPTION_PATHS[group], label: "" })).find((card) => (card.props as { id?: string }).id === idOf(group))!.props.onChange!)(on);
      return next;
    };

    it("is offered where doing without is an answer, with a name and a sentence of its own", () => {
      for (const group of OPTION_GROUPS) expect(Boolean(box(show({ template: "e-commerce", features: ["checkout", "promoCodes"] }, group), group)), group).toBe((GROUPS as readonly string[]).includes(group));
      for (const dict of Object.values(LANGS)) {
        const { none } = dict.wizard.choice;
        expect(Object.keys(none).sort()).toEqual([...GROUPS].sort());
        for (const group of GROUPS) expect(show({}, group, undefined, dict)).toContain(`>${esc(none[group].name)}<`);
        expect(new Set(GROUPS.map((group) => none[group].desc)).size).toBe(GROUPS.length);
      }
    });

    it("stores an empty list, and leaves with any other option", () => {
      for (const group of GROUPS) {
        const path = OPTION_PATHS[group];
        const site: WizardOverrides = { template: "e-commerce", features: ["checkout"] };
        const { value } = optionsFor(group, previewContext(resolveWizard(site, LANGS.en))).find((o) => !o.lock)!;
        expect(box(show(site, group), group)).not.toContain("checked=");
        const none = press(pick(site, group, path, value), group, true);
        expect(at(none, path), group).toEqual([]);
        expect(box(show(none, group), group), group).toContain('checked=""');
        expect(checked(show(none, group), group)).toEqual([]);
        expect(at(pick(none, group, path, value), path), group).toEqual([value]);
        expect(box(show(pick(none, group, path, value), group), group)).not.toContain("checked=");
        expect(at(press(none, group, false), path), group).toBeUndefined();
      }
    });

    it("is still there after saving, in Edit brief, a draft, the last choices and another type", () => {
      const own: WizardOverrides = { template: "blog", features: ["rssFeed"], needs: { integrations: [] }, ux: { flows: [], help: [] }, security: { data: [], regulations: [], ops: [] } };
      const resolved = resolveWizard(own, LANGS.en);
      const saved = overridesFromSaved({ template: "blog", features: ["rssFeed"], needs: resolved.needs, uxPrefs: resolved.ux, security: resolved.security });
      for (const group of GROUPS) {
        for (const [where, overrides, mode] of [["draft", sanitizeOverrides(JSON.parse(JSON.stringify(own))), "wizard"], ["last choices", saved, "wizard"], ["brief", saved, "brief"]] as const) {
          expect(at(overrides, OPTION_PATHS[group]), `${group} ${where}`).toEqual([]);
          expect(box(show(overrides, group, mode), group), `${group} ${where}`).toContain('checked=""');
        }
        // A saved project has no "not chosen" to go back to.
        expect(at(press(saved, group, false, "brief"), OPTION_PATHS[group])).toEqual([]);
        if (OPTION_PATHS[group].startsWith("security.")) continue;
        expect(box(show(withType(own, "company", ["contactForm"]), group), group), group).toContain('checked=""');
      }
    });

    it("is not claimed for an answer that no longer fits", () => {
      const html = show({ template: "blog", ux: { flows: ["guestCheckout"] } }, "flows");
      expect(box(html, "flows")).not.toContain("checked=");
      expect(html).toContain(`>${LANGS.en.wizard.choice.nothingLeft}<`);
    });
  });

  it("starts a key list from nothing in the wizard, but from the effective values in a brief", () => {
    const shop: WizardOverrides = { template: "e-commerce" };
    expect(pick(shop, "roles", "needs.roles", "staff").needs).toEqual({ roles: ["staff"] });
    expect(pick(shop, "roles", "needs.roles", "staff", true, "brief").needs).toEqual({ roles: ["guest", "customer", "admin", "staff"] });
  });

  it("keeps a listed choice that does not fit right now, so it can come back", () => {
    const overrides: WizardOverrides = { template: "blog", ux: { flows: ["guestCheckout"] } };
    expect(pick(overrides, "flows", "ux.flows", "saveProgress").ux).toEqual({ flows: ["guestCheckout", "saveProgress"] });
  });
});

describe("DesignStep", () => {
  const { choice, reasons, locks, adjustments, warnings, content, design: copy } = LANGS.en.wizard;

  it("opens the explanation of one option at a time", () => {
    const html = design({}, { openKey: "option:colorMode:dark" });
    expect(cards(html, "colorMode").get("dark")).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-controls="info-p"/);
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
  });

  it("keeps a choice that does not fit out of reach and says what was used instead", () => {
    const html = design({ targets: ["web"], design: { colorMode: "dark", navigation: "bottomNav" } });
    expect(checked(html, "colorMode")).toEqual(["dark"]);
    expect(missing(html, "design.colorMode")).toBe("");
    expect(cards(html, "navigation").has("bottomNav")).toBe(false);
    expect(fieldset(html, "design.navigation")).toMatch(new RegExp(`<details data-locked[\\s\\S]*>${locks.needsMobile}<[\\s\\S]*data-locked-option="bottomNav"`));
    expect(checked(html, "navigation")).toEqual(["hamburger"]);
    expect(html).toContain(adjustments.title);
    expect(html).toContain(esc(fmt(adjustments.line, { field: "Navigation", from: "Bottom bar (mobile)", to: "Menu button", reason: locks.needsMobile })));
    expect(design({ targets: ["web"] })).not.toContain(adjustments.title);
  });

  it("lets a saved project untick and tick again what it has, although it is locked", () => {
    const overrides: WizardOverrides = { targets: ["web"], design: { navigation: "topbar" } };
    const html = design(overrides, { mode: "brief", keep: { navigation: ["bottomNav"] } });
    expect(input(cards(html, "navigation").get("bottomNav")!)).not.toContain("disabled=");
    expect(cards(html, "navigation").get("bottomNav")).not.toContain(locks.needsMobile);
    expect(cards(design(overrides, { mode: "brief" }), "navigation").has("bottomNav")).toBe(false);
  });

  it("fills in the rest of a saved project with the source", () => {
    const html = design({}, { mode: "brief" });
    for (const group of DESIGN_AUTO) {
      const [value] = checked(html, group);
      expect(value, group).toBeTruthy();
      expect(cards(html, group).get(value), group).toContain(`>${choice.automatic}<`);
    }
    expect(fieldset(html, "design.imagery")).toContain(reasons.safeDefault);
    expect(html).toContain(esc(choice.otherHint));
  });

  it("points out the suggestion with its reason, and offers the way back once something is chosen", () => {
    const html = design();
    expect(html).toContain(esc(choice.otherHintOpen));
    for (const group of DESIGN_AUTO) {
      const suggested = [...cards(html, group).values()].filter((card) => card.includes(`>${choice.recommended}<`));
      expect(suggested, group).toHaveLength(1);
    }
    // The reason stands once, on the suggested card.
    expect(fieldset(html, "design.imagery").split(reasons.safeDefault)).toHaveLength(2);
    expect(html).not.toContain(choice.clear);

    const changed = design({ design: { imagery: "minimal" } });
    expect(checked(changed, "imagery")).toEqual(["minimal"]);
    expect(cards(changed, "imagery").get("minimal")).not.toContain(`>${choice.automatic}<`);
    expect(cards(changed, "imagery").get("illustration")).toContain(`>${choice.recommended}<`);
    expect(changed.match(/<button[^>]*data-clear[^>]*>/g)).toHaveLength(1);
    expect(fieldset(changed, "design.imagery")).toMatch(new RegExp(`<button[^>]*data-clear[^>]*aria-label="${choice.clear}: ${copy.imagery.label}"[^>]*class="[^"]*min-h-8`));
    // A key choice as well, and nothing in the wizard goes "back to automatic".
    expect(fieldset(design({ design: { colorMode: "dark" } }), "design.colorMode")).toContain(`aria-label="${choice.clear}: ${copy.colorMode.label}"`);
    expect(changed).not.toContain(choice.reset);
  });

  it("keeps the way back of a saved project as it was: to the suggestion, and only for what is not required", () => {
    const html = design({ design: { colorMode: "dark", imagery: "minimal" } }, { mode: "brief" });
    expect(html.match(/<button[^>]*data-reset[^>]*>/g)).toHaveLength(1);
    expect(fieldset(html, "design.imagery")).toContain(`aria-label="${choice.reset}: ${copy.imagery.label}"`);
    expect(html).not.toContain(choice.clear);
  });

  it("takes nothing back by a double click in a saved project: each click counts, as natively", () => {
    const steps: [ComponentType<WizardStepProps>, WizardOverrides][] = [
      [DesignStep, { design: { colorMode: "dark" } }], [UxStep, {}], [NeedsStep, { needs: { stack: { mode: "custom" } } }], [SecurityStep, { template: "company" }],
    ];
    for (const mode of ["wizard", "brief"] as const) {
      for (const [Step, overrides] of steps) {
        let cards = 0;
        const Probe = () => {
          const collect = (node: ReactNode): void =>
            Children.forEach(node, (child) => {
              if (!isValidElement<{ children?: ReactNode; onRelease?: unknown }>(child)) return;
              if (child.type === ChoiceCard) {
                cards++;
                expect(Boolean(child.props.onRelease)).toBe(mode === "wizard");
              }
              if (typeof child.type === "function") return collect((child.type as (props: object) => ReactNode)(child.props));
              collect(child.props.children);
            });
          collect(createElement(Step, { dict: LANGS.en, help, info: info(), resolved: resolveWizard(overrides, LANGS.en), overrides, onChange: () => {}, mode }));
          return null;
        };
        renderToStaticMarkup(createElement(Probe));
        expect(cards).toBeGreaterThan(10);
      }
    }
  });

  it("lays out every question alike, required or not", () => {
    const html = design();
    for (const group of [...DESIGN_KEYS, ...DESIGN_AUTO]) {
      for (const card of cards(html, group).values()) expect(card, group).toContain("@max-sm:p-2");
      expect(fieldset(html, OPTION_PATHS[group]), group).toContain(`class="${CARD_GRID}"`);
    }
  });

  it("folds what is optional to one row, and keeps what is required open", () => {
    const html = design();
    for (const group of DESIGN_AUTO) expect(fieldset(html, OPTION_PATHS[group]), group).toMatch(/<details data-row-fold[^>]*class/);
    for (const group of DESIGN_KEYS) expect(fieldset(html, OPTION_PATHS[group]), group).not.toContain("data-row-fold");
  });

  it("says what a choice changes once it is made", () => {
    const effect = LANGS.en.wizard.choice.optionImpact.imagery.minimal;
    expect(design()).not.toContain("data-effects");
    expect(fieldset(design({ design: { imagery: "minimal" } }), "design.imagery")).toContain(esc(effect));
  });

  it("labels the brand and content fields", () => {
    const html = design({ design: { content: { source: "mine", initialItems: 12, references: ["https://a.example"] }, brand: { name: "Sari", tagline: "Fresh" } } });
    const labelled = (label: string) => {
      const target = html.match(new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}<`))?.[1];
      return html.match(new RegExp(`<(?:input|textarea)[^>]*id="${target}"[^>]*>[^<]*`))?.[0];
    };
    expect(labelled(copy.brand.name.label)).toContain('value="Sari"');
    expect(labelled(copy.brand.tagline.label)).toContain('value="Fresh"');
    expect(labelled(content.initialItems.label)).toMatch(/type="number"[^>]*min="0"[^>]*max="500"[^>]*value="12"/);
    expect(labelled(content.references.label)).toMatch(/>\s*https:\/\/a\.example$/);
    expect(fieldset(html, "design.content.source")).toContain(`>${content.label}<`);
    expect(fieldset(html, "design.brand.logo")).toContain(`>${copy.brand.logo.label}<`);
  });

  it("asks for a number of items only when the user brings content, but never hides one that is still sent", () => {
    const label = `>${content.initialItems.label}<`;
    expect(design()).not.toContain(label);
    for (const source of ["mine", "mixed"] as const) expect(design({ design: { content: { source } } })).toContain(label);
    expect(design({ design: { content: { source: "aiSample", initialItems: 12 } } })).toContain(label);
  });

  it("keeps the reference text exactly as typed and names what is not used", () => {
    const typed = ["https://a.example", "", "exam", ""];
    const html = design({ design: { content: { references: typed } } });
    expect(html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)![1].replace(/^\n/, "")).toBe(typed.join("\n"));
    expect(html).toContain(fmt(content.references.ignored, { list: "exam" }));
    // Told beside the field, not a second time among the adjustments.
    expect(html).not.toContain(adjustments.title);
    expect(design({ design: { content: { references: ["https://a.example"] } } })).not.toContain(content.references.ignored.split("{")[0]);
  });

  it("warns beside the choice that causes it, with the fix", () => {
    const html = design({ design: { textScale: "large", density: "compact", motionLevel: "expressive", imagery: "photo" }, ux: { accessibility: { level: "AAA" }, connection: "slow" } });
    for (const [path, code] of [["design.motionLevel", "motionVsA11y"], ["design.density", "largeTextCompact"], ["design.imagery", "heavyImagesSlow"]] as const) {
      expect(fieldset(html, path), code).toContain(esc(warnings[code]));
      expect(fieldset(html, path), code).toContain(`>${warnings.apply}<`);
    }
    expect(design()).not.toContain(warnings.apply);
  });
});

describe("UxStep", () => {
  const { choice, reasons, locks, warnings, ux: copy } = LANGS.en.wizard;
  const offered = (overrides: WizardOverrides, group: string) => open(ux(overrides), group);

  it("offers only the device priorities of the chosen platforms and says on each other card what it needs", () => {
    const devices = (targets: ("web" | "mobile")[]) => cards(ux({ targets }), "devicePriority");
    const locked = (targets: ("web" | "mobile")[], reason: string) => fieldset(ux({ targets }), "ux.devicePriority").split(`>${reason}<`)[1]?.match(/data-locked-option="\w+"/g) ?? [];
    expect(offered({ targets: ["web"] }, "devicePriority")).toEqual(["tabletFirst", "desktopFirst"]);
    expect(locked(["web"], locks.needsMobile)).toHaveLength(2);
    expect(offered({ targets: ["mobile"] }, "devicePriority")).toEqual(["mobileFirst"]);
    expect(locked(["mobile"], locks.needsWeb)).toHaveLength(3);

    expect(offered({ targets: ["web", "mobile"] }, "devicePriority")).toEqual(["mobileFirst", "tabletFirst", "desktopFirst", "equal"]);
    expect(devices(["web", "mobile"]).get("equal")).toContain(`>${choice.recommended}<`);
  });

  it("offers goals and flows that fit the site", () => {
    const portfolio = offered({ template: "portfolio" }, "primaryGoal");
    expect(portfolio).not.toContain("buy");
    expect(portfolio).not.toContain("donate");
    expect(offered({ template: "e-commerce", features: ["catalog"] }, "flows")).not.toContain("guestCheckout");
    expect(offered({ template: "e-commerce", features: ["catalog", "checkout"] }, "flows")).toContain("guestCheckout");
    const { checkout, orders } = LANGS.id.wizard.features.ecommerce;
    const flows = fieldset(ux({ template: "e-commerce", features: ["cart"] }, { dict: LANGS.id }), "ux.flows");
    expect(flows.split(`>Pilih fitur ${esc(checkout.name)} atau ${orders.name}<`)[1]).toContain('data-locked-option="guestCheckout"');
  });

  it("still shows a saved goal the site type no longer calls for", () => {
    const overrides: WizardOverrides = { template: "portfolio", ux: { primaryGoal: "donate" } };
    expect(checked(ux(overrides, { mode: "brief", keep: { primaryGoal: ["donate"] } }), "primaryGoal")).toEqual(["donate"]);
  });

  it("suggests a content language without ticking it, and needs one", () => {
    const html = ux();
    expect(checked(html, "contentLanguages")).toEqual([]);
    expect(cards(html, "contentLanguages").get("en")).toContain(`>${choice.recommended}<`);
    expect(missing(html, "ux.contentLanguages")).toBe(missingText(copy.contentLanguages.label));
    for (const card of cards(html, "contentLanguages").values()) expect(input(card)).toContain('type="checkbox"');
    for (const mode of ["wizard", "brief"] as const) {
      const empty = ux({ ux: { contentLanguages: [] } }, { mode });
      expect(checked(empty, "contentLanguages")).toEqual([]);
      expect(missing(empty, "ux.contentLanguages")).toBe(missingText(copy.contentLanguages.label));
    }
  });

  it("ticks the automatic answers of a saved project and gives the reason once for the whole group", () => {
    const html = ux({ template: "e-commerce", features: ["catalog", "checkout"] }, { mode: "brief" });
    expect(checked(html, "flows")).toEqual(["guestCheckout", "inlineValidation"]);
    expect(checked(html, "help")).toEqual(["faq", "contactForm", "emptyStateGuides"]);
    for (const value of checked(html, "help")) expect(cards(html, "help").get(value)).toContain(`>${choice.automatic}<`);
    expect(fieldset(html, "ux.flows").split(fmt(choice.automaticBecause, { reason: reasons.features }))).toHaveLength(2);
    // Nothing suggested, nothing to explain.
    expect(fieldset(html, "ux.accessibility.extras")).not.toContain(reasons.safeDefault);
  });

  it("repeats a warning about the design beside the UX choice that causes it", () => {
    const html = ux({ design: { motionLevel: "expressive", imagery: "photo" }, ux: { accessibility: { level: "AAA" }, connection: "slow", contentLanguages: ["en", "id"] } });
    expect(fieldset(html, "ux.accessibility.level")).toContain(esc(warnings.motionVsA11y));
    expect(fieldset(html, "ux.connection")).toContain(esc(warnings.heavyImagesSlow));
    expect(fieldset(html, "ux.contentLanguages")).toContain(esc(warnings.translationEffort));
    expect(html.split(`>${warnings.apply}<`)).toHaveLength(3);
  });
});

describe("NeedsStep", () => {
  const { choice, warnings, needs: copy } = LANGS.en.wizard;
  const shop: WizardOverrides = { template: "e-commerce", features: ["cart", "checkout", "promoCodes", "common.map"] };

  it("asks for a role again once every one is unticked, until the user adds one of their own", () => {
    const html = needs({ ...shop, needs: { roles: [] } });
    expect(checked(html, "roles")).toEqual([]);
    expect(missing(html, "needs.roles")).toBe(missingText(copy.roles.label));
    const own = needs({ ...shop, needs: { roles: [], customRoles: ["Cashier"] } });
    expect(missing(own, "needs.roles")).toBe("");
    expect(own).toContain(`aria-label="${copy.roles.remove}: Cashier"`);
  });

  describe("a role of one's own", () => {
    const type = (overrides: WizardOverrides, value: string, setup?: Setup) =>
      operate(NeedsStep, overrides, (p) => p.id === "needs-customRole", (p) => p.onKeyDown!({ key: "Enter", preventDefault: () => {}, currentTarget: { value } }), setup);

    it("is trimmed, kept once and limited in number", () => {
      expect(type(shop, "  Cashier ").needs).toEqual({ customRoles: ["Cashier"] });
      const one: WizardOverrides = { ...shop, needs: { roles: ["guest"], customRoles: ["Cashier"] } };
      expect(type(one, "Cashier")).toBe(one);
      expect(type(one, "  ")).toBe(one);
      expect(type(one, "Baker").needs).toEqual({ roles: ["guest"], customRoles: ["Cashier", "Baker"] });
      const full: WizardOverrides = { ...shop, needs: { customRoles: ["a", "b", "c", "d", "e"] } };
      expect(type(full, "f")).toBe(full);
      expect(needs(full)).toContain(copy.roles.maxReached);
    });

    it("is not added again in other capitals", () => {
      const one: WizardOverrides = { ...shop, needs: { roles: ["guest"], customRoles: ["Cashier"] } };
      expect(type(one, " cashier ")).toBe(one);
    });

    it("ticks the offered role it names instead, as that one brings its login and access controls", () => {
      expect(type(shop, " ADMIN ").needs).toEqual({ roles: ["admin"] });
      expect(type({ ...shop, needs: { roles: ["guest"], customRoles: ["Cashier"] } }, "staff").needs).toEqual({ roles: ["guest", "staff"], customRoles: ["Cashier"] });
      expect(type(shop, "Staff", { mode: "brief" }).needs).toEqual({ roles: ["guest", "customer", "admin", "staff"] });
      const ticked: WizardOverrides = { ...shop, needs: { roles: ["admin"] } };
      expect(type(ticked, "Admin")).toBe(ticked);
      // By its name in the user's language, and by its id.
      expect(type(shop, "Pelanggan", { dict: LANGS.id }).needs).toEqual({ roles: ["customer"] });
      expect(type(shop, "customer", { dict: LANGS.id }).needs).toEqual({ roles: ["customer"] });
      // Not offered for a shop, so it stays the user's own.
      expect(type(shop, "Doctor").needs).toEqual({ customRoles: ["Doctor"] });
      expect(type(shop, "Seller", { mode: "brief", keep: { roles: ["seller"] } }).needs?.roles).toContain("seller");
    });

    it("answers the question in the wizard, where the suggested roles were never ticked", () => {
      const next = type(shop, "Cashier");
      const resolved = resolveWizard(next, LANGS.en);
      expect(resolved.missing).not.toContain("roles");
      expect(resolved.needs.roles).toEqual([]);
      expect(checked(needs(next), "roles")).toEqual([]);
    });

    it("keeps the roles a saved project already had, chosen or suggested", () => {
      const next = type(shop, "Cashier", { mode: "brief" });
      expect(next.needs).toEqual({ roles: ["guest", "customer", "admin"], customRoles: ["Cashier"] });
      expect(type({ ...shop, needs: { roles: ["staff"] } }, "Cashier", { mode: "brief" }).needs).toEqual({ roles: ["staff"], customRoles: ["Cashier"] });
    });

    it("can be removed again", () => {
      const both: WizardOverrides = { ...shop, needs: { customRoles: ["Cashier", "Baker"] } };
      expect(press(NeedsStep, both, `${copy.roles.remove}: Cashier`).needs).toEqual({ customRoles: ["Baker"] });
    });
  });

  it("starts unticking from what was ticked", () => {
    expect(tick(NeedsStep, shop, "needs-roles-admin", false, { mode: "brief" }).needs).toEqual({ roles: ["guest", "customer"] });
    expect(tick(NeedsStep, shop, "needs-integrations-maps", false, { mode: "brief" }).needs).toEqual({ integrations: ["payment"] });
  });

  it("keeps a saved role or integration on offer after it is unticked, although the site type no longer calls for it", () => {
    const keep: Setup["keep"] = { roles: ["guest", "seller"], integrations: ["whatsapp"] };
    const html = needs({ template: "company", needs: { roles: ["guest"], integrations: [] } }, { mode: "brief", keep });
    expect(open(html, "roles")).toEqual(["guest", "seller", "admin", "manager"]);
    expect(open(html, "integrations")).toContain("whatsapp");
    expect(open(needs({ template: "company" }), "roles")).toEqual(["guest", "admin", "manager"]);
  });

  it("only advises against an integration no feature needs: it can be chosen, and stays chosen", () => {
    const { locks, features, adjustments } = LANGS.en.wizard;
    const own: WizardOverrides = { template: "company", needs: { integrations: ["maps", "analytics"] } };
    const use = `${choice.lockedUse}: ${copy.integrations.items.maps.name}`;
    const folded = fieldset(needs({ template: "company" }), "needs.integrations").split("<details data-locked")[1];
    expect(folded).toContain(`>${fmt(locks.soft.feature, { names: features.common.map.name })}<`);
    expect(folded).toContain(`aria-label="${use}"`);
    // Taken all the same it is a card like the others, with the advice on it, and heard with the option.
    const card = cards(needs(own), "integrations").get("maps")!;
    expect(card).toMatch(/id="needs-integrations-maps-note"[^>]*class="[^"]*text-info[^"]*"[^>]*><svg/);
    expect(card).not.toContain("needs-integrations-maps-reason");
    expect(input(card)).toMatch(/aria-describedby="[^"]*needs-integrations-maps-note/);
    expect(press(NeedsStep, { template: "company", features: ["profile"] }, use).needs).toEqual({ integrations: ["maps"] });
    expect(checked(needs(own), "integrations")).toEqual(["maps", "analytics"]);
    expect(needs(own)).not.toContain(adjustments.title);
    // The user has just ticked it: nothing appears above the questions.
    expect(needs(own)).not.toContain(adjustments.kept.split("{")[0]);
    // In a saved project it is what an edit elsewhere made so.
    expect(needs(own, { mode: "brief" })).toContain(fmt(adjustments.kept, { names: LANGS.en.wizard.needs.integrations.items.maps.name }));
  });

  it("never asks for hosting", () => {
    for (const dict of Object.values(LANGS)) expect(needs({ ...shop, needs: { stack: { mode: "custom" } } }, { dict })).not.toMatch(/hosting/i);
  });

  it("shows every ready-made stack with its drawing and explanation, and says why one does not fit", () => {
    expect(cards(needs(shop), "stackPreset").size).toBe(0);
    for (const [template, category, targets] of [["e-commerce", "ecommerce", ["web"]], ["company", "company", ["web", "mobile"]], ["custom", null, ["mobile"]]] as const) {
      const html = needs({ template, targets: [...targets], needs: { stack: { mode: "custom" } } }, { openKey: "stackPreset:next-fullstack" });
      const found = cards(html, "stackPreset");
      for (const { id } of STACK_PRESETS) expect(found.has(id) || html.includes(`data-locked-option="${id}"`), id).toBe(true);
      expect(open(html, "stackPreset")).toEqual(stackPresetsFor(category, targets).filter((p) => !p.lock).map((p) => p.id));
      expect(open(html, "stackPreset").includes("mobile-expo")).toBe(template === "custom");
      if (template !== "custom") expect(html.split(`>${fmt(copy.stack.presetOnly, { name: "Mobile" })}<`)[1]).toContain('data-locked-option="mobile-expo"');
      if (template === "e-commerce") expect(html.split(`>${LANGS.en.wizard.locks.siteType}<`).at(-1)).toContain('data-locked-option="static-web"');
      for (const card of found.values()) expect(input(card)).toContain('type="radio"');
      expect(found.get("next-fullstack")).toMatch(/<button[^>]*aria-expanded="true"/);
      expect(checked(html, "stackPreset")).toEqual([]);
    }
  });

  it("fills the three fields from a ready-made stack and recognises it", () => {
    const next = tick(NeedsStep, { ...shop, needs: { stack: { mode: "custom", framework: "Rails" } } }, "needs-stack-preset-laravel-mysql");
    expect(next.needs?.stack).toEqual({ mode: "custom", language: "PHP", framework: "Laravel", database: "MySQL" });
    const html = needs(next);
    expect(checked(html, "stackPreset")).toEqual(["laravel-mysql"]);
    for (const [field, value] of [["language", "PHP"], ["framework", "Laravel"], ["database", "MySQL"]] as const) {
      expect(html).toMatch(new RegExp(`<label[^>]*for="needs-stack-${field}"[^>]*>${copy.stack.fields[field].label}<`));
      expect(html.match(new RegExp(`<input[^>]*id="needs-stack-${field}"[^>]*>`))![0]).toMatch(new RegExp(`maxLength="60"[^>]*value="${value}"`));
    }
    const edited = needs({ ...next, needs: { stack: { ...next.needs!.stack, database: "SQLite" } } });
    expect(checked(edited, "stackPreset")).toEqual([]);
    expect(parseNeeds(resolveWizard(next, LANGS.en).needs)?.stack).toEqual(next.needs?.stack);
  });

  it("suggests the integrations the features need, and offers only additional features for later", () => {
    const html = needs(shop);
    for (const value of ["payment", "maps"]) expect(cards(html, "integrations").get(value)).toContain(`>${choice.recommended}<`);
    expect(checked(needs(shop, { mode: "brief" }), "integrations")).toEqual(["payment", "maps"]);
    expect([...cards(html, "laterFeatures").keys()]).toEqual(["promoCodes", "common.map"]);
    expect(checked(html, "laterFeatures")).toEqual([]);
    expect(tick(NeedsStep, shop, "needs-laterFeatures-promoCodes").needs).toEqual({ laterFeatures: ["promoCodes"] });
    expect(input(cards(html, "scaleRelease").get("2w")!)).toContain('type="radio"');
  });

  it("says in one sentence that a site has no features to postpone", () => {
    for (const dict of Object.values(LANGS)) {
      const { none, hint } = dict.wizard.needs.later;
      const later = fieldset(needs({ template: "portfolio", features: [] }, { dict }), "needs.laterFeatures");
      expect(later).toContain(`>${esc(none)}<`);
      expect(later).not.toContain(esc(hint));
      expect(later).not.toContain("<input");
    }
  });

  it("shortens only the long feature descriptions on a phone, where the explanation has the full text", () => {
    const html = needs(shop);
    for (const card of cards(html, "laterFeatures").values()) expect(card).toContain("@max-sm:line-clamp-2");
    expect(html.split("line-clamp")).toHaveLength(cards(html, "laterFeatures").size + 1);
  });

  it("warns about an empty stack and a scope too big for the release, and reports what was changed", () => {
    const features = featuresFor("ecommerce").slice(0, 10).map((f) => f.id);
    const html = needs({ ...shop, features, needs: { roles: ["guest", "doctor"], stack: { mode: "custom" }, scale: { release: "2w" } } });
    expect(fieldset(html, "needs.stack.mode")).toContain(esc(warnings.emptyStack));
    expect(fieldset(html, "needs.scale.release")).toContain(esc(warnings.bigScopeShortRelease));
    expect(html).toContain(LANGS.en.wizard.adjustments.title);
  });
});

describe("SecurityStep", () => {
  const { choice, adjustments, security: copy } = LANGS.en.wizard;
  const company: WizardOverrides = { template: "company", features: [] };
  const clinic: WizardOverrides = { template: "clinic" };
  const HASH = "auth.passwordHash";
  const HTTPS = "baseline.httpsHeaders";
  const name = (id: string) => copy.controls[id as keyof typeof copy.controls].name;
  const turnOn = (id: string) => `${copy.waive.turnOn}: ${name(id)}`;
  const keepOn = (id: string) => `${copy.waive.keep}: ${name(id)}`;
  const accept = (id: string) => `${copy.waive.label}: ${name(id)}`;
  /** A project saved with a required control off and no accepted risk, as older rules allowed. */
  const STORED_OFF: Setup = { mode: "brief", keep: { controlsOff: [HTTPS] } };
  const controlOf = (html: string, id: string) => html.split("<div data-control=").find((part) => part.startsWith(`"${id}"`)) ?? "";
  const groups = (html: string) =>
    new Map(
      html
        .split('<details data-control-group="')
        .slice(1)
        .map((part) => [part.match(/^(\w+)"/)![1], { open: /^[^>]*\sopen=""/.test(part), summary: part.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)![1].replace(/<[^>]+>/g, " ") }]),
    );
  const accepted = (overrides: WizardOverrides) => {
    const r = resolveWizard(overrides, LANGS.en);
    return parseSecurity(r.security, { category: r.category, features: r.features, roles: r.needs.roles, integrations: r.needs.integrations })!;
  };

  it("suggests a static site basic protection and no login, without choosing them", () => {
    const html = security(company);
    expect(cards(html, "securityLevel").get("basic")).toContain(`>${choice.recommended}<`);
    expect(cards(html, "auth").get("none")).toContain(`>${choice.recommended}<`);
    expect([...checked(html, "securityLevel"), ...checked(html, "auth")]).toEqual([]);
    const empty = security({ ...company, security: { auth: [] } }, { mode: "brief" });
    expect(missing(empty, "security.auth")).toBe(missingText(copy.auth.label));
  });

  it("never combines no login with a login method", () => {
    const two: WizardOverrides = { ...company, security: { auth: ["emailPassword", "social"] } };
    expect(tick(SecurityStep, { ...two, security: { ...two.security, data: ["health"] } }, "security-auth-none").security?.auth).toEqual(["none"]);
    expect(tick(SecurityStep, { ...company, security: { data: ["health"], auth: ["none"] } }, "security-auth-otp").security?.auth).toEqual(["otp"]);
    expect(tick(SecurityStep, { ...two, security: { ...two.security, data: ["health"] } }, "security-auth-social", false).security?.auth).toEqual(["emailPassword"]);
    // The suggestion counts as ticked only in a saved project.
    expect(tick(SecurityStep, clinic, "security-auth-social").security).toEqual({ auth: ["social"] });
    expect(tick(SecurityStep, clinic, "security-auth-social", true, { mode: "brief" }).security).toEqual({ auth: ["emailPassword", "mfa", "social"] });
    // Another answer leaves a stored combination to the resolver.
    const stored: WizardOverrides = { ...company, security: { auth: ["emailPassword", "none"] } };
    expect(tick(SecurityStep, stored, "security-data-files").security?.auth).toEqual(["emailPassword", "none"]);
  });

  it("puts the controls back to automatic when the level changes, not when the suggested one is confirmed", () => {
    const own: WizardOverrides = { ...company, security: { retention: "3y", controls: { [HTTPS]: "waived" } } };
    expect(tick(SecurityStep, own, "security-level-strict").security).toEqual({ level: "strict", retention: "3y" });
    expect(tick(SecurityStep, own, "security-level-basic").security).toEqual({ ...own.security, level: "basic" });
  });

  it("leaves a control that was switched off as it is when the level changes, and does not count it among what is reset", () => {
    const off = "baseline.backups";
    const own: WizardOverrides = { ...company, security: { level: "standard", controls: { [off]: false, [HTTPS]: "waived" } } };
    expect(tick(SecurityStep, own, "security-level-strict").security).toEqual({ level: "strict", controls: { [off]: false } });
    expect(fieldset(security(own, { mode: "brief" }), "security.level")).toContain(esc(fmt(copy.level.resets, { n: 1 })));
    const only: WizardOverrides = { ...company, security: { level: "standard", controls: { [off]: false } } };
    expect(security(only, { mode: "brief" })).not.toContain(esc(copy.level.resets.split("{")[0]));
    // Required, it is on again, and that is said.
    expect(security({ ...only, security: { ...only.security, level: "strict" } })).toContain(esc(fmt(adjustments.nowRequired, { name: name(off) })));
  });

  it("remembers a control that was switched off over a level that requires it, and back", () => {
    const off = "baseline.backups";
    const own: WizardOverrides = { ...company, security: { level: "standard", controls: { [off]: false } } };
    const strict = tick(SecurityStep, own, "security-level-strict");
    expect(resolveWizard(strict, LANGS.en).security.controls).toContain(off);
    const back = tick(SecurityStep, strict, "security-level-standard");
    expect(back.security).toEqual({ level: "standard", controls: { [off]: false } });
    expect(resolveWizard(back, LANGS.en).security.controls).not.toContain(off);
    // One that older rules left off without a decision is reset, as it was.
    const stored: WizardOverrides = { ...company, security: { level: "basic", controls: { [HTTPS]: false } } };
    expect(tick(SecurityStep, stored, "security-level-strict", true, STORED_OFF).security).toEqual({ level: "strict" });
  });

  it("speaks the hint about the level once, where the data were ticked", () => {
    const own: WizardOverrides = { ...company, needs: { roles: ["guest"] }, security: { level: "basic", auth: ["emailPassword"], data: ["health"] } };
    const hint = esc(fmt(copy.warnings.levelBelow, { names: copy.level.items.strict.name }));
    const live = (path: string) => /<div role="status"[^>]*>(?:<div[^>]*>|<span>)*$/.test(fieldset(security(own), path).split(hint)[0]);
    expect(fieldset(security(own), "security.level")).toContain(hint);
    expect([live("security.level"), live("security.data")]).toEqual([false, true]);
  });

  it("says in a saved project what another level resets, only when there is something to lose", () => {
    const own: WizardOverrides = { ...company, security: { controls: { [HTTPS]: "waived" } } };
    const warning = esc(fmt(copy.level.resets, { n: 1 }));
    expect(fieldset(security(own, { mode: "brief" }), "security.level")).toContain(warning);
    expect(security(company, { mode: "brief" })).not.toContain(copy.level.resets.split("{")[0]);
    expect(security(own)).not.toContain(warning);
  });

  it("orders the page from the decisions to the controls, with the controls in groups that count what is in them", () => {
    const html = security(clinic);
    const at = [...SECURITY_GROUPS.map((group) => html.indexOf(`data-preview="${group}:`)), html.indexOf("<details data-control-group")];
    expect(at).toEqual([...at].sort((a, b) => a - b));
    const { profile } = resolveWizard(clinic, LANGS.en);
    const found = groups(html);
    expect([...found.keys()]).toEqual(CONTROL_GROUPS.filter((g) => profile.controls.some((c) => c.group === g)));
    expect([...cards(html, "controls").keys()].sort()).toEqual(profile.controls.map((c) => c.id).sort());
    for (const [group, { open, summary }] of found) {
      expect(open, group).toBe(false);
      expect(summary, group).toContain(`${choice.status.active}: ${profile.controls.filter((c) => c.group === group).length}`);
      expect(summary, group).not.toContain(choice.status.inactive);
    }
  });

  it("opens a group that needs a decision and counts what is off or accepted", () => {
    const html = security({ ...company, security: { controls: { [HTTPS]: false, "baseline.dependencyCheck": "waived" } } }, STORED_OFF);
    const { open, summary } = groups(html).get("baseline")!;
    expect(open).toBe(true);
    expect(summary).toContain(`${choice.status.inactive}: `);
    expect(summary).toContain(`${choice.status.waived}: 1`);
    expect(html).toContain(esc(fmt(copy.warnings.requiredOff, { names: name(HTTPS) })));
    // An accepted risk is a decision.
    expect(groups(security({ ...company, security: { controls: { [HTTPS]: "waived" } } })).get("baseline")!.open).toBe(false);
  });

  it("says why each control applies, by kind and without the internal checks", () => {
    const html = security({ ...clinic, security: { auth: ["emailPassword"] } });
    const hash = cards(html, "controls").get(HASH)!;
    expect(hash).toContain(fmt(copy.reasons.login, { name: copy.auth.items.emailPassword.name }));
    expect(hash).toContain(fmt(copy.reasons.category, { name: LANGS.en.categories.items.clinic.name }));
    expect(cards(html, "controls").get("health.recordAccessLog")).not.toContain(copy.reasons.check.split("{")[0]);
    expect(cards(html, "controls").get(HTTPS)).toContain(esc(copy.reasons.baseline));
    // Nothing plainer to say: the check itself.
    const forms = security({ template: "restaurant", features: ["reservations"], needs: { roles: ["guest"], integrations: [] } });
    for (const card of cards(forms, "controls").values()) expect(card).toMatch(new RegExp(`${copy.why.split("{")[0]}[^<{]+<`));
  });

  describe("a required control", () => {
    const HTTPS_BOX = "security-controls-baseline-httpsHeaders";
    /** Its card while the step asks about it (or not), with what the card reports back. */
    const cardOf = (overrides: WizardOverrides, asking: boolean, mode?: WizardStepProps["mode"]) => {
      const asked: boolean[] = [];
      const Card = (step: WizardStepProps) =>
        createElement(ControlCard, {
          step,
          control: step.resolved.profile.controls.find((c) => c.id === HTTPS)!,
          context: previewContext(step.resolved),
          asking,
          onAsk: (open: boolean) => asked.push(open),
        });
      return { Card, asked, html: renderStep(Card)(overrides, { mode }) };
    };

    it("stays on when it is unticked: the card asks first, in the wizard and in a brief", () => {
      for (const mode of ["wizard", "brief"] as const) {
        expect(tick(SecurityStep, company, HTTPS_BOX, false, { mode })).toBe(company);
        const closed = cardOf(company, false, mode);
        expect(closed.html).not.toContain("<button type=\"button\" aria-label=\"" + esc(accept(HTTPS)));
        expect(tick(closed.Card, company, HTTPS_BOX, false, { mode })).toBe(company);
        expect(closed.asked).toEqual([true]);

        const { html } = cardOf(company, true, mode);
        expect(html).toContain(esc(fmt(copy.waive.ask, { name: name(HTTPS) })));
        expect(html).toContain(`aria-label="${esc(accept(HTTPS))}"`);
        expect(html).toContain(`aria-label="${esc(keepOn(HTTPS))}"`);
        expect(input(html)).toContain('checked=""');
        expect(html).toContain('data-control-state="active"');
      }
    });

    it("is off only once the risk is accepted, and stays on otherwise", () => {
      const yes = cardOf(company, true);
      const waived = press(yes.Card, company, accept(HTTPS));
      expect(waived.security).toEqual({ controls: { [HTTPS]: "waived" } });
      expect(accepted(waived).waived).toEqual([HTTPS]);
      expect(yes.asked).toEqual([false]);

      const no = cardOf(company, true);
      expect(press(no.Card, company, keepOn(HTTPS))).toBe(company);
      expect(no.asked).toEqual([false]);
    });

    it("can be turned on again after its risk was accepted", () => {
      const waived: WizardOverrides = { ...company, security: { controls: { [HTTPS]: "waived" } } };
      const card = controlOf(security(waived), HTTPS);
      expect(card).toContain(`>${choice.status.waived}<`);
      expect(card).not.toContain(esc(accept(HTTPS)));
      expect(press(SecurityStep, waived, turnOn(HTTPS)).security?.controls).toEqual({ [HTTPS]: true });
      expect(tick(SecurityStep, waived, HTTPS_BOX).security?.controls).toEqual({ [HTTPS]: true });
    });

    it("that a saved project has off without a decision is shown as it is, with both ways out", () => {
      const stored: WizardOverrides = { ...company, security: { controls: { [HTTPS]: false } } };
      const html = security(stored, STORED_OFF);
      expect(input(cards(html, "controls").get(HTTPS)!)).not.toContain("checked=");
      expect(html).toContain(esc(fmt(copy.warnings.requiredOff, { names: name(HTTPS) })));
      expect(press(SecurityStep, stored, turnOn(HTTPS), STORED_OFF).security?.controls).toEqual({ [HTTPS]: true });
      expect(press(SecurityStep, stored, accept(HTTPS), STORED_OFF).security?.controls).toEqual({ [HTTPS]: "waived" });
    });

    it("is the only kind that asks: the others switch directly", () => {
      const { id } = resolveWizard(company, LANGS.en).profile.controls.find((c) => c.status === "optional")!;
      const box = `security-controls-${id.replaceAll(".", "-")}`;
      expect(tick(SecurityStep, company, box, true).security?.controls).toEqual({ [id]: true });
      const on: WizardOverrides = { ...company, security: { controls: { [id]: true, [HTTPS]: "waived" } } };
      // Off is where an optional one starts, so that is no decision to remember; of a recommended one it is.
      expect(tick(SecurityStep, on, box, false).security?.controls).toEqual({ [HTTPS]: "waived" });
      const standard: WizardOverrides = { ...company, security: { level: "standard" } };
      expect(resolveWizard(standard, LANGS.en).profile.controls.find((c) => c.id === id)!.status).toBe("recommended");
      expect(tick(SecurityStep, standard, box, false).security?.controls).toEqual({ [id]: false });
      expect(controlOf(security(company), id)).not.toContain(esc(copy.waive.label));
      expect(controlOf(security(company), id)).not.toContain(esc(copy.waive.turnOn));
    });
  });

  it("closes the explanation of a control when its group folds, with focus on the group's header", () => {
    const fold = (openKey: string | null, group: string) => {
      const events: string[] = [];
      const control: InfoControl = { ...info(openKey), close: () => events.push("close") };
      const currentTarget = { open: false, querySelector: (tag: string) => ({ focus: () => events.push(`focus ${tag}`) }) };
      operate(SecurityStep, company, (p) => p["data-control-group"] === group, (p) => p.onToggle!({ currentTarget }), { control });
      return events;
    };
    expect(fold(`control:${HTTPS}`, "baseline")).toEqual(["close", "focus summary"]);
    expect(fold(`control:${HTTPS}`, "forms")).toEqual([]);
    expect(fold("option:data:account", "baseline")).toEqual([]);
    expect(fold(null, "baseline")).toEqual([]);
  });

  it("reports an accepted risk whose control is gone instead of showing it", () => {
    const html = security({ ...company, security: { auth: ["none"], controls: { [HASH]: "waived" } } });
    expect(controlOf(html, HASH)).toBe("");
    expect(html).toContain(esc(fmt(adjustments.staleWaiver, { name: name(HASH) })));
  });

  it("hands all controls back at once, only when something was changed", () => {
    const reset = `${choice.reset}: ${copy.controlsTitle}`;
    expect(security(company)).not.toContain(reset);
    const own: WizardOverrides = { ...company, security: { retention: "3y", controls: { [HTTPS]: false } } };
    expect(press(SecurityStep, own, reset).security).toEqual({ retention: "3y" });
  });

  it("explains each control in a popup", () => {
    const html = security(company, { openKey: `control:${HTTPS}` });
    expect(cards(html, "controls").get(HTTPS)).toMatch(/<button[^>]*aria-expanded="true"/);
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
  });

  describe("warnings", () => {
    const apply = LANGS.en.wizard.warnings.apply;
    it("adds two-factor to the login methods, on top of a first one", () => {
      const own: WizardOverrides = { ...clinic, security: { auth: ["social"] } };
      expect(fieldset(security(own), "security.auth")).toContain(esc(copy.warnings.suggestMfa));
      const next = press(SecurityStep, own, apply);
      expect(next.security).toEqual({ auth: ["social", "mfa"] });
      expect(accepted(next).controls).toContain("auth.mfaAdmin");
      expect(security(next)).not.toContain(esc(copy.warnings.suggestMfa));
    });

    it("never leaves two-factor as the only login", () => {
      const own: WizardOverrides = { template: "e-commerce", features: ["catalogSearch"], needs: { roles: ["admin"] }, security: { auth: ["none"], data: ["content"] } };
      expect(press(SecurityStep, own, apply).security?.auth).toEqual(["emailPassword", "mfa"]);
    });

    it("say so when a feature handles data although none is said to be, and offer to tick it", () => {
      const own: WizardOverrides = { ...company, features: ["contactForm"], needs: { roles: ["guest"] }, security: { level: "basic", auth: ["none"], data: [] } };
      const html = fieldset(security(own), "security.data");
      expect(html).toContain(esc(fmt(copy.warnings.noDataMismatch, { names: copy.data.items.contact.name })));
      expect(press(SecurityStep, own, apply).security?.data).toContain("contact");
      expect(fieldset(security({ ...own, features: [] }), "security.data")).not.toContain(`>${apply}<`);
      expect(fieldset(security(own, { mode: "brief" }), "security.data")).toContain(`>${apply}<`);
      // What was ticked by hand stays beside it.
      expect(press(SecurityStep, { ...own, security: { ...own.security, data: ["location"] } }, apply).security?.data).toEqual(["location", "contact"]);
    });

    it("offer the level that goes with the data that was ticked", () => {
      const own: WizardOverrides = { ...company, needs: { roles: ["guest"] }, security: { level: "basic", auth: ["emailPassword"], data: ["health"], regulations: [] } };
      // Also where the user has just ticked the data, further down.
      for (const path of ["security.level", "security.data"]) expect(fieldset(security(own), path)).toContain(esc(fmt(copy.warnings.levelBelow, { names: copy.level.items.strict.name })));
      const Data = (step: WizardStepProps) => createElement(OptionFieldset, { step, group: "data", path: "security.data", label: "", warnings: ["levelBelow"] });
      expect(press(Data, own, apply).security).toEqual({ ...own.security, level: "strict" });
    });

    it("adds a login for sensitive data, and flags payment data without payments", () => {
      const own: WizardOverrides = { ...company, needs: { roles: ["guest"], customRoles: ["Cashier"], integrations: [] }, security: { auth: [], data: ["payment"] } };
      const html = security(own);
      expect(fieldset(html, "security.auth")).toContain(esc(copy.warnings.sensitiveNoLogin));
      expect(fieldset(html, "security.data")).toContain(esc(copy.warnings.paymentMismatch));
      expect(press(SecurityStep, own, apply).security?.auth).toEqual(["emailPassword"]);
    });

    it("adds one for guests alone too, where a feature takes payments", () => {
      const own: WizardOverrides = { template: "e-commerce", features: ["checkout"], needs: { roles: ["guest"] }, security: { auth: ["none"] } };
      expect(checked(security(own), "auth")).toEqual(["none"]);
      expect(press(SecurityStep, own, apply).security?.auth).toEqual(["emailPassword"]);
    });

    it("adds one for guests alone as well once sensitive data is ticked, and locks the logins without it", () => {
      const guests: WizardOverrides = { ...company, needs: { roles: ["guest"] }, security: { auth: ["none"], data: ["identity"] } };
      expect(open(security(guests), "auth")).toHaveLength(8);
      expect(press(SecurityStep, guests, apply).security?.auth).toEqual(["emailPassword"]);
      const plain = security({ ...guests, security: { auth: ["none"], data: ["contact"] } });
      expect(open(plain, "auth")).toEqual(["none"]);
      expect(fieldset(plain, "security.auth").split(`>${esc(LANGS.en.wizard.locks.noLoginRole)}<`)[1]).toContain('data-locked-option="emailPassword"');
      expect(fieldset(plain, "security.auth")).not.toContain(`>${apply}<`);
    });

    it("offers no fix that a lock would undo", () => {
      const { heavyImagesSlow } = LANGS.en.wizard.warnings;
      const saved = design({ template: "rest-api", design: { imagery: "photo" }, ux: { connection: "slow" } }, { mode: "brief", keep: { imagery: ["photo"] } });
      expect(fieldset(saved, "design.imagery")).toContain(esc(heavyImagesSlow));
      expect(fieldset(saved, "design.imagery")).not.toContain(`>${apply}<`);
    });

    it("adds a first login to two-factor alone", () => {
      const own: WizardOverrides = { ...clinic, security: { auth: ["mfa"] } };
      expect(fieldset(security(own), "security.auth")).toContain(esc(copy.warnings.mfaAlone));
      expect(press(SecurityStep, own, apply).security?.auth).toEqual(["emailPassword", "mfa"]);
    });
  });

  it("keeps the AI's notes without showing them", () => {
    const own: WizardOverrides = { ...company, security: { aiNotes: ["Rotate keys"] } };
    expect(security(own)).not.toContain("Rotate keys");
    expect(tick(SecurityStep, own, "security-level-strict").security?.aiNotes).toEqual(["Rotate keys"]);
  });
});
