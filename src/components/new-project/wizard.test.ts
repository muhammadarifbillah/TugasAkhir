import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { fmt } from "@/lib/format";
import { LAYOUT_IDS, patternKey, recommendedLayout } from "@/lib/layout-styles";
import { previewRoles } from "@/lib/page-roles";
import { SHELF_ORDER, SITE_CATEGORIES, type CategoryId } from "@/lib/site-categories";
import { SITE_FEATURES, featuresFor } from "@/lib/site-features";
import { TEMPLATE_PAGE_IDS, templatesFor } from "@/lib/site-templates";
import { NewProjectDialog } from "../new-project-dialog";
import { SITE_THEMES } from "@/lib/site-themes";
import { FeaturePickerDialog } from "./feature-picker-dialog";
import { GITHUB_CHOICE_DEFAULT, GithubChoice, type GithubChoiceValue, shouldWarnGithubEmpty } from "./github-choice";
import { LayoutPicker } from "./layout-picker";
import { isPresetEdited, templateChangeAction } from "./preset";
import { StepColumns } from "./step-columns";
import { ThemePicker } from "./theme-picker";
import { ThemePreview } from "./theme-preview";
import { TypeSkeleton } from "./type-skeleton";

// Radix portals render nothing without a DOM; flatten the dialog so its content reaches the markup.
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? createElement("div", null, children) : null),
    DialogContent: pass,
    DialogHeader: pass,
    DialogFooter: pass,
    DialogTitle: pass,
    DialogDescription: pass,
    DialogClose: pass,
  };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

const dict = en as unknown as Dictionary;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#x27;");
const inputs = (html: string) => [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
const picker = (initial: string[] | null = null) =>
  renderToStaticMarkup(
    createElement(FeaturePickerDialog, {
      dict,
      category: "ecommerce",
      initial,
      open: true,
      onOpenChange: () => {},
      onAgree: () => {},
    }),
  );

/** The element starting at `start` (an index of "<tag") up to its matching close tag. */
function elementAt(html: string, start: number, tag: string): string {
  const re = new RegExp(`<${tag}[\\s>]|</${tag}>`, "g");
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index + m[0].length);
  }
  throw new Error("unclosed");
}

