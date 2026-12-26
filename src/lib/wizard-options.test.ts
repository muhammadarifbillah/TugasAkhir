import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { isTarget, normalizeTargets } from "./platform";
import { SITE_CATEGORIES } from "./site-categories";
import { featuresFor } from "./site-features";
import {
  OPTION_GROUPS,
  groupRequired,
  optionCopy,
  optionSelection,
  optionsFor,
  recommendedValue,
  suggestionReason,
  type OptionContext,
  type OptionGroup,
} from "./wizard-options";

const dict = en as unknown as Dictionary;
const ctx = (over: Partial<OptionContext> = {}): OptionContext => ({
  category: "company",
  features: [],
  targets: ["web"],
  theme: null,
  outputLanguage: "en",
  ...over,
});
const values = (group: OptionGroup, over?: Partial<OptionContext>) => optionsFor(group, ctx(over)).map((o) => o.value);
const suggested = (group: OptionGroup, over?: Partial<OptionContext>) =>
  optionsFor(group, ctx(over)).filter((o) => o.recommended).map((o) => o.value);

describe("platform targets", () => {
  it("keeps the catalogue order, drops unknown values and never fills a default", () => {
    expect(normalizeTargets(["mobile", "web", "mobile", "tv"])).toEqual(["web", "mobile"]);
    expect(normalizeTargets([])).toEqual([]);
    expect(normalizeTargets("web")).toEqual([]);
    expect(isTarget("mobile")).toBe(true);
    expect(isTarget("tv")).toBe(false);
  });
});

describe("optionsFor", () => {
  it("offers device priorities that fit the platforms", () => {
    expect(values("devicePriority", { targets: ["web"] })).toEqual(["desktopFirst", "equal"]);
    expect(suggested("devicePriority", { targets: ["web"] })).toEqual(["desktopFirst"]);
    expect(values("devicePriority", { targets: ["mobile"] })).toEqual(["mobileFirst", "equal"]);
    expect(suggested("devicePriority", { targets: ["mobile"] })).toEqual(["mobileFirst"]);
    expect(values("devicePriority", { targets: ["web", "mobile"] })).toEqual(["mobileFirst", "desktopFirst", "equal"]);
    expect(suggested("devicePriority", { targets: ["web", "mobile"] })).toEqual(["equal"]);
  });

  it("disables the bottom bar without Mobile and suggests it where it fits", () => {
    for (const category of ["ecommerce", "marketplace", "community"] as const) {
      expect(optionsFor("navigation", ctx({ category }))).toContainEqual({ value: "bottomNav", recommended: false, disabled: "needsMobile" });
      expect(recommendedValue("navigation", ctx({ category }))).toBe("topbar");
      const mobile = ctx({ category, targets: ["web", "mobile"] });
      expect(optionsFor("navigation", mobile)).toContainEqual({ value: "bottomNav", recommended: true });
      expect(recommendedValue("navigation", mobile)).toBe("bottomNav");
    }
  });

  it("limits visitor goals to the site type and its features", () => {
    expect(values("primaryGoal", { category: "portfolio" })).toContain("contact");
    expect(values("primaryGoal", { category: "portfolio" })).not.toContain("buy");
    expect(values("primaryGoal", { category: "portfolio" })).not.toContain("donate");
    expect(values("primaryGoal", { category: "ecommerce" })).toContain("buy");

    const plain = values("primaryGoal", { category: "restaurant" });
    const ordering = values("primaryGoal", { category: "restaurant", features: ["onlineOrder"] });
    expect(plain).not.toContain("buy");
    expect(ordering).toEqual(expect.arrayContaining([...plain, "buy"]));
    expect(values("primaryGoal", { features: ["donations"] })).toContain("donate");
    expect(values("primaryGoal", { features: ["booking"] })).toContain("book");
    expect(values("primaryGoal", { category: "school", features: ["admissions"] })).toContain("apply");
  });

  it("limits roles, integrations, flows and later features to what the choices call for", () => {
    expect(values("roles")).toEqual(["guest", "admin"]);
    expect(values("roles", { category: "marketplace" })).toContain("seller");
    expect(values("roles", { category: "lms" })).toContain("teacher");
    expect(suggested("roles", { category: "lms" })).toEqual(["member", "staff", "admin"]);

    expect(values("integrations")).toEqual([]);
    expect(values("integrations", { features: ["common.whatsapp", "common.map"] })).toEqual(["whatsapp", "maps"]);

    expect(values("flows", { category: "ecommerce", features: ["cart"] })).not.toContain("guestCheckout");
    expect(values("flows", { category: "ecommerce", features: ["checkout"] })).toContain("guestCheckout");

    const later = { category: "ecommerce" as const, features: ["cart", "checkout", "promoCodes", "common.darkMode", "gone"] };
    expect(values("laterFeatures", later)).toEqual(["promoCodes", "common.darkMode"]);
    expect(suggested("laterFeatures", later)).toEqual([]);
  });

  it("keeps every role, goal and integration open for a custom site, which has no features to trigger them", () => {
    expect(values("roles", { category: null })).toContain("doctor");
    expect(suggested("roles", { category: null })).toEqual(["guest", "admin"]);
    expect(values("primaryGoal", { category: null })).toEqual(expect.arrayContaining(["buy", "donate", "book"]));
    expect(values("integrations", { category: null })).toContain("payment");
    expect(suggested("integrations", { category: null })).toEqual([]);
  });

  it("follows the theme, the language and the security rules", () => {
    expect(recommendedValue("colorMode", ctx({ theme: { themeId: "neon", paletteId: "neon-cyber" } }))).toBe("dark");
    expect(recommendedValue("contentLanguages", ctx({ outputLanguage: "id" }))).toBe("id");
    expect(recommendedValue("securityLevel", ctx({ features: ["contactForm"] }))).toBe("basic");
    expect(suggested("roles")).toEqual(["guest"]);
    expect(suggested("auth", { features: ["contactForm"] })).toEqual(["none"]);
    expect(suggested("auth", { features: ["contactForm"], roles: ["admin"] })).toEqual(["emailPassword", "mfa"]);
    expect(suggested("auth", { category: "clinic", features: ["records"], roles: ["doctor"] })).toEqual(["emailPassword", "mfa"]);
    expect(suggested("data", { category: "ecommerce", features: ["checkout"] })).toEqual(["contact", "payment", "location"]);
  });

  it("only suggests offered, enabled options and fills every single-choice group", () => {
    for (const category of [null, ...SITE_CATEGORIES.map((c) => c.id)]) {
      const core = category ? featuresFor(category).filter((f) => f.core).map((f) => f.id) : [];
      for (const targets of [["web"], ["mobile"], ["web", "mobile"]] as const) {
        const c = ctx({ category, features: core, targets });
        for (const group of OPTION_GROUPS) {
          const options = optionsFor(group, c);
          const label = `${category} ${targets} ${group}`;
          expect(options.some((o) => o.recommended && o.disabled), label).toBe(false);
          const pick = recommendedValue(group, c);
          if (pick !== null) expect(options.find((o) => o.value === pick)?.disabled, label).toBeUndefined();
          if (optionSelection(group) === "radio") expect(options.filter((o) => o.recommended), label).toHaveLength(1);
        }
      }
    }
  });
});

