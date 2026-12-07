import { describe, expect, it } from "vitest";
import { pageCount, pageWindow, parseAdminParams, queryString } from "@/lib/admin-query";

describe("admin query params", () => {
  const options = { sorts: ["joined", "tokens"], defaultSort: "joined", filters: ["role"], defaultDays: 30 };

  it("keeps only known filters and the first value of a repeated param", () => {
    const p = parseAdminParams({ q: "  arif ", role: ["admin", "developer"], evil: "x" }, options);
    expect(p.q).toBe("arif");
    expect(p.filters.role).toBe("admin");
    expect(p.filters).not.toHaveProperty("evil");
  });

  it("drops the all placeholder so filters never compare against it", () => {
    const p = parseAdminParams(
      { role: "all", projects: "none" },
      { ...options, filters: ["role", "projects"] },
    );
    expect(p.filters).toEqual({ projects: "none" });
  });

  it("clamps a hostile page, sort, dir and days", () => {
    for (const page of ["0", "-3", "abc", "", undefined]) {
      expect(parseAdminParams({ page, sort: "password", dir: "up", days: "5" }, options)).toMatchObject({
        page: 1,
        sort: "joined",
        dir: "desc",
        days: 30,
      });
    }
    expect(parseAdminParams({ page: "4", sort: "tokens", dir: "asc", days: "90" }, options)).toMatchObject({
      page: 4,
      sort: "tokens",
      dir: "asc",
      days: 90,
    });
  });

  it("bounds the search string", () => {
    expect(parseAdminParams({ q: "x".repeat(500) }, options).q).toHaveLength(100);
  });

  it("maps the all-time token to no window only when allowed", () => {
    const withAll = { ...options, allowAllDays: true };
    expect(parseAdminParams({ days: "all" }, withAll).days).toBe(0);
    expect(parseAdminParams({ days: "0" }, withAll).days).toBe(0);
    expect(parseAdminParams({ days: "all" }, options).days).toBe(30);
  });

  it("windows a page and counts pages", () => {
    expect(pageWindow(3)).toEqual({ skip: 100, take: 50, page: 3 });
    expect(pageWindow(0)).toEqual({ skip: 0, take: 50, page: 1 });
    expect(pageCount(0)).toBe(1);
    expect(pageCount(51)).toBe(2);
  });

  it("builds a stable query string", () => {
    expect(queryString({ q: "a b", page: 2, sort: undefined, role: "all", dir: "asc" })).toBe(
      "q=a+b&page=2&dir=asc",
    );
  });
});
