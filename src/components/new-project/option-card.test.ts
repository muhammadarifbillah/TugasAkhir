import { Bell, BellRing, Building2, CalendarCheck, CalendarDays, MessageCircle, Newspaper, Search } from "lucide-react";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import { contrastRatio } from "@/lib/contrast";
import type { DesignPrefs } from "@/lib/design-prefs";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { LAYOUT_IDS } from "@/lib/layout-styles";
import type { Target } from "@/lib/platform";
import { SECURITY_CONTROLS } from "@/lib/security-controls";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { COMMON_FEATURES, SITE_FEATURES, featuresFor } from "@/lib/site-features";
import { SITE_THEMES } from "@/lib/site-themes";
import { STACK_PRESETS } from "@/lib/stack-presets";
import { infoContent, type InfoPreviewContext, type OptionPreviewSpec } from "@/lib/wizard-info";
import { previewContext, resolveWizard, type WizardOverrides } from "@/lib/wizard-model";
import { OPTION_GROUPS, optionsFor } from "@/lib/wizard-options";
import { FEATURE_ICONS } from "./feature-icons";
import { InfoButton, InfoPanel, type InfoControl } from "./info-panel";
import { ChoiceCard } from "./option-card";
import { OptionPreview } from "./option-preview";
import { PagePattern, type Paint } from "./page-pattern";
import { ThemePreview, previewPalette } from "./theme-preview";

const dict = en as unknown as Dictionary;
const contextOf = (overrides: WizardOverrides = {}) => previewContext(resolveWizard(overrides, dict));
const preview = (group: OptionPreviewSpec["group"], value: string, context: InfoPreviewContext = contextOf()) =>
  renderToStaticMarkup(createElement(OptionPreview, { spec: { group, value, context }, dict }));
const count = (html: string, part: string) => html.split(part).length - 1;
const info: InfoControl = { openKey: "option:colorMode:dark", panelId: "panel", label: (name) => `Info: ${name}`, open: () => {}, close: () => {} };

/** A custom site, which offers every role, goal and integration, on each platform choice; and types with all their features. */
const CONTEXTS = (
  [
    ["custom", ["web"]],
    ["custom", ["mobile"]],
    ["custom", ["web", "mobile"]],
    ["e-commerce", ["web", "mobile"]],
    ["clinic", ["mobile"]],
    ["saas", ["web"]],
  ] as [string, Target[]][]
).map(([template, targets]) => {
  const category = SITE_CATEGORIES.find((c) => c.templates[0] === template);
  return contextOf({ template, targets, ...(category ? { features: featuresFor(category.id).map((f) => f.id) } : {}) });
});

