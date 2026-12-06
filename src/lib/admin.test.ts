import { describe, expect, it } from "vitest";
import { isAdmin, isAdminPath } from "@/lib/admin";

describe("admin role guard", () => {
  it("accepts only the exact stored admin role", () => {
    expect(isAdmin("admin")).toBe(true);
    for (const role of ["Admin", " admin", "administrator", "developer", "", null, undefined]) {
      expect(isAdmin(role), String(role)).toBe(false);
    }
  });

  it("recognises the admin routes of a locale", () => {
    for (const path of ["/id/admin", "/en/admin/", "/id/admin/users", "/id/admin/login"]) {
      expect(isAdminPath(path), path).toBe(true);
    }
    for (const path of ["/id", "/id/administrator", "/admin", "/id/dashboard", "/id/adminish"]) {
      expect(isAdminPath(path), path).toBe(false);
    }
  });
});

