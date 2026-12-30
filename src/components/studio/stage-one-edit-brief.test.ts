import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import type { DesignPrefs } from "@/lib/design-prefs";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import { defaultNeeds, type ProjectNeeds } from "@/lib/project-needs";
import { defaultSecurity } from "@/lib/security-controls";
import type { UxPrefs } from "@/lib/ux-prefs";
import { overridesFromSaved, withOverride, type WizardOverrides } from "@/lib/wizard-model";
import { editBrief, type EditBriefProject } from "@/lib/brief-edit";
import { StageOneEditBrief } from "./stage-one-edit-brief";

const sent = vi.hoisted(() => ({ bodies: [] as Record<string, unknown>[], buttons: [] as { text: ReactNode; onClick?: () => void }[] }));

vi.mock("@/lib/csrf-client", () => ({
  csrfFetch: async (_url: string, init: { body: string }) => {
    sent.bodies.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({}) };
  },
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => {
    sent.buttons.push({ text: children, onClick });
    return createElement("button", null, children);
  },
}));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? createElement("div", null, children) : null),
    DialogContent: pass,
    DialogHeader: pass,
    DialogFooter: pass,
    DialogTitle: pass,
    DialogDescription: pass,
  };
});

const dict = en as unknown as Dictionary;
const designPrefs: DesignPrefs = {
  colorMode: "dark",
  navigation: "sidebar",
  imagery: "iconic",
  iconStyle: "filled",
  density: "compact",
  textScale: "large",
  motionLevel: "none",
  brand: { name: "Sari", tagline: "Fresh bread", logo: "later" },
  content: { source: "mine", initialItems: 12, references: ["https://a.example/x"] },
};
const uxPrefs: UxPrefs = {
  primaryGoal: "donate",
  devicePriority: "mobileFirst",
  accessibility: { level: "AAA", extras: ["highContrast"] },
  contentLanguages: ["id", "en"],
  tone: "casual",
  // Neither the goal nor the flow is offered for a portfolio any more.
  flows: ["guestCheckout", "saveProgress"],
  help: [],
  connection: "slow",
};
const project = (over: Partial<EditBriefProject> = {}): EditBriefProject => ({
  template: "portfolio",
  features: [],
  theme: null,
  targets: ["web"],
  needs: null,
  designPrefs,
  uxPrefs,
  security: null,
  idea: null,
  name: "Sari",
  description: "",
  scopeRequirements: "",
  uiPreferences: "",
  outputLanguage: "id",
  ...over,
});
const open = (brief: EditBriefProject) =>
  renderToStaticMarkup(
    createElement(StageOneEditBrief, { open: true, onOpenChange: () => {}, lang: "en", dict, help: helpEn as WizardHelp, projectId: "p", brief, onSaved: () => {} }),
  );
/** What the tabs show and a save sends after an edit. */
const edit = (brief: EditBriefProject, change: (prev: WizardOverrides) => WizardOverrides = (o) => o, accepted: Parameters<typeof editBrief>[4] = []) => {
  const saved = overridesFromSaved(brief, [dict]);
  const edited = editBrief(brief, saved, change(saved), dict, accepted);
  return { ...edited, body: Object.fromEntries(Object.entries(edited.body).filter(([, value]) => value !== undefined)) as Record<string, unknown> };
};

