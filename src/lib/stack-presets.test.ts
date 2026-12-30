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

  const ids = (...args: Parameters<typeof stackPresetsFor>) => stackPresetsFor(...args).filter((p) => !p.lock).map((p) => p.id);

  it("gives all of them, locked by platform and site type", () => {
    expect(stackPresetsFor("marketplace", ["mobile"]).map((p) => p.id)).toEqual(STACK_PRESETS.map((p) => p.id));
    expect(ids("company", ["web"])).toEqual(["static-web", "next-fullstack", "laravel-mysql", "django-postgres", "nuxt-postgres", "sveltekit-sqlite"]);
    expect(ids("api", ["web"])).toEqual(expect.arrayContaining(["nestjs-postgres", "fastapi-postgres"]));
    expect(ids("marketplace", ["web"])).not.toContain("static-web");
    expect(ids(null, ["mobile"])).toContain("mobile-expo");
    expect(ids(null, ["mobile"])).not.toContain("static-web");
    expect(ids(null, ["web", "mobile"])).toEqual(["next-fullstack", "laravel-mysql", "django-postgres", "nuxt-postgres", "sveltekit-sqlite"]);
  });

  it("goes by the suggested platform until one is chosen", () => {
    for (const category of ["company", null] as const) expect(ids(category, [])).toEqual(ids(category, ["web"]));
  });

  it("looks a preset up by id", () => {
    expect(stackPresetById("laravel-mysql")).toMatchObject({ language: "PHP", framework: "Laravel", database: "MySQL" });
    expect(stackPresetById("nope")).toBeUndefined();
  });
});