describe("FeaturePickerDialog", () => {
  const copyOf = (fid: string) =>
    fid.startsWith("common.")
      ? en.wizard.features.common[fid.slice(7) as keyof typeof en.wizard.features.common]
      : en.wizard.features.ecommerce[fid as keyof typeof en.wizard.features.ecommerce];

  it("lists every ecommerce and shared feature as a real checkbox, only core features pre-checked, with the dictionary desc", () => {
    const html = picker();
    const boxes = inputs(html).filter((t) => t.includes('type="checkbox"'));
    const all = featuresFor("ecommerce");
    expect(boxes).toHaveLength(all.length);
    expect(all.length).toBeGreaterThan(SITE_FEATURES.ecommerce.length);
    for (const f of all) {
      const box = boxes.find((b) => b.includes(`value="${f.id}"`));
      expect(box, f.id).toBeDefined();
      expect(box!.includes('checked=""'), f.id).toBe(f.core);
      expect(html, f.id).toContain(esc(copyOf(f.id).name));
      expect(html, f.id).toContain(esc(copyOf(f.id).desc));
      // Each checkbox has its own label.
      expect(html, f.id).toMatch(new RegExp(`<label[^>]*for="${box!.match(/id="([^"]+)"/)![1]}"`));
    }
  });

  it("groups features under real headings in the order core, additional, AI, common", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = renderToStaticMarkup(
        createElement(FeaturePickerDialog, { dict: d, category: "ecommerce", initial: null, open: true, onOpenChange: () => {}, onAgree: () => {} }),
      );
      const headings = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
      expect(headings).toHaveLength(4);
      expect(headings[0]).toBe(esc(d.wizard.groupCore));
      expect(headings[1]).toBe(esc(d.wizard.groupMore));
      expect(headings[2]).toBe(esc(d.wizard.groupAi));
      expect(headings[3]).toContain(esc(d.wizard.groupCommon));
      // Each group's checkboxes sit after its own heading and before the next one.
      const at3 = [...html.matchAll(/<h3/g)].map((m) => m.index!);
      const groupOf = (fid: string) => at3.filter((i) => i < html.indexOf(`value="${fid}"`)).length - 1;
      expect(groupOf("cart")).toBe(0);
      expect(groupOf("shipping")).toBe(1);
      expect(groupOf("aiRecommendations")).toBe(2);
      expect(groupOf("common.whatsapp")).toBe(3);
      expect(groupOf("common.aiChatbot")).toBe(3);
    }
  });

  it("marks AI features with a text badge, states the AI key once per group and notes own-account features in words", () => {
    const html = picker();
    const labelOf = (fid: string) => {
      const inputId = inputs(html).find((b) => b.includes(`value="${fid}"`))!.match(/id="([^"]+)"/)![1];
      return elementAt(html, html.indexOf(`<label for="${inputId}"`), "label");
    };
    for (const fid of ["aiRecommendations", "common.aiChatbot"]) expect(labelOf(fid), fid).toMatch(new RegExp(`>${esc(en.wizard.aiBadge)}<`));
    expect(labelOf("cart")).not.toMatch(new RegExp(`>${esc(en.wizard.aiBadge)}<`));
    expect(labelOf("common.whatsapp")).toContain(esc(en.wizard.needsOwnAccount));
    expect(labelOf("common.aiChatbot")).not.toContain(esc(en.wizard.needsOwnAccount));
    expect(labelOf("common.darkMode")).not.toContain(esc(en.wizard.needsOwnAccount));
    // Once under the AI heading and once in the common group, never inside a feature's label.
    expect(html.split(esc(en.wizard.aiKeyNote)).length - 1).toBe(2);
    expect(labelOf("aiRecommendations")).not.toContain(esc(en.wizard.aiKeyNote));
  });

  it("the common group starts collapsed behind a heading button that shows the count and the number selected", () => {
    const total = featuresFor("ecommerce").filter((f) => f.id.startsWith("common.")).length;
    const toggle = (html: string) => html.match(/<h3[^>]*><button[^>]*aria-expanded="(true|false)"[^>]*aria-controls="([^"]+)"[^>]*>([\s\S]*?)<\/button><\/h3>/)!;
    const closed = picker();
    const t = toggle(closed);
    expect(t[1]).toBe("false");
    expect(t[0]).toContain('type="button"');
    expect(t[3]).toContain(esc(fmt(en.wizard.groupCount, { n: total, selected: 0 })));
    const region = closed.match(new RegExp(`<[a-z]+[^>]*id="${t[2]}"[^>]*>`))![0];
    expect(region).toContain("hidden");
    // A hidden pick is still counted on the button.
    expect(toggle(picker(["cart", "common.whatsapp"]))[3]).toContain(esc(fmt(en.wizard.groupCount, { n: total, selected: 1 })));
  });

  it("the list scrolls inside the dialog while the Batal / Setuju footer stays outside the scroll area", () => {
    const html = picker();
    const scroll = elementAt(html, html.indexOf("<div data-feature-scroll"), "div");
    expect(scroll).toMatch(/class="[^"]*overflow-y-auto/);
    expect(scroll).toContain('value="common.aiChatbot"');
    expect(scroll).not.toContain(esc(en.wizard.cancel));
    expect(scroll).not.toContain(esc(en.wizard.agree));
    const src = readFileSync(join(process.cwd(), "src/components/new-project/feature-picker-dialog.tsx"), "utf8");
    expect(src).toMatch(/<DialogContent className="[^"]*flex[^"]*flex-col[^"]*max-h-\[90dvh\]/);
    expect(src).toMatch(/data-feature-scroll[^>]*min-h-0[^>]*overflow-y-auto/);
  });

  it("labels checks as a security check and claims only what FUSE does with them, in both languages and the guide", () => {
    expect(en.wizard.willCheck).toBe("Security check:");
    expect(id.wizard.willCheck).toBe("Pemeriksaan keamanan:");
    expect(en.wizard.featuresHint).toContain("For features with a security check, FUSE asks the AI to cover it and scans the code in the Testing stage.");
    expect(id.wizard.featuresHint).toContain("Untuk fitur yang punya pemeriksaan keamanan, FUSE meminta AI menanganinya dan memindai kode di Tahap Pengujian.");
    const guide = readFileSync(join(process.cwd(), "src/lib/guide.ts"), "utf8");
    for (const old of ["Will be checked", "Akan diperiksa", "for each feature", "tiap fitur", "each one"]) {
      expect(guide, old).not.toContain(old);
      expect(en.wizard.featuresHint + id.wizard.featuresHint, old).not.toContain(old);
    }
    expect(guide).toContain("asks the AI to cover it and scans the code in the Testing stage");
    expect(guide).toContain("meminta AI menanganinya dan memindai kode di Tahap Pengujian");
  });

  it("group copy exists in both dictionaries", () => {
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[])
      for (const k of ["groupCore", "groupMore", "groupAi", "groupCommon", "groupCount", "aiBadge", "aiKeyNote", "needsOwnAccount"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
  });

  it("notes the security check a feature brings and offers Batal / Setuju", () => {
    const html = picker();
    const items = en.categories.items.ecommerce.checks;
    expect(html).toContain(esc(en.wizard.willCheck));
    for (const c of ["clientPrice", "checkoutCsrf", "buyerData"] as const) expect(html).toContain(esc(items[c]));
    expect(html).toContain(esc(en.wizard.cancel));
    expect(html).toContain(esc(en.wizard.agree));
  });

  it("a previous selection overrides the core defaults", () => {
    const boxes = inputs(picker(["shipping"])).filter((t) => t.includes('checked=""'));
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toContain('value="shipping"');
  });

  it("Agree is disabled with a hint when no feature is ticked, enabled otherwise", () => {
    const agreeButton = (html: string) =>
      [...html.matchAll(/<button[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]).find((b) => b.includes(esc(en.wizard.agree)))!;
    const empty = picker([]);
    expect(agreeButton(empty)).toContain('disabled=""');
    expect(empty).toContain(esc(en.wizard.pickOneFeature));
    const some = picker(["shipping"]);
    expect(agreeButton(some)).not.toContain('disabled=""');
    expect(some).not.toContain(esc(en.wizard.pickOneFeature));
  });

  it("the hint's live region is always mounted so unticking the last box is announced", () => {
    const status = (html: string) => html.match(/<p[^>]*role="status"[^>]*>[^<]*<\/p>/)?.[0];
    expect(status(picker(["shipping"]))).toBeDefined();
    expect(status(picker(["shipping"]))).toMatch(/><\/p>$/);
    expect(status(picker([]))).toContain(esc(en.wizard.pickOneFeature));
    expect(picker([])).toContain("aria-describedby=");
  });
});

