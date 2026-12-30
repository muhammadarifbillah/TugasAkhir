import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import {
  PRIMARY_GOALS,
  defaultDevicePriority,
  defaultUxPrefs,
  hasTransactionFeature,
  parseUxPrefs,
  relevantGoals,
  uxBrief,
} from "./ux-prefs";

const dict = en as unknown as Dictionary;

describe("ux-prefs", () => {
  it("derives smart defaults", () => {
    expect(defaultUxPrefs("ecommerce", ["checkout"], "en").primaryGoal).toBe("buy");
    expect(defaultUxPrefs("saas", [], "en").primaryGoal).toBe("signup");
    expect(defaultUxPrefs("clinic", [], "en").primaryGoal).toBe("book");
    expect(defaultUxPrefs("nonprofit", [], "en").primaryGoal).toBe("donate");
    expect(defaultUxPrefs("news", [], "en").primaryGoal).toBe("read");
    expect(defaultUxPrefs("company", [], "en").primaryGoal).toBe("contact");
    expect(defaultUxPrefs("jobs", [], "en").primaryGoal).toBe("apply");
    expect(defaultUxPrefs("school", [], "en").primaryGoal).toBe("learn");
    expect(defaultUxPrefs("community", [], "en").primaryGoal).toBe("join");
    expect(defaultUxPrefs("saas", [], "en").devicePriority).toBe("desktopFirst");
    expect(defaultUxPrefs("ecommerce", [], "id").contentLanguages).toEqual(["id"]);
    expect(defaultUxPrefs("clinic", [], "en").tone).toBe("formal");
    expect(defaultUxPrefs("blog", [], "en").tone).toBe("friendly");
    expect(defaultUxPrefs("ecommerce", ["checkout"], "en").flows).toContain("guestCheckout");
    expect(defaultUxPrefs("ecommerce", ["cart"], "en").flows).not.toContain("guestCheckout");
    expect(defaultUxPrefs("blog", [], "en").flows).toContain("inlineValidation");
    expect(defaultUxPrefs("blog", [], "en").help).toEqual(["faq", "contactForm", "emptyStateGuides"]);
    expect(defaultUxPrefs("blog", [], "en").connection).toBe("fast");
  });

  it("follows the chosen platforms for the device priority", () => {
    for (const [targets, priority] of [
      [["web"], "desktopFirst"],
      [["mobile"], "mobileFirst"],
      [["web", "mobile"], "equal"],
    ] as const) {
      expect(defaultDevicePriority(targets)).toBe(priority);
      expect(defaultUxPrefs("ecommerce", [], "en", targets).devicePriority).toBe(priority);
    }
  });

  it("recognises transactions a guest can finish, not the cart alone, account-only payments or content features", () => {
    for (const f of ["checkout", "payments", "booking", "orders", "donations", "campaigns"]) {
      expect(hasTransactionFeature([f]), f).toBe(true);
    }
    expect(hasTransactionFeature(["cart", "billing", "enrollment", "articles", "gallery", "common.darkMode"])).toBe(false);
  });

  it("offers the type's own goal plus the ones its features unlock", () => {
    expect(relevantGoals("portfolio", [])).toEqual(["signup", "contact", "read", "download", "support"]);
    expect(relevantGoals("nonprofit", ["campaigns", "volunteers"])).toEqual(["signup", "contact", "read", "donate", "join", "download", "support"]);
    expect(relevantGoals(null, [])).toEqual(PRIMARY_GOALS);
  });

  it("says of Arabic that its pages run from right to left", () => {
    expect(uxBrief({ ...defaultUxPrefs("blog", [], "en"), contentLanguages: ["en", "ar"] }, en as unknown as Dictionary)).toContain('dir="rtl"');
  });

  it("parses and rejects invalid values", () => {
    expect(parseUxPrefs(null)).toBeNull();
    expect(parseUxPrefs(defaultUxPrefs("blog", [], "en"))?.contentLanguages).toEqual(["en"]);
    expect(() => parseUxPrefs({ ...defaultUxPrefs("blog", [], "en"), primaryGoal: "fly" })).toThrow();
    expect(() => parseUxPrefs({ ...defaultUxPrefs("blog", [], "en"), contentLanguages: [] })).toThrow();
    expect(() => parseUxPrefs({ ...defaultUxPrefs("blog", [], "en"), contentLanguages: ["en", "id", "fr", "de"] })).toThrow();
    expect(() => parseUxPrefs({ ...defaultUxPrefs("blog", [], "en"), contentLanguages: ["fr"] })).toThrow();
  });

  it("builds an English brief with baseline always included", () => {
    const text = uxBrief(defaultUxPrefs("ecommerce", ["checkout"], "en"), dict);
    expect(text).toContain("Primary visitor goal");
    expect(text).toContain("above the fold");
    expect(text).toContain("WCAG AA");
    expect(text).toContain("Guest checkout");
    expect(text).toContain("loading, empty and error states");
    const multi = { ...defaultUxPrefs("blog", [], "en"), contentLanguages: ["en", "id"] };
    expect(uxBrief(multi, dict)).toContain("language switcher");
    expect(uxBrief(null, dict)).toContain("loading, empty and error states");
    expect(uxBrief(null, dict)).not.toContain("Primary visitor goal");
  });
});
