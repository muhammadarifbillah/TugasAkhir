import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { ownedName, pageTitle } from "./page-title";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("pageTitle", () => {
  it("puts the page's own parts first and the product name last, skipping empty parts", () => {
    expect(pageTitle("FUSE", "Pengaturan")).toBe("Pengaturan · FUSE");
    expect(pageTitle("FUSE", "Toko", "Analisis")).toBe("Toko · Analisis · FUSE");
    expect(pageTitle("FUSE", null, "Analisis")).toBe("Analisis · FUSE");
  });
});

describe("ownedName", () => {
  it("gives the project name only to its owner", () => {
    const project = { name: "Toko", userId: "u1" };
    expect(ownedName(project, "u1")).toBe("Toko");
    expect(ownedName(project, "u2")).toBeNull();
    expect(ownedName(project, undefined)).toBeNull();
    expect(ownedName(null, "u1")).toBeNull();
  });
});

describe("every app page has its own localized tab title", () => {
  const PAGES: [string, string][] = [
    ["src/app/[lang]/dashboard/page.tsx", "dict.dashboard.title"],
    ["src/app/[lang]/projects/new/page.tsx", "dict.dashboard.newProject"],
    ["src/app/[lang]/settings/page.tsx", "dict.settings.title"],
    ["src/app/[lang]/settings/audit/page.tsx", "dict.audit.title"],
    ["src/app/[lang]/settings/history/page.tsx", "dict.history.title"],
    ["src/app/[lang]/settings/databases/page.tsx", "dict.databases.title"],
    ["src/app/[lang]/profile/page.tsx", "dict.profile.title"],
    ["src/app/[lang]/login/page.tsx", "dict.auth.signInLink"],
    ["src/app/[lang]/register/page.tsx", "dict.auth.createAccount"],
    ["src/app/[lang]/studio/[projectId]/page.tsx", "dict.studio.overview.title"],
    ["src/app/[lang]/studio/[projectId]/activity/page.tsx", "dict.studio.activity.title"],
    ["src/app/[lang]/studio/[projectId]/controls/page.tsx", "dict.studio.controls.title"],
    ["src/app/[lang]/studio/[projectId]/[stage]/page.tsx", "dict.stages"],
  ];

  it.each(PAGES)("%s exports generateMetadata with %s", (file, key) => {
    const src = read(file);
    const meta = src.slice(src.indexOf("export async function generateMetadata"));
    expect(src).toContain("export async function generateMetadata");
    expect(meta.slice(0, 700)).toContain("pageTitle(dict.app.name");
    expect(meta.slice(0, 700)).toContain(key);
  });

  it("studio pages put the project name in the title only through the ownership check", () => {
    for (const [file] of PAGES.filter(([f]) => f.includes("/studio/"))) {
      const meta = read(file).split("export async function generateMetadata")[1].slice(0, 700);
      expect(meta, file).toContain("await ownedProjectName(projectId)");
      expect(meta, file).not.toMatch(/project\.name/);
    }
    const server = read("src/lib/project-title.ts");
    expect(server).toContain("ownedName(project, session?.user?.id)");
  });

  it("ownedProjectName is cached per request and the stage title only reads own dictionary keys (B5)", () => {
    const server = read("src/lib/project-title.ts");
    expect(server).toContain('import { cache } from "react";');
    expect(server).toContain("export const ownedProjectName = cache(");
    const stage = read("src/app/[lang]/studio/[projectId]/[stage]/page.tsx");
    expect(stage).toContain("Object.hasOwn(dict.stages, stage)");
  });

  it("the keys used are distinct, so no two pages share a title", () => {
    const keys = ["dashboard.title", "dashboard.newProject", "settings.title", "audit.title", "history.title", "databases.title", "profile.title", "auth.signInLink", "auth.createAccount"];
    for (const d of [id, en]) {
      const values = keys.map((k) => k.split(".").reduce<unknown>((o, s) => (o as Record<string, unknown>)[s], d));
      expect(new Set(values).size, JSON.stringify(values)).toBe(keys.length);
    }
  });
});