describe("ChoiceCard", () => {
  const card = (props: Partial<ComponentProps<typeof ChoiceCard>> = {}) =>
    renderToStaticMarkup(
      createElement(ChoiceCard, {
        dict,
        id: "design-colorMode-dark",
        name: "design-colorMode",
        type: "radio",
        checked: false,
        label: "Dark",
        description: "One dark look.",
        onChange: () => {},
        ...props,
      }),
    );
  const input = (html: string) => html.match(/<input[^>]*>/)![0];
  const label = (html: string) => html.match(/<label[\s\S]*<\/label>/)![0];
  const textOf = (html: string, id: string) => html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1];

  it("is a native radio or checkbox inside its own label, never a button", () => {
    for (const type of ["radio", "checkbox"] as const) {
      const html = card({ type, value: "dark" });
      expect(input(html)).toContain(`type="${type}"`);
      expect(input(html)).toContain('id="design-colorMode-dark"');
      expect(input(html)).toContain('name="design-colorMode"');
      expect(input(html)).toContain('value="dark"');
      expect(label(html)).toMatch(/^<label for="design-colorMode-dark"/);
      expect(label(html)).toContain(input(html));
      expect(html).not.toContain("<button");
    }
  });

  it("holds the title, description, reason and preview in the label", () => {
    const html = card({ reason: "Follows the palette", preview: createElement("i", null, "PREVIEW") });
    for (const part of [">Dark<", ">One dark look.<", ">Follows the palette<", "<i>PREVIEW</i>"]) expect(label(html)).toContain(part);
  });

  it("is named by its title and described by the badge, description, reason and disabled reason", () => {
    const html = card({ badge: "recommended", reason: "Follows the palette", disabled: true, disabledReason: "Needs Mobile" });
    expect(textOf(html, input(html).match(/aria-labelledby="([^"]+)"/)![1])).toBe("Dark");
    const described = input(html).match(/aria-describedby="([^"]+)"/)![1].split(" ");
    expect(described.map((id) => textOf(html, id))).toEqual([en.wizard.choice.recommended, "One dark look.", "Follows the palette", "Needs Mobile"]);
    // Nothing to describe it with: no dangling reference.
    expect(card({ description: undefined })).not.toContain("aria-describedby");
  });

  it("shows the badge in the interface language", () => {
    const words = { required: "required", optional: "optional", recommended: "recommended", auto: "automatic" } as const;
    for (const d of [en, idDict])
      for (const [badge, key] of Object.entries(words))
        expect(card({ dict: d as unknown as Dictionary, badge: badge as keyof typeof words })).toContain(`>${d.wizard.choice[key]}<`);
    expect(idDict.wizard.choice.required).toBe("Wajib");
    expect(card()).not.toContain(`>${en.wizard.choice.optional}<`);
  });

  it("marks checked, disabled and required state on the input and the card", () => {
    expect(input(card())).not.toMatch(/checked=|disabled=|required=/);
    expect(card()).toContain('data-state="unchecked"');
    const on = card({ checked: true, required: true });
    expect(input(on)).toContain('checked=""');
    expect(input(on)).toContain('required=""');
    expect(input(on)).toContain('aria-required="true"');
    expect(on).toContain("data-choice-card");
    expect(on).toContain('data-state="checked"');
    // The reason belongs to the disabled state only.
    expect(card({ disabledReason: "Needs Mobile" })).not.toContain("Needs Mobile");
    expect(input(card({ disabled: true }))).toContain('disabled=""');
  });

  it("never makes the browser demand a checkbox: a required group needs one tick, not every one", () => {
    const html = card({ type: "checkbox", required: true, badge: "required" });
    expect(input(html)).not.toMatch(/required=/);
    expect(html).toContain(`>${en.wizard.choice.required}<`);
  });

  it("keeps the info button outside the label, so opening it cannot change the choice", () => {
    const button = createElement(InfoButton, { info, item: { kind: "option", group: "colorMode", value: "dark" }, name: "Dark" });
    const html = card({ info: button, preview: createElement(OptionPreview, { spec: { group: "colorMode", value: "dark", context: contextOf() }, dict }) });
    expect(label(html)).not.toContain("<button");
    expect(label(html)).toContain('data-preview="colorMode:dark"');
    expect(html.indexOf("<button")).toBeGreaterThan(html.indexOf("</label>"));
    expect(html).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-controls="panel"/);
  });
});

