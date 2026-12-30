import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { Dictionary } from "./i18n";
import { hasAccounts, lockFor, type LockCode, type OptionLock } from "./option-fit";
import type { Target } from "./platform";
import { SITE_CATEGORIES } from "./site-categories";
import { featuresFor } from "./site-features";
import { stackPresetsFor } from "./stack-presets";
import { lockText } from "./wizard-detail";
import { REQUIRED_CHOICES } from "./wizard-model";
import { OPTION_GROUPS, OPTION_PATHS, optionSelection, optionsFor, recommendedValue, type OptionContext, type OptionGroup } from "./wizard-options";

const dicts = [en, idDict] as unknown as Dictionary[];
const ctx = (over: Partial<OptionContext> = {}): OptionContext => ({ category: "portfolio", features: ["about"], targets: ["web"], theme: null, outputLanguage: "en", ...over });
const PLATFORMS = { path: "targets", step: 1 } as const;
const TYPE = { code: "siteType", path: "template", step: 1 } as const;
const FEATURE = { path: "features", step: 1 } as const;
const ROLES = { path: "needs.roles", step: 5 } as const;

type Case = [group: OptionGroup, value: string, locked: Partial<OptionContext>, lock: Partial<OptionLock>, open: Partial<OptionContext>];
const HARD: Case[] = [
  ["targets", "mobile", { category: "api" }, TYPE, { category: "blog" }],
  ["navigation", "bottomNav", {}, { code: "needsMobile", ...PLATFORMS }, { targets: ["web", "mobile"] }],
  ["navigation", "sidebar", { targets: ["mobile"] }, { code: "needsWeb", ...PLATFORMS }, { targets: ["web", "mobile"] }],
  ["navigation", "topbar", { targets: ["mobile"] }, { code: "needsWeb", ...PLATFORMS }, {}],
  ["imagery", "photo", { category: "api" }, TYPE, {}],
  ["imagery", "illustration", { category: "api" }, TYPE, {}],
  ["motionLevel", "expressive", { category: "api" }, TYPE, {}],
  ["primaryGoal", "apply", { category: "school", features: ["teachers"] }, { code: "feature", ...FEATURE, features: ["admissions"] }, { category: "school", features: ["admissions"] }],
  ["primaryGoal", "donate", {}, TYPE, { category: "nonprofit" }],
  ["devicePriority", "mobileFirst", {}, { code: "needsMobile", ...PLATFORMS }, { targets: ["mobile"] }],
  ["devicePriority", "desktopFirst", { targets: ["mobile"] }, { code: "needsWeb", ...PLATFORMS }, {}],
  ["devicePriority", "equal", {}, { code: "needsMobile", ...PLATFORMS }, { targets: ["web", "mobile"] }],
  ["devicePriority", "equal", { targets: ["mobile"] }, { code: "needsWeb", ...PLATFORMS }, { targets: ["web", "mobile"] }],
  ["flows", "guestCheckout", { category: "ecommerce", features: ["cart"] }, { code: "feature", ...FEATURE, features: ["checkout", "orders"] }, { category: "ecommerce", features: ["checkout"] }],
  ["flows", "saveProgress", {}, { code: "account", ...FEATURE, features: ["common.signIn"] }, { features: ["common.signIn"] }],
  ["flows", "multiStepForms", { features: ["projects"] }, { code: "form", ...FEATURE }, {}],
  ["flows", "inlineValidation", { features: ["projects"] }, { code: "form", ...FEATURE }, { features: ["resume"] }],
  ["help", "onboardingTour", {}, { code: "account", ...FEATURE, features: ["common.signIn"] }, { features: ["common.signIn"] }],
  ["help", "onboardingTour", { category: "api", features: ["apiKeys"] }, TYPE, { category: "saas", features: ["tenants"] }],
  ["roles", "doctor", {}, { code: "role", path: "needs.customRoles", step: 5 }, { category: "clinic" }],
  ["auth", "none", { roles: ["guest", "admin"] }, { code: "loginRole", ...ROLES }, { roles: ["guest"] }],
  ["auth", "none", { roles: ["guest"], features: ["about", "common.signIn"] }, { code: "loginRole", ...FEATURE, features: ["common.signIn"] }, {}],
  ["auth", "emailPassword", { roles: ["guest"] }, { code: "noLoginRole", ...ROLES }, { roles: ["guest", "admin"] }],
  ["auth", "social", { roles: ["guest"] }, { code: "noLoginRole", ...ROLES }, { roles: ["guest"], features: ["common.signIn"] }],
];
const SOFT: Case[] = [
  ["auth", "none", { roles: ["guest"], customRoles: ["Recruiter"] }, { code: "loginRole", path: "needs.customRoles", step: 5 }, { roles: ["guest"], customRoles: [] }],
  ["integrations", "whatsapp", { category: "api" }, { code: "feature", ...FEATURE, features: ["common.whatsapp"] }, {}],
  ["integrations", "maps", {}, { code: "feature", ...FEATURE, features: ["common.map"] }, { features: ["common.map"] }],
  ["integrations", "storage", { category: "docs" }, { code: "feature", ...FEATURE, features: [] }, { category: "company" }],
  ["data", "payment", {}, { code: "feature", ...FEATURE, features: ["common.qrisPayment"] }, { integrations: ["payment"] }],
  ["data", "health", {}, { code: "feature", ...FEATURE, features: [] }, { category: "clinic", features: ["records"] }],
  ["data", "identity", {}, { code: "feature", ...FEATURE, features: [] }, { category: "marketplace" }],
  ["regulations", "pci", {}, { code: "data", path: "security.data", step: 6 }, { data: ["payment"] }],
  ["regulations", "health", {}, { code: "data", path: "security.data", step: 6 }, { data: ["health"] }],
  ["regulations", "pdp", { features: ["projects"], data: ["content"] }, { code: "data", path: "security.data", step: 6 }, { features: ["projects"], data: ["location"] }],
  ["regulations", "minors", {}, TYPE, { category: "lms" }],
];

