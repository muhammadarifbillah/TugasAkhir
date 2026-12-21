import { describe, expect, it } from "vitest";
import {
  parseWorkspaceSurfacePref,
  resolveWorkspaceSurface,
} from "@/lib/workspace-surface";

describe("parseWorkspaceSurfacePref", () => {
  it("keeps explicit dark, light, and system values", () => {
    expect(parseWorkspaceSurfacePref("dark")).toBe("dark");
    expect(parseWorkspaceSurfacePref("light")).toBe("light");
    expect(parseWorkspaceSurfacePref("system")).toBe("system");
  });

  it("defaults invalid or missing values safely to dark", () => {
    expect(parseWorkspaceSurfacePref(undefined)).toBe("dark");
    expect(parseWorkspaceSurfacePref(null)).toBe("dark");
    expect(parseWorkspaceSurfacePref("")).toBe("dark");
    expect(parseWorkspaceSurfacePref("sepia")).toBe("dark");
  });
});

describe("resolveWorkspaceSurface", () => {
  it("respects explicit dark or light preferences regardless of OS setting", () => {
    expect(resolveWorkspaceSurface("dark", true)).toBe("dark");
    expect(resolveWorkspaceSurface("dark", false)).toBe("dark");
    expect(resolveWorkspaceSurface("light", false)).toBe("light");
    expect(resolveWorkspaceSurface("light", true)).toBe("light");
  });

  it("follows system preference only when pref is system", () => {
    expect(resolveWorkspaceSurface("system", true)).toBe("light");
    expect(resolveWorkspaceSurface("system", false)).toBe("dark");
  });
});
