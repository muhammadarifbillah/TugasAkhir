import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { refreshSeedAnalysis, seedAnalysis } from "@/lib/analysis-seed";
import { briefDifferences } from "@/lib/brief-differences";
import type { EditBriefProject } from "@/lib/brief-edit";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { SITE_CATEGORIES } from "@/lib/site-categories";
import { featuresFor } from "@/lib/site-features";
import { templateText } from "@/lib/wizard-detail";
import { resolveWizard, type WizardOverrides } from "@/lib/wizard-model";
import { BriefSheet } from "./brief-sheet";

const dicts: [string, Dictionary][] = [["English", en as unknown as Dictionary], ["Indonesian", id as unknown as Dictionary]];

const chosen: WizardOverrides = {
  template: "e-commerce",
  features: ["cart", "checkout", "promoCodes"],
  targets: ["web", "mobile"],
  theme: { themeId: "smooth", paletteId: "smooth-peach" },
  design: { colorMode: "dark", navigation: "bottomNav" },
  ux: { primaryGoal: "buy", devicePriority: "mobileFirst", contentLanguages: ["en"] },
  needs: { roles: ["customer"], customRoles: ["Cashier"], stack: { mode: "custom", framework: "Laravel", database: "MySQL" }, laterFeatures: ["promoCodes"] },
  security: { level: "strict", auth: ["emailPassword"], data: ["contact", "payment", "location"], controls: { "baseline.httpsHeaders": "waived" } },
  idea: { problem: "Shopping is slow", audience: "Busy parents" },
  name: "Toko Sari",
  description: "Bread every morning.",
};
const payload = resolveWizard(chosen, dicts[0][1]).payload!;
const full: EditBriefProject = { ...payload, features: payload.features! };
const bare: EditBriefProject = {
  template: "e-commerce", features: [], theme: null, targets: [], needs: null, designPrefs: null, uxPrefs: null, security: null, idea: null,
  name: "Old", description: "", scopeRequirements: "", uiPreferences: "", outputLanguage: "en",
};

type SheetProps = Parameters<typeof BriefSheet>[0];
const plain = (html: string) => html.replace(/<[^>]+>/g, "|").replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replace(/\|+/g, "|");