describe("lockFor", () => {
  it.each(HARD)("%s %s is locked for %j", (group, value, locked, lock, open) => {
    expect(lockFor(group, value, ctx(locked))).toMatchObject(lock);
    expect(lockFor(group, value, ctx(locked))).not.toHaveProperty("soft");
    expect(lockFor(group, value, ctx(open))).toBeNull();
  });

  it.each(SOFT)("%s %s is only advised against for %j", (group, value, locked, lock, open) => {
    expect(lockFor(group, value, ctx(locked))).toMatchObject({ ...lock, soft: true });
    expect(lockFor(group, value, ctx(open))).toBeNull();
  });

  it("knows only the platforms and the login of a custom site", () => {
    const custom = ctx({ category: null, features: [], roles: ["guest"] });
    for (const group of OPTION_GROUPS) {
      const locked = optionsFor(group, custom).filter((o) => o.lock).map((o) => o.value);
      expect(locked, group).toEqual({ navigation: ["bottomNav"], devicePriority: ["mobileFirst", "equal"], auth: ["emailPassword", "magicLink", "social", "passkey", "otp", "sso", "mfa"] }[group as string] ?? []);
    }
    expect(lockFor("auth", "none", { ...custom, roles: ["guest", "doctor"] })).toMatchObject({ code: "loginRole" });
  });

  it("leaves both ways to log in open while no role is chosen", () => {
    for (const value of ["none", "emailPassword"]) expect(lockFor("auth", value, ctx({ roles: [] }))).toBeNull();
  });

  it("leaves both open for guests alone where a feature handles payments, health or identity data", () => {
    for (const site of [
      { category: "ecommerce", features: ["checkout"] }, { category: "nonprofit", features: ["donations"] }, { category: "clinic", features: ["appointments"] },
      { category: "school", features: ["admissions"] }, { category: "hotel", features: ["booking"] }, { category: null, features: [], integrations: ["payment"] },
      // Ticked by hand, whatever the features say.
      { data: ["health"] }, { category: null, features: [], data: ["identity"] }, { category: "company", features: [], data: ["contact", "payment"] },
    ] as Partial<OptionContext>[]) {
      const at = ctx({ ...site, roles: ["guest"] });
      for (const value of ["none", "emailPassword", "mfa"]) expect(lockFor("auth", value, at), `${site.category} ${value}`).toBeNull();
      expect(optionsFor("auth", at).filter((o) => o.recommended).map((o) => o.value), `${site.category}`).toContain("emailPassword");
      expect(lockFor("auth", "none", { ...at, roles: ["guest", "admin"] })).toMatchObject({ code: "loginRole" });
    }
    expect(lockFor("auth", "emailPassword", ctx({ roles: ["guest"], data: ["contact", "files"] }))).toMatchObject({ code: "noLoginRole" });
  });

  it("knows a feature of another site type, which can never wait here", () => {
    for (const category of ["blog", null] as const) expect(lockFor("laterFeatures", "promoCodes", ctx({ category }))).toMatchObject(TYPE);
    expect(lockFor("laterFeatures", "gone", ctx())).toBeNull();
  });

  it("keeps a rule that the features call for, also when its data was unticked", () => {
    const shop = ctx({ category: "ecommerce", features: ["checkout"], data: [] });
    for (const value of ["pci", "pdp"]) expect(lockFor("regulations", value, shop)).toBeNull();
  });

  it("reads accounts from what the features handle", () => {
    expect(hasAccounts("blog", ["posts"])).toBe(true);
    expect(hasAccounts("blog", ["tags"])).toBe(false);
    expect(hasAccounts(null, ["posts"])).toBe(false);
  });

  it("takes usual data and integrations of a site type for granted, without suggesting them", () => {
    const usual = {
      identity: ["clinic", "marketplace", "hotel", "school", "jobs"],
      files: ["clinic", "saas", "community", "ecommerce", "marketplace", "lms", "school", "jobs", "news", "blog", "company", "portfolio", "event", "hotel"],
    };
    for (const { id: category } of SITE_CATEGORIES) {
      const bare = ctx({ category, features: [] });
      const free = (group: OptionGroup, value: string) => {
        const option = optionsFor(group, bare).find((o) => o.value === value)!;
        expect(option.recommended, `${category} ${value}`).toBe(false);
        return !option.lock;
      };
      expect(free("data", "identity"), category).toBe(usual.identity.includes(category));
      expect([free("data", "files"), free("integrations", "storage")], category).toEqual(Array(2).fill(usual.files.includes(category)));
      for (const value of ["analytics", "email", "whatsapp"]) expect(free("integrations", value), category).toBe(category !== "api");
    }
  });

  it("names the features of the type itself first, and for forms the contact form", () => {
    const own = lockFor("auth", "none", ctx({ category: "blog", features: ["common.signIn", "posts"], roles: ["guest"] }));
    expect(own!.features).toEqual(["posts", "common.signIn"]);
    expect(lockFor("flows", "multiStepForms", ctx({ category: "docs", features: [] }))!.features![0]).toBe("common.contactForm");
    expect(lockFor("flows", "multiStepForms", ctx({ category: "company", features: [] }))!.features![0]).toBe("contactForm");
    expect(lockFor("flows", "saveProgress", ctx({ category: "ecommerce", features: [] }))!.features).toEqual(["orders", "customerAccount", "common.signIn"]);
  });

  it("takes a fundraising campaign for a transaction with a form", () => {
    const campaign = ctx({ category: "nonprofit", features: ["campaigns"] });
    for (const value of ["guestCheckout", "multiStepForms", "inlineValidation"]) expect(lockFor("flows", value, campaign), value).toBeNull();
  });

  it("locks the ready-made stacks by the same rules", () => {
    const locks = (...args: Parameters<typeof stackPresetsFor>) => Object.fromEntries(stackPresetsFor(...args).flatMap(({ id, lock }) => (lock ? [[id, lock.code]] : [])));
    const phone = { "flutter-postgres": "needsMobile", "mobile-expo": "needsMobile" };
    expect(locks("company", ["web"])).toEqual({ "nestjs-postgres": "siteType", "fastapi-postgres": "siteType", ...phone });
    expect(locks("marketplace", ["web"])).toEqual({ "static-web": "siteType", "fastapi-postgres": "siteType", ...phone });
    const servers = { "static-web": "needsWeb", "nestjs-postgres": "needsWeb", "fastapi-postgres": "needsWeb" };
    expect(locks(null, ["mobile"])).toEqual(servers);
    expect(locks(null, ["web", "mobile"])).toEqual({ ...servers, ...phone });
  });
});

