import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OMNIROUTE_DEFAULT_BASE_URL, omnirouteBaseUrl } from "./omniroute";

describe("omnirouteBaseUrl", () => {
  it("falls back to the default when the env value is unset, empty or blank", () => {
    for (const value of [undefined, "", "   "]) {
      expect(omnirouteBaseUrl(value)).toBe(OMNIROUTE_DEFAULT_BASE_URL);
    }
  });

  it("uses a trimmed override", () => {
    expect(omnirouteBaseUrl("  https://router.example/v1  ")).toBe("https://router.example/v1");
  });

  it("keeps the current default until the owner picks a host", () => {
    expect(OMNIROUTE_DEFAULT_BASE_URL).toBe("https://router.bullsh.id/v1");
  });
});

describe("single source of the OmniRoute address", () => {
  for (const path of ["src/lib/ai/provider.ts", "src/app/api/models/list/route.ts", "prisma/seed.ts"]) {
    it(`${path} does not hard-code the host`, () => {
      const source = readFileSync(path, "utf8");
      expect(source).not.toContain("router.bullsh.id");
      expect(source).toMatch(/omniroute"/);
    });
  }

  it("seed imports it relatively, since tsx runs it outside Next", () => {
    expect(readFileSync("prisma/seed.ts", "utf8")).toMatch(/from "\.\.\/src\/lib\/ai\/omniroute"/);
  });
});

describe("default admin email", () => {
  it(".env.example and the seed fallback agree", () => {
    const seed = /process\.env\.ADMIN_EMAIL \?\? "([^"]+)"/.exec(readFileSync("prisma/seed.ts", "utf8"));
    const example = /^ADMIN_EMAIL="([^"]+)"/m.exec(readFileSync(".env.example", "utf8"));
    expect(seed?.[1]).toBeTruthy();
    expect(example?.[1]).toBe(seed?.[1]);
  });
});
