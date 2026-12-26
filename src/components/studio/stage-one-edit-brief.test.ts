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
import { StageOneEditBrief, editBrief, type EditBriefProject } from "./stage-one-edit-brief";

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
    createElement(StageOneEditBrief, { open: true, onOpenChange: () => {}, lang: "en", dict, help: helpEn as WizardHelp, projectId: "p", brief, onSaved: () => {}, onError: () => {} }),
  );
/** What the tabs show and a save sends after an edit. */
const edit = (brief: EditBriefProject, change: (prev: WizardOverrides) => WizardOverrides = (o) => o) => {
  const saved = overridesFromSaved(brief, [dict]);
  const edited = editBrief(brief, saved, change(saved), dict);
  return { ...edited, body: Object.fromEntries(Object.entries(edited.body).filter(([, value]) => value !== undefined)) as Record<string, unknown> };
};
async function save(brief: EditBriefProject) {
  open(brief);
  sent.buttons.find((b) => [b.text].flat().includes(en.studio.saveEdit))!.onClick!();
  await vi.waitFor(() => expect(sent.bodies).toHaveLength(1));
  return sent.bodies[0];
}

describe("StageOneEditBrief", () => {
  beforeEach(() => {
    sent.bodies.length = 0;
    sent.buttons.length = 0;
  });

  it("sends stored design and UX choices back unchanged when nobody touched them", async () => {
    const body = await save(project());
    expect(body.designPrefs).toEqual(designPrefs);
    expect(body.uxPrefs).toEqual(uxPrefs);
  });

  it("does not add content choices to a project stored without them", async () => {
    const { content, ...older } = designPrefs;
    expect(content).toBeTruthy();
    expect((await save(project({ designPrefs: older }))).designPrefs).toEqual(older);
    // Not by way of another design choice either.
    expect(edit(project({ designPrefs: older }), (o) => withOverride(o, "design.density", "standard")).body.designPrefs).toEqual({ ...older, density: "standard" });
  });

  it("opens and saves a project that never stored any choices, and writes none for it", async () => {
    const bare = project({ designPrefs: null, uxPrefs: null });
    expect(open(bare)).toContain(en.studio.editBriefEmpty.split("'")[0]);
    expect(await save(bare)).toEqual({ name: "Sari", targets: ["web"] });
    // Not by way of the platforms it would be suggested for either.
    expect(edit(bare, (o) => ({ ...o, targets: ["web", "mobile"] })).body).toEqual({ name: "Sari", targets: ["web", "mobile"] });
  });

  it("stores such a section whole once something in it is chosen", () => {
    const { body } = edit(project({ designPrefs: null, uxPrefs: null }), (o) => withOverride(o, "design.colorMode", "dark"));
    expect(body.designPrefs).toMatchObject({ colorMode: "dark", navigation: "topbar", brand: { name: "", tagline: "", logo: "text" } });
    expect(body.uxPrefs).toBeUndefined();
  });

  describe("texts, platforms and features", () => {
    const shop = project({ template: "e-commerce", features: ["cart", "checkout"], description: "Bread", uiPreferences: "Warm", scopeRequirements: "Mine", idea: { problem: "Queues" } });

    it("changes only the one that was edited", () => {
      const before = edit(shop).body;
      expect(before).toMatchObject({ name: "Sari", description: "Bread", uiPreferences: "Warm", targets: ["web"], features: ["cart", "checkout"], idea: { problem: "Queues" } });
      for (const [key, column, value, sent] of [
        ["name", "name", " Sari 2 ", "Sari 2"],
        ["description", "description", "", ""],
        ["uiPreferences", "uiPreferences", "Cold", "Cold"],
        ["requirements", "scopeRequirements", "", ""],
        ["idea.audience", "idea", "Locals", { problem: "Queues", audience: "Locals" }],
      ] as const) {
        expect(edit(shop, (o) => withOverride(o, key, value)).body, key).toEqual({ ...before, [column]: sent });
      }
    });

    it("leaves out what was never stored or what the server would refuse, so it stays as it is", () => {
      expect(edit(project({ template: "e-commerce", features: [], targets: [] })).body).toEqual({ name: "Sari", designPrefs, uxPrefs });
      // 10,000 characters were allowed when the project was made, 4,000 are here.
      expect(edit(project({ scopeRequirements: "x".repeat(6000) })).body).not.toHaveProperty("scopeRequirements");
      const gone = project({ template: "e-commerce", features: ["cart", "gone"], uxPrefs: null });
      expect(edit(gone).body).not.toHaveProperty("features");
      expect(edit(gone).stale.map((a) => a.path)).toEqual(["features"]);
      expect(edit(gone, (o) => ({ ...o, features: ["cart"] })).body.features).toEqual(["cart"]);
      const theme = project({ template: "e-commerce", features: ["cart"], uxPrefs: null, theme: { themeId: "neon", paletteId: "gone" } });
      expect(edit(theme).body).not.toHaveProperty("features");
      expect(edit(theme)).toMatchObject({ stale: [], view: { adjustments: [] } });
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

    it("are shown and sent as they are, with what would fit beside them", () => {
      const { view, stale, body } = edit(old);
      expect([view.design.navigation, view.ux.devicePriority, view.ux.flows]).toEqual(["bottomNav", "mobileFirst", ["guestCheckout", "saveProgress"]]);
      expect(view.adjustments).toEqual([]);
      expect(stale.map(({ path, to }) => [path, to])).toEqual([["design.navigation", "hamburger"], ["ux.devicePriority", "desktopFirst"], ["ux.flows", "saveProgress"]]);
      expect([body.designPrefs, body.uxPrefs]).toEqual([old.designPrefs, old.uxPrefs]);
    });

    it("stay when something else in their section is edited", () => {
      const { body } = edit(old, (o) => withOverride(withOverride(o, "ux.tone", "formal"), "design.density", "standard"));
      expect(body.uxPrefs).toEqual({ ...(old.uxPrefs as UxPrefs), tone: "formal" });
      expect(body.designPrefs).toEqual({ ...(old.designPrefs as DesignPrefs), density: "standard" });
    });

    it("are adjusted, and reported, once the platforms or features they depend on change", () => {
      const both = { ...old, targets: ["web", "mobile"], features: ["catalogSearch", "checkout"] };
      expect(edit(both).stale).toEqual([]);
      const { view, stale, body } = edit(both, (o) => ({ ...o, targets: ["web"], features: ["catalogSearch"] }));
      expect(stale).toEqual([]);
      expect(view.adjustments.map((a) => a.path)).toEqual(["design.navigation", "ux.devicePriority", "ux.flows"]);
      expect(body.designPrefs).toEqual({ ...(old.designPrefs as DesignPrefs), navigation: "hamburger" });
      expect(body.uxPrefs).toEqual({ ...(old.uxPrefs as UxPrefs), devicePriority: "desktopFirst", flows: ["saveProgress"] });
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

    it("sends both back exactly as stored when nobody touched them", async () => {
      const body = await save(stored);
      expect(body.needs).toEqual(needs);
      expect(body.security).toEqual(security);
    });

    it("writes them for a project without them only once they are touched", async () => {
      const body = await save(project());
      expect(body).not.toHaveProperty("needs");
      expect(body).not.toHaveProperty("security");
      const chosen = after((o) => withOverride(o, "security.retention", "3y"), project());
      expect(chosen).not.toHaveProperty("needs");
      expect(chosen.security).toEqual({ ...defaultSecurity({ category: "portfolio", features: [] }), retention: "3y" });
      // An empty section is how "save the suggestions" is asked for.
      expect(after((o) => ({ ...o, needs: {} }), project()).needs).toEqual(defaultNeeds("portfolio", []));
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

    it("leaves one section as stored when only the other is edited", () => {
      expect(after((o) => withOverride(o, "needs.scale.users", "large")).security).toBe(stored.security);
      const own = after((o) => withOverride(o, "security.retention", "3y"));
      expect(own.needs).toBe(stored.needs);
      expect(own.security).toEqual({ ...security, retention: "3y" });
    });

    it("lets a deselected feature leave the later phase, as the server refuses it there", () => {
      const own = after((o) => ({ ...o, features: ["contactForm"] }));
      expect(own.needs).toEqual({ ...needs, laterFeatures: [] });
      expect(after((o) => ({ ...o, features: [...features, "common.darkMode"] })).needs).toBe(stored.needs);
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

    it("drops an accepted risk the server would refuse because the control is no longer required", () => {
      const stale = project({ needs, features, security: { ...security, waived: ["baseline.httpsHeaders", "payment.webhookVerify"] } });
      expect(after((o) => o, stale).security).toMatchObject({ waived: ["baseline.httpsHeaders"] });
    });

    it("shows a stored required control that is off without a decision as it is, and never changes it unasked", async () => {
      const undecided = project({ needs, features, security: { ...security, waived: [] } });
      const html = open(undecided);
      const box = html.match(/<input[^>]*id="security-controls-baseline-httpsHeaders"[^>]*>/)![0];
      expect(box).not.toContain("checked=");
      expect(html).toContain(dict.wizard.security.warnings.requiredOff.split("{")[0]);
      expect((await save(undecided)).security).toEqual(undecided.security);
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
