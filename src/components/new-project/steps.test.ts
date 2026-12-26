import { Children, createElement, isValidElement, type ComponentType, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { fmt } from "@/lib/format";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { previewContext, resolveWizard, type WizardDefaults, type WizardOverrides } from "@/lib/wizard-model";
import { optionCopy, optionsFor, type OptionGroup } from "@/lib/wizard-options";
import { DesignStep } from "./design-step";
import type { InfoControl } from "./info-panel";
import { ChoiceCard } from "./option-card";
import { OptionFieldset, type WizardStepProps } from "./option-group";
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
      createElement(Step, { dict, help, info: info(openKey), resolved: resolveWizard(overrides, dict, { keep }), overrides, onChange: () => {}, mode }),
    );
const design = renderStep(DesignStep);
const ux = renderStep(UxStep);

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
const checked = (html: string, group: string) => [...cards(html, group)].filter(([, card]) => input(card).includes('checked=""')).map(([value]) => value);
const fieldset = (html: string, path: string) => html.split("<fieldset").find((part) => part.includes(`data-field="${path}"`)) ?? "";
const missing = (html: string, path: string) => fieldset(html, path).match(/<p[^>]*role="status"[^>]*>([^<]*)<\/p>/)?.[1];
const missingText = (label: string, dict = LANGS.en) => `${dict.wizard.choice.missingTitle}: ${esc(label)}`;

const DESIGN_KEYS = ["colorMode", "navigation"] as const;
const DESIGN_AUTO = ["imagery", "iconStyle", "density", "textScale", "motionLevel", "logo", "contentSource"] as const;
const UX_KEYS = ["primaryGoal", "devicePriority"] as const;
const KEY_FIELDS: Partial<Record<OptionGroup, [path: string, label: (dict: Dictionary) => string]>> = {
  colorMode: ["design.colorMode", (d) => d.wizard.design.colorMode.label],
  navigation: ["design.navigation", (d) => d.wizard.design.navigation.label],
  primaryGoal: ["ux.primaryGoal", (d) => d.wizard.ux.primaryGoal.label],
  devicePriority: ["ux.devicePriority", (d) => d.wizard.ux.devicePriority.label],
};
const UX_AUTO = ["accessibilityLevel", "accessibilityExtras", "contentLanguages", "tone", "flows", "help", "connection"] as const;

