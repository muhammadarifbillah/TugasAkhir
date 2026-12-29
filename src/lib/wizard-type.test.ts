import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/components/new-project-dialog";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "./i18n";
import { categoryForTemplate } from "./site-categories";
import { featuresFor } from "./site-features";
import { unusualText } from "./wizard-detail";
import { adjustmentText, resolveWizard, type WizardOverrides } from "./wizard-model";
import { newlyUnusual, typeChange, withType } from "./wizard-type";

const [dict, dictId] = [en, idDict] as unknown as Dictionary[];
const coreOf = (code: string) => featuresFor(categoryForTemplate(code)!.id).filter((f) => f.core).map((f) => f.id);
const shop: WizardOverrides = {
  template: "e-commerce",
  features: ["cart", "checkout", "orders", "promoCodes", "common.map"],
  targets: ["web", "mobile"],
  theme: { themeId: "minimal", paletteId: "minimal-ink" },
  layoutId: "visual",
  design: { colorMode: "dark", navigation: "bottomNav", imagery: "photo" },
  ux: { primaryGoal: "buy", devicePriority: "equal", tone: "casual", flows: ["guestCheckout", "inlineValidation"] },
  needs: { roles: ["guest", "customer", "admin"], customRoles: ["Cashier"], integrations: ["payment"], stack: { mode: "custom", framework: "Laravel" }, laterFeatures: ["promoCodes", "common.map"] },
  security: { level: "strict", auth: ["emailPassword"], data: ["payment"], regulations: ["pci"], controls: { "baseline.httpsHeaders": "waived" } },
  name: "Sari",
};
const change = (to: string, features: string[] | null, from = shop) => {
  const after = resolveWizard(withType(from, to, features), dict);
  return { after, lost: typeChange(resolveWizard(from, dict), after) };
};

