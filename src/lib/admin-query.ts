/**
 * URL state for the admin lists. Everything is read from `searchParams` and
 * rebuilt into links, so a filtered view can be shared, bookmarked and
 * paginated without any client store.
 */

export const PAGE_SIZE = 50;

const MAX_SEARCH = 100;
const MAX_PAGE = 10_000;
const DEFAULT_DAYS = 30;
const DAY_RANGES = [7, 30, 90] as const;

export interface AdminParams {
  q: string;
  page: number;
  sort: string;
  dir: "asc" | "desc";
  days: number;
  /** Only the filters the caller declared, so an unknown param never leaks in. */
  filters: Record<string, string>;
}

export interface ParseOptions {
  sorts: readonly string[];
  defaultSort: string;
  filters?: readonly string[];
  defaultDays?: number;
  days?: readonly number[];
  /** Accepts `days=all` (and `days=0`) as "no time window". */
  allowAllDays?: boolean;
}

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw : "";
}

export function parseAdminParams(
  sp: Record<string, string | string[] | undefined>,
  options: ParseOptions,
): AdminParams {
  const sorts = options.sorts;
  const sort = sorts.includes(first(sp.sort)) ? first(sp.sort) : options.defaultSort;

  const page = Number.parseInt(first(sp.page), 10);
  const clampedPage = Number.isFinite(page) && page > 0 ? Math.min(page, MAX_PAGE) : 1;

  const ranges = options.days ?? DAY_RANGES;
  const rawDays = first(sp.days);
  const days = Number.parseInt(rawDays, 10);
  const defaultDays = options.defaultDays ?? DEFAULT_DAYS;
  const allTime = options.allowAllDays === true && (rawDays === "all" || days === 0);

  const filters: Record<string, string> = {};
  for (const key of options.filters ?? []) {
    const value = first(sp[key]).trim();
    if (value && value !== "all") filters[key] = value.slice(0, MAX_SEARCH);
  }

  return {
    q: first(sp.q).trim().slice(0, MAX_SEARCH),
    page: clampedPage,
    sort,
    dir: first(sp.dir) === "asc" ? "asc" : "desc",
    days: allTime ? 0 : ranges.includes(days) ? days : defaultDays,
    filters,
  };
}

export function pageWindow(page: number, pageSize = PAGE_SIZE): { skip: number; take: number; page: number } {
  const safePage = Number.isFinite(page) && page > 0 ? Math.min(Math.trunc(page), MAX_PAGE) : 1;
  return { skip: (safePage - 1) * pageSize, take: pageSize, page: safePage };
}

/** Always at least one page, so the pager never says "0 of 0". */
export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize));
}

/** Drops empty values and `all`, the placeholder meaning "no filter". */
export function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || value === "all") continue;
    search.set(key, String(value));
  }
  return search.toString();
}
