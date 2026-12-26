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
import { StageOneEditBrief, needsAndSecurity, type EditBriefProject } from "./stage-one-edit-brief";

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
    createElement(StageOneEditBrief, { open: true, onOpenChange: () => {}, dict, help: helpEn as WizardHelp, projectId: "p", brief, onSaved: () => {}, onError: () => {} }),
  );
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
  });

  it("opens and saves a project without any stored choices, on the suggested ones", async () => {
    const body = await save(project({ designPrefs: null, uxPrefs: null }));
    expect(body.designPrefs).toMatchObject({ colorMode: "light", navigation: "topbar", brand: { name: "", tagline: "", logo: "text" } });
    expect(body.uxPrefs).toMatchObject({ primaryGoal: "contact", devicePriority: "desktopFirst", contentLanguages: ["id"] });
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
    /** What a save sends for both sections after an edit. */
    const after = (edit: (prev: WizardOverrides) => WizardOverrides, brief = stored) => {
      const saved = overridesFromSaved(brief);
      return needsAndSecurity(brief, saved, edit(saved), dict);
    };

    it("sends both back exactly as stored when nobody touched them", async () => {
      const body = await save(stored);
      expect(body.needs).toEqual(needs);
      expect(body.security).toEqual(security);
    });

    it("opens and saves a project without them, on the suggested ones", async () => {
      const body = await save(project());
      expect(body.needs).toEqual(defaultNeeds("portfolio", []));
      expect(body.security).toEqual(defaultSecurity({ category: "portfolio", features: [] }));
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

    it("lets the controls follow a role that is added", () => {
      const own = after((o) => withOverride(o, "needs.roles", ["guest", "seller", "admin"]));
      expect(own.security).toMatchObject({ waived: ["baseline.httpsHeaders"], aiNotes: ["Rotate keys"] });
      expect((own.security as typeof security).controls).toContain("access.rbac");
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