describe("another site type", () => {
  it("keeps what still fits and names the rest with its reason", () => {
    const { after, lost } = change("blog", [...coreOf("blog"), "common.map"]);
    expect(after.design).toMatchObject({ colorMode: "dark", navigation: "bottomNav", imagery: "photo" });
    expect(after.ux).toMatchObject({ devicePriority: "equal", tone: "casual", flows: ["inlineValidation"], primaryGoal: "read" });
    expect(after.needs).toMatchObject({ integrations: ["payment"], stack: { framework: "Laravel" }, laterFeatures: ["common.map"] });
    expect([after.theme, after.layoutId]).toEqual([shop.theme, "visual"]);
    expect(lost!.dropped.map((a) => [a.path, a.dropped!.map((d) => d.value).join()])).toEqual([
      ["ux.primaryGoal", "buy"], ["ux.flows", "guestCheckout"], ["needs.laterFeatures", "promoCodes"],
    ]);
    // It counts choices, not questions.
    expect(lost!.count).toBe(3);
    const both = change("blog", coreOf("blog"));
    expect([both.lost!.dropped.length, both.lost!.count]).toEqual([3, 4]);
    const { wizard: w } = dictId;
    expect(lost!.dropped.map((a) => adjustmentText(a, after, dictId))).toEqual([
      `Tujuan utama pengunjung: Membeli → Membaca (Pilih fitur ${w.features.common.qrisPayment.name})`,
      `Alur: Checkout tanpa akun, Validasi langsung → Validasi langsung (Pilih fitur ${w.features.common.qrisPayment.name})`,
      `Fase berikutnya: ${w.features.ecommerce.promoCodes.name}, ${w.features.common.map.name} → ${w.features.common.map.name} (${w.locks.laterFeature})`,
    ]);
  });

  it("clears the roles, so that those of a small site do not become the ones of a clinic or shop", () => {
    const small: WizardOverrides = { ...shop, template: "portfolio", features: coreOf("portfolio"), needs: { ...shop.needs, roles: ["guest"], customRoles: ["Recruiter"], laterFeatures: undefined } };
    for (const [to, role, control] of [["clinic", "doctor", "access.rbac"], ["e-commerce", "admin", "auth.mfaAdmin"]] as const) {
      const { after, lost } = change(to, coreOf(to), small);
      expect(lost!.rolesCleared, to).toEqual(["guest", "Recruiter"]);
      expect(after.missingByStep[5], to).toEqual(["roles"]);
      expect(after.needs, to).toMatchObject({ customRoles: [], stack: { framework: "Laravel" } });
      expect([after.needs.roles, after.security.controls], to).toEqual([expect.arrayContaining([role]), expect.arrayContaining([control])]);
    }
    expect(change("clinic", coreOf("clinic"), { ...small, needs: undefined }).lost!.rolesCleared).toBeNull();
  });

  it("names what it keeps although no such site usually has it, only when that is new", () => {
    const { after, lost } = change("portfolio", coreOf("portfolio"));
    expect(after.needs.integrations).toEqual(["payment"]);
    expect(lost!.kept).toEqual([{ path: "needs.integrations", values: ["payment"] }]);
    expect(unusualText(dictId, after, lost!.kept)).toBe("Tetap dipakai, walau pilihan Anda yang lain tidak membutuhkannya: Pembayaran");
    expect(unusualText(dict, after, lost!.kept)).toBe("Kept, although your other choices do not call for it: Payments");
    // Ticked only afterwards, or merely suggested before: that is no choice that was kept.
    const before = (integrations?: ["payment"] | []) => resolveWizard({ ...shop, needs: { integrations } }, dict);
    for (const integrations of [undefined, []] as const) expect(newlyUnusual(before(integrations && []), after)).toEqual([]);
    expect(newlyUnusual(before(["payment"]), after)).toEqual(lost!.kept);
    const again = change("docs", coreOf("docs"), withType(shop, "portfolio", coreOf("portfolio")));
    expect(again.lost?.kept ?? []).toEqual([]);
    // Email suits every site, whatever its features.
    expect(change("docs", coreOf("docs"), { ...shop, needs: { integrations: ["email"] } }).lost!.kept).toEqual([]);
  });

  it("knows when the first type is back, with what is still empty", () => {
    const back = resolveWizard(withType(withType(shop, "blog", coreOf("blog")), "e-commerce", shop.features!), dict);
    expect(typeChange(resolveWizard(shop, dict), back)).toEqual({ dropped: [], count: 0, kept: [], rolesCleared: ["guest", "customer", "admin", "Cashier"], securityCleared: true, isBack: true });
  });

  it("clears the security step, whose choices were made for another site", () => {
    const { after, lost } = change("clinic", coreOf("clinic"), { ...shop, security: { ...shop.security, level: "basic" } });
    expect(lost!.securityCleared).toBe(true);
    expect(after.missingByStep[6]).toEqual(["level", "data", "auth"]);
    expect(after.security).toEqual(resolveWizard({ template: "clinic", targets: shop.targets, needs: { integrations: ["payment"] } }, dict).security);
    expect(after.security).toMatchObject({ level: "strict", waived: [] });
  });

  it("suggests for the new type wherever nothing was chosen", () => {
    const { after } = change("rest-api", coreOf("rest-api"), { ...shop, design: { colorMode: "dark" } });
    expect(after.design).toMatchObject({ colorMode: "dark", imagery: "minimal" });
    expect(after.meta["design.imagery"].source).toBe("auto");
  });

  it("says why a platform or layout style went", () => {
    const { after, lost } = change("rest-api", coreOf("rest-api"));
    const texts = lost!.dropped.map((a) => adjustmentText(a, after, dict));
    expect(texts).toContain(`Platform: Web, Mobile → Web (${dict.wizard.locks.siteType})`);
    const saas = change("saas", coreOf("saas"));
    expect(saas.lost!.dropped.map((a) => adjustmentText(a, saas.after, dict))).toContain(
      `${dict.wizard.layoutLabel}: ${dict.wizard.layouts.visual.name} → ${dict.wizard.layouts.auto.name} (${dict.wizard.locks.siteType})`,
    );
  });

  it("is no news when everything fits and no roles or security were chosen, nor for what was out before", () => {
    const plain: WizardOverrides = { template: "company", targets: ["web"], design: { colorMode: "dark" }, needs: { stack: { mode: "ai" } } };
    expect(change("portfolio", coreOf("portfolio"), plain).lost).toBeNull();
    expect(change("portfolio", coreOf("portfolio"), { ...plain, design: { navigation: "bottomNav" } }).lost).toBeNull();
    expect(change("portfolio", coreOf("portfolio"), { ...plain, security: { ops: [] } }).lost).toEqual({ dropped: [], count: 0, kept: [], rolesCleared: null, securityCleared: true, isBack: false });
  });

  it("leaves the choices as they were, and other features of the same type clear nothing", () => {
    const copy = structuredClone(shop);
    change("custom", null);
    expect(shop).toEqual(copy);
    expect(withType(shop, "e-commerce", ["cart"])).toEqual({ ...shop, features: ["cart"] });
  });

  it("names what goes from any type to any other in words, never by an id", () => {
    for (const { code } of TEMPLATES) {
      const { after, lost } = change(code, code === "custom" ? null : coreOf(code));
      for (const d of [dict, dictId]) for (const a of lost?.dropped ?? []) expect(adjustmentText(a, after, d), code).not.toMatch(/undefined|[{}]|promoCodes|common\.|guestCheckout/);
    }
  });
});