describe("for every site type, platform and set of features", () => {
  const SITES = [null, ...SITE_CATEGORIES.map((c) => c.id)].flatMap((category) =>
    ([["web"], ["mobile"], ["web", "mobile"]] as Target[][]).flatMap((targets) =>
      [true, false].map((core): [string, OptionContext] => [
        `${category} ${targets} ${core ? "core" : "all"}`,
        ctx({ category, targets, features: category ? featuresFor(category).filter((f) => f.core || !core).map((f) => f.id) : [] }),
      ]),
    ),
  );

  it("leaves an open option in every group that needs an answer, and suggests no locked one", () => {
    expect(SITES).toHaveLength(19 * 3 * 2);
    const required = REQUIRED_CHOICES.map(({ path }) => path);
    for (const [site, context] of SITES) {
      for (const group of OPTION_GROUPS) {
        const options = optionsFor(group, context);
        if (required.includes(OPTION_PATHS[group])) expect(options.some((o) => !o.lock || o.lock.soft), `${site} ${group}`).toBe(true);
        expect(options.filter((o) => o.recommended && o.lock), `${site} ${group}`).toEqual([]);
        if (optionSelection(group) === "radio") expect(options.filter((o) => o.recommended), `${site} ${group}`).toHaveLength(1);
      }
      expect(recommendedValue("auth", context), site).not.toBeNull();
    }
  });

  it("holds as well for sites that only guests use, and for a role of the user's own", () => {
    for (const [site, context] of SITES) {
      for (const people of [{ roles: ["guest"] }, { roles: [], customRoles: ["Cashier"] }, { roles: ["guest", "customer"] }]) {
        const options = optionsFor("auth", { ...context, ...people });
        expect(options.some((o) => o.recommended && !o.lock), `${site} ${JSON.stringify(people)}`).toBe(true);
        const level = optionsFor("securityLevel", { ...context, ...people }).find((o) => o.recommended)!.value;
        if (!options.find((o) => o.value === "none")!.recommended) expect(level, `${site} ${JSON.stringify(people)}`).not.toBe("basic");
      }
    }
  });

  it("gives every lock a text in both languages, without an id or an open placeholder in it", () => {
    const seen = new Set<string>();
    for (const [site, context] of SITES) {
      for (const roles of [["guest"], ["guest", "admin"]]) {
        for (const { lock } of OPTION_GROUPS.flatMap((group) => optionsFor(group, { ...context, roles }))) {
          if (!lock) continue;
          seen.add(`${lock.code}${lock.soft ? " soft" : ""}`);
          for (const dict of dicts) {
            const text = lockText(dict, lock, context.category);
            expect(text, site).toBeTruthy();
            expect(text, site).not.toMatch(/[{}]|undefined|common\.|\b[a-z]+[A-Z]/);
          }
        }
      }
    }
    expect([...seen].sort()).toEqual(["account", "data soft", "feature", "feature soft", "form", "loginRole", "needsMobile", "needsWeb", "noLoginRole", "role", "siteType", "siteType soft"]);
  });
});

