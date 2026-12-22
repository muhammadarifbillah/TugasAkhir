import { describe, expect, it } from "vitest";
import { SITE_CATEGORIES } from "./site-categories";
import { TEMPLATE_PAGE_IDS } from "./site-templates";
import { FIXED_ROLES, PAGE_ROLES, PAGE_ROLE_ORDER, hasFlexiblePages, previewRoles } from "./page-roles";

describe("PAGE_ROLES", () => {
  it("gives every page id of every type exactly one known role", () => {
    for (const c of SITE_CATEGORIES) {
      expect(Object.keys(PAGE_ROLES[c.id]).sort(), c.id).toEqual([...TEMPLATE_PAGE_IDS[c.id]].sort());
      for (const [page, role] of Object.entries(PAGE_ROLES[c.id])) expect(PAGE_ROLE_ORDER, `${c.id}.${page}`).toContain(role);
    }
  });

  it("puts logins, checkouts and bookings under form and seller or admin panels under dashboard", () => {
    for (const c of SITE_CATEGORIES) if ("login" in PAGE_ROLES[c.id]) expect(PAGE_ROLES[c.id].login, c.id).toBe("form");
    expect(PAGE_ROLES.ecommerce.checkout).toBe("form");
    expect(PAGE_ROLES.clinic.booking).toBe("form");
    expect(PAGE_ROLES.marketplace.seller).toBe("dashboard");
    expect(PAGE_ROLES.news.article).toBe("longform");
    expect(FIXED_ROLES).toEqual(["longform", "form", "summary", "dashboard"]);
  });

  it("gives carts, confirmations and tickets the summary role, admissions and about pages longform", () => {
    expect(PAGE_ROLES.ecommerce.cart).toBe("summary");
    expect(PAGE_ROLES.marketplace.cart).toBe("summary");
    expect(PAGE_ROLES.clinic.confirmation).toBe("summary");
    expect(PAGE_ROLES.hotel.confirmation).toBe("summary");
    expect(PAGE_ROLES.event.ticket).toBe("summary");
    expect(PAGE_ROLES.school.admissions).toBe("longform");
    for (const c of ["company", "portfolio", "blog", "school", "nonprofit"] as const) expect(PAGE_ROLES[c].about, c).toBe("longform");
  });
});

describe("hasFlexiblePages", () => {
  it("is false only when every page of the type has a fixed role", () => {
    for (const c of SITE_CATEGORIES) {
      const fixedOnly = Object.values(PAGE_ROLES[c.id]).every((r) => FIXED_ROLES.includes(r));
      expect(hasFlexiblePages(c.id), c.id).toBe(!fixedOnly);
    }
    expect(hasFlexiblePages("saas")).toBe(false);
    expect(hasFlexiblePages("ecommerce")).toBe(true);
  });
});

describe("previewRoles", () => {
  it("shows home and list when the type has them", () => {
    expect(previewRoles("ecommerce")).toEqual(["home", "list"]);
    expect(previewRoles(null)).toEqual(["home", "list"]);
  });

  it("falls back to another role the type really has", () => {
    // A SaaS starter is all app panels plus a login.
    expect(previewRoles("saas")).toEqual(["dashboard", "form"]);
    for (const c of SITE_CATEGORIES) {
      const roles = new Set(Object.values(PAGE_ROLES[c.id]));
      for (const r of previewRoles(c.id)) expect(roles.has(r), `${c.id}: ${r}`).toBe(true);
    }
  });
});
