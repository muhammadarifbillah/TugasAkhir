import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { TEMPLATES } from "../new-project-dialog";
import { filterTypeCards, noMatchReason, typeSearchText } from "./type-filter";

type Item = { name: string; desc: string };
const cards = [...SITE_CATEGORIES.map((c) => ({ code: c.templates[0] })), { code: "custom" }];
const textIn = (d: typeof en) => (card: { code: string }) => {
  const c = SITE_CATEGORIES.find((x) => x.templates.includes(card.code));
  const item = c ? (d.categories.items as Record<string, Item>)[c.id] : null;
  return item ? `${item.name} ${item.desc}` : "Custom";
};
const codes = (list: { code: string }[]) => list.map((c) => c.code);
/** The text the wizard hands to the filter for a card. */
const cardText = (t: (typeof TEMPLATES)[number], d: Dictionary) =>
  typeSearchText(t.code, d.dashboard[t.label], t.desc ? d.dashboard[t.desc] : "", d);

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

  it("every example word in the search placeholder finds at least one type, in both languages", () => {
    for (const d of [en, id] as unknown as Dictionary[]) {
      const examples = d.wizard.typeSearchPlaceholder.split(/, (?:misalnya|e\.g\.) /)[1];
      expect(examples, d.wizard.typeSearchPlaceholder).toBeDefined();
      const words = examples.split(/,\s*(?:atau\s+|or\s+)?|\s+(?:atau|or)\s+/).map((w) => w.trim()).filter(Boolean);
      expect(words.length).toBeGreaterThanOrEqual(3);
      for (const w of words) {
        const found = filterTypeCards(TEMPLATES, null, w, (t) => cardText(t, d)).filter((t) => t.code !== "custom");
        expect(found.length, w).toBeGreaterThan(0);
      }
    }
  });

  it("the wizard search also matches page names and core feature names", () => {
    const find = (d: typeof en, q: string) => codes(filterTypeCards(TEMPLATES, null, q, (t) => cardText(t, d as unknown as Dictionary)));
    expect(find(en, "cart")).toContain("e-commerce");
    expect(find(id, "reservasi")).toContain("restaurant");
    expect(find(id, "donasi")).toContain("nonprofit");
    // Non-core features stay out of the search text: "vouchers" is a non-core marketplace feature.
    expect(find(en, "vouchers")).toEqual(["custom"]);
    expect(typeSearchText("custom", "Custom", "", en as unknown as Dictionary)).toBe("Custom");
  });

  it("booking page names in the search text are the per-type page names, so the words on the page find the type", () => {
    const find = (d: typeof en, q: string) => codes(filterTypeCards(TEMPLATES, null, q, (t) => cardText(t, d as unknown as Dictionary)));
    for (const d of [en, id]) for (const c of ["hotel", "clinic"] as const) expect(d.categories.items[c].pages.booking).toBe(d.templatePageOverrides[c].booking);
    expect(find(id, "pesan kamar")).toContain("hotel");
    expect(find(id, "buat janji")).toContain("clinic");
    expect(find(en, "book a room")).toContain("hotel");
    expect(find(en, "book an appointment")).toContain("clinic");
  });

  it("says whether a shelf hides matches that exist on other shelves", () => {
    const text = textIn(en);
    expect(noMatchReason(cards, "tech", "hotel", text)).toBe("otherShelves");
    expect(noMatchReason(cards, null, "zzz-nothing", text)).toBe("none");
    expect(noMatchReason(cards, "tech", "zzz-nothing", text)).toBe("none");
    expect(noMatchReason(cards, "service", "hotel", text)).toBeNull();
  });

  it("combines shelf and query; with no match only Custom stays reachable", () => {
    expect(codes(filterTypeCards(cards, "service", "hotel", textIn(en)))).toEqual(["hotel", "custom"]);
    expect(codes(filterTypeCards(cards, "tech", "hotel", textIn(en)))).toEqual(["custom"]);
    expect(codes(filterTypeCards(cards, null, "zzz-nothing", textIn(en)))).toEqual(["custom"]);
  });
});
