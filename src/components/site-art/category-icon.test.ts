import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { CategoryIcon } from "./category-icon";

describe("CategoryIcon", () => {
  it("CategoryIcon renders an aria-hidden svg for every category, each with its own icon", () => {
    const icons = new Set<string>();
    for (const c of SITE_CATEGORIES) {
      const html = renderToStaticMarkup(createElement(CategoryIcon, { id: c.id }));
      icons.add(html);
      expect(html.startsWith("<svg"), c.id).toBe(true);
      expect(html).toContain('aria-hidden="true"');
    }
    expect(icons.size).toBe(SITE_CATEGORIES.length);
  });
});
