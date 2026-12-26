import { describe, expect, it } from "vitest";
import { STACK_PRESETS, stackPresetById, stackPresetsFor } from "./stack-presets";

describe("stack-presets", () => {
  it("has unique ids and never prescribes hosting", () => {
    expect(new Set(STACK_PRESETS.map((p) => p.id)).size).toBe(STACK_PRESETS.length);
    for (const p of STACK_PRESETS) {
      expect(p).not.toHaveProperty("hosting");
      expect([p.language, p.framework, p.database].every(Boolean), p.id).toBe(true);
    }
  });

  it("filters by platform and site type", () => {
    const ids = (...args: Parameters<typeof stackPresetsFor>) => stackPresetsFor(...args).map((p) => p.id);
    expect(ids("company", ["web"])).toEqual(["static-web", "next-fullstack", "laravel-mysql", "django-postgres"]);
    expect(ids("marketplace", ["web"])).not.toContain("static-web");
    expect(ids(null, ["mobile"])).toContain("mobile-expo");
    expect(ids(null, ["mobile"])).not.toContain("static-web");
    expect(ids(null, ["web", "mobile"])).toEqual(["next-fullstack", "laravel-mysql", "django-postgres"]);
  });

  it("offers nothing until a platform is chosen", () => {
    expect(stackPresetsFor("company", [])).toEqual([]);
    expect(stackPresetsFor(null, [])).toEqual([]);
  });

  it("looks a preset up by id", () => {
    expect(stackPresetById("laravel-mysql")).toMatchObject({ language: "PHP", framework: "Laravel", database: "MySQL" });
    expect(stackPresetById("nope")).toBeUndefined();
  });
});
