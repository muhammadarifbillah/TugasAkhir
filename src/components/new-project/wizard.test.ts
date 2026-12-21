import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { SITE_FEATURES } from "@/lib/site-features";
import { SITE_THEMES } from "@/lib/site-themes";
import { FeaturePickerDialog } from "./feature-picker-dialog";
import { GITHUB_CHOICE_DEFAULT, GithubChoice, type GithubChoiceValue } from "./github-choice";
import { ThemePicker } from "./theme-picker";
import { ThemePreview } from "./theme-preview";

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

const dict = en as unknown as Dictionary;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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

describe("FeaturePickerDialog", () => {
  it("lists every ecommerce feature as a real checkbox, core features pre-checked, with the dictionary desc", () => {
    const html = picker();
    const boxes = inputs(html).filter((t) => t.includes('type="checkbox"'));
    expect(boxes).toHaveLength(SITE_FEATURES.ecommerce.length);
    for (const f of SITE_FEATURES.ecommerce) {
      const box = boxes.find((b) => b.includes(`value="${f.id}"`));
      expect(box, f.id).toBeDefined();
      expect(box!.includes('checked=""'), f.id).toBe(f.core);
      const copy = en.wizard.features.ecommerce[f.id as keyof typeof en.wizard.features.ecommerce];
      expect(html, f.id).toContain(esc(copy.name));
      expect(html, f.id).toContain(esc(copy.desc));
      // Each checkbox has its own label.
      expect(html, f.id).toMatch(new RegExp(`<label[^>]*for="${box!.match(/id="([^"]+)"/)![1]}"`));
    }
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

describe("GithubChoice", () => {
  const render = (value: Partial<GithubChoiceValue>) =>
    renderToStaticMarkup(createElement(GithubChoice, { dict, value: { ...GITHUB_CHOICE_DEFAULT, ...value }, onChange: () => {} }));

  it("says what is missing when Connect now has no repo filled in", () => {
    expect(render({ mode: "now" })).toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "now", repoName: "app" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "now", existingRepoUrl: "https://github.com/a/b" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(render({ mode: "later" })).not.toContain(esc(en.dashboard.githubRepoEmpty));
    expect(typeof id.dashboard.githubRepoEmpty).toBe("string");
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

  it("every type card maps to its category's first template code", () => {
    for (const c of SITE_CATEGORIES) expect(src, c.id).toContain(`code: "${c.templates[0]}"`);
    expect(src).toContain('code: "custom"');
  });

  it("wizard copy exists in both dictionaries", () => {
    for (const d of [en, id] as unknown as { wizard: Record<string, unknown> }[]) {
      for (const k of ["stepType", "stepTheme", "stepDetails", "steps", "back", "next", "cancel", "agree", "willCheck", "featuresTitle", "featuresHint", "typeTitle", "themeTitle", "previewLabel"])
        expect(typeof d.wizard[k] === "string" && (d.wizard[k] as string).trim(), k).toBeTruthy();
    }
  });
});
