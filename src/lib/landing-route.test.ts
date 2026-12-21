import { describe, expect, it } from "vitest";
import { locales } from "@/lib/i18n";
import { isLandingPath } from "./landing-route";

describe("isLandingPath", () => {
  it("matches the locale root for every locale, with or without a trailing slash", () => {
    for (const l of locales) {
      expect(isLandingPath(`/${l}`), l).toBe(true);
      expect(isLandingPath(`/${l}/`), l).toBe(true);
    }
  });

  it("does not match app pages, the 3D lab or the bare root", () => {
    for (const p of ["/id/dashboard", "/en/studio/abc/analisis", "/id/lab/lorong", "/id/login", "/", "", null]) {
      expect(isLandingPath(p), String(p)).toBe(false);
    }
  });
});
