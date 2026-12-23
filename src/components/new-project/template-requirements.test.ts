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

  it("protections that are not optional features stay in the text (round 1)", () => {
    expect(id.dashboard.templateJobsReq).toMatch(/CV yang divalidasi/);
    expect(en.dashboard.templateJobsReq).toMatch(/validated CV/);
    expect(id.dashboard.templateSaasReq).toMatch(/pencatatan audit tindakan sensitif/);
    expect(id.dashboard.templateSaasReq).toMatch(/pembatasan laju/);
    expect(en.dashboard.templateSaasReq).toMatch(/audit logging of sensitive actions/);
    expect(en.dashboard.templateSaasReq).toMatch(/rate limiting/);
    expect(id.dashboard.templateRestApiReq).toMatch(/kontrol akses berbasis peran/);
    expect(id.dashboard.templateRestApiReq).toMatch(/respons error terstruktur/);
    expect(en.dashboard.templateRestApiReq).toMatch(/role-based access control/);
    expect(en.dashboard.templateRestApiReq).toMatch(/structured error responses/);
    expect(id.dashboard.templateSchoolReq).toMatch(/divalidasi/);
    expect(en.dashboard.templateSchoolReq).toMatch(/validated/);
    expect(id.dashboard.templateLmsReq).toMatch(/validasi tipe\/ukuran/);
    expect(en.dashboard.templateLmsReq).toMatch(/type\/size validation/);
  });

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
  it("both languages name the one exception: a new scan with new problems (FW-B4)", () => {
    expect(id.workspace.confirmFinishDesc).toContain("Setelah itu tahap hanya bisa dibuka lagi kalau pindai ulang menemukan masalah baru.");
    expect(en.workspace.confirmFinishDesc).toContain("After that, a stage can only be reopened when a new scan finds new problems.");
  });
});
