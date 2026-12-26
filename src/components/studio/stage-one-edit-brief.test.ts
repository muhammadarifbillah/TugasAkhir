import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import helpEn from "@/dictionaries/wizard-help.en.json";
import type { DesignPrefs } from "@/lib/design-prefs";
import type { Dictionary, WizardHelp } from "@/lib/i18n";
import type { UxPrefs } from "@/lib/ux-prefs";
import { StageOneEditBrief, type EditBriefProject } from "./stage-one-edit-brief";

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
});