describe("option metadata", () => {
  it("explains where a suggestion comes from", () => {
    expect(suggestionReason("colorMode", ctx({ theme: { themeId: "neon", paletteId: "neon-cyber" } }))).toBe("theme");
    for (const theme of [null, {}, { themeId: "neon", paletteId: "gone" }]) expect(suggestionReason("colorMode", ctx({ theme }))).toBe("safeDefault");
    expect(suggestionReason("devicePriority", ctx())).toBe("targets");
    expect(suggestionReason("navigation", ctx())).toBe("targets");
    for (const g of ["roles", "imagery", "primaryGoal"] as const) expect(suggestionReason(g, ctx())).toBe("siteType");
    for (const g of ["integrations", "flows"] as const) expect(suggestionReason(g, ctx({ features: ["checkout"] }))).toBe("features");
    expect(suggestionReason("contentLanguages", ctx())).toBe("language");
    expect(suggestionReason("securityLevel", ctx({ features: ["contactForm"] }))).toBe("staticSite");
    expect(suggestionReason("auth", ctx({ category: "clinic", features: ["records"] }))).toBe("sensitiveData");
    expect(suggestionReason("securityLevel", ctx({ category: null }))).toBe("safeDefault");
    expect(suggestionReason("density", ctx())).toBe("safeDefault");
  });

  it("credits the site type or features only when they caused the suggestion", () => {
    for (const g of ["roles", "imagery", "primaryGoal", "integrations", "flows"] as const)
      expect(suggestionReason(g, ctx({ category: null })), g).toBe("safeDefault");
    // Inline validation is suggested for every site; a contact form adds email but no guest checkout.
    const contact = ctx({ features: ["common.contactForm"] });
    expect(suggestionReason("flows", contact)).toBe("safeDefault");
    expect(suggestionReason("integrations", contact)).toBe("features");
    expect(suggestionReason("integrations", ctx())).toBe("safeDefault");
  });

  it("marks multi-choice and required groups", () => {
    const checkbox = OPTION_GROUPS.filter((g) => optionSelection(g) === "checkbox");
    expect([...checkbox].sort()).toEqual(
      [
        "targets", "contentLanguages", "roles", "auth", "data", "regulations", "ops", "accessibilityExtras", "flows", "help",
        "integrations", "laterFeatures",
      ].sort(),
    );
    expect(OPTION_GROUPS.filter(groupRequired)).toEqual(["targets", "contentLanguages", "roles", "auth"]);
  });

  it("reads each group's copy from its own dictionary path", () => {
    const w = en.wizard;
    expect(optionCopy(dict, "colorMode", "dark")).toEqual(w.design.colorMode.items.dark);
    expect(optionCopy(dict, "contentSource", "aiSample")).toEqual(w.content.items.aiSample);
    expect(optionCopy(dict, "logo", "later")).toEqual(w.design.brand.logo.items.later);
    expect(optionCopy(dict, "accessibilityLevel", "AA")).toEqual(w.ux.accessibility.level.items.AA);
    expect(optionCopy(dict, "stackMode", "ai")).toEqual(w.needs.stack.modes.ai);
    expect(optionCopy(dict, "auth", "none").name).toBe(w.security.auth.items.none.name);
    expect(optionCopy(dict, "scaleRelease", "2w").name).toBe(w.needs.scale.release.items["2w"].name);
    expect(optionCopy(dict, "laterFeatures", "promoCodes", "ecommerce")).toEqual(w.features.ecommerce.promoCodes);
    expect(optionCopy(dict, "laterFeatures", "common.darkMode", "ecommerce")).toEqual(w.features.common.darkMode);
    expect(optionCopy(dict, "tone", "unknown")).toEqual({ name: "unknown", desc: "" });
  });

  it("does not mistake an inherited object key for an option", () => {
    for (const value of ["constructor", "toString", "__proto__"]) expect(optionCopy(dict, "roles", value)).toEqual({ name: value, desc: "" });
  });
});