describe("ThemePicker and ThemePreview", () => {
  it("renders the four themes as pressed-state buttons and the two palettes of the chosen one", () => {
    const html = renderToStaticMarkup(
      createElement(ThemePicker, { dict, value: { themeId: "minimal", paletteId: "minimal-ink" }, onChange: () => {} }),
    );
    expect((html.match(/data-theme-id="/g) ?? []).length).toBe(SITE_THEMES.length);
    expect(SITE_THEMES).toHaveLength(4);
    for (const t of SITE_THEMES) expect(html).toContain(esc(en.wizard.themes[t.id].name));
    expect(html).toMatch(/data-theme-id="minimal"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-theme-id="minimal"/);
    expect((html.match(/data-palette-id="/g) ?? []).length).toBe(2);
    expect(html).toContain(esc(en.wizard.palettes["minimal-ink"]));
  });

  it("theme cards sit in two columns at every width", () => {
    const html = renderToStaticMarkup(
      createElement(ThemePicker, { dict, value: { themeId: "minimal", paletteId: "minimal-ink" }, onChange: () => {} }),
    );
    expect(html).toContain("grid-cols-2");
    expect(html).not.toContain("grid-cols-1");
  });

  it("the preview is a token-drawn skeleton (no image), hidden from assistive tech", () => {
    const html = renderToStaticMarkup(
      createElement(ThemePreview, { dict, category: "ecommerce", themeId: "retro-pixel", paletteId: "retro-pixel-arcade" }),
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<img");
    expect(html).toContain("monospace");
    // Colours come from the theme data, not from the component source.
    const src = readFileSync(join(process.cwd(), "src/components/new-project/theme-preview.tsx"), "utf8");
    expect(src).not.toMatch(/#[0-9A-Fa-f]{3,8}\b/);
  });

  it("the preview transition stops under reduced motion", () => {
    const html = renderToStaticMarkup(
      createElement(ThemePreview, { dict, category: "ecommerce", themeId: SITE_THEMES[0].id, paletteId: SITE_THEMES[0].palettes[0].id }),
    );
    const transitioned = html.match(/<div[^>]*style="[^"]*transition:[^"]*"[^>]*>/g) ?? [];
    expect(transitioned.length).toBeGreaterThan(0);
    for (const tag of transitioned) expect(tag).toContain("motion-reduce:transition-none!");
  });
});

describe("LayoutPicker and the two-page preview", () => {
  const patternsOf = (html: string) => [...html.matchAll(/data-pattern="([^"]+)"/g)].map((m) => m[1]);
  const preview = (d: Dictionary, layoutId: string, category: string | null = "ecommerce") =>
    renderToStaticMarkup(
      createElement(ThemePreview, {
        dict: d,
        category: category as never,
        themeId: SITE_THEMES[0].id,
        paletteId: SITE_THEMES[0].palettes[0].id,
        layoutId: layoutId as never,
      }),
    );

  it("offers the four styles as pressed-state buttons in two columns, auto pressed, the type's style marked Recommended", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = renderToStaticMarkup(createElement(LayoutPicker, { dict: d, category: "news", value: "auto", onChange: () => {} }));
      expect((html.match(/data-layout-id="/g) ?? []).length).toBe(LAYOUT_IDS.length);
      for (const l of LAYOUT_IDS) expect(html).toContain(esc(d.wizard.layouts[l].name));
      expect(html).toMatch(/data-layout-id="auto"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-layout-id="auto"/);
      expect(html).toContain("grid-cols-2");
      expect(html).toContain(esc(d.wizard.layoutLabel));
      const editorial = html.match(/<button[^>]*data-layout-id="editorial"[^>]*>([\s\S]*?)<\/button>/)![1];
      expect(editorial).toContain(esc(d.wizard.layoutRecommended));
      expect((html.match(new RegExp(esc(d.wizard.layoutRecommended), "g")) ?? []).length).toBe(1);
    }
    // Custom has no recommendation.
    const custom = renderToStaticMarkup(createElement(LayoutPicker, { dict, category: null, value: "auto", onChange: () => {} }));
    expect(custom).not.toContain(esc(en.wizard.layoutRecommended));
  });

  it("offers no style when every page of the type is fixed, and says so in one sentence", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = renderToStaticMarkup(createElement(LayoutPicker, { dict: d, category: "saas", value: "auto", onChange: () => {} }));
      expect(html).not.toContain("data-layout-id");
      expect(html).not.toContain(esc(d.wizard.layoutRecommended));
      expect(html).toContain(esc(d.wizard.layoutAllFixed));
    }
  });

  it("draws home and list side by side, differently per style", () => {
    expect(patternsOf(preview(dict, "visual"))).toEqual(["visual.home", "visual.list"]);
    expect(patternsOf(preview(dict, "editorial"))).toEqual(["editorial.home", "editorial.list"]);
    expect(patternsOf(preview(dict, "focused"))).toEqual(["focused.home", "focused.list"]);
    expect(patternsOf(preview(dict, "auto"))).toEqual(["auto.home", "auto.list"]);
    const drawings = LAYOUT_IDS.map((l) => preview(dict, l).replace(/data-pattern="[^"]+"/g, ""));
    expect(new Set(drawings).size).toBe(LAYOUT_IDS.length);
    // Without a list page the second page is another role the type has; fixed ones stay fixed.
    expect(patternsOf(preview(dict, "visual", "saas"))).toEqual(["fixed.dashboard", "fixed.form"]);
  });

  it("captions both pages in text, in both languages, and keeps the drawing hidden", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = preview(d, "visual");
      const caption = html.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/)![1];
      expect(caption).toContain(esc(d.wizard.layouts.visual.name));
      expect(caption).toContain(esc(`${d.wizard.pageRoles.home}: ${d.wizard.layoutPatterns.visual.home}`));
      expect(caption).toContain(esc(`${d.wizard.pageRoles.list}: ${d.wizard.layoutPatterns.visual.list}`));
      expect(preview(d, "auto")).toContain(esc(d.wizard.layoutAiPick));
      expect(preview(d, "auto", "saas")).toContain(esc(d.wizard.layoutFixed));
    }
    expect(preview(dict, "visual")).toMatch(/<div aria-hidden="true"/);
  });
});

describe("GithubChoice", () => {
  const render = (value: Partial<GithubChoiceValue>, emptyHint = true) =>
    renderToStaticMarkup(
      createElement(GithubChoice, { dict, value: { ...GITHUB_CHOICE_DEFAULT, ...value }, onChange: () => {}, emptyHint }),
    );

  it("says what is missing when Connect now has no repo filled in and a submit was tried", () => {
    expect(render({ mode: "now" })).toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "now", repoName: "app" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "now", existingRepoUrl: "https://github.com/a/b" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "later" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(typeof id.dashboard.githubRepoEmpty).toBe("string");
  });

  it("stays quiet before any submit, but the live region is already mounted (empty) for the announcement", () => {
    const html = render({ mode: "now" }, false);
    expect(html).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(html).toMatch(/<p[^>]*role="status"[^>]*><\/p>/);
    expect(render({ mode: "now" }, true)).toMatch(new RegExp(`<p[^>]*role="status"[^>]*>${esc(en.dashboard.githubRepoEmpty)}</p>`));
  });

  it("the wizard moves focus to the repo field on the first held-back submit", () => {
    const wizardSrc = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");
    expect(wizardSrc).toMatch(/shouldWarnGithubEmpty[\s\S]{0,200}getElementById\("githubExistingRepo"\)\?\.focus\(\)/);
  });

  it("the first submit with Connect now left empty only warns; the second goes through", () => {
    const now = { ...GITHUB_CHOICE_DEFAULT, mode: "now" as const };
    expect(shouldWarnGithubEmpty(now, false)).toBe(true);
    expect(shouldWarnGithubEmpty(now, true)).toBe(false);
    expect(shouldWarnGithubEmpty({ ...now, repoName: "app" }, false)).toBe(false);
    expect(shouldWarnGithubEmpty(GITHUB_CHOICE_DEFAULT, false)).toBe(false);
  });
});

describe("templateChangeAction", () => {
  const preset = { description: "d", requirements: "r" };
  const typed = { description: "mine", requirements: "r" };
  it("keeps the text when the same type is re-picked, even if edited", () => {
    expect(templateChangeAction("saas", "saas", typed, preset)).toBe("keep");
  });
  it("applies the new preset on a first pick or when the old preset is untouched", () => {
    expect(templateChangeAction(null, "saas", { description: "", requirements: "" }, null)).toBe("apply");
    expect(templateChangeAction("saas", "lms", preset, preset)).toBe("apply");
  });
  it("asks before replacing edited text", () => {
    expect(templateChangeAction("saas", "lms", typed, preset)).toBe("ask");
  });
});

describe("isPresetEdited", () => {
  const preset = { description: "d", requirements: "r" };
  it("is false for the untouched preset and true once either field differs", () => {
    expect(isPresetEdited({ description: "d", requirements: "r" }, preset)).toBe(false);
    expect(isPresetEdited({ description: "d!", requirements: "r" }, preset)).toBe(true);
    expect(isPresetEdited({ description: "d", requirements: "" }, preset)).toBe(true);
  });
});

describe("NewProjectDialog step 1: shelves and search", () => {
  const render = (d: Dictionary) => renderToStaticMarkup(createElement(NewProjectDialog, { dict: d, lang: "en", preferredLanguage: "en" }));
  const cardsOf = (html: string) => [...html.matchAll(/<button[^>]*data-type-card="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];

  it("shows all 18 types plus Custom in 1 / 2 / 3 columns", () => {
    const html = render(dict);
    const cards = cardsOf(html);
    expect(cards.map((m) => m[1]).sort()).toEqual([...SITE_CATEGORIES.map((c) => c.templates[0]), "custom"].sort());
    expect(cards.at(-1)![1]).toBe("custom");
    const grid = html.match(/<div[^>]*class="([^"]*)"[^>]*>\s*<button[^>]*data-type-card/)![1];
    for (const k of ["grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-3"]) expect(grid).toContain(k);
  });

  it("has a labelled search box, pressed-state shelf chips for every non-empty shelf, and an announced count", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = render(d);
      const input = html.match(/<input[^>]*type="search"[^>]*>/)?.[0];
      expect(input).toBeDefined();
      const inputId = input!.match(/id="([^"]+)"/)![1];
      expect(html).toContain(`<label for="${inputId}"`);
      expect(html).toContain(esc(d.wizard.typeSearchLabel));
      const group = html.match(/<div[^>]*role="group"[^>]*aria-label="([^"]*)"[^>]*>([\s\S]*?)<\/div>/)!;
      expect(group[1]).toBe(esc(d.wizard.typeShelvesLabel));
      const chips = [...group[2].matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)<\/button>/g)];
      expect(chips.map((m) => m[2])).toEqual([d.wizard.typeShelfAll, ...SHELF_ORDER.map((s) => d.categories.shelves[s])].map(esc));
      expect(chips.map((m) => m[1])).toEqual(["true", ...SHELF_ORDER.map(() => "false")]);
      expect(html).toMatch(new RegExp(`<p[^>]*aria-live="polite"[^>]*>${esc(fmt(d.wizard.typeCount, { n: 18 }))}</p>`));
    }
  });

  it("old types show their photo, new types a drawn page skeleton (no borrowed screenshot)", () => {
    for (const [code, body] of cardsOf(render(dict)).map((m) => [m[1], m[2]])) {
      const cat = SITE_CATEGORIES.find((c) => c.templates[0] === code);
      if (!cat) continue;
      if (templatesFor(cat.id).length > 0) {
        expect(body, code).toContain("<img");
        expect(body, code).not.toContain("data-type-skeleton");
      } else {
        expect(body, code).not.toContain("<img");
        expect(body, code).toContain("data-type-skeleton");
      }
    }
  });

  it("the Custom card describes starting from an empty brief, not the form placeholder", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const custom = cardsOf(render(d)).find((m) => m[1] === "custom")![2];
      expect(custom).toContain(esc(d.dashboard.templateCustomCard));
      expect(custom).not.toContain(esc(d.dashboard.phDescription));
    }
  });

  it("the wizard source keeps the pick when filtered out (announced politely), explains a shelf-only miss and copy exists in both languages", () => {
    const src = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");
    expect(src).toContain("filterTypeCards(");
    expect(src).toContain("dict.wizard.typeEmpty");
    expect(src).toContain("dict.wizard.typeClear");
    expect(src).toMatch(/<p aria-live="polite"[^>]*>\s*\{hiddenPick \? fmt\(dict\.wizard\.typeSelectedHidden/);
    expect(src).toContain('noMatchReason(');
    expect(src).toContain("dict.wizard.typeEmptyShelf");
    expect(src).toContain("dict.wizard.typeSearchAllShelves");
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[])
      for (const k of ["typeSearchLabel", "typeSearchPlaceholder", "typeShelvesLabel", "typeShelfAll", "typeCount", "typeEmpty", "typeEmptyShelf", "typeSearchAllShelves", "typeClear", "typeSelectedHidden"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
  });
});

describe("TypeSkeleton", () => {
  it("draws the type's starting pages as an aria-hidden skeleton in FUSE neutral tokens, no image or hex", () => {
    for (const c of SITE_CATEGORIES) {
      const html = renderToStaticMarkup(createElement(TypeSkeleton, { category: c.id }));
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain("<img");
      expect((html.match(/data-skeleton-tab/g) ?? []).length, c.id).toBe(TEMPLATE_PAGE_IDS[c.id].length);
    }
    const src = readFileSync(join(process.cwd(), "src/components/new-project/type-skeleton.tsx"), "utf8");
    expect(src).not.toMatch(/#[0-9A-Fa-f]{3,8}\b/);
    expect(src).toContain("var(--surface-");
  });

  it("draws each type from its own page roles and recommended style, so a forum and a portfolio differ", () => {
    const draw = (c: CategoryId) => renderToStaticMarkup(createElement(TypeSkeleton, { category: c }));
    const patterns = (c: CategoryId) => [...draw(c).matchAll(/data-pattern="([^"]+)"/g)].map((m) => m[1]);
    for (const c of SITE_CATEGORIES) {
      const layout = recommendedLayout(c.id) ?? "auto";
      expect(patterns(c.id), c.id).toEqual(previewRoles(c.id).map((r) => patternKey(r, layout) ?? `auto.${r}`));
    }
    expect(patterns("community")).toEqual(["editorial.home", "editorial.list"]);
    expect(patterns("portfolio")).toEqual(["visual.home", "visual.list"]);
    expect(draw("community")).not.toBe(draw("portfolio"));
    // Inside a button: phrasing content only.
    expect(draw("community")).not.toMatch(/<div/);
  });
});

describe("NewProjectDialog wizard", () => {
  const src = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");

  it("drops the hidden template input and sends features and theme", () => {
    expect(src).not.toContain('name="template"');
    expect(src).toContain("FeaturePickerDialog");
    expect(src).toContain("ThemePicker");
    expect(src).toContain("GithubChoice");
    expect(src).toMatch(/^\s*features:/m);
    expect(src).toMatch(/^\s*theme[,:]/m);
  });

  it("sends the layout style inside theme, auto by default, picked under the theme", () => {
    expect(src).toMatch(/useState<LayoutId>\("auto"\)/);
    expect(src).toMatch(/theme: \{ \.\.\.theme, layoutId \}/);
    expect(src).toContain("<LayoutPicker");
    expect(src).toMatch(/layoutId=\{layoutId\}/);
  });

  it("every type card maps to its category's first template code", () => {
    for (const c of SITE_CATEGORIES) expect(src, c.id).toContain(`code: "${c.templates[0]}"`);
    expect(src).toContain('code: "custom"');
  });

  it("step 2 uses the reusable two-column step layout: options left, a sticky ~350px preview column from lg up", () => {
    expect(src).toMatch(/<StepColumns[\s\S]{0,200}aside=\{\s*<ThemePreview/);
    expect(src).not.toContain("xl:grid-cols-[1fr_1fr]");
    const html = renderToStaticMarkup(createElement(StepColumns, { aside: createElement("i", null, "A") }, createElement("b", null, "M")));
    expect(html).toContain("lg:grid-cols-[minmax(0,1fr)_22rem]");
    expect(html).toMatch(/<aside[^>]*lg:sticky[^>]*lg:top-4/);
    // Small screens: the aside follows the options (the layout cards), so a pick's effect is right below it.
    expect(html.indexOf("<b>M</b>")).toBeLessThan(html.indexOf("<i>A</i>"));
  });

  it("type cards use up to four columns on wide screens", () => {
    expect(src).toContain("xl:grid-cols-4");
  });

  it("the new-project page is a wide container with a compact brand strip above the wizard", () => {
    const page = readFileSync(join(process.cwd(), "src/app/[lang]/projects/new/page.tsx"), "utf8");
    expect(page).toMatch(/max-w-(6|7)xl/);
    expect(page).not.toContain("0.82fr");
    for (const k of ["FuseLockup", "<h1", "dict.dashboard.subtitle", "dict.app.frameworkNote", "GATE_ORDER.map"]) expect(page, k).toContain(k);
    expect(page.indexOf("<header")).toBeLessThan(page.indexOf("<NewProjectDialog"));
  });

  it("on phones the strip keeps only logo, title and subtitle; the framework note moves below the wizard", () => {
    const page = readFileSync(join(process.cwd(), "src/app/[lang]/projects/new/page.tsx"), "utf8");
    expect(page).toMatch(/<ol className="[^"]*hidden[^"]*sm:flex/);
    expect(page).toMatch(/className="hidden[^"]*sm:inline[^"]*"[^>]*>\s*ISO\/IEC 27001/);
    const notes = [...page.matchAll(/<p className="([^"]*)">\{dict\.app\.frameworkNote\}<\/p>/g)].map((m) => m[1]);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatch(/hidden[^"]*sm:block/);
    expect(notes[1]).toMatch(/sm:hidden/);
    expect(page.lastIndexOf("dict.app.frameworkNote")).toBeGreaterThan(page.indexOf("<NewProjectDialog"));
  });

  it("asks inline before replacing an edited description, in both languages", () => {
    expect(src).toContain("templateChangeAction");
    expect(src).toContain("dict.wizard.replaceDescConfirm");
    expect(src).not.toContain("window.confirm");
    expect(src).toMatch(/<p[^>]*role="status"[^>]*>\{replaceAsk \? dict\.wizard\.replaceDescConfirm : ""\}<\/p>/);
  });

  it("wizard copy exists in both dictionaries", () => {
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[]) {
      for (const k of ["stepType", "stepTheme", "stepDetails", "steps", "back", "next", "cancel", "agree", "willCheck", "featuresTitle", "featuresHint", "typeTitle", "themeTitle", "previewLabel", "pickOneFeature", "replaceDescConfirm", "replaceDescReplace", "replaceDescKeep"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
    }
  });
});
