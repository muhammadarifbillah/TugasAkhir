import { describe, expect, it } from "vitest";
import { siteUrl } from "./site-url";

describe("siteUrl", () => {
  it("keeps a full URL", () => {
    expect(siteUrl("https://fuse.ac.id").href).toBe("https://fuse.ac.id/");
  });

  it("accepts a scheme-less host instead of throwing", () => {
    expect(siteUrl("fuse.ac.id").href).toBe("https://fuse.ac.id/");
  });

  it("falls back when unset or unusable", () => {
    expect(siteUrl(undefined).href).toBe("http://localhost:3000/");
    expect(siteUrl("").href).toBe("http://localhost:3000/");
    expect(siteUrl("not a host").href).toBe("http://localhost:3000/");
  });
});