describe.each([
  ["DesignStep", design, [...DESIGN_KEYS, ...DESIGN_AUTO]],
  ["UxStep", ux, [...UX_KEYS, ...UX_AUTO]],
] as [string, typeof design, OptionGroup[]][])("%s", (_name, render, groups) => {
  it("offers every option as a card with its drawing and an info button outside the label", () => {
    for (const template of ["e-commerce", "company", "custom"]) {
      const overrides: WizardOverrides = { template, targets: ["web", "mobile"] };
      const html = render(overrides);
      const context = previewContext(resolveWizard(overrides, LANGS.en));
      for (const group of groups) {
        const found = cards(html, group);
        expect([...found.keys()], group).toEqual(optionsFor(group, context).map((o) => o.value));
        for (const [value, card] of found) {
          const { name } = optionCopy(LANGS.en, group, value, context.category);
          expect(card.indexOf("<button"), value).toBeGreaterThan(card.indexOf("</label>"));
          expect(card, value).toContain(`aria-label="${esc(fmt(help.ui.infoFor, { name }))}"`);
        }
      }
    }
  });

  it("gives every input its own id and every group its own name", () => {
    const html = render({ template: "e-commerce", targets: ["web", "mobile"] });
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
    expect(at(otherTitle)).toBeGreaterThan(html.indexOf(`data-preview="${groups[1]}:`));
    expect(at(otherTitle)).toBeLessThan(html.indexOf(`data-preview="${groups[2]}:`));
  });

  it("suggests a key choice with its reason but leaves it open, and says so", () => {
    for (const dict of Object.values(LANGS)) {
      const html = render({ template: "company" }, { dict });
      for (const group of groups.slice(0, 2)) {
        expect(checked(html, group), group).toEqual([]);
        const suggested = [...cards(html, group).values()].filter((card) => card.includes(`>${dict.wizard.choice.recommended}<`));
        expect(suggested, group).toHaveLength(1);
        expect(Object.values(dict.wizard.reasons).some((text) => suggested[0].includes(`>${esc(text)}<`)), group).toBe(true);
        const [path, label] = KEY_FIELDS[group]!;
        expect(missing(html, path), path).toBe(missingText(label(dict), dict));
        expect(fieldset(html, path)).toContain(`>${dict.wizard.choice.required}<`);
      }
    }
  });

  it("shows the effective key choices as chosen in brief mode, without asking again", () => {
    const html = render({ template: "company" }, { mode: "brief" });
    for (const group of groups.slice(0, 2)) expect(checked(html, group), group).toHaveLength(1);
    expect(html).not.toContain(LANGS.en.wizard.choice.missingTitle);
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

  it("starts an automatic list from what is ticked, and may end up empty", () => {
    expect(pick({}, "help", "ux.help", "helpCenter").ux).toEqual({ help: ["faq", "contactForm", "emptyStateGuides", "helpCenter"] });
    expect(pick({}, "contentLanguages", "ux.contentLanguages", "en", false).ux).toEqual({ contentLanguages: [] });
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
  const { choice, reasons, adjustments, warnings, content, design: copy } = LANGS.en.wizard;

  it("opens the explanation of one option at a time", () => {
    const html = design({}, { openKey: "option:colorMode:dark" });
    expect(cards(html, "colorMode").get("dark")).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-controls="info-p"/);
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
  });

  it("keeps a choice that does not fit out of reach and says what was used instead", () => {
    const html = design({ targets: ["web"], design: { colorMode: "dark", navigation: "bottomNav" } });
    expect(checked(html, "colorMode")).toEqual(["dark"]);
    expect(missing(html, "design.colorMode")).toBe("");
    const bottomNav = cards(html, "navigation").get("bottomNav")!;
    expect(input(bottomNav)).toContain('disabled=""');
    expect(bottomNav).toContain(`>${choice.disabledNeedsMobile}<`);
    expect(checked(html, "navigation")).toEqual(["hamburger"]);
    expect(html).toContain(adjustments.title);
    expect(html).toContain(esc(fmt(adjustments.line, { field: "Navigation", from: "Bottom bar (mobile)", to: "Menu button", reason: reasons.targets })));
    expect(design({ targets: ["web"] })).not.toContain(adjustments.title);
  });

  it("fills in the rest with the source and the reason, and offers the way back once changed", () => {
    const html = design();
    for (const group of DESIGN_AUTO) {
      const [value] = checked(html, group);
      expect(value, group).toBeTruthy();
      expect(cards(html, group).get(value), group).toContain(`>${choice.automatic}<`);
      expect(cards(html, group).get(value), group).not.toContain(reasons.safeDefault);
    }
    // The reason stands once under the hint and belongs to the group.
    const reason = fmt(choice.automaticBecause, { reason: reasons.safeDefault });
    expect(fieldset(html, "design.imagery").split(reason)).toHaveLength(2);
    expect(fieldset(html, "design.imagery")).toMatch(/aria-describedby="[^"]*design-imagery-reason/);
    expect(html).not.toContain(choice.reset);

    const changed = design({ design: { imagery: "minimal" } });
    expect(checked(changed, "imagery")).toEqual(["minimal"]);
    expect(cards(changed, "imagery").get("minimal")).not.toContain(`>${choice.automatic}<`);
    expect(cards(changed, "imagery").get("illustration")).toContain(`>${choice.recommended}<`);
    expect(changed.match(/<button[^>]*data-reset[^>]*>/g)).toHaveLength(1);
    expect(fieldset(changed, "design.imagery")).toContain(`aria-label="${choice.reset}: ${copy.imagery.label}"`);
    // A key choice has no way back to "not chosen".
    expect(design({ design: { colorMode: "dark" } })).not.toContain(choice.reset);
  });

  it("pairs compact cards on a phone for the automatic groups only, and keeps three key choices in one row", () => {
    const html = design();
    const compact = "@max-sm:p-2";
    for (const group of DESIGN_AUTO) for (const card of cards(html, group).values()) expect(card, group).toContain(compact);
    for (const group of DESIGN_KEYS) for (const card of cards(html, group).values()) expect(card, group).not.toContain(compact);
    expect(fieldset(html, "design.imagery")).toMatch(/class="grid grid-cols-2 gap-2 /);
    expect(fieldset(html, "design.colorMode")).toContain("@xl:grid-cols-3");
    expect(fieldset(html, "design.colorMode")).not.toMatch(/ grid-cols-2/);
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
  const { choice, reasons, warnings, ux: copy } = LANGS.en.wizard;
  const offered = (overrides: WizardOverrides, group: string) => [...cards(ux(overrides), group).keys()];

  it("offers only the device priorities of the chosen platforms and says what the missing one needs", () => {
    const web = ux({ targets: ["web"] });
    expect([...cards(web, "devicePriority").keys()]).toEqual(["desktopFirst", "equal"]);
    expect(web).not.toContain('value="mobileFirst"');
    expect(fieldset(web, "ux.devicePriority")).toContain(`${copy.devicePriority.items.mobileFirst.name}: ${choice.disabledNeedsMobile}`);

    const mobile = ux({ targets: ["mobile"] });
    expect([...cards(mobile, "devicePriority").keys()]).toEqual(["mobileFirst", "equal"]);
    expect(mobile).not.toContain('value="desktopFirst"');
    expect(fieldset(mobile, "ux.devicePriority")).toContain(`${copy.devicePriority.items.desktopFirst.name}: ${choice.disabledNeedsWeb}`);

    const both = ux({ targets: ["web", "mobile"] });
    expect([...cards(both, "devicePriority").keys()]).toEqual(["mobileFirst", "desktopFirst", "equal"]);
    expect(cards(both, "devicePriority").get("equal")).toContain(`>${choice.recommended}<`);
    expect(both).not.toContain(choice.disabledNeedsMobile);
    expect(both).not.toContain(choice.disabledNeedsWeb);
  });

  it("offers goals and flows that fit the site", () => {
    const portfolio = offered({ template: "portfolio" }, "primaryGoal");
    expect(portfolio).not.toContain("buy");
    expect(portfolio).not.toContain("donate");
    expect(offered({ template: "e-commerce", features: ["catalog"] }, "flows")).not.toContain("guestCheckout");
    expect(offered({ template: "e-commerce", features: ["catalog", "checkout"] }, "flows")).toContain("guestCheckout");
  });

  it("still shows a saved goal the site type no longer calls for", () => {
    const overrides: WizardOverrides = { template: "portfolio", ux: { primaryGoal: "donate" } };
    expect(checked(ux(overrides, { mode: "brief", keep: { primaryGoal: "donate" } }), "primaryGoal")).toEqual(["donate"]);
  });

  it("suggests a content language already ticked, and needs one", () => {
    const html = ux();
    expect(checked(html, "contentLanguages")).toEqual(["en"]);
    expect(missing(html, "ux.contentLanguages")).toBe("");
    for (const card of cards(html, "contentLanguages").values()) expect(input(card)).toContain('type="checkbox"');
    for (const mode of ["wizard", "brief"] as const) {
      const empty = ux({ ux: { contentLanguages: [] } }, { mode });
      expect(checked(empty, "contentLanguages")).toEqual([]);
      expect(missing(empty, "ux.contentLanguages")).toBe(missingText(copy.contentLanguages.label));
    }
  });

  it("ticks the automatic answers and gives the reason once for the whole group", () => {
    const html = ux({ template: "e-commerce", features: ["catalog", "checkout"] });
    expect(checked(html, "flows")).toEqual(["guestCheckout", "inlineValidation"]);
    expect(checked(html, "help")).toEqual(["faq", "contactForm", "emptyStateGuides"]);
    for (const value of checked(html, "help")) expect(cards(html, "help").get(value)).toContain(`>${choice.automatic}<`);
    expect(fieldset(html, "ux.flows").split(fmt(choice.automaticBecause, { reason: reasons.features }))).toHaveLength(2);
    expect(fieldset(html, "ux.flows")).toContain(`>${choice.optional}<`);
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
