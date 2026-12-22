import type { Dictionary } from "@/lib/i18n";
import { categoryForTemplate, type ShelfId } from "@/lib/site-categories";
import { SITE_FEATURES } from "@/lib/site-features";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

type Names = Record<string, { name?: string } | string>;

/** What the wizard search reads for a card: its shown label and description, plus page names and core feature names. */
export function typeSearchText(code: string, label: string, desc: string, dict: Dictionary): string {
  const parts = [label, desc];
  const category = categoryForTemplate(code);
  if (category) {
    const item = (dict.categories.items as unknown as Record<string, { pages: Names }>)[category.id];
    const features = (dict.wizard.features as unknown as Record<string, Record<string, { name: string }>>)[category.id];
    parts.push(...category.pages.map((p) => item.pages[p.id] as string));
    parts.push(...SITE_FEATURES[category.id].filter((f) => f.core).map((f) => features[f.id].name));
  }
  return parts.filter(Boolean).join(" ");
}

/** Type cards on `shelf` (all when null) whose text holds every query token; Custom (no category) always stays. */
export function filterTypeCards<T extends { code: string }>(
  cards: readonly T[],
  shelf: ShelfId | null,
  query: string,
  textOf: (card: T) => string,
): T[] {
  const tokens = fold(query.trim()).split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    const category = categoryForTemplate(card.code);
    if (!category) return true;
    if (shelf && category.shelf !== shelf) return false;
    const text = fold(textOf(card));
    return tokens.every((t) => text.includes(t));
  });
}

/** Why no type matches: the active shelf hides matches elsewhere, or nothing matches at all; null when something matches. */
export function noMatchReason<T extends { code: string }>(
  cards: readonly T[],
  shelf: ShelfId | null,
  query: string,
  textOf: (card: T) => string,
): "otherShelves" | "none" | null {
  const hits = (s: ShelfId | null) => filterTypeCards(cards, s, query, textOf).some((c) => categoryForTemplate(c.code));
  if (hits(shelf)) return null;
  return shelf && hits(null) ? "otherShelves" : "none";
}
