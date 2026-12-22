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
  for (const path of [
    "src/lib/ai/provider.ts",
    "src/app/api/models/list/route.ts",
    "src/lib/ai/provider-catalog.ts",
    "prisma/seed.ts",
  ]) {
    it(`${path} does not hard-code the host`, () => {
      expect(readFileSync(path, "utf8")).not.toContain("router.bullsh.id");
    });
  }

  it("the catalog takes the omniroute row from the helper", () => {
    const catalog = readFileSync("src/lib/ai/provider-catalog.ts", "utf8");
    expect(catalog).toMatch(/import \{ omnirouteBaseUrl \} from "\.\/omniroute"/);
    expect(catalog).toMatch(/code: "omniroute",[\s\S]{0,120}baseUrl: omnirouteBaseUrl\(\)/);
  });

  it("seed loads .env before the catalog (tsx runs it outside Next)", () => {
    const seed = readFileSync("prisma/seed.ts", "utf8");
    expect(seed.indexOf('import "dotenv/config"')).toBeLessThan(seed.indexOf("provider-catalog"));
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
