import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { TEMPLATES } from "@/components/new-project-dialog";
import { categoryForTemplate } from "@/lib/site-categories";
import { SITE_FEATURES } from "@/lib/site-features";

type Dict = typeof id;
const featureNames = (d: Dict) =>
  (d as unknown as { wizard: { features: Record<string, Record<string, { name: string }>> } }).wizard.features;

describe("L6: the prefilled requirements promise only the type's core features", () => {
  for (const [lang, d] of [["id", id], ["en", en]] as const) {
    for (const t of TEMPLATES) {
      if (!t.req) continue;
      it(`${lang} ${t.code}`, () => {
        const cat = categoryForTemplate(t.code)!.id;
        const text = d.dashboard[t.req].toLowerCase();
        const names = featureNames(d)[cat];
        for (const f of SITE_FEATURES[cat].filter((x) => !x.core)) {
          expect(text, `${t.req} names the optional feature "${names[f.id].name}"`).not.toContain(names[f.id].name.toLowerCase());
        }
      });
    }
  }

  it("restaurant no longer offers delivery", () => {
    expect(id.dashboard.templateRestaurantReq).not.toMatch(/pesan antar/i);
    expect(en.dashboard.templateRestaurantReq).not.toMatch(/order-ahead/i);
  });

  it("the content language starts with the UI language (preferredLanguage is a default nobody chooses)", () => {
    const dialog = readFileSync("src/components/new-project-dialog.tsx", "utf8");
    expect(dialog).toContain('useState(lang === "id" ? "id" : "en")');
    expect(dialog).not.toContain("preferredLanguage");
  });
});

describe("L3: finishing the project warns that stages stay closed", () => {
  it("both languages say stages cannot be reopened afterwards", () => {
    expect(id.workspace.confirmFinishDesc).toMatch(/tahap tidak bisa dibuka lagi/i);
    expect(en.workspace.confirmFinishDesc).toMatch(/can no longer be reopened/i);
  });
});
