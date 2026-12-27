import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { EARLIER_WORDS, seedWords } from "@/lib/seed-words";
import { classifyData, levelLabel } from "./studio-views";

describe("a web address", () => {
  it("is not taken for a label", () => {
    expect(classifyData("Nomor kartu https://contoh.id/a")).toBe("");
    expect(classifyData("Lihat https://contoh.id/a: rahasia")).toBe("confidential");
    expect(classifyData("Profil: internal https://contoh.id/a")).toBe("internal");
  });
});

describe("M9: data classification reads Indonesian and English labels", () => {
  it.each([
    ["Menu dan harga: publik", "public"],
    ["Menu prices: public", "public"],
    ["none: no personal data is handled (public)", "public"],
    ["Catatan staf: internal", "internal"],
    ["Kata sandi admin: rahasia", "confidential"],
    ["Admin password hash: confidential", "confidential"],
    ["Email admin: sensitif", "sensitive"],
    ["Reservation phone: sensitive", "sensitive"],
    ["Nama pelanggan: pribadi", "sensitive"],
    ["Customer name (PII)", "sensitive"],
    ["Personal data", "sensitive"],
    ["Riwayat alergi: kesehatan", "restricted"],
    ["Health records (PHI)", "restricted"],
  ])("%s -> %s", (item, level) => {
    expect(classifyData(item)).toBe(level);
  });

  it("reads the brief's own lines the same in every wording", () => {
    const levels = { account: "sensitive", contact: "sensitive", payment: "sensitive", health: "restricted", identity: "sensitive", files: "sensitive", location: "sensitive", content: "public" };
    const english = en as unknown as Dictionary;
    const indonesian = id as unknown as Dictionary;
    for (const words of [EARLIER_WORDS, seedWords(english), seedWords(indonesian)]) {
      for (const [tag, level] of Object.entries(levels)) expect(classifyData(words.dataLine(tag)), words.dataLine(tag)).toBe(level);
      expect(classifyData(words.noData)).toBe("public");
    }
    // No level is known for these, and a description is none.
    for (const words of [seedWords(english), seedWords(indonesian)]) expect(classifyData(words.dataLine("usage"))).toBe("");
  });

  it("takes brackets for a level only when they name a known one", () => {
    for (const item of ["Foto menu (maks 5MB)", "Menu photo (JPG or PNG)"]) expect(classifyData(item)).toBe("");
    for (const [item, level] of [["Foto menu (internal)", "internal"], ["Menu (publik)", "public"], ["Email pelanggan (PII)", "sensitive"]]) expect(classifyData(item)).toBe(level);
  });

  it("an unknown label is shown as written, never as Internal", () => {
    expect(classifyData("Foto menu: semi-terbuka")).toBe("semi-terbuka");
    expect(classifyData("Foto menu")).toBe("");
    expect(classifyData("Republic day banner")).toBe("");
    expect(levelLabel("semi-terbuka", id as unknown as Dictionary)).toBe("semi-terbuka");
  });

  it.each([
    ["Menu: non-publik", "internal"],
    ["Draft menu: non-public", "internal"],
    ["Catatan: tidak publik", "internal"],
    ["Foto menu: tidak sensitif", "tidak sensitif"],
    ["Jam buka: bukan rahasia", "bukan rahasia"],
    ["Menu harian not confidential", "not confidential"],
    ["Data stok: terbatas", "restricted"],
    ["Stock data: restricted", "restricted"],
  ])("negation first / restricted: %s -> %s", (item, level) => {
    expect(classifyData(item)).toBe(level);
  });

  it.each([
    ["Data non-pribadi: rahasia", "confidential"],
    ["Data non-pribadi: publik", "public"],
    ["Data tidak sensitif lagi: internal", "internal"],
  ])("round 2: only the label part decides: %s -> %s", (item, level) => {
    expect(classifyData(item)).toBe(level);
  });

  it("a negated label never shows as Publik or Sensitif", () => {
    expect(levelLabel(classifyData("Menu: non-publik"), id as unknown as Dictionary)).toBe("Internal");
    expect(levelLabel(classifyData("Foto: tidak sensitif"), id as unknown as Dictionary)).toBe("tidak sensitif");
  });

  it("confidential has a localized label", () => {
    expect(levelLabel("confidential", id as unknown as Dictionary)).toBe("Rahasia");
    expect(levelLabel("confidential", en as unknown as Dictionary)).toBe("Confidential");
  });
});
