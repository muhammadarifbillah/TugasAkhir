import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import helpId from "@/dictionaries/wizard-help.id.json";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { infoContent } from "@/lib/wizard-info";
import { fmt } from "@/lib/format";
import { LAYOUT_IDS, patternKey, recommendedLayout } from "@/lib/layout-styles";
import { previewRoles } from "@/lib/page-roles";
import { SHELF_ORDER, SITE_CATEGORIES, type CategoryId } from "@/lib/site-categories";
import { SITE_FEATURES, featuresFor } from "@/lib/site-features";
import { TEMPLATE_PAGE_IDS, templatesFor } from "@/lib/site-templates";
import { NewProjectDialog, layoutChoiceLabel } from "../new-project-dialog";
import { SITE_THEMES, recommendedThemes } from "@/lib/site-themes";
import { FeaturePickerDialog } from "./feature-picker-dialog";
import { GITHUB_CHOICE_DEFAULT, GithubChoice, type GithubChoiceValue, shouldWarnGithubEmpty } from "./github-choice";
import { LayoutPicker } from "./layout-picker";
import { isPresetEdited, replaceQuestion, templateChangeAction } from "./preset";
import { InfoPanel, placePopover, type InfoControl } from "./info-panel";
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
const help = helpEn as WizardHelp;
const control = (openKey: string | null = null): InfoControl => ({
  openKey,
  panelId: "info-p",
  label: (name) => fmt(help.ui.infoFor, { name }),
  open: () => {},
  close: () => {},
});
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#x27;");
const INFO_W = 352;
const inputs = (html: string) => [...html.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
const picker = (initial: string[] | null = null) =>
  renderToStaticMarkup(
    createElement(FeaturePickerDialog, {
      dict,
      help,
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
    for (const [d, h] of [[en, helpEn], [id, helpId]] as unknown as [Dictionary, WizardHelp][]) {
      const html = renderToStaticMarkup(
        createElement(FeaturePickerDialog, { dict: d, help: h, category: "ecommerce", initial: null, open: true, onOpenChange: () => {}, onAgree: () => {} }),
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
    expect(src).toMatch(/<DialogContent\s+className="flex flex-col max-h-\[90dvh\] max-w-xl"/);
    expect(src).not.toContain("sideBySide");
    expect(src).toMatch(/data-feature-scroll[^>]*min-h-0[^>]*overflow-y-auto/);
  });

  it("labels checks as a security check and claims only what FUSE does with them, in both languages and the guide", () => {
    expect(en.wizard.willCheck).toBe("Security check:");
    expect(id.wizard.willCheck).toBe("Pemeriksaan keamanan:");
    // FW-B5 approved text: the checks go to the AI per feature, the scanners check the whole code.
    const hintEn = "Each feature's security checks go to the AI and are reviewed in the Testing stage; the automatic scanners check the whole code, not each feature.";
    const hintId = "Pemeriksaan keamanan tiap fitur dikirim ke AI dan ditinjau di Tahap Pengujian; pemindai otomatis memeriksa seluruh kode, bukan per fitur.";
    expect(en.wizard.featuresHint).toBe(`Core features are already ticked; add or remove what you need. ${hintEn}`);
    expect(id.wizard.featuresHint).toBe(`Fitur inti sudah dicentang; tambah atau kurangi sesuai kebutuhan. ${hintId}`);
    const guide = readFileSync(join(process.cwd(), "src/lib/guide.ts"), "utf8");
    for (const old of ["Will be checked", "Akan diperiksa", "for each feature", "each one"]) {
      expect(guide, old).not.toContain(old);
      expect(en.wizard.featuresHint + id.wizard.featuresHint, old).not.toContain(old);
    }
    expect(guide).toContain(hintEn);
    expect(guide).toContain(hintId);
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

  it("every feature row has an info button named after it, beside its label and not inside it", () => {
    const html = picker();
    const buttons = [...html.matchAll(/<button[^>]*aria-label="Info: [^"]*"[^>]*>/g)].map((m) => m[0]);
    const all = featuresFor("ecommerce");
    expect(buttons.map((b) => b.match(/aria-label="Info: ([^"]*)"/)![1])).toEqual(all.map((f) => esc(copyOf(f.id).name)));
    for (const b of buttons) {
      expect(b).toContain('type="button"');
      expect(b).toContain('aria-expanded="false"');
      expect(b).toMatch(/aria-controls="feature-info-ecommerce"/);
      expect(b).toMatch(/size-7/);
    }
    for (const f of all) {
      const inputId = inputs(html).find((b) => b.includes(`value="${f.id}"`))!.match(/id="([^"]+)"/)![1];
      const labelAt = html.indexOf(`<label for="${inputId}"`);
      const label = elementAt(html, labelAt, "label");
      expect(label, f.id).not.toContain("<button");
      // The info button comes right after the label, in the same row.
      const next = html.slice(labelAt + label.length, labelAt + label.length + 400);
      expect(next, f.id).toMatch(new RegExp(`^<button[^>]*aria-label="Info: ${esc(copyOf(f.id).name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    }
  });

  it("the explanation is an anchored popover inside the dialog, Esc closes it before the dialog, focus goes back to its button", () => {
    const src = readFileSync(join(process.cwd(), "src/components/new-project/feature-picker-dialog.tsx"), "utf8");
    expect(src).not.toContain("useMinWidth");
    expect(src).toContain("const infoId = info?.featureId ?? null;");
    // Radix closes on Esc from a capture listener: the dialog's own handler must close the explanation first.
    expect(src).toMatch(/onEscapeKeyDown=\{\(e\) => \{\s*if \(infoId\) \{\s*e\.preventDefault\(\);\s*closeInfo\(\);/);
    expect(src).toMatch(/function closeInfo\(\) \{\s*const anchor = info\?\.anchor;\s*setInfo\(null\);\s*if \(anchor\?\.isConnected\) anchor\.focus\(\);/);
    // The popover renders inside the dialog (not portaled outside Radix's focus trap) and is anchored to its ⓘ.
    expect(src).toMatch(/<InfoPopover[\s\S]{0,400}anchor=\{infoAnchor\}[\s\S]{0,80}portal=\{false\}/);
    expect(src).not.toContain("panelStart");
    expect(src).not.toContain("scrollIntoView");
    expect(src).not.toContain("sideBySide");
    // Folding the shared group drops its explanation without refocusing the ⓘ it is about to hide.
    const fold = src.match(/aria-controls=\{commonRegion\}\s*onClick=\{\(\) => \{[\s\S]*?setCommonOpen\(!commonOpen\);/)![0];
    expect(fold).toContain("dropInfo()");
    expect(fold).not.toContain("info.close()");
    expect(src).toMatch(/dropInfo=\{\(\) => setInfo\(null\)\}/);
    // One always-mounted live region announces the explanation's title; opening never moves focus.
    expect(src).toMatch(/<p aria-live="polite" className="sr-only">\{content\?\.title \?\? ""\}<\/p>/);
    const open = src.match(/open: \(item, el\) => \{[\s\S]*?\n\s*\},/)![0];
    expect(open).not.toContain("focus(");
    // Reset when the dialog closes, so the next opening starts without an explanation.
    expect(src).toMatch(/onCloseAutoFocus=\{\(e\) => \{\s*setInfo\(null\);/);
    const wizard = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");
    expect(wizard).toMatch(/<FeaturePickerDialog\s+dict=\{dict\}\s+help=\{help\}/);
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
  const themePicker = (d: Dictionary, category: CategoryId | null, themeId = "minimal", paletteId = "minimal-ink") =>
    renderToStaticMarkup(createElement(ThemePicker, { dict: d, category, value: { themeId, paletteId } as never, onChange: () => {}, info: control() }));
  const cardIds = (html: string) => [...html.matchAll(/data-theme-id="([^"]+)"/g)].map((m) => m[1]);
  const cardOf = (html: string, themeId: string) => elementAt(html, html.lastIndexOf("<button", html.indexOf(`data-theme-id="${themeId}"`)), "button");
  const chipsOf = (html: string, label: string) => {
    const group = html.match(new RegExp(`<div[^>]*role="group"[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</div>`))!;
    return [...group[1].matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)<\/button>/g)].map((m) => [m[2], m[1]]);
  };

  it("without a type: All is pressed and lists all 17 themes by group, no Recommended chip or badge, three palettes of the chosen theme", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = themePicker(d, null);
      const g = d.wizard.themeGroups;
      expect(chipsOf(html, esc(d.wizard.themeGroupsLabel))).toEqual(
        [[g.all, "true"], [g.modern, "false"], [g.professional, "false"], [g.expressive, "false"], [g.dark, "false"]].map(([t, p]) => [esc(t), p]),
      );
      expect(cardIds(html)).toEqual(SITE_THEMES.map((t) => t.id));
      for (const t of SITE_THEMES) expect(html).toContain(esc(d.wizard.themes[t.id].name));
      expect(html).not.toContain(`>${esc(g.recommended)}<`);
      expect(cardOf(html, "minimal")).toContain('aria-pressed="true"');
      expect((html.match(/data-palette-id="/g) ?? []).length).toBe(3);
      expect(html).toContain(esc(d.wizard.palettes["minimal-ink"]));
      expect(html).toMatch(new RegExp(`<p[^>]*aria-live="polite"[^>]*>${esc(fmt(d.wizard.themeCount, { n: SITE_THEMES.length }))}</p>`));
    }
  });

  it("with a type: Recommended comes first and is pressed, shows only its themes (badged) and keeps the chosen theme visible", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const g = d.wizard.themeGroups;
      const html = themePicker(d, "news");
      expect(chipsOf(html, esc(d.wizard.themeGroupsLabel)).map(([t, p]) => [t, p]).slice(0, 2)).toEqual([[esc(g.recommended), "true"], [esc(g.all), "false"]]);
      const recommended = recommendedThemes("news");
      expect(recommended).not.toContain("minimal");
      // The chosen theme stays on screen (last) although the filter would hide it.
      expect(cardIds(html)).toEqual([...recommended, "minimal"]);
      for (const t of recommended) expect(cardOf(html, t), t).toContain(`>${esc(g.recommended)}<`);
      expect(cardOf(html, "minimal")).not.toContain(`>${esc(g.recommended)}<`);
      // Appended because the filter hides it: labelled as the user's own pick.
      expect(cardOf(html, "minimal")).toContain(`>${esc(d.wizard.themeYourChoice)}<`);
      expect(themePicker(d, null)).not.toContain(`>${esc(d.wizard.themeYourChoice)}<`);
      expect(html).toMatch(new RegExp(`<p[^>]*aria-live="polite"[^>]*>${esc(fmt(d.wizard.themeCount, { n: recommended.length + 1 }))}</p>`));
      // A recommended pick is not listed twice.
      expect(cardIds(themePicker(d, "news", "editorial", "editorial-newsprint"))).toEqual(recommended);
    }
  });

  it("each card shows the look itself: an aria-hidden swatch drawn from the theme's tokens and palette", () => {
    const html = themePicker(dict, null, "minimal", "minimal-paper");
    const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    for (const t of SITE_THEMES) {
      const card = cardOf(html, t.id);
      const swatch = card.match(/<span[^>]*data-theme-swatch[^>]*>/)?.[0];
      expect(swatch, t.id).toBeDefined();
      expect(swatch, t.id).toContain('aria-hidden="true"');
      expect(card, t.id).toContain(`font-family:${attr(t.tokens.font)}`);
      expect(card, t.id).toContain(`background-color:${t.palettes[0].bg}`);
      if (t.tokens.shadow !== "none") expect(card, t.id).toContain("box-shadow:");
    }
  });

  it("cards carry the short description in full; the selected theme's name and full description sit beside the preview", () => {
    for (const [d, h, lang] of [[en, helpEn, "en"], [id, helpId, "id"]] as unknown as [Dictionary, WizardHelp, string][]) {
      const html = themePicker(d, null);
      for (const t of SITE_THEMES) {
        expect(cardOf(html, t.id), t.id).toContain(esc(d.wizard.themes[t.id].short));
        const content = infoContent({ kind: "theme", themeId: t.id }, d, h, lang);
        const info = renderToStaticMarkup(createElement(InfoPanel, { id: "x", content, closeLabel: h.ui.close }));
        expect(info, t.id).toContain(esc(d.wizard.themes[t.id].name));
        expect(info, t.id).toContain(esc(d.wizard.themes[t.id].desc));
        expect(info, t.id).toContain(esc(h.themes[t.id]));
      }
    }
    for (const f of ["src/components/new-project/theme-picker.tsx", "src/components/new-project-dialog.tsx"])
      expect(readFileSync(join(process.cwd(), f), "utf8"), f).not.toContain("line-clamp");
  });

  it("compact cards: two columns on phones, more from sm up", () => {
    const html = themePicker(dict, null);
    const grid = html.match(/<div[^>]*class="([^"]*)"[^>]*>\s*<div class="relative[^"]*">\s*<button[^>]*data-theme-id/)![1];
    for (const k of ["grid-cols-2", "sm:grid-cols-3", "xl:grid-cols-4"]) expect(grid).toContain(k);
    expect(grid).not.toContain("grid-cols-1");
  });

  it("every theme draws a different preview at its real size: header radius, border, shadow, font and texture, with the theme name set in its font", () => {
    const looks = SITE_THEMES.map((t) => {
      const html = renderToStaticMarkup(createElement(ThemePreview, { dict, category: "ecommerce", themeId: t.id, paletteId: t.palettes[0].id }));
      expect(html, t.id).toContain(`>${esc(en.wizard.themes[t.id].name)}<`);
      const root = html.match(/<div aria-hidden="true"[^>]*style="([^"]*)"/)![1];
      const header = html.match(/<div class="flex items-center[^"]*"[^>]*style="([^"]*)"/)![1];
      return `${root.replace(/#[0-9A-F]{6}/gi, "")} ${header.replace(/#[0-9A-F]{6}/gi, "")}`;
    });
    expect(new Set(looks).size).toBe(SITE_THEMES.length);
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
      const html = renderToStaticMarkup(createElement(LayoutPicker, { dict: d, category: "news", value: "auto", onChange: () => {}, info: control() }));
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
    const custom = renderToStaticMarkup(createElement(LayoutPicker, { dict, category: null, value: "auto", onChange: () => {}, info: control() }));
    expect(custom).not.toContain(esc(en.wizard.layoutRecommended));
  });

  it("offers no style when every page of the type is fixed, and says so in one sentence", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const html = renderToStaticMarkup(createElement(LayoutPicker, { dict: d, category: "saas", value: "auto", onChange: () => {}, info: control() }));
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
      // All-fixed types: the sentence and its full stop come from the dictionary.
      const fixedCaption = preview(d, "auto", "saas").match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/)![1];
      const lastLine = fixedCaption.match(/<span>([^<]*)<\/span>$/)![1];
      const pages = previewRoles("saas").map((r) => `${d.wizard.pageRoles[r]}: ${d.wizard.layoutPatterns.fixed[r as "dashboard"]} ${d.wizard.layoutFixed}`).join("; ");
      expect(lastLine).toBe(esc(fmt(d.wizard.layoutPreviewFixed, { pages })));
    }
    const src = readFileSync(join(process.cwd(), "src/components/new-project/theme-preview.tsx"), "utf8");
    expect(src).not.toContain("`${pages}.`");
    expect(preview(dict, "visual")).toMatch(/<div aria-hidden="true"/);
  });
});

describe("GithubChoice", () => {
  const render = (value: Partial<GithubChoiceValue>, emptyHint = true) =>
    renderToStaticMarkup(
      createElement(GithubChoice, { dict, value: { ...GITHUB_CHOICE_DEFAULT, ...value }, onChange: () => {}, emptyHint, info: control() }),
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

  it("the GitHub token field in step 3 has a visible label, not only an aria-label", () => {
    const wizardSrc = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");
    expect(wizardSrc).toMatch(/<Label htmlFor="githubPat"[^>]*>\{dict\.dashboard\.githubPat\}<\/Label>\s*<Input\s+id="githubPat"/);
    expect(wizardSrc).not.toContain("aria-label={dict.dashboard.githubPat}");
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

describe("replaceQuestion", () => {
  it("is asked only while the selected card is the type that raised it", () => {
    expect(replaceQuestion("lms", "lms", "lms")).toBe("lms");
    expect(replaceQuestion("lms", "blog", "lms")).toBeNull();
    expect(replaceQuestion(null, "lms", "lms")).toBeNull();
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
  const render = (d: Dictionary) => renderToStaticMarkup(createElement(NewProjectDialog, { dict: d, help, lang: "en" }));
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

describe("InfoPanel and info buttons", () => {
  it("is a labelled, non-modal region with a close button, every section, its codes and links", () => {
    const content = infoContent({ kind: "type", code: "restaurant", name: "Restaurant & Café" }, dict, help, "en");
    const html = renderToStaticMarkup(createElement(InfoPanel, { id: "info-p", content, closeLabel: help.ui.close, onClose: () => {} }));
    const root = html.match(/^<div[^>]*>/)![0];
    expect(root).toContain('role="region"');
    expect(root).toContain('id="info-p"');
    expect(root).toContain('aria-labelledby="info-p-title"');
    expect(html).toMatch(/<h3[^>]*id="info-p-title"[^>]*>Restaurant &amp; Café<\/h3>/);
    expect(html).not.toContain("aria-modal");
    for (const s of content.sections) {
      expect(html).toContain(`>${esc(s.title)}<`);
      for (const i of s.items ?? []) {
        expect(html).toContain(esc(i.text));
        if (i.meta) expect(html).toContain(esc(i.meta));
      }
    }
    expect(html).toMatch(new RegExp(`<button type="button" aria-label="${esc(help.ui.close)}"`));
    // The step 2 default panel has no close button.
    expect(renderToStaticMarkup(createElement(InfoPanel, { id: "x", content, closeLabel: help.ui.close }))).not.toContain(esc(help.ui.close));
    const gh = renderToStaticMarkup(createElement(InfoPanel, { id: "g", content: infoContent({ kind: "github" }, dict, help, "en"), closeLabel: "c" }));
    expect(gh).toContain('href="/en/guide#handover"');
    const pal = renderToStaticMarkup(createElement(InfoPanel, { id: "q", content: infoContent({ kind: "palette", themeId: "glass", paletteId: "glass-ocean" }, dict, help, "en"), closeLabel: "c" }));
    expect(pal).toContain("background:#0B1E2D");
    const src = readFileSync(join(process.cwd(), "src/components/new-project/info-panel.tsx"), "utf8");
    expect(src).not.toMatch(/Dialog|aria-modal/);
    expect(src).toMatch(/e\.key === "Escape"[\s\S]{0,60}e\.stopPropagation\(\)/);
  });

  it("a primary action sits at the top of the panel, before the sections", () => {
    const content = infoContent({ kind: "type", code: "blog", name: "Blog" }, dict, help, "en");
    const html = renderToStaticMarkup(createElement(InfoPanel, { id: "p", content, closeLabel: "c", action: createElement("button", { type: "button" }, "GO") }));
    expect(html.indexOf(">GO<")).toBeLessThan(html.indexOf(`>${esc(help.ui.summary)}<`));
  });

  const buttonsIn = (html: string) => [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]);
  const infoButtons = (html: string) => buttonsIn(html).filter((b) => b.includes('aria-label="Info: '));
  const sized = (b: string) => /size-7|min-h-6/.test(b);

  it("themes, palettes and layout styles each get an info button named after the item, beside the select button", () => {
    const themes = renderToStaticMarkup(
      createElement(ThemePicker, { dict, category: null, value: { themeId: "glass", paletteId: "glass-ocean" }, onChange: () => {}, info: control("theme:neon") }),
    );
    const names = [...SITE_THEMES.map((t) => en.wizard.themes[t.id].name), ...SITE_THEMES[0].palettes.map((p) => en.wizard.palettes[p.id as "glass-ocean"])];
    expect(infoButtons(themes).map((b) => b.match(/aria-label="Info: ([^"]*)"/)![1])).toEqual(names.map(esc));
    for (const b of infoButtons(themes)) {
      expect(b).toContain('type="button"');
      expect(b).toContain('aria-controls="info-p"');
      expect(sized(b)).toBe(true);
    }
    expect(infoButtons(themes).find((b) => b.includes("Info: Neon"))).toContain('aria-expanded="true"');
    expect(infoButtons(themes).find((b) => b.includes("Info: Glass"))).toContain('aria-expanded="false"');
    // No button inside a button.
    for (const t of SITE_THEMES) {
      const at = themes.indexOf(`data-theme-id="${t.id}"`);
      const card = elementAt(themes, themes.lastIndexOf("<button", at), "button");
      expect(card.match(/<button/g)).toHaveLength(1);
    }
    const layouts = renderToStaticMarkup(createElement(LayoutPicker, { dict, category: "news", value: "auto", onChange: () => {}, info: control() }));
    expect(infoButtons(layouts).map((b) => b.match(/aria-label="Info: ([^"]*)"/)![1])).toEqual(LAYOUT_IDS.map((l) => esc(en.wizard.layouts[l].name)));
    for (const b of infoButtons(layouts)) expect(sized(b)).toBe(true);
    // Where focus goes when the open card is gone: the theme filter chips, the layout options.
    expect(themes).toMatch(new RegExp(`<div role="group" aria-label="${esc(en.wizard.themeGroupsLabel)}" data-info-fallback="theme"`));
    expect(layouts).toMatch(/<div role="group"[^>]*data-info-fallback="layout"/);
  });

  it("the GitHub choice has an info button; pickers no longer render inline panels, explanations float beside the clicked item", () => {
    const gh = renderToStaticMarkup(createElement(GithubChoice, { dict, value: GITHUB_CHOICE_DEFAULT, onChange: () => {}, emptyHint: false, info: control() }));
    expect(infoButtons(gh)).toHaveLength(1);
    expect(infoButtons(gh)[0]).toContain(`aria-label="Info: ${esc(en.dashboard.githubRepoTitle)}"`);
    for (const f of ["src/components/new-project-dialog.tsx", "src/components/new-project/theme-picker.tsx", "src/components/new-project/layout-picker.tsx"]) {
      const s = readFileSync(join(process.cwd(), f), "utf8");
      expect(s, f).not.toContain("rowEnd(");
      expect(s, f).not.toContain("grid-flow-row-dense");
      expect(s, f).not.toMatch(/panel=\{/);
    }
    const wizard = readFileSync(join(process.cwd(), "src/components/new-project-dialog.tsx"), "utf8");
    expect(wizard).toContain("<InfoPopover");
    expect(wizard).toContain("anchor={infoAnchor}");
    // An option's explanation follows the current choices and shows its drawing.
    expect(wizard).toContain("infoContent(info, dict, help, lang, previewContext(resolved))");
    expect(wizard).toContain("preview={content.preview && <OptionPreview spec={content.preview} dict={dict} />}");
    expect(wizard).not.toMatch(/<InfoPanel/);
    const popover = readFileSync(join(process.cwd(), "src/components/new-project/info-panel.tsx"), "utf8");
    expect(popover).toContain("createPortal");
    expect(popover).toContain("placePopover(");
    expect(popover).toContain("position: \"fixed\"");
  });

  it("placePopover anchors beside the trigger when there is room, clamps to the viewport and flips above or below", () => {
    const trigger = { left: 100, top: 100, right: 160, bottom: 140 };
    const right = placePopover(trigger, { width: INFO_W, height: 200 }, { width: 1200, height: 800 });
    expect(right).toMatchObject({ side: "right", left: 170, top: 100, width: INFO_W, maxHeight: 784 });
    const left = placePopover(
      { left: 700, right: 760, top: 100, bottom: 140 },
      { width: INFO_W, height: 200 },
      { width: 1000, height: 800 },
    );
    expect(left).toMatchObject({ side: "left", left: 338, top: 100 });
    const below = placePopover(trigger, { width: INFO_W, height: 200 }, { width: 400, height: 800 });
    expect(below).toMatchObject({ side: "below", left: 8, top: 150, width: INFO_W, maxHeight: 642 });
    const narrow = placePopover(trigger, { width: INFO_W, height: 200 }, { width: 320, height: 568 });
    expect(narrow.width).toBe(304);
    expect(narrow.left).toBe(8);
    expect(narrow.maxHeight).toBeLessThanOrEqual(552);
    const above = placePopover(
      { left: 100, right: 160, top: 300, bottom: 340 },
      { width: INFO_W, height: 100 },
      { width: 400, height: 400 },
    );
    expect(above).toMatchObject({ side: "above", top: 190, maxHeight: 282 });
    const tall = placePopover(trigger, { width: INFO_W, height: 5000 }, { width: 1200, height: 800 });
    expect(tall.maxHeight).toBeLessThanOrEqual(784);
  });

  it("a long popover scrolls inside itself and can then be reached by keyboard under its own name", () => {
    const content = infoContent({ kind: "type", code: "blog", name: "Blog" }, dict, help, "en");
    const html = renderToStaticMarkup(createElement(InfoPanel, { id: "p", content, closeLabel: "c", contained: true }));
    expect(html.match(/^<div[^>]*>/)![0]).toMatch(/max-h-\[inherit\] overflow-y-auto/);
    const src = readFileSync(join(process.cwd(), "src/components/new-project/info-panel.tsx"), "utf8");
    expect(src).toContain("tabIndex={overflow ? 0 : -1}");
    expect(src).toContain("el.scrollHeight > el.clientHeight");
    expect(src).toMatch(/maxHeight: pos\?\.maxHeight/);
    // Measured again only when the content really changes: the content object is new on every render.
    expect(src).not.toMatch(/\[contained, content\]/);
    expect(src).toMatch(/\}, \[contained, measureKey\]\);/);
    const cols = readFileSync(join(process.cwd(), "src/components/new-project/step-columns.tsx"), "utf8");
    expect(cols).not.toContain("overflow-y-auto");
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

  it("sends the layout style inside theme, auto by default and auto for all-fixed types, picked under the theme", () => {
    expect(src).toMatch(/useState<LayoutId>\("auto"\)/);
    expect(src).toMatch(/theme: \{ \.\.\.theme, layoutId: submittedLayout\(category\?\.id \?\? null, layoutId\) \}/);
    expect(src).toContain("<LayoutPicker");
    expect(src).toMatch(/layoutId=\{layoutId\}/);
  });

  it("starts on Glass, preselects the type's first recommended theme until the user picks one, never after", () => {
    expect(SITE_THEMES[0].id).toBe("glass");
    expect(src).toMatch(/useState<ThemeValue>\(\{ themeId: SITE_THEMES\[0\]\.id, paletteId: SITE_THEMES\[0\]\.palettes\[0\]\.id \}\)/);
    expect(src).toMatch(/const \[themePicked, setThemePicked\] = useState\(false\)/);
    expect(src).toMatch(/if \(!themePicked\) setTheme\(themeForType\(categoryForTemplate\(code\)\?\.id \?\? null\)\)/);
    const picker = src.match(/<ThemePicker[\s\S]*?\/>/)![0];
    expect(picker).toContain("category={category?.id ?? null}");
    expect(picker).toMatch(/onChange=\{\(v\) => \{\s*setThemePicked\(true\);\s*setTheme\(v\);\s*setInfo\(null\);\s*\}\}/);
  });

  it("every type card maps to its category's first template code", () => {
    for (const c of SITE_CATEGORIES) expect(src, c.id).toContain(`code: "${c.templates[0]}"`);
    expect(src).toContain('code: "custom"');
  });

  it("step 2 uses the reusable two-column step layout: options left, a sticky ~350px preview column from lg up", () => {
    expect(src).toMatch(/<StepColumns\s+aside=\{\s*<ThemePreview[\s\S]{0,300}?layoutId=\{layoutId\}\s*\/>\s*\}/);
    expect(src).not.toContain("wide || !info ? panel : null");
    expect(src).not.toContain("ThemeInfo");
    expect(src).not.toContain("xl:grid-cols-[1fr_1fr]");
    const html = renderToStaticMarkup(createElement(StepColumns, { aside: createElement("i", null, "A") }, createElement("b", null, "M")));
    expect(html).toContain("lg:grid-cols-[minmax(0,1fr)_22rem]");
    // Without an aside there is no empty right column.
    const bare = renderToStaticMarkup(createElement(StepColumns, null, createElement("b", null, "M")));
    expect(bare).not.toContain("22rem");
    expect(bare).toContain("<b>M</b>");
    // A plain div: an unnamed <aside> would add an anonymous complementary landmark.
    expect(html).not.toContain("<aside");
    expect(html).toMatch(/<div class="lg:sticky lg:top-4[^"]*">/);
    // Small screens: the aside follows the options (the layout cards), so a pick's effect is right below it.
    expect(html.indexOf("<b>M</b>")).toBeLessThan(html.indexOf("<i>A</i>"));
  });

  it("the wizard's frame clips its corners without becoming a scroll container, which would switch the sticky preview and footer off", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const frame = css.match(/\n {2}\.fuse-framed-inner \{[^}]*\}/)![0];
    expect(frame).toContain("overflow: clip;");
    expect(src).toContain("max-sm:sticky max-sm:bottom-0");
  });

  it("the page's scroller keeps focused fields above the phone footer, only on phones and only while that footer is there", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(/@media \(width < 40rem\) \{\s*#main:has\(\[data-wizard-footer\]\) \{\s*scroll-padding-bottom: 14rem;\s*\}\s*\}/);
    // Every bar that sticks carries the marker, and nothing else does (step 1 has a plain button row).
    const bars = [...src.matchAll(/<div[^>]*className=\{(?:cn\()?footerBar[^>]*>/g)].map((m) => m[0]);
    expect(bars).toHaveLength(2);
    for (const bar of bars) expect(bar).toContain("data-wizard-footer");
    expect(src.match(/data-wizard-footer/g)).toHaveLength(2);
    // A margin per control does not work: Chromium ignores it for a textarea that is already in the viewport.
    expect(src).not.toContain("scroll-mb-");
  });

  it("the submit button says what it does: Buat proyek / Create project (FW-B5)", () => {
    expect(id.wizard.createProject).toBe("Buat proyek");
    expect(en.wizard.createProject).toBe("Create project");
    expect(src).toMatch(/<Button type="submit"[\s\S]{0,250}\{dict\.wizard\.createProject\}/);
  });

  it("Enter in a field of steps 1-6 does not submit: no token is saved and no project is posted before Detail (FW-B6)", () => {
    const submit = src.slice(src.indexOf("async function onSubmit"), src.indexOf("async function onSubmit") + 800);
    const guard = submit.indexOf("if (step !== 7 || !template) return;");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(submit.indexOf("shouldWarnGithubEmpty"));
    expect(guard).toBeLessThan(submit.indexOf("setLoading(true)"));
  });

  it("opening the info panel keeps the options' element tree, so React does not rebuild the cards and focus stays (FW-B2)", () => {
    const pathTo = (markup: string) => markup.slice(0, markup.indexOf("<b>M</b>")).match(/<\w+/g);
    const withAside = renderToStaticMarkup(createElement(StepColumns, { aside: createElement("i", null, "A") }, createElement("b", null, "M")));
    const bare = renderToStaticMarkup(createElement(StepColumns, null, createElement("b", null, "M")));
    expect(pathTo(bare)).toEqual(pathTo(withAside));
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
    expect(src).toMatch(/<p[^>]*role="status"[^>]*>\{question \? dict\.wizard\.replaceDescConfirm : ""\}<\/p>/);
  });

  it("a type card selects and opens its info panel; the panel's Choose features button opens the feature pop-up, Custom goes on", () => {
    const card = src.match(/<button\s+type="button"\s+data-type-card=\{t\.code\}[\s\S]*?className=/)![0];
    expect(card).toMatch(/onClick=\{\(e\) => openInfo\(\{ kind: "type", code: t\.code, name: dict\.dashboard\[t\.label\] \}, e\.currentTarget\)\}/);
    expect(src).toContain('const open = info?.kind === "type" && info.code === t.code;');
    expect(card).toContain("aria-expanded={open}");
    expect(card).toMatch(/e\.key === "Escape" && open\) \{\s*e\.stopPropagation\(\);\s*closeInfo\(\);/);
    expect(card).toContain("aria-controls={panelId}");
    expect(src).not.toContain("pickCard");
    const chooseType = src.match(/const chooseType =[\s\S]*?\n {2}\};/)![0];
    expect(chooseType).toContain("setPendingCode(code)");
    expect(chooseType).toContain('chooseTemplate("custom", null)');
    expect(chooseType).toContain("card?.focus()");
    const action = src.match(/const typeAction =[\s\S]*?\n {2}\);?\n/)![0];
    expect(action).toContain("chooseType(info.code)");
    expect(action).toContain("help.ui.chooseFeatures");
    expect(action).toContain("help.ui.customNext");
    // Batal or Esc in the pop-up returns focus to that button (there is no DialogTrigger to fall back on).
    const fp = readFileSync(join(process.cwd(), "src/components/new-project/feature-picker-dialog.tsx"), "utf8");
    expect(fp).toMatch(/onOpenAutoFocus=\{\(\) => \{\s*opener\.current = document\.activeElement/);
    expect(fp).toMatch(/onCloseAutoFocus=\{\(e\) => \{\s*setInfo\(null\);\s*if \(opener\.current\?\.isConnected\) \{\s*e\.preventDefault\(\);\s*opener\.current\.focus\(\);/);
  });

  it("explanations open as anchored popovers near the clicked card; closing returns focus to its trigger", () => {
    expect(src).not.toMatch(/aside=\{wide && info \? panel : undefined\}/);
    expect(src).not.toContain("panelAt");
    expect(src).not.toContain("inlinePanel");
    expect(src).not.toContain("scrollIntoView");
    expect(src).toContain('"grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"');
    // Opening never moves focus; the popover component moves focus into the explanation itself.
    const open = src.match(/function openInfo[\s\S]*?\n {2}\}/)![0];
    expect(open).not.toContain("focus(");
    expect(open).toContain("setInfoAnchor(el)");
    const close = src.match(/function closeInfo[\s\S]*?\n {2}\}/)![0];
    expect(close).toMatch(/trigger\.current\?\.isConnected[\s\S]*aria-expanded="true"[\s\S]*el\?\.focus\(\)/);
    // A type card hidden by the filter: focus goes to the search box instead of <body>.
    expect(close).toMatch(/\?\?\s*\(info\?\.kind === "type"\s*\? document\.getElementById\(typeSearchId\)/);
    // A theme or layout card gone from view: focus goes to the group's pressed chip or option, never to <body>.
    expect(close).toMatch(/info\?\.kind === "theme" \|\| info\?\.kind === "layout"[\s\S]*data-info-fallback="\$\{info\.kind\}"\] \[aria-pressed="true"\]/);
    // Opening another card drops a pending replace question, the card that raised it keeps it; it shows only while the selected card is the agreed type.
    expect(open).toContain('if (item.kind === "type" && item.code !== replaceAsk) setReplaceAsk(null);');
    expect(src).toContain("replaceQuestion(replaceAsk, picked, template)");
    // One polite live region, always mounted, announces the title.
    expect(src).toMatch(/<p aria-live="polite" className="sr-only">\{info \? content\?\.title : ""\}<\/p>/);
    // The single popover is anchored to the clicked trigger, uses the type action, and closes on outside click or Esc.
    expect(src).toMatch(/<InfoPopover[\s\S]{0,300}anchor=\{infoAnchor\}/);
    expect(src).toContain("action={typeAction || undefined}");
    expect(src).toContain("onClose={closeInfo}");
    expect(src).toContain("onDismiss={dismissInfo}");
    expect(src).not.toContain("shownInfo");
  });

  it("Detail (step 7) summarises every choice and uses additional display notes instead of prefilled UI preferences", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      expect(layoutChoiceLabel(d, "news", "editorial")).toBe(d.wizard.layouts.editorial.name);
      expect(layoutChoiceLabel(d, "saas", "editorial")).toBe(d.wizard.layoutFixed);
    }
    expect(src).toContain("dict.wizard.summaryTitle");
    expect(src).toContain("dict.wizard.summaryType");
    expect(src).toContain("dict.wizard.summaryFeatures");
    expect(src).toContain("dict.wizard.summaryTheme");
    for (const key of ["summaryDesign", "summaryUx", "summaryNeeds", "summarySecurity", "summaryPlatform"]) {
      expect(src, key).toContain(`dict.wizard.${key}`);
    }
    expect(src).toContain("chosenFeatureNames.map");
    expect(src).toContain("featureName(dict, category.id, def)");
    expect(src).toMatch(/onClick=\{\(\) => go\(1\)\}/);
    expect(src).toMatch(/onClick=\{\(\) => go\(2\)\}/);
    expect(src).toContain("onClick={() => setPendingCode(template)}");
    expect(src).not.toContain("uiPreferencesFromChoices");
    expect(src).not.toContain("uiPrefsTouched");
    expect(src).toContain("dict.dashboard.additionalDisplayNotes");
    expect(src).toMatch(/if \(step === 7 && pendingCode === template\) setFeatures\(ids\);/);
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[]) {
      for (const k of ["summaryTitle", "summaryType", "summaryFeatures", "summaryFeaturesNone", "summaryTheme", "summaryThemeValue", "summaryEdit"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
    }
  });

  it("the new-project page loads the help texts for its language on the server; the shared dictionaries do not carry them", () => {
    const page = readFileSync(join(process.cwd(), "src/app/[lang]/projects/new/page.tsx"), "utf8");
    expect(page).toContain("await getWizardHelp(locale)");
    expect(page).toMatch(/<NewProjectDialog[^>]*help=\{help\}/);
    for (const d of [en, id]) expect(JSON.stringify(d)).not.toContain(helpEn.types.restaurant.summary.slice(0, 30));
    expect(JSON.stringify(id)).not.toContain(helpId.types.restaurant.summary.slice(0, 30));
    expect(src).not.toMatch(/import [^;]*wizard-help/);
  });

  it("wizard copy exists in both dictionaries", () => {
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[]) {
      for (const k of ["stepType", "stepTheme", "stepDetails", "steps", "back", "next", "cancel", "agree", "willCheck", "featuresTitle", "featuresHint", "typeTitle", "themeTitle", "previewLabel", "pickOneFeature", "replaceDescConfirm", "replaceDescReplace", "replaceDescKeep"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
    }
  });
});
