import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { SITE_CATEGORIES } from "./site-categories";
import { FIXED_ROLES, PAGE_ROLE_ORDER, hasFlexiblePages } from "./page-roles";
import { LAYOUT_IDS, RECOMMENDED_LAYOUT, isLayoutId, patternKey, recommendedLayout, submittedLayout } from "./layout-styles";

describe("layout styles", () => {
  it("are auto first (the default) plus visual, editorial and focused", () => {
    expect(LAYOUT_IDS).toEqual(["auto", "visual", "editorial", "focused"]);
    expect(isLayoutId("visual")).toBe(true);
    expect(isLayoutId("grid")).toBe(false);
    expect(isLayoutId(undefined)).toBe(false);
  });

  it("recommend exactly one style for every type with a flexible page, none when all its pages are fixed", () => {
    for (const c of SITE_CATEGORIES) {
      const owners = Object.entries(RECOMMENDED_LAYOUT).filter(([, list]) => list.includes(c.id));
      expect(owners.length, c.id).toBe(hasFlexiblePages(c.id) ? 1 : 0);
      expect(recommendedLayout(c.id) === null, c.id).toBe(!hasFlexiblePages(c.id));
    }
    expect(recommendedLayout("ecommerce")).toBe("visual");
    expect(recommendedLayout("news")).toBe("editorial");
    expect(recommendedLayout("lms")).toBe("focused");
    expect(recommendedLayout("saas")).toBeNull();
  });

  it("never change the fixed roles, whatever the style", () => {
    for (const layout of LAYOUT_IDS) for (const role of FIXED_ROLES) expect(patternKey(role, layout)).toBe(`fixed.${role}`);
  });

  it("map the flexible roles per style and leave them to the AI under auto", () => {
    for (const role of ["home", "list", "detail"] as const) {
      expect(patternKey(role, "auto")).toBeNull();
      for (const layout of ["visual", "editorial", "focused"] as const) expect(patternKey(role, layout)).toBe(`${layout}.${role}`);
    }
  });

  it("have every name, pattern and role label in both languages", () => {
    for (const d of [en, id]) {
      const w = d.wizard as unknown as Record<string, unknown> & {
        layouts: Record<string, { name: string; desc: string }>;
        layoutPatterns: Record<string, Record<string, string>>;
        pageRoles: Record<string, string>;
      };
      for (const k of ["layoutLabel", "layoutHint", "layoutRecommended", "layoutAiPick", "layoutFixed", "layoutPreviewLabel", "layoutAllFixed"])
        expect(typeof w[k] === "string" && (w[k] as string).trim(), k).toBeTruthy();
      for (const l of LAYOUT_IDS) expect(w.layouts[l].name.trim() && w.layouts[l].desc.trim(), l).toBeTruthy();
      for (const role of PAGE_ROLE_ORDER) {
        expect(w.pageRoles[role]?.trim(), role).toBeTruthy();
        for (const l of LAYOUT_IDS) {
          const key = patternKey(role, l);
          if (!key) continue;
          const [group, r] = key.split(".");
          expect(w.layoutPatterns[group]?.[r]?.trim(), key).toBeTruthy();
        }
      }
    }
  });

  it("only promise media on a split detail page when the page has some, and keep a content area for longform", () => {
    expect(en.wizard.layoutPatterns.visual.detail).toMatch(/if any/);
    expect(en.wizard.layoutPatterns.fixed.longform).toMatch(/content area/);
    expect(id.wizard.layoutPatterns.visual.detail).toMatch(/bila ada/);
    expect(id.wizard.layoutPatterns.fixed.longform).toMatch(/area konten/);
  });

  it("lets the cart summary keep a promo-code field when that feature was chosen", () => {
    expect(en.wizard.layoutPatterns.fixed.summary).toMatch(/no extra form fields except a promo code when that feature was chosen/);
    expect(id.wizard.layoutPatterns.fixed.summary).toMatch(/tanpa isian tambahan kecuali kode promo bila fitur itu dipilih/);
  });

  it("submits auto when every page of the type is fixed, so a style picked for another type is not stored", () => {
    expect(submittedLayout("saas", "visual")).toBe("auto");
    expect(submittedLayout("ecommerce", "visual")).toBe("visual");
    expect(submittedLayout(null, "editorial")).toBe("editorial");
    for (const c of SITE_CATEGORIES) expect(submittedLayout(c.id, "focused"), c.id).toBe(hasFlexiblePages(c.id) ? "focused" : "auto");
  });
});
