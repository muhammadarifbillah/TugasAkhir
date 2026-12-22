import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";

const read = (p: string) => readFileSync(p, "utf8");

describe("login and register on phones", () => {
  it.each(["src/app/[lang]/login/page.tsx", "src/app/[lang]/register/page.tsx"])(
    "%s keeps logo, title and one line, and hides the BYOK block and the three tiles below md",
    (file) => {
      const src = read(file);
      const hidden = src.indexOf('<div className="relative hidden space-y-4 md:block">');
      expect(hidden).toBeGreaterThan(-1);
      expect(hidden).toBeLessThan(src.indexOf("dict.auth.byokTitle"));
      expect(src.indexOf("dict.auth.featPush")).toBeGreaterThan(hidden);
      for (const s of ["<FuseLockup", "<h1", "Subtitle}"]) expect(src).toContain(s);
    },
  );

  it("the dev note points to Settings for the GitHub token, where it lives since T15", () => {
    expect(id.auth.devModeNote).not.toMatch(/deliverables/i);
    expect(en.auth.devModeNote).not.toMatch(/deliverables/i);
    expect(id.auth.devModeNote).toContain(id.settings.title);
    expect(en.auth.devModeNote).toContain(en.settings.title);
  });
});