describe("StageOneEditBrief", () => {
  beforeEach(() => {
    sent.bodies.length = 0;
    sent.buttons.length = 0;
  });

  it("sends nothing at all when nothing was changed", async () => {
    open(project());
    sent.buttons.find((b) => [b.text].flat().includes(en.studio.saveEdit))!.onClick!();
    await new Promise((done) => setTimeout(done));
    expect(sent.bodies).toEqual([]);
    expect(edit(project()).body).toEqual({});
  });

  it("does not count a choice that was taken back as a change", () => {
    const back = (o: WizardOverrides) => withOverride(withOverride(o, "ux.contentLanguages", ["en"]), "ux.contentLanguages", ["en", "id"]);
    expect(edit(project(), back).body).toEqual({});
  });

  it("does not add content choices to a project stored without them", () => {
    const { content, ...older } = designPrefs;
    expect(content).toBeTruthy();
    expect(edit(project({ designPrefs: older }), (o) => withOverride(o, "design.density", "standard")).body.designPrefs).toEqual({ ...older, density: "standard" });
  });

  it("opens a project that never stored any choices, and writes none for it", () => {
    const bare = project({ designPrefs: null, uxPrefs: null });
    expect(open(bare)).toContain(en.studio.editBriefEmpty.split("'")[0]);
    // Not by way of the platforms it would be suggested for either.
    expect(edit(bare, (o) => ({ ...o, targets: ["web", "mobile"] })).body).toEqual({ targets: ["web", "mobile"] });
  });

  it("goes back to nothing stored when the only choice in such a section is undone", () => {
    const bare = project({ designPrefs: null, uxPrefs: null });
    for (const undone of [
      (o: WizardOverrides) => withOverride(withOverride(o, "design.brand.name", "S"), "design.brand.name", undefined),
      (o: WizardOverrides) => withOverride(o, "design.colorMode", "light"),
    ]) expect(edit(bare, undone).body).toEqual({});
    // Unless the suggestions were asked for.
    expect(edit(bare, (o) => o, ["design"]).body.designPrefs).toMatchObject({ colorMode: "light", navigation: "topbar" });
  });

  it("says when stored data cannot be read, instead of calling it not saved", () => {
    const broken = project({ designPrefs: { colorMode: "pink" }, uxPrefs: null, security: "x" });
    expect(edit(broken).body).toEqual({});
    expect(edit(broken).unreadable).toEqual(["design", "security"]);
    const html = open(broken);
    expect(html.split(en.studio.editBriefUnreadable.split("'")[0])).toHaveLength(3);
    expect(html.split(en.studio.editBriefEmpty.split("'")[0])).toHaveLength(3);
    expect(edit(broken, (o) => withOverride(o, "design.colorMode", "dark")).body.designPrefs).toMatchObject({ colorMode: "dark" });
  });

  it("shows what can be read of a stored idea, says the rest cannot be, and leaves it alone", () => {
    const partial = project({ idea: { problem: "Queues", budget: 5 } });
    const html = open(partial);
    expect(html).toMatch(/id="editBriefIdea-problem"[^>]*>Queues</);
    expect(html).toContain(en.studio.editBriefIdeaPartial);
    expect(edit(partial, (o) => ({ ...o, name: "New" })).body).toEqual({ name: "New" });
    expect(edit(partial, (o) => withOverride(o, "idea.audience", "Locals")).body.idea).toEqual({ problem: "Queues", audience: "Locals" });
    expect(open(project({ idea: "An app" }))).toContain(en.studio.editBriefIdeaUnreadable);
    expect(open(project({ idea: { problem: "Queues" } }))).not.toContain(en.studio.editBriefIdeaPartial);
  });

  it("stores such a section whole once something in it is chosen", () => {
    const { body } = edit(project({ designPrefs: null, uxPrefs: null }), (o) => withOverride(o, "design.colorMode", "dark"));
    expect(body.designPrefs).toMatchObject({ colorMode: "dark", navigation: "topbar", brand: { name: "", tagline: "", logo: "text" } });
    expect(body.uxPrefs).toBeUndefined();
  });

  describe("texts, platforms and features", () => {
    const shop = project({ template: "e-commerce", features: ["cart", "checkout"], description: "Bread", uiPreferences: "Warm", scopeRequirements: "Mine", idea: { problem: "Queues" } });

    it("changes only the one that was edited", () => {
      for (const [key, column, value, sent] of [
        ["name", "name", " Sari 2 ", "Sari 2"],
        ["description", "description", "", ""],
        ["uiPreferences", "uiPreferences", "Cold", "Cold"],
        ["requirements", "scopeRequirements", "", ""],
        ["idea.audience", "idea", "Locals", { problem: "Queues", audience: "Locals" }],
      ] as const) {
        expect(edit(shop, (o) => withOverride(o, key, value)).body, key).toEqual({ [column]: sent });
      }
    });

    it("stores the first platform once it is chosen, even the one that was assumed", () => {
      const none = project({ targets: [], uxPrefs: null });
      expect(edit(none).body).toEqual({});
      expect(edit(none, (o) => ({ ...o, targets: ["web"] })).body).toEqual({ targets: ["web"] });
    });

    it("takes a platform that was ticked and unticked again for none, when none is stored", () => {
      // Both only fit Mobile, so an empty list must not look like another platform than before.
      const none = project({ targets: [], designPrefs: { ...designPrefs, navigation: "bottomNav" }, uxPrefs: { ...uxPrefs, devicePriority: "mobileFirst", flows: [] } });
      const untouched = edit(none);
      const back = edit(none, (o) => ({ ...o, targets: [] }));
      expect(back).toMatchObject({ body: {}, emptied: [], view: { adjustments: [] } });
      expect(back.view).toEqual(untouched.view);
      expect(edit(none, (o) => ({ ...o, targets: [], name: "New" })).body).toEqual({ name: "New" });
      // A stored platform that is unticked is still missing.
      expect(edit(project(), (o) => ({ ...o, targets: [] })).emptied).toEqual(["targets"]);
    });

    it("keeps features the site type no longer has until the list is changed", () => {
      const gone = project({ template: "e-commerce", features: ["cart", "gone"], uxPrefs: null });
      expect(edit(gone).body).not.toHaveProperty("features");
      expect(edit(gone).stale.map((a) => a.path)).toEqual(["features"]);
      expect(edit(gone, (o) => ({ ...o, features: ["cart"] })).body.features).toEqual(["cart"]);
      // A theme that is gone cannot be edited here, so it is not reported either.
      const theme = project({ template: "e-commerce", features: ["cart"], uxPrefs: null, theme: { themeId: "neon", paletteId: "gone" } });
      expect(edit(theme)).toMatchObject({ body: {}, stale: [], view: { adjustments: [] } });
    });

    it("keeps an automatic requirements draft up to date on screen and leaves writing it to the server", () => {
      const written = project({ template: "e-commerce", features: ["cart"], uxPrefs: null });
      const auto = { ...written, scopeRequirements: edit(written, (o) => ({ ...o, requirements: undefined })).view.requirements };
      expect(auto.scopeRequirements).toContain("Platform: Web\n");
      // Nothing that is only suggested is in it: it is about what is stored.
      expect(auto.scopeRequirements).not.toContain(dict.wizard.ux.primaryGoal.label);
      const mobile = edit(auto, (o) => ({ ...o, targets: ["web", "mobile"] }));
      expect(mobile.view.requirements).toContain("Platform: Web, Mobile\n");
      expect(mobile.body).not.toHaveProperty("scopeRequirements");
      expect(edit(auto, (o) => ({ ...o, requirements: "Mine" })).body.scopeRequirements).toBe("Mine");
      // Going back to automatic is a change of the user's own text.
      expect(edit({ ...auto, scopeRequirements: "Mine" }, (o) => ({ ...o, requirements: undefined })).body.scopeRequirements).toBe(auto.scopeRequirements);
    });
  });

  describe("stored choices that no longer fit", () => {
    // Older rules allowed all of these on a web-only site without a transaction.
    const old = project({
      template: "e-commerce",
      features: ["catalogSearch"],
      designPrefs: { ...designPrefs, navigation: "bottomNav" },
      uxPrefs: { ...uxPrefs, primaryGoal: "buy", flows: ["guestCheckout", "saveProgress"] },
    });

    it("are shown as they are and left alone, with what would fit beside them", () => {
      const { view, stale, body } = edit(old);
      expect([view.design.navigation, view.ux.devicePriority, view.ux.flows]).toEqual(["bottomNav", "mobileFirst", ["guestCheckout", "saveProgress"]]);
      expect(view.adjustments).toEqual([]);
      expect(stale.map(({ path, to }) => [path, to])).toEqual([["design.navigation", "hamburger"], ["ux.devicePriority", "desktopFirst"], ["ux.flows", ""]]);
      expect(body).toEqual({});
    });

    it("stay for every kind of lock while something else is edited, also its own step, features and roles", () => {
      const needs: ProjectNeeds = { ...defaultNeeds("portfolio", []), roles: ["guest", "doctor"], integrations: ["storage"], laterFeatures: ["common.map"] };
      const security = { ...defaultSecurity({ category: "portfolio", features: ["projects"] }), auth: ["none" as const], data: ["health" as const], regulations: ["pci" as const, "minors" as const] };
      const phone = { targets: ["mobile"], designPrefs: { ...designPrefs, navigation: "sidebar" }, uxPrefs: { ...uxPrefs, devicePriority: "desktopFirst" } };
      const cases: Record<string, Partial<EditBriefProject>> = {
        "needsMobile, feature, account, form": { designPrefs: { ...designPrefs, navigation: "bottomNav" }, uxPrefs: { ...uxPrefs, devicePriority: "equal", flows: ["guestCheckout", "saveProgress", "inlineValidation"], help: ["onboardingTour"] } },
        needsWeb: phone,
        "siteType, role, loginRole and what is only advised against": { needs, security },
        "siteType of an API": { template: "rest-api", features: ["rateLimits"], targets: ["web", "mobile"], designPrefs: { ...designPrefs, imagery: "photo", motionLevel: "expressive" }, uxPrefs: { ...uxPrefs, help: ["onboardingTour"] }, needs: null },
        noLoginRole: { needs: defaultNeeds("portfolio", []), security: { ...security, auth: ["emailPassword"], data: [], regulations: [] } },
        "loginRole of a feature": { template: "blog", features: ["posts"], needs: { ...defaultNeeds("blog", []), roles: ["guest"] }, security: { ...defaultSecurity({ category: "blog", features: ["posts"], roles: ["guest"] }), auth: ["none"] } },
      };
      for (const [codes, change] of Object.entries(cases)) {
        const brief = project({ features: ["projects"], ...change });
        const untouched = edit(brief);
        expect([untouched.body, untouched.view.adjustments, untouched.emptied], codes).toEqual([{}, [], []]);
        const named = edit(brief, (o) => ({ ...o, name: "New", description: "Mine" }));
        expect([named.body, named.view.adjustments], codes).toEqual([{ name: "New", description: "Mine" }, []]);
        // One more shared feature locks nothing, so nothing goes with it.
        const more = edit(brief, (o) => ({ ...o, features: [...brief.features, "common.darkMode"] }));
        expect([Object.keys(more.body).filter((key) => key !== "needs"), more.view.adjustments.filter((a) => a.path !== "needs.laterFeatures")], codes).toEqual([["features"], []]);
        const tone = edit(brief, (o) => withOverride(withOverride(o, "ux.tone", "formal"), "design.density", "standard"));
        expect(tone.body, codes).toEqual({ uxPrefs: { ...(brief.uxPrefs as UxPrefs), tone: "formal" }, designPrefs: { ...(brief.designPrefs as DesignPrefs), density: "standard" } });
        if (brief.needs) expect(edit(brief, (o) => withOverride(o, "needs.scale.users", "large")).body.needs, codes).toMatchObject({ roles: (brief.needs as ProjectNeeds).roles, integrations: (brief.needs as ProjectNeeds).integrations });
        if (brief.security) {
          const { controls, waived, ...choices } = brief.security as typeof security;
          expect([controls.length > 0, waived]).toEqual([true, []]);
          expect(edit(brief, (o) => withOverride(o, "security.retention", "3y")).body.security, codes).toMatchObject({ ...choices, retention: "3y" });
        }
        expect(open(brief), codes).not.toContain(en.wizard.adjustments.title);
      }
    });

    it("can be ticked again once unticked, although they are locked", () => {
      const html = open(old);
      expect(html.match(/<input[^>]*id="design-navigation-bottomNav"[^>]*>/)?.[0]).not.toContain("disabled=");
      const fresh = open({ ...old, designPrefs: { ...designPrefs, navigation: "topbar" } });
      expect(fresh).not.toContain('id="design-navigation-bottomNav"');
      expect(fresh).toContain('data-locked-option="bottomNav"');
    });

    it("stay when something else in their section is edited", () => {
      const { body } = edit(old, (o) => withOverride(withOverride(o, "ux.tone", "formal"), "design.density", "standard"));
      expect(body.uxPrefs).toEqual({ ...(old.uxPrefs as UxPrefs), tone: "formal" });
      expect(body.designPrefs).toEqual({ ...(old.designPrefs as DesignPrefs), density: "standard" });
    });

    it("are adjusted, and reported, once the platforms or features they depend on change", () => {
      const both = { ...old, targets: ["web", "mobile"], features: ["catalogSearch", "checkout", "orders"] };
      expect(edit(both).stale).toEqual([]);
      const { view, stale, body } = edit(both, (o) => ({ ...o, targets: ["web"], features: ["catalogSearch"] }));
      expect(stale).toEqual([]);
      expect(view.adjustments.map((a) => a.path)).toEqual(["design.navigation", "ux.devicePriority", "ux.flows"]);
      expect(body.designPrefs).toEqual({ ...(old.designPrefs as DesignPrefs), navigation: "hamburger" });
      expect(body.uxPrefs).toEqual({ ...(old.uxPrefs as UxPrefs), devicePriority: "desktopFirst", flows: [] });
    });
  });

  it("shows the stored choices as chosen, even a goal the site type no longer calls for", () => {
    const html = open(project());
    const input = (id: string) => html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0];
    for (const id of ["design-colorMode-dark", "design-navigation-sidebar", "ux-primaryGoal-donate", "ux-contentLanguages-id"]) expect(input(id), id).toContain('checked=""');
    expect(html).toContain('id="edit-brief-design"');
    expect(html).toContain('id="edit-brief-ux"');
  });

  describe("needs and security", () => {
    // A role and an integration the site type does not call for, and hosting, which is no longer asked.
    const needs: ProjectNeeds = {
      roles: ["guest", "seller"],
      customRoles: ["Cashier"],
      integrations: ["whatsapp"],
      stack: { mode: "custom", framework: "Laravel", hosting: "Vercel" },
      laterFeatures: ["common.map"],
      scale: { users: "medium", release: "later" },
    };
    const features = ["common.map", "contactForm"];
    const choices = { category: "portfolio" as const, features, roles: needs.roles, integrations: needs.integrations };
    const base = defaultSecurity(choices);
    const security = { ...base, controls: base.controls.filter((id) => id !== "baseline.httpsHeaders"), waived: ["baseline.httpsHeaders"], aiNotes: ["Rotate keys"] };
    const stored = project({ needs, security, features });
    const after = (change: (prev: WizardOverrides) => WizardOverrides, brief = stored) => edit(brief, change).body;

    it("leaves both out when nobody touched them", () => {
      expect(after((o) => o)).toEqual({});
      expect(after((o) => ({ ...o, targets: ["web", "mobile"] }))).toEqual({ targets: ["web", "mobile"] });
    });

    it("writes them for a project without them only once they are touched", () => {
      const chosen = after((o) => withOverride(o, "security.retention", "3y"), project());
      expect(chosen).not.toHaveProperty("needs");
      expect(chosen.security).toEqual({ ...defaultSecurity({ category: "portfolio", features: [] }), off: [], retention: "3y" });
      expect(edit(project(), (o) => o, ["needs"]).body).toEqual({ needs: defaultNeeds("portfolio", []) });
    });

    it("keeps a role outside the ones the site type calls for", () => {
      expect(after((o) => withOverride(o, "needs.roles", ["guest", "seller", "admin"])).needs).toEqual({ ...needs, roles: ["guest", "seller", "admin"] });
    });

    it("keeps stored hosting through any edit while the stack stays the user's own", () => {
      const scale = after((o) => withOverride(o, "needs.scale.users", "large"));
      expect(scale.needs).toEqual({ ...needs, scale: { users: "large", release: "later" } });
      const preset = after((o) => withOverride(o, "needs.stack", { mode: "custom", language: "PHP", framework: "Laravel", database: "MySQL" }));
      expect(preset.needs).toMatchObject({ stack: { mode: "custom", database: "MySQL", hosting: "Vercel" } });
      expect(after((o) => withOverride(o, "needs.stack.mode", "ai")).needs).toMatchObject({ stack: { mode: "ai" } });
      expect(JSON.stringify(after((o) => withOverride(o, "needs.stack.mode", "ai")))).not.toContain("hosting");
      const without = project({ needs: { ...needs, stack: { mode: "custom", framework: "Laravel" } }, features });
      expect(JSON.stringify(after((o) => withOverride(o, "needs.scale.users", "large"), without))).not.toContain("hosting");
    });

    it("leaves one section out when only the other is edited", () => {
      expect(after((o) => withOverride(o, "needs.scale.users", "large"))).toEqual({ needs: { ...needs, scale: { users: "large", release: "later" } } });
      expect(after((o) => withOverride(o, "security.retention", "3y"))).toEqual({ security: { ...security, retention: "3y" } });
    });

    it("lets a deselected feature leave the later phase, as the server refuses it there", () => {
      const own = after((o) => ({ ...o, features: ["contactForm"] }));
      expect(own.needs).toEqual({ ...needs, laterFeatures: [] });
      expect(after((o) => ({ ...o, features: [...features, "common.darkMode"] }))).not.toHaveProperty("needs");
    });

    it("sends needs along with other features when a stored later feature was never chosen", () => {
      const odd = project({ needs: { ...needs, laterFeatures: ["common.map", "resume"] }, features, security });
      expect(edit(odd).body).toEqual({});
      expect(edit(odd).view.needs.laterFeatures).toEqual(["common.map", "resume"]);
      expect(after((o) => ({ ...o, features: [...features, "common.darkMode"] }), odd).needs).toEqual(needs);
      expect(after((o) => withOverride(o, "needs.scale.users", "small"), odd).needs).toEqual({ ...needs, scale: { users: "small", release: "later" } });
    });

    it("asks for a login again once a role is added that needs one, and says why", () => {
      const guests = project({ template: "company", features: ["contactForm"], uxPrefs: null, needs: defaultNeeds("company", []), security: defaultSecurity({ category: "company", features: ["contactForm"] }) });
      const { view, emptied, keep } = edit(guests, (o) => withOverride(o, "needs.roles", ["guest", "admin"]));
      expect([view.security.auth, emptied, keep.auth]).toEqual([[], ["security.auth"], []]);
      expect(view.adjustments.map((a) => [a.path, a.reason])).toEqual([["security.auth", "loginRole"]]);
      // Stored so by an older version, it stays, with a login to take instead; a login is never advised away.
      const older = { ...guests, needs: { ...defaultNeeds("company", []), roles: ["guest", "admin"] } };
      expect(edit(older).stale.map(({ path, to }) => [path, to])).toEqual([["security.auth", "emailPassword,mfa"]]);
      // Asked only when the roles are changed, whatever else is.
      for (const change of [
        (o: WizardOverrides) => withOverride(o, "needs.scale.users", "large"),
        (o: WizardOverrides) => withOverride(o, "security.retention", "3y"),
        (o: WizardOverrides) => ({ ...o, features: ["contactForm", "common.signIn"], targets: ["web" as const, "mobile" as const] }),
      ]) expect(edit(older, change)).toMatchObject({ emptied: [], view: { adjustments: [], security: { auth: ["none"] } } });
      expect(edit(older, (o) => withOverride(o, "needs.customRoles", ["Cashier"])).emptied).toEqual(["security.auth"]);
      expect(edit(older, (o) => withOverride(o, "needs.roles", ["guest"])).emptied).toEqual([]);
      expect(edit({ ...guests, security: { ...(guests.security as object), auth: ["emailPassword"] } }).stale).toEqual([]);
    });

    it("drops a goal with the feature that called for it, and says so, but no integration the project has", () => {
      const shop = project({
        template: "company",
        features: ["contactForm", "common.map", "common.qrisPayment"],
        needs: { ...needs, integrations: ["whatsapp", "maps", "payment"], laterFeatures: [] },
        uxPrefs: { ...uxPrefs, devicePriority: "desktopFirst", flows: [], primaryGoal: "buy" },
      });
      const { body, view, keep } = edit(shop, (o) => ({ ...o, features: ["contactForm", "common.map"] }));
      expect(body).not.toHaveProperty("needs");
      expect(view.needs.integrations).toEqual(["whatsapp", "maps", "payment"]);
      // It is told that no feature uses it any more; nothing is told of a project that is only opened.
      expect(view.unusual).toEqual([{ path: "needs.integrations", values: ["payment"] }]);
      const opened = { ...shop, features: ["contactForm"] };
      expect(edit({ ...opened, needs: { ...needs, integrations: [] } }, (o) => withOverride(o, "needs.integrations", ["payment"])).view.unusual).toEqual([]);
      for (const change of [(o: WizardOverrides) => o, (o: WizardOverrides) => ({ ...o, name: "New", features: ["contactForm", "common.darkMode"] })]) expect(edit(opened, change).view.unusual).toEqual([]);
      expect(body.uxPrefs).toMatchObject({ primaryGoal: "contact" });
      expect(view.adjustments.map((a) => [a.path, a.reason])).toEqual([["ux.primaryGoal", "feature"]]);
      expect(keep.primaryGoal).toEqual([]);
      const own = edit({ ...shop, features: ["contactForm"] }, (o) => ({ ...o, features: ["contactForm", "common.darkMode"] }));
      expect(own.body).not.toHaveProperty("needs");
      expect(own.body).not.toHaveProperty("uxPrefs");
    });

    it("lets the controls follow a role that is added, and names them", () => {
      const { body, followed } = edit(stored, (o) => withOverride(o, "needs.roles", ["guest", "seller", "admin"]));
      expect(body.security).toMatchObject({ waived: ["baseline.httpsHeaders"], aiNotes: ["Rotate keys"] });
      expect((body.security as typeof security).controls).toContain("access.rbac");
      expect(followed.on).toContain("access.rbac");
      expect(followed.off).toEqual([]);
      // On the Security tab the user sees them follow.
      expect(edit(stored, (o) => withOverride(o, "security.auth", ["emailPassword"])).followed).toEqual({ on: [], off: [] });
    });

    it("keeps an active control that today's rules no longer list until its reasons change, and says so", () => {
      const listed = project({ needs, features, uxPrefs: null, security: { ...security, controls: [...security.controls, "payment.webhookVerify"] } });
      const { body, stale, view } = edit(listed, (o) => withOverride(o, "security.retention", "3y"));
      expect((body.security as typeof security).controls).toContain("payment.webhookVerify");
      expect(stale.map((a) => a.path)).toEqual(["security.controls.payment.webhookVerify"]);
      expect(view.adjustments).toEqual([]);
      const pruned = edit(listed, (o) => withOverride(o, "needs.roles", ["guest"]));
      expect((pruned.body.security as typeof security).controls).not.toContain("payment.webhookVerify");
      expect(pruned.view.adjustments.map((a) => a.path)).toContain("security.controls.payment.webhookVerify");
    });

    it("keeps a stored mix of no login and a login method until the login is edited, and says so", () => {
      const mixed = project({ needs, features, uxPrefs: null, security: { ...security, auth: ["none", "emailPassword"] } });
      const { body, stale, view } = edit(mixed, (o) => withOverride(o, "security.retention", "3y"));
      expect((body.security as typeof security).auth).toEqual(["none", "emailPassword"]);
      expect(view.security.auth).toEqual(["none", "emailPassword"]);
      expect(stale.map(({ path, to }) => [path, to])).toEqual([["security.auth", "emailPassword"]]);
    });

    it("turns a recommended control that was off on when a change makes it required", () => {
      const off = "baseline.backups";
      const level = { ...security, level: "standard" as const };
      const relaxed = project({ needs, features, security: { ...level, controls: security.controls.filter((id) => id !== off) } });
      expect(edit(relaxed).view.security.controls).not.toContain(off);
      const strict = edit(relaxed, (o) => withOverride(o, "security.level", "strict"));
      expect(strict.view.security.controls).toContain(off);
      expect(strict.view.warnings.map((w) => w.code)).not.toContain("requiredOff");
    });

    it("keeps an accepted risk on a control that is no longer required, until security is saved, which the server refuses with it", () => {
      const risky = project({ needs, features, uxPrefs: null, security: { ...security, waived: ["baseline.httpsHeaders", "payment.webhookVerify"] } });
      const kept = edit(risky, (o) => ({ ...o, name: "New" }));
      expect(kept.body).toEqual({ name: "New" });
      expect(kept.view.security.waived).toEqual(["baseline.httpsHeaders", "payment.webhookVerify"]);
      expect(kept.view.adjustments).toEqual([]);
      expect(kept.stale.map((a) => a.path)).toEqual(["security.controls.payment.webhookVerify"]);
      expect(open(risky)).toContain(en.studio.editBriefStaleRisk.split("{name}")[1]);

      const saved = edit(risky, (o) => withOverride(o, "security.retention", "3y"));
      expect(saved.body.security).toEqual({ ...security, retention: "3y" });
      expect(saved.view.adjustments.map((a) => a.path)).toEqual(["security.controls.payment.webhookVerify"]);
      expect(saved.stale).toEqual([]);
    });

    it("holds a save back only for what the user emptied", () => {
      const empty = project({ needs: { stack: { mode: "ai" } }, features, security: { ...security, auth: [] } });
      expect(edit(empty, (o) => ({ ...o, name: "New" }))).toMatchObject({ body: { name: "New" }, emptied: [] });
      expect(open(empty)).toContain(`${en.wizard.choice.missingTitle}: ${en.wizard.security.auth.label}`);
      expect(edit(stored, (o) => ({ ...withOverride(withOverride(o, "needs.roles", []), "needs.customRoles", []), name: " ", targets: [] })).emptied).toEqual(["name", "targets", "needs.roles"]);
    });

    it("shows a stored required control that is off without a decision as it is, and never changes it unasked", () => {
      const undecided = project({ needs, features, security: { ...security, waived: [] } });
      const html = open(undecided);
      const box = html.match(/<input[^>]*id="security-controls-baseline-httpsHeaders"[^>]*>/)![0];
      expect(box).not.toContain("checked=");
      expect(html).toContain(dict.wizard.security.warnings.requiredOff.split("{")[0]);
      expect(after((o) => o, undecided)).toEqual({});
      const own = after((o) => withOverride(o, "security.retention", "3y"), undecided);
      expect(own.security).toEqual({ ...(undecided.security as typeof security), retention: "3y" });
    });

    it("does not call a stack empty that holds stored hosting", () => {
      const empty = (stack: ProjectNeeds["stack"]) => open(project({ needs: { ...needs, stack }, features })).includes(dict.wizard.warnings.emptyStack);
      expect(empty({ mode: "custom", hosting: "Vercel" })).toBe(false);
      expect(empty({ mode: "custom", hosting: "" })).toBe(true);
      expect(empty({ mode: "custom" })).toBe(true);
    });

    it("shows the stored choices as chosen, hosting nowhere", () => {
      const html = open(stored);
      const input = (id: string) => html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0];
      for (const id of ["needs-roles-seller", "needs-integrations-whatsapp", "needs-stack-mode-custom", "needs-laterFeatures-common.map", "security-level-standard"])
        expect(input(id), id).toContain('checked=""');
      expect(html).not.toMatch(/hosting|Vercel/i);
      expect(html).not.toContain("Rotate keys");
    });
  });
});
