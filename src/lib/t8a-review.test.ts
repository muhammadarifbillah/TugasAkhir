import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("B1: admin lists show the localized stage name", () => {
  it("admin-data selects the stage code, never the English name", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data.match(/\(SELECT s\.code\s+FROM project_stages ps/g)).toHaveLength(2);
    expect(data).not.toMatch(/\(SELECT s\.name\s+FROM project_stages ps/);
  });

  it("the project list and the user detail localize the code", () => {
    for (const page of ["src/app/[lang]/admin/(panel)/projects/page.tsx", "src/app/[lang]/admin/(panel)/users/[id]/page.tsx"]) {
      const src = read(page);
      expect(src, page).toContain("stageName(project.activeStage)");
      expect(src, page).toContain("(dict.stages as Record<string, { name: string }>)[code]?.name ?? code");
    }
  });
});

describe("round 1: admin no longer shows preferredLanguage (always EN)", () => {
  it("queries and the user page drop it; the column stays", () => {
    expect(read("src/lib/admin-data.ts")).not.toContain("preferredLanguage");
    expect(read("src/app/[lang]/admin/(panel)/users/[id]/page.tsx")).not.toContain("preferredLanguage");
    expect(read("prisma/schema.prisma")).toContain("preferredLanguage");
  });
});

describe("B2: the menu does not repeat what the header shows from md", () => {
  it("language, theme, accessibility and the account sit in an md:hidden block; sign-in too", () => {
    const menu = read("src/components/mobile-menu.tsx");
    const block = menu.slice(menu.indexOf('<div className="md:hidden">'), menu.indexOf("{!isLoggedIn && ("));
    expect(block).toContain("<LocaleSwitcher");
    expect(block).toContain("<WorkspaceSurfaceToggle");
    expect(block).toContain("<AccessibilityToggle");
    expect(block).toContain("{labels.signOut}");
    expect(menu).toMatch(/variant="outline" className="md:hidden">\s*<Link href=\{`\/\$\{lang\}\/login`\}/);
  });
});
