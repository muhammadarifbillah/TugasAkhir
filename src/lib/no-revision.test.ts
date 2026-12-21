import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("revision feature is retired", () => {
  it("has no revision API routes", () => {
    expect(existsSync("src/app/api/revisions")).toBe(false);
  });

  it("no component calls /api/revisions", () => {
    const offenders = walk("src")
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) => readFileSync(f, "utf8").includes("/api/revisions"));
    expect(offenders).toEqual([]);
  });

  it("landing copy no longer promises revisions", () => {
    for (const file of ["src/dictionaries/id.json", "src/dictionaries/en.json"]) {
      const text = readFileSync(file, "utf8");
      expect(text).not.toContain("Revisi selalu dimulai lagi dari Analisis");
      expect(text).not.toContain("always restarts from Analysis");
      expect(text).not.toContain("Revisions always restart at Analysis");
      expect(text).not.toContain("A revision starts again from Analysis");
    }
  });
});