describe("OptionPreview", () => {
  const strip = (html: string) => html.replace(/ data-preview="[^"]*"/, "");

  it("draws every option as decoration that holds nothing focusable and fits in a label", () => {
    const seen = new Set<string>();
    for (const context of CONTEXTS)
      for (const group of OPTION_GROUPS)
        for (const { value } of optionsFor(group, context)) {
          const html = preview(group, value, context);
          const at = `${context.category} ${group}:${value}`;
          expect(html.match(/^<span[^>]*>/)![0], at).toContain('aria-hidden="true"');
          expect(html.match(/^<span[^>]*>/)![0], at).toContain(`data-preview="${group}:${value}"`);
          expect(html.replace(/^<span[^>]*>/, "").length, at).toBeGreaterThan(80);
          expect(html, at).not.toMatch(/<(button|a|input|select|textarea|img|div|p|ul)[\s>]|tabindex/i);
          seen.add(group);
        }
    expect(seen).toEqual(new Set(OPTION_GROUPS));
  });

  it("draws the options of a group differently, not only their name", () => {
    for (const context of CONTEXTS)
      for (const group of OPTION_GROUPS) {
        const drawings = optionsFor(group, context).map(({ value }) => strip(preview(group, value, context)));
        expect(new Set(drawings).size, `${context.category} ${group}`).toBe(drawings.length);
        // Without the words either: the drawing itself has to differ. A language is nothing but its words.
        if (group === "contentLanguages") continue;
        const wordless = drawings.map((d) => d.replace(/>[^<]+</g, "><"));
        expect(new Set(wordless).size, `${context.category} ${group} without text`).toBe(drawings.length);
      }
  });

  describe("layout styles", () => {
    const pages = (html: string) => [...html.matchAll(/data-pattern="([^"]+)"/g)].map((m) => m[1]);

    it("draws the home and list page of each style in the user's palette", () => {
      const context = contextOf({ theme: { themeId: "smooth", paletteId: "smooth-peach" } });
      for (const layout of ["visual", "editorial", "focused"]) {
        const html = preview("layouts", layout, context);
        expect(pages(html)).toEqual([`${layout}.home`, `${layout}.list`]);
        expect(html).toContain(`background-color:${context.themeDetail.palette.bg}`);
        expect(html).not.toContain("data-undecided");
        // Several stand side by side: blocks, no pictures.
        expect((html.match(/</g) ?? []).length, layout).toBeLessThan(260);
      }
      expect(new Set(LAYOUT_IDS.map((l) => strip(preview("layouts", l)).replace(/ data-pattern="[^"]*"/g, ""))).size).toBe(LAYOUT_IDS.length);
    });

    it("draws the one left to the AI as undecided", () => {
      const html = preview("layouts", "auto");
      expect(pages(html)).toEqual(["auto.home", "auto.list"]);
      expect(html).toContain("data-undecided");
      expect(html).toContain("lucide-sparkles");
      expect(html).toContain("dashed");
    });
  });

  it("has an icon for every feature and for nothing else", () => {
    const ids = [...COMMON_FEATURES, ...Object.values(SITE_FEATURES).flat()].map((f) => f.id);
    expect(Object.keys(FEATURE_ICONS).sort()).toEqual([...new Set(ids)].sort());
  });

  it.each(SITE_CATEGORIES.map((c) => [c.id, c.templates[0]] as const))("tells the features of one site type apart by their icon alone: %s", (category, template) => {
    const context = contextOf({ template });
    const icons = (group: OptionPreviewSpec["group"], value: string) => [...preview(group, value, context).matchAll(/class="lucide lucide-([\w-]+)/g)].map((m) => m[1]);
    const seen = new Map<string, string>();
    for (const { id, ai } of featuresFor(category)) {
      // Part of the site, or after the flag of the first release: the same icon.
      const [site, icon, ...mark] = icons("features", id);
      expect([site, icon, ...mark], id).toEqual(["app-window", ...icons("laterFeatures", id).slice(1)]);
      // The sparkle says that it uses AI, not what it does.
      expect(mark, id).toEqual(ai ? ["sparkles"] : []);
      expect(icon, id).not.toBe("puzzle");
      expect(seen.get(icon), `${id}: ${icon}`).toBeUndefined();
      seen.set(icon, id);
    }
    // Different icons that cannot be told apart on a phone.
    const used = new Set(featuresFor(category).map((f) => FEATURE_ICONS[f.id]));
    for (const [a, b] of [[Building2, Newspaper], [Search, MessageCircle], [Bell, BellRing], [CalendarDays, CalendarCheck]])
      expect(used.has(a) && used.has(b), `${a.displayName} and ${b.displayName}`).toBe(false);
  });

  it("draws a feature it does not know, from an older project, as a piece of a puzzle", () => {
    for (const group of ["features", "laterFeatures"] as const) expect(preview(group, "guestbook", contextOf({ template: "blog" }))).toContain("lucide-puzzle");
  });

  describe("later features", () => {
    const context = contextOf({ template: "e-commerce", features: featuresFor("ecommerce").map((f) => f.id) });
    const icons = (group: OptionPreviewSpec["group"], value: string) =>
      [...preview(group, value, context).matchAll(/class="lucide lucide-([\w-]+)/g)].map((m) => m[1]);

    it("gives every shared feature its own icon, the same one as its integration", () => {
      const drawn = COMMON_FEATURES.map((f) => icons("laterFeatures", f.id).join(" "));
      expect(new Set(drawn).size, drawn.join("\n")).toBe(COMMON_FEATURES.length);
      for (const [i, d] of drawn.entries()) expect(d, COMMON_FEATURES[i].id).not.toContain("puzzle");
      for (const [feature, integration] of [["map", "maps"], ["whatsapp", "whatsapp"], ["qrisPayment", "payment"], ["privacyAnalytics", "analytics"], ["contactForm", "email"]])
        expect(icons("laterFeatures", `common.${feature}`).at(-1), feature).toBe(icons("integrations", integration).at(-1));
      expect(icons("laterFeatures", "common.darkMode")).toContain("moon");
      expect(icons("laterFeatures", "common.multilingual")).toContain("languages");
      expect(icons("laterFeatures", "common.notifications")).toContain("bell");
    });

    it("marks AI features with a sparkle beside what they do", () => {
      expect(icons("laterFeatures", "aiReviewSummary")).toEqual(expect.arrayContaining(["quote", "sparkles"]));
      expect(icons("laterFeatures", "aiRecommendations")).toEqual(expect.arrayContaining(["thumbs-up", "sparkles"]));
      expect(icons("laterFeatures", "common.aiTranslation")).toEqual(expect.arrayContaining(["globe", "sparkles"]));
      expect(icons("laterFeatures", "promoCodes")).not.toContain("sparkles");
    });

    it("stays small however many features are chosen, and leaves the name to the card", () => {
      const html = preview("laterFeatures", "common.map", context);
      expect((html.match(/<(span|svg|path|circle)/g) ?? []).length).toBeLessThan(20);
      expect(html.replace(/<[^>]*>/g, "")).toBe("");
    });
  });

  it("draws the navigation on a device the project has, and the compact menu always on a phone", () => {
    const device = (nav: string, targets: Target[]) => preview("navigation", nav, contextOf({ targets })).match(/data-device-frame="(\w+)"/)![1];
    for (const nav of ["topbar", "sidebar", "bottomNav", "hamburger"]) expect(device(nav, ["mobile"]), nav).toBe("mobile");
    for (const targets of [["web"], ["web", "mobile"]] as Target[][])
      expect(["topbar", "sidebar", "bottomNav", "hamburger"].map((nav) => device(nav, targets))).toEqual(["desktop", "desktop", "mobile", "mobile"]);
  });

  it("leaves the name bar out of the small phone when the logo icon already fills it", () => {
    const small = (logo: "text" | "later") => preview("navigation", "hamburger", contextOf({ design: { brand: { logo } } }));
    expect(small("text")).toContain("width:10px");
    expect(small("later")).toContain("lucide-image-plus");
    expect(small("later")).not.toContain("width:10px");
  });

  it("lets the name bar drop out beside the logo icon wherever both do not fit", () => {
    const name = (logo: "text" | "later") =>
      preview("colorMode", "system", contextOf({ design: { brand: { logo } } })).match(/<span data-site-name[^>]*class="([^"]*)"/)![1].split(" ");
    // A second line that never shows: the bar wraps into it instead of running into the links.
    expect(name("later")).toEqual(expect.arrayContaining(["h-2.5", "flex-wrap", "overflow-hidden", "min-w-0"]));
    expect(name("text")).not.toContain("flex-wrap");
  });

  it("shrinks a compact drawing instead of cutting it off, with the same content", () => {
    const spec: OptionPreviewSpec = { group: "help", value: "onboardingTour", context: contextOf() };
    const draw = (compact?: boolean) => renderToStaticMarkup(createElement(OptionPreview, { spec, dict, compact }));
    expect(draw(true)).toContain("@max-sm:h-16");
    expect(draw(true)).toContain("@max-sm:scale-60");
    expect(draw()).not.toContain("@max-sm:");
    const drawing = draw().replace(/^<span[^>]*>/, "").replace(/<\/span>$/, "");
    expect(draw(true)).toContain(drawing);
  });

  it("crosses out what a control forbids", () => {
    const crossed = SECURITY_CONTROLS.map((c) => c.id).filter((id) => preview("controls", id).includes("data-crossed"));
    expect(crossed).toEqual(["payment.noCardStorage", "health.noAiDiagnosis"]);
  });

  it("keeps data that stays until deleted whole: no fading, no bin", () => {
    const html = preview("retention", "untilDeleted");
    expect(html).not.toMatch(/opacity:|lucide-trash/);
    expect(html).toContain("lucide-infinity");
    expect(preview("retention", "3y")).toContain("lucide-trash");
  });

  it("draws every control with its own glyph and its state", () => {
    const context = contextOf({ template: "company", security: { controls: { "baseline.httpsHeaders": "waived", "baseline.backups": false } } });
    const drawings = SECURITY_CONTROLS.map((c) => strip(preview("controls", c.id)));
    expect(new Set(drawings).size).toBe(SECURITY_CONTROLS.length);
    const state = (id: string) => preview("controls", id, context).match(/data-control-state="(\w+)"/)![1];
    expect(state("baseline.httpsHeaders")).toBe("waived");
    expect(state("baseline.backups")).toBe("inactive");
    expect(state("baseline.loggingMonitoring")).toBe("active");
  });

  it("draws every stack preset as its own layers, without hosting", () => {
    const drawings = STACK_PRESETS.map((p) => preview("stackPreset", p.id));
    expect(new Set(drawings.map(strip)).size).toBe(STACK_PRESETS.length);
    STACK_PRESETS.forEach((p, i) => {
      for (const layer of [p.language, p.framework, p.database]) expect(drawings[i]).toContain(`>${layer}<`);
      expect(count(drawings[i], "data-stack-layer")).toBe(3);
    });
  });

  it("still draws something for a value it does not know", () => {
    for (const group of [...OPTION_GROUPS, "controls", "stackPreset", "layouts", "features"] as const) expect(preview(group, "constructor"), group).toContain("data-preview=");
  });

  it("shows what each design option is about", () => {
    const rows = (density: string) => count(preview("density", density), "data-row");
    expect(rows("compact")).toBeGreaterThan(rows("standard"));
    expect(rows("standard")).toBeGreaterThan(rows("comfortable"));
    for (const nav of ["topbar", "sidebar", "bottomNav", "hamburger"]) expect(preview("navigation", nav)).toContain(`data-nav="${nav}"`);
    expect(preview("imagery", "photo")).toContain('data-picture="photo"');
    expect(preview("imagery", "illustration")).toContain('data-picture="illustration"');
    expect(preview("imagery", "iconic")).toContain('data-picture="iconic"');
    expect(preview("imagery", "minimal")).not.toContain("data-picture");
    expect(preview("iconStyle", "outline")).toContain('fill="none"');
    expect(preview("iconStyle", "none")).not.toContain("<svg");
    expect(preview("targets", "web")).toContain('data-device-frame="desktop"');
    expect(preview("targets", "mobile")).toContain('data-device-frame="mobile"');
    expect(preview("logo", "text", contextOf({ design: { brand: { name: "Sari" } } }))).toContain(">Sari<");
  });

  it("shows both halves for both colour modes, in the project's own palette", () => {
    const context = contextOf({ theme: { themeId: "smooth", paletteId: "smooth-peach" } });
    const { theme, palette } = context.themeDetail;
    expect(theme.id).toBe("smooth");
    const [light, dark] = (["light", "dark"] as const).map((mode) => `background-color:${previewPalette(palette, mode).bg}`);
    expect(light).toBe(`background-color:${palette.bg}`);
    expect(preview("colorMode", "light", context)).toContain(light);
    expect(preview("colorMode", "light", context)).not.toContain(dark);
    expect(preview("colorMode", "dark", context)).toContain(dark);
    expect(preview("colorMode", "dark", context)).not.toContain(light);
    for (const bg of [light, dark]) expect(preview("colorMode", "system", context)).toContain(bg);
  });

  it("moves only when the visitor has not asked for less motion", () => {
    const moving = preview("motionLevel", "expressive");
    expect(moving).toContain("motion-safe:");
    for (const cls of moving.match(/[^\s"]*(?:transition|animate|hover)[^\s"]*/g) ?? []) expect(cls).toMatch(/^motion-(safe|reduce):/);
    expect(preview("motionLevel", "none")).not.toMatch(/transition|animate|hover/);
  });
});

describe("previewPalette", () => {
  it("keeps the palette in its own mode and derives a readable one for the other", () => {
    for (const theme of SITE_THEMES)
      for (const p of theme.palettes) {
        const light = previewPalette(p, "light");
        const dark = previewPalette(p, "dark");
        expect([light, dark], p.id).toContain(p);
        expect(contrastRatio(light.bg, "#000000"), p.id).toBeGreaterThan(contrastRatio(dark.bg, "#000000"));
        for (const [mode, x] of Object.entries({ light, dark })) {
          if (x === p) continue;
          for (const bg of [x.bg, x.surface]) {
            expect(contrastRatio(x.ink, bg), `${p.id} ${mode} ink`).toBeGreaterThanOrEqual(7);
            expect(contrastRatio(x.muted, bg), `${p.id} ${mode} muted`).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(x.accent, bg), `${p.id} ${mode} accent`).toBeGreaterThanOrEqual(3);
          }
          expect(contrastRatio(x.accentInk, x.accent), `${p.id} ${mode} accentInk`).toBeGreaterThanOrEqual(4.5);
        }
      }
  });

  it("keeps the palette's colour in dark mode when its accent is black", () => {
    const yellow = SITE_THEMES.flatMap((t) => t.palettes).find((p) => p.id === "swiss-yellow")!;
    expect(previewPalette(yellow, "dark").accent).toBe(yellow.surface);
    const navy = SITE_THEMES.flatMap((t) => t.palettes).find((p) => p.id === "corporate-navy")!;
    expect(previewPalette(navy, "dark").accent).not.toBe(navy.surface);
  });
});

describe("ThemePreview with the design choices", () => {
  const base = { dict, category: "ecommerce" as const, themeId: "smooth", paletteId: "smooth-peach" };
  const design = (over: Partial<DesignPrefs> = {}): DesignPrefs => ({ ...contextOf().design, ...over });
  const render = (props: Partial<ComponentProps<typeof ThemePreview>> = {}) => renderToStaticMarkup(createElement(ThemePreview, { ...base, ...props }));
  const root = (html: string) => html.match(/<div aria-hidden="true"[^>]*>/)![0];
  const attr = (html: string, name: string) => root(html).match(new RegExp(` data-${name}="([^"]*)"`))?.[1];

  it("states every choice on the root", () => {
    const html = render({
      design: design({ colorMode: "dark", navigation: "sidebar", imagery: "iconic", iconStyle: "filled", density: "compact", textScale: "large", motionLevel: "none" }),
      targets: ["web"],
    });
    expect(
      ["color-mode", "navigation", "imagery", "icon-style", "density", "text-scale", "motion", "devices"].map((name) => attr(html, name)),
    ).toEqual(["dark", "sidebar", "iconic", "filled", "compact", "large", "none", "desktop"]);
    expect(html).toContain('data-nav="sidebar"');
    expect(html).toContain("<figcaption");
    expect(html).toContain(en.wizard.themes.smooth.name);
  });

  it("falls back to the suggestions for the choices it is not given", () => {
    const html = render({ targets: ["web", "mobile"], outputLanguage: "id" });
    expect(attr(html, "navigation")).toBe("bottomNav");
    expect(attr(html, "devices")).toBe("desktop mobile");
    expect(html).toContain(">ID<");
  });

  it("paints dark differently from light and marks both halves for both modes", () => {
    const background = (html: string) => root(html).match(/background-color:([^;"]+)/)![1];
    const light = render({ design: design({ colorMode: "light" }) });
    const dark = render({ design: design({ colorMode: "dark" }) });
    expect(background(light)).not.toBe(background(dark));
    const modes = (html: string) => [...html.matchAll(/data-mode="(\w+)"/g)].map((m) => m[1]);
    expect(modes(light)).toEqual(["light", "light"]);
    const both = render({ design: design({ colorMode: "system" }) });
    expect(modes(both)).toEqual(["light", "dark"]);
    // Otherwise the gradient starts over under the border.
    expect(root(both)).toContain("background-origin:border-box");
  });

  it("shows the whole sidebar menu in the big preview and a shorter one on a card", () => {
    const links = (html: string) => ["house", "search", "heart", "user-round"].filter((name) => html.includes(`lucide-${name} `));
    expect(links(render({ design: design({ navigation: "sidebar" }) }))).toHaveLength(4);
    expect(links(preview("navigation", "sidebar"))).toHaveLength(3);
  });

  it("draws a bottom bar only on a phone and never without the Mobile platform", () => {
    const web = render({ design: design({ navigation: "bottomNav" }), targets: ["web"] });
    expect(attr(web, "navigation")).toBe("hamburger");
    expect(web).not.toContain('data-nav="bottomNav"');
    const both = render({ design: design({ navigation: "bottomNav" }), targets: ["web", "mobile"] });
    expect([...both.matchAll(/data-(?:device-frame|nav)="(\w+)"/g)].map((m) => m[1])).toEqual(["desktop", "topbar", "mobile", "bottomNav"]);
  });

  it("frames the pages by platform, the first device first", () => {
    const frames = (targets: Target[], devicePriority: "mobileFirst" | "desktopFirst" | "equal") =>
      [...render({ design: design(), ux: { ...contextOf().ux, devicePriority }, targets }).matchAll(/data-device-frame="(\w+)"/g)].map((m) => m[1]);
    expect(frames(["web"], "desktopFirst")).toEqual(["desktop", "desktop"]);
    expect(frames(["mobile"], "mobileFirst")).toEqual(["mobile", "mobile"]);
    expect(frames(["web", "mobile"], "mobileFirst")).toEqual(["mobile", "desktop"]);
    expect(frames(["web", "mobile"], "desktopFirst")).toEqual(["desktop", "mobile"]);
    const drawn = (devicePriority: "desktopFirst" | "equal") => render({ design: design(), ux: { ...contextOf().ux, devicePriority }, targets: ["web", "mobile"] });
    expect(drawn("desktopFirst")).not.toBe(drawn("equal"));
  });

  it("keeps the plain preview when no choice is given", () => {
    expect(render()).not.toMatch(/data-(color-mode|nav|device-frame|picture|density)/);
  });
});

describe("PagePattern traits", () => {
  const paint: Paint = {
    panel: { background: "var(--a)", border: "1px solid", borderRadius: 4, transition: "all 1s" },
    ink: "var(--i)",
    muted: "var(--m)",
    accent: "var(--x)",
    media: { background: "var(--x)" },
    pill: true,
  };
  const traits: NonNullable<Paint["traits"]> = { density: "standard", textScale: "standard", imagery: "photo", iconStyle: "outline", motionLevel: "subtle" };
  const render = (over: Partial<typeof traits> = {}, role: "home" | "list" = "list", layout: "visual" | "focused" = "focused") =>
    renderToStaticMarkup(createElement(PagePattern, { role, layout, paint: { ...paint, traits: { ...traits, ...over } } }));

  it("states the traits beside the pattern", () => {
    expect(render()).toMatch(
      /^<span data-pattern="focused\.list" data-density="standard" data-text-scale="standard" data-imagery="photo" data-icon-style="outline" data-motion="subtle"/,
    );
  });

  it("fits more rows when compact, bigger bars with large text and another picture per imagery", () => {
    const rows = (density: "comfortable" | "standard" | "compact") => count(render({ density }), "data-row");
    expect(rows("comfortable")).toBeLessThan(rows("standard"));
    expect(rows("standard")).toBeLessThan(rows("compact"));
    expect(render({ textScale: "large" })).not.toBe(render().replace('data-text-scale="standard"', 'data-text-scale="large"'));
    const drawn = (["photo", "illustration", "iconic", "minimal"] as const).map((imagery) => render({ imagery }, "home", "visual").replace(/ data-imagery="\w+"/, ""));
    expect(new Set(drawn).size).toBe(4);
  });

  it("transitions only when motion is wanted, and never under reduced motion", () => {
    expect(render({ motionLevel: "none" })).not.toMatch(/transition:|hover:/);
    for (const motionLevel of ["subtle", "expressive"] as const) {
      const tags = render({ motionLevel }).match(/<span[^>]*style="[^"]*transition:[^"]*"[^>]*>/g) ?? [];
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) expect(tag).toContain("motion-reduce:transition-none!");
    }
  });
});

describe("InfoPanel preview", () => {
  const context = contextOf();
  const content = infoContent({ kind: "option", group: "navigation", value: "sidebar" }, dict, helpEn, "en", context);
  const panel = (withPreview: boolean) =>
    renderToStaticMarkup(
      createElement(InfoPanel, {
        id: "p",
        content,
        closeLabel: "Close",
        ...(withPreview ? { preview: createElement(OptionPreview, { spec: content.preview!, dict }) } : {}),
      }),
    );

  it("shows the preview under the lead, inside the region, and nothing without one", () => {
    const html = panel(true);
    expect(html).toMatch(/^<div[^>]*role="region"/);
    const at = html.indexOf("data-info-preview");
    expect(at).toBeGreaterThan(html.indexOf(en.wizard.design.navigation.items.sidebar.desc));
    expect(html.indexOf('data-preview="navigation:sidebar"')).toBeGreaterThan(at);
    expect(at).toBeLessThan(html.indexOf("<section"));
    expect(panel(false)).not.toContain("data-info-preview");
    expect(html.replace(/<div data-info-preview[\s\S]*?<\/div>/, "")).toBe(panel(false));
  });

  it("names the option in its info button", () => {
    const html = renderToStaticMarkup(
      createElement(InfoButton, { info: { ...info, label: (name) => fmt(helpEn.ui.infoFor, { name }) }, item: { kind: "option", group: "navigation", value: "sidebar" }, name: "Sidebar" }),
    );
    expect(html).toContain('aria-label="Info: Sidebar"');
    expect(html).toContain('aria-expanded="false"');
  });
});
