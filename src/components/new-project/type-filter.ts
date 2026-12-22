import { categoryForTemplate, type ShelfId } from "@/lib/site-categories";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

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
