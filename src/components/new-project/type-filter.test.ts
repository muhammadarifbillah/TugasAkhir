import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { filterTypeCards } from "./type-filter";

type Item = { name: string; desc: string };
const cards = [...SITE_CATEGORIES.map((c) => ({ code: c.templates[0] })), { code: "custom" }];
const textIn = (d: typeof en) => (card: { code: string }) => {
  const c = SITE_CATEGORIES.find((x) => x.templates.includes(card.code));
  const item = c ? (d.categories.items as Record<string, Item>)[c.id] : null;
  return item ? `${item.name} ${item.desc}` : "Custom";
};
const codes = (list: { code: string }[]) => list.map((c) => c.code);

describe("filterTypeCards", () => {
  it("returns every card, in order, when nothing is filtered", () => {
    const all = filterTypeCards(cards, null, "  ", textIn(en));
    expect(codes(all)).toEqual(codes(cards));
    expect(all).not.toBe(cards);
  });

  it("keeps one shelf, and Custom whatever the shelf", () => {
    expect(codes(filterTypeCards(cards, "tech", "", textIn(en)))).toEqual(["rest-api", "docs", "custom"]);
    expect(codes(filterTypeCards(cards, "learn", "", textIn(id)))).toEqual(["lms", "school", "custom"]);
  });

  it("matches every query token in the name or description, ignoring case and accents", () => {
    expect(codes(filterTypeCards(cards, null, "FORUM", textIn(en)))).toContain("community");
    expect(codes(filterTypeCards(cards, null, "kafe", textIn(id)))).toEqual(["restaurant", "custom"]);
    expect(codes(filterTypeCards([{ code: "restaurant" }], null, "cafe", () => "Restaurant & Café"))).toEqual(["restaurant"]);
    const both = filterTypeCards(cards, null, "sekolah ppdb", textIn(id));
    expect(codes(both)).toEqual(["school", "custom"]);
  });

  it("combines shelf and query; with no match only Custom stays reachable", () => {
    expect(codes(filterTypeCards(cards, "service", "hotel", textIn(en)))).toEqual(["hotel", "custom"]);
    expect(codes(filterTypeCards(cards, "tech", "hotel", textIn(en)))).toEqual(["custom"]);
    expect(codes(filterTypeCards(cards, null, "zzz-nothing", textIn(en)))).toEqual(["custom"]);
  });
});