describe("lockText", () => {
  const text = (lock: Partial<OptionLock> & { code: LockCode }, category: OptionContext["category"] = "ecommerce") => dicts.map((dict) => lockText(dict, { step: 1, path: "features", ...lock }, category));

  it("names the features that open the option, three at most", () => {
    const features = ["checkout", "orders", "customerAccount", "productAdmin"];
    expect(text({ code: "feature", features: features.slice(0, 1) })[1]).toBe(`Pilih fitur ${idDict.wizard.features.ecommerce.checkout.name}`);
    const names = (dict: typeof en) => features.map((id) => dict.wizard.features.ecommerce[id as "checkout"].name);
    const [[a, b, c, d], [x, y, z]] = [names(en), names(idDict as typeof en)];
    expect(text({ code: "feature", features: features.slice(0, 2) })).toEqual([`Choose the feature ${a} or ${b}`, `Pilih fitur ${x} atau ${y}`]);
    expect(text({ code: "feature", features })).toEqual([`Choose the feature ${a}, ${b} or ${c}`, `Pilih fitur ${x}, ${y}, atau ${z}`]);
    expect(text({ code: "feature", features })[0]).not.toContain(d);
  });

  it("tells a role that needs a login from a feature that does, and advice from a lock", () => {
    expect(text({ code: "loginRole" })[0]).toBe(en.wizard.locks.loginRole);
    expect(text({ code: "loginRole", features: ["posts"] }, "blog")[0]).toBe(`Features that need a login: ${en.wizard.features.blog.posts.name}`);
    expect(text({ code: "siteType", soft: true })[0]).toBe(en.wizard.locks.soft.siteType);
    expect(text({ code: "feature", soft: true, features: [] })).toEqual(["None of your chosen features uses this", "Belum ada fitur pilihan Anda yang memakainya"]);
    expect(text({ code: "feature", soft: true, features: ["checkout"] })[1]).toBe(`Belum ada fitur pilihan Anda yang memakainya. Biasanya dipakai dengan fitur ${idDict.wizard.features.ecommerce.checkout.name}`);
    expect(text({ code: "loginRole", soft: true })[1]).toBe("Peran yang Anda tulis mungkin perlu login");
    expect(text({ code: "siteType" })[0]).toBe(en.wizard.locks.siteType);
  });
});