describe.each(dicts)("BriefSheet in %s", (_, dict) => {
  const { studio: s, wizard: w } = dict;
  const b = s.briefSheet;
  const render = (props: Partial<SheetProps> = {}) =>
    renderToStaticMarkup(
      createElement(BriefSheet, {
        dict, brief: full, state: "unused", changes: null, stackChosen: false, busy: false, editing: false, error: null, readOnly: false, onUse: () => {}, onEdit: () => {}, ...props,
      }),
    );
  /** The labels on the buttons, by what a screen reader says. */
  const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(([, attrs, inner]) => /aria-label="([^"]*)"/.exec(attrs)?.[1] ?? plain(inner).replaceAll("|", "").trim());

  it("draws the user's own site and names what it is", () => {
    const html = render();
    expect(html).toContain('data-devices="mobile desktop"');
    expect(html).toContain('data-color-mode="dark"');
    expect(html).toContain('data-navigation="bottomNav"');
    // The miniature carries the site's own name, not that of the theme.
    expect(html).toMatch(/data-site-name(?:(?!<\/span><\/span>).)*Toko Sari/);
    const text = plain(html);
    for (const shown of [
      "Toko Sari", templateText(dict, "e-commerce"), "Bread every morning.", "Shopping is slow", "Busy parents",
      w.targets.items.web.name, w.targets.items.mobile.name,
      w.needs.roles.items.customer.name, "Cashier", "Laravel", "MySQL", w.security.level.items.strict.name,
      fmt(b.securityCount, { n: payload.security.controls.length, m: 1 }),
    ]) expect(text, shown).toContain(shown);
  });

  it("counts and names the controls that were switched off, only when some were", () => {
    const off = ["health.encryptFields", "ugc.csp"] as const;
    const names = off.map((control) => w.security.controls[control].name).join(", ");
    expect(plain(render({ brief: { ...full, security: { ...payload.security, off } } }))).toContain(`|${fmt(b.securityOff, { n: 2, names })}|`);
    expect(payload.security.off).toEqual([]);
    expect(plain(render())).not.toContain(b.securityOff.split("{names}")[0].replace("{n}", "0"));
  });

  it("keeps the first release and the next phase apart", () => {
    const text = plain(render());
    const names = w.features.ecommerce;
    const order = [b.firstRelease, names.cart.name, names.checkout.name, w.needs.later.label, names.promoCodes.name].map((t) => text.indexOf(`|${t}|`));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it("offers one button to use an unused brief, and says what it does", () => {
    const html = render();
    expect(buttons(html)).toEqual([s.editBrief, b.use]);
    expect(plain(html)).toContain(b.useHint);
    expect(plain(html)).toContain(b.stateUnused);
    expect(html).not.toContain("<details open");
  });

  it("lists what is empty, each with the way to fill it", () => {
    const html = render({ brief: bare });
    const open = [w.targets.label, w.summaryFeatures, w.idea.problem.label, w.idea.audience.label, w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity];
    expect(buttons(html)).toEqual([s.editBrief, b.use, ...open.map((name) => `${w.summaryEdit}: ${name}`)]);
    expect(plain(html)).toContain(`${w.summaryTheme}: ${w.notFilled}`);
    expect(buttons(render())).toHaveLength(2);
    const noRoles = { ...full, needs: { ...payload.needs, roles: [], customRoles: [] } };
    expect(buttons(render({ brief: noRoles })).slice(2)).toEqual([`${w.summaryEdit}: ${w.needs.roles.label}`]);
  });

  it("counts a stack left to the AI as empty until Stage 1 has one", () => {
    const brief = { ...full, needs: { ...payload.needs, stack: { mode: "ai" } } };
    const stack = `${w.summaryEdit}: ${w.coverage.stack}`;
    expect(buttons(render({ brief }))).toContain(stack);
    // The same word in the cell as in the list, with the ways to choose one.
    expect(plain(render({ brief }))).toContain(`${b.stackUndecided} ${b.stackWays.unused}`);
    expect(plain(render({ brief, state: "used" }))).toContain(b.stackWays.used);
    expect(plain(render({ brief, state: "changed", changes: [] }))).toContain(b.stackWays.changed);
    expect(plain(render({ brief, readOnly: true }))).not.toContain(b.stackWays.unused);
    const chosenByAi = render({ brief, state: "used", stackChosen: true });
    expect(buttons(chosenByAi)).not.toContain(stack);
    expect(plain(chosenByAi)).toContain(b.stackByAi);
    expect(plain(chosenByAi)).not.toContain(b.stackUndecided);
  });

  it("folds a used brief to one line that opens, without the main button", () => {
    const html = render({ state: "used" });
    expect(buttons(html)).toEqual([s.editBrief]);
    expect(html).toMatch(/<details(?![^>]* open)[^>]*><summary/);
    const summary = plain(/<summary.*?<\/summary>/.exec(html)![0]);
    for (const shown of ["Toko Sari", templateText(dict, "e-commerce"), fmt(b.featureCount, { n: 3 })]) expect(summary).toContain(shown);
    expect(plain(html)).toContain(b.stateUsed);
  });

  describe("when the brief changed", () => {
    const changed: EditBriefProject = {
      ...full,
      features: ["cart", "checkout", "common.whatsapp"],
      targets: ["mobile"],
      needs: { ...payload.needs, roles: ["customer", "admin"], customRoles: [], laterFeatures: ["checkout"], stack: { mode: "custom", framework: "Django", database: "MySQL" } },
      security: { ...payload.security, data: [], controls: payload.security.controls.filter((c) => c !== "baseline.backups"), waived: ["baseline.httpsHeaders", "baseline.backups"] },
      description: "Bread every morning. Cakes too, e.g. for birthdays.",
    };
    const stageOne = (project: EditBriefProject) => refreshSeedAnalysis({ source: "brief", briefItems: [] }, seedAnalysis(project, dict))!.analysis;
    const changes = briefDifferences(stageOne(full), stageOne(changed), "en");

    it("shows every difference per sub-step in words, not only in colour", () => {
      const html = render({ brief: changed, state: "changed", changes });
      const text = plain(html);
      for (const shown of [b.changedTitle, b.changedHint, b.newBrief, b.statePending]) expect(text).toContain(shown);
      const step = (name: keyof typeof s.stageSteps) => {
        const from = html.indexOf(`data-change="${name}"`);
        const to = html.indexOf("data-change=", from + 10);
        return plain(html.slice(from, to < 0 ? undefined : to));
      };
      const scope = step("scope");
      expect(scope).toContain(s.stageSteps.scope);
      const { cart, checkout, promoCodes } = w.features.ecommerce;
      const line = (way: "added" | "removed", label: string, value: string) => `|${b[way]}|${label}: ${value}|`;
      const lines = [
        // Whole texts, not only the sentence that is new.
        line("removed", dict.dashboard.description, "Bread every morning."),
        line("added", dict.dashboard.description, "Bread every morning. Cakes too, e.g. for birthdays."),
        line("removed", w.targets.label, w.targets.items.web.name),
        line("removed", w.summaryFeatures, checkout.name),
        line("removed", w.needs.later.label, promoCodes.name),
        line("removed", w.needs.roles.label, "Cashier"),
        line("added", w.summaryFeatures, w.features.common.whatsapp.name),
        line("added", w.needs.later.label, checkout.name),
        line("added", w.brief.waived, w.security.controls["baseline.backups"].name),
        line("added", w.needs.roles.label, w.needs.roles.items.admin.name),
      ];
      const at = lines.map((text) => scope.indexOf(text));
      expect(at.every((i) => i >= 0), JSON.stringify(at)).toBe(true);
      expect([...at].sort((x, y) => x - y)).toEqual(at);
      expect(scope.split(`|${b.added}|`).length + scope.split(`|${b.removed}|`).length - 2).toBe(lines.length);
      // What both have is no difference.
      for (const same of ["Shopping is slow", cart.name, w.targets.items.mobile.name, w.security.controls["baseline.httpsHeaders"].name]) expect(scope, same).not.toContain(same);
      const framework = w.needs.stack.fields.framework.label;
      expect(step("stack")).toContain(`|${b.added}|${framework}: Django|`);
      expect(step("stack")).toContain(`|${b.removed}|${framework}: Laravel|`);
      expect(step("data")).toContain(`|${b.added}|${b.noPersonalData}|`);
      expect(step("data")).toContain(`|${b.removed}|${w.security.data.items.payment.name}|`);
    });

    it("applies them with one button", () => {
      expect(buttons(render({ brief: changed, state: "changed", changes }))).toEqual([s.editBrief, b.apply]);
    });

    it("folds a long list, and keeps all of it", () => {
      const added = Array.from({ length: 9 }, (_, i) => `Requirement ${i + 1}`);
      const html = render({ state: "changed", changes: [{ step: "security", added, removed: [] }] });
      for (const text of added) expect(plain(html)).toContain(`|${text}|`);
      expect(plain(html)).toContain(fmt(b.more, { n: 3, counts: fmt(b.addedCount, { n: 3 }) }));
    });

    it("lists what goes away first, and says what the fold holds", () => {
      const names = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
      const change = { step: "security" as const, added: names("New ", 3), removed: names("Old ", 7) };
      const html = render({ state: "changed", changes: [change] });
      const [open, folded] = html.split(/<summary[^>]*>(?=[^<]*\d)/).map(plain);
      for (const text of names("Old ", 6)) expect(open).toContain(`|${b.removed}|${text}|`);
      expect(open).not.toContain("New ");
      expect(folded).toContain(fmt(b.more, { n: 4, counts: `${fmt(b.removedCount, { n: 1 })}, ${fmt(b.addedCount, { n: 3 })}` }));
      expect(folded.indexOf("Old 7")).toBeLessThan(folded.indexOf("New 1"));
    });

    it("keeps what was replaced beside its new value, and a long list from reading as a loss only", () => {
      const text = (part: string) => ({ step: "scope" as const, part, added: [`new ${part}`], removed: [`old ${part}`] });
      const features = { step: "scope" as const, part: "features", added: ["a1"], removed: ["r1", "r2", "r3", "r4"] };
      const parts = ["description", "idea.problem", "idea.audience", "idea.value"];
      for (const n of [1, 2, 3, 4]) {
        const html = render({ state: "changed", changes: [features, ...parts.slice(0, n).map(text)] });
        const [open, folded = ""] = html.slice(html.indexOf("data-change")).split(/<summary[^>]*>(?=[^<]*\d+ )/).map(plain);
        for (const part of parts.slice(0, n)) for (const side of [open, folded]) expect(side.includes(`new ${part}|`), `${n} ${part}`).toBe(side.includes(`old ${part}|`));
        expect(open).toContain(`· ${fmt(b.removedCount, { n: 4 + n })}, ${fmt(b.addedCount, { n: 1 + n })}`);
      }
    });

    it("says in one line that texts are written again, also beside other changes", () => {
      const again = (step: "scope" | "security" | "data") => ({ step, rewritten: "id", added: [], removed: [] });
      const text = plain(render({ state: "changed", changes: [again("scope"), { step: "security", added: ["New"], removed: [] }, again("security"), again("data")] }));
      for (const step of ["scope", "security", "data"] as const) expect(text).toContain(`|${fmt(b.rewritten[step], { language: dict.dashboard.languages.id })}|`);
      expect(text).toContain(`|${b.added}|New|`);
      expect(text).not.toContain(b.sameContent);
    });

    it("shows content from before the choices were kept as a whole, and what only an addition says in its own words", () => {
      const summary = { step: "scope" as const, part: "summary", added: ["Toko. Satu. Dua."], removed: ["Toko. Satu."] };
      const data = { step: "data" as const, part: "security.data", added: ["location: GPS track every minute"], removed: ["location"] };
      const text = plain(render({ state: "changed", changes: [summary, data] }));
      expect(text).toContain(`|${b.removed}|${dict.workspace.scopeTitle}: Toko. Satu.|`);
      expect(text).toContain(`|${b.added}|${dict.workspace.scopeTitle}: Toko. Satu. Dua.|`);
      expect(text).toContain("|location: GPS track every minute|");
      expect(text).toContain(`|${w.security.data.items.location.name}|`);
    });

    it("says so when nothing in the sub-steps differs", () => {
      expect(plain(render({ state: "changed", changes: [] }))).toContain(b.sameContent);
    });

    it("never speaks of an approval nobody gave", () => {
      const html = plain(render({ state: "waiting", changes }));
      expect(html).toContain(b.waitingTitle);
      expect(html).toContain(b.waitingHint);
      for (const wrong of [b.changedTitle, b.changedHint]) expect(html).not.toContain(wrong);
      expect(buttons(render({ state: "waiting", changes }))).toContain(b.apply);
    });

    it("leads to the part that cannot be read instead of offering what would fail", () => {
      const html = render({ brief: { ...full, security: { level: "none" } }, state: "waiting", changes: null });
      expect(plain(html)).toContain(b.unreadableHint);
      expect(plain(html)).toContain(`|${b.unreadable}|`);
      expect(buttons(html)).toContain(b.fix);
      expect(buttons(html)).not.toContain(b.apply);
    });
  });

  it("has no actions on a stage that cannot change", () => {
    for (const props of [{ state: "used" }, { state: "unused", brief: bare }, { state: "changed", changes: [] }, { state: "waiting" }] as Partial<SheetProps>[]) {
      expect(buttons(render({ ...props, readOnly: true }))).toEqual([]);
    }
  });

  it("shows progress and the reason of a failure beside the button", () => {
    const busy = render({ busy: true });
    expect(busy).toMatch(new RegExp(`<button(?=[^>]*aria-disabled="true")(?=[^>]*aria-busy="true")[^>]*>(?:(?!</button>).)*${b.use}`));
    // Still reachable, so focus does not fall away while the request runs.
    expect(busy).not.toContain('disabled=""');
    expect(render({ error: "Went wrong" })).toMatch(/role="alert"[^>]*>(?:(?!<\/p>).)*Went wrong/);
  });

  it("draws every site type, a custom site and unreadable columns without failing", () => {
    for (const { id: category, templates: [template] } of [...SITE_CATEGORIES, { id: null, templates: ["custom"] }]) {
      const features = category ? featuresFor(category).map((f) => f.id) : [];
      const text = plain(render({ state: "used", brief: { ...full, template, features, needs: { ...payload.needs, laterFeatures: [] } } }));
      if (category) expect(text, template).toContain(fmt(b.featureCount, { n: features.length }));
      else expect(text).toContain(w.summaryFeaturesNone);
    }
    for (const broken of ["text", 7, [], { level: "none" }]) {
      const brief = { ...bare, template: null, theme: broken, needs: broken, designPrefs: broken, uxPrefs: broken, security: broken, idea: broken };
      expect(plain(render({ brief }))).toContain(b.unreadable);
    }
  });
});
