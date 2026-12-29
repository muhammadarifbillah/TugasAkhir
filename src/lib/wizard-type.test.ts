import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/components/new-project-dialog";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "./i18n";
import { categoryForTemplate } from "./site-categories";
import { featuresFor } from "./site-features";
import { adjustmentText, resolveWizard, type WizardOverrides } from "./wizard-model";
import { typeChange, withType } from "./wizard-type";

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
    expect(after.needs).toMatchObject({ roles: ["guest", "admin"], customRoles: ["Cashier"], integrations: ["payment"], stack: { framework: "Laravel" }, laterFeatures: ["common.map"] });
    expect([after.theme, after.layoutId]).toEqual([shop.theme, "visual"]);
    expect(lost!.dropped.map((a) => [a.path, a.dropped!.map((d) => d.value).join()])).toEqual([
      ["ux.primaryGoal", "buy"], ["ux.flows", "guestCheckout"], ["needs.roles", "customer"], ["needs.laterFeatures", "promoCodes"],
    ]);
    const { wizard: w } = dictId;
    expect(lost!.dropped.map((a) => adjustmentText(a, after, dictId))).toEqual([
      `Tujuan utama pengunjung: Membeli → Membaca (Pilih fitur ${w.features.common.qrisPayment.name})`,
      `Alur: Checkout tanpa akun, Validasi langsung → Validasi langsung (Pilih fitur ${w.features.common.qrisPayment.name})`,
      `Peran pengguna: Tamu, Pelanggan, Admin → Tamu, Admin (${w.locks.role})`,
      `Fase berikutnya: ${w.features.ecommerce.promoCodes.name}, ${w.features.common.map.name} → ${w.features.common.map.name} (${w.locks.laterFeature})`,
    ]);
  });

  it("clears the security step, whose choices were made for another site", () => {
    const { after, lost } = change("clinic", coreOf("clinic"), { ...shop, security: { ...shop.security, level: "basic" } });
    expect(lost!.securityCleared).toBe(true);
    expect(after.missingByStep[6]).toEqual(["level", "auth"]);
    expect(after.security).toEqual(resolveWizard({ ...shop, template: "clinic", features: coreOf("clinic"), security: undefined }, dict).security);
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

  it("is no news when everything fits and the security step was empty, nor for what was out before", () => {
    const plain: WizardOverrides = { template: "company", targets: ["web"], design: { colorMode: "dark" }, needs: { roles: ["guest"] } };
    expect(change("portfolio", coreOf("portfolio"), plain).lost).toBeNull();
    expect(change("portfolio", coreOf("portfolio"), { ...plain, design: { navigation: "bottomNav" } }).lost).toBeNull();
    expect(change("portfolio", coreOf("portfolio"), { ...plain, security: { ops: [] } }).lost).toEqual({ dropped: [], securityCleared: true });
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
