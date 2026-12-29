/** What a stored project says is read as stored; what is chosen now is protected by the features and integrations as well. */
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { composeSystemPrompt } from "./ai/system-prompt";
import { acceptProposal } from "./analysis-proposal";
import { seedAnalysis } from "./analysis-seed";
import { editBrief, type EditBriefProject } from "./brief-edit";
import { briefFindings } from "./brief-findings";
import type { Dictionary } from "./i18n";
import { defaultNeeds } from "./project-needs";
import { defaultSecurity, parseSecurity, protectedProfile, securityProfile, type ProjectSecurity, type SecurityLevel } from "./security-controls";
import { SITE_CATEGORIES, categoryForTemplate } from "./site-categories";
import { featuresFor } from "./site-features";
import { stageOneExtras } from "./stage-one-check";
import { overridesFromSaved, resolveWizard, withOverride, type WizardOverrides } from "./wizard-model";

const dict = en as unknown as Dictionary;
const LEVELS: SecurityLevel[] = ["basic", "standard", "strict"];
const bare = { theme: null, targets: ["web"], designPrefs: null, uxPrefs: null, idea: null, name: "Site", description: "", scopeRequirements: "Mine", uiPreferences: "", outputLanguage: "en" };
const automatic = (profile: ReturnType<typeof securityProfile>) => profile.controls.filter((c) => c.status !== "optional").map((c) => c.id);
const at = ({ template, features, level }: { template: string; features: readonly string[]; level: string }) => `${template} ${features.length} ${level}`;

const siteOf = (category: (typeof SITE_CATEGORIES)[number], core: boolean, level: SecurityLevel) => ({
  category: category.id,
  template: category.templates[0],
  level,
  features: featuresFor(category.id).filter((f) => f.core || !core).map((f) => f.id),
});
/** Every type with its core features and with all, the levels in turn: all of them together take too long for every run. */
const SITES = SITE_CATEGORIES.flatMap((category, i) => [siteOf(category, true, LEVELS[i % 3]), siteOf(category, false, LEVELS[(i + 1) % 3])]);
type Site = (typeof SITES)[number];
const choicesOf = ({ category, features }: Site) => ({ category, features, ...defaultNeeds(category, features) });
/** A project as it was stored while only the ticked data counted. */
function stored(site: Site, data: ProjectSecurity["data"]): EditBriefProject & { security: ProjectSecurity } {
  const suggested = defaultSecurity(choicesOf(site));
  const base = { ...suggested, level: site.level, data };
  return { ...bare, template: site.template, features: site.features, needs: defaultNeeds(site.category, site.features), security: { ...base, controls: automatic(securityProfile({ ...choicesOf(site), security: base })) } };
}
const suggestedData = (site: Site) => defaultSecurity(choicesOf(site)).data;
/** None ticked, and only a part of what the features handle. */
const OLD = SITES.flatMap((site) => [
  { site, project: stored(site, []) },
  { site, project: stored(site, suggestedData(site).slice(0, 1)) },
]);
const edit = (project: EditBriefProject, change: (o: WizardOverrides) => WizardOverrides = (o) => o) => {
  const saved = overridesFromSaved(project, [dict]);
  const edited = editBrief(project, saved, change(saved), dict);
  return { ...edited, body: Object.fromEntries(Object.entries(edited.body).filter(([, value]) => value !== undefined)) as { security?: ProjectSecurity } & Record<string, unknown> };
};
const missingFrom = (all: readonly string[], controls: readonly string[]) => all.filter((id) => !controls.includes(id));

describe("a stored project", () => {
  it("has the controls of the data it says it has, and nothing is recorded as switched off", () => {
    expect(OLD).toHaveLength(2 * 36);
    for (const { site, project } of OLD) {
      const profile = securityProfile({ ...choicesOf(site), security: project.security });
      const ids = profile.controls.flatMap(({ reasons }) => reasons.filter(({ kind }) => kind === "data").map(({ id }) => id));
      expect(missingFrom(ids, project.security.data), at(site)).toEqual([]);
      expect(overridesFromSaved(project).security!.controls, at(site)).toEqual({});
      expect(briefFindings(project, dict).map(({ id }) => id), at(site)).not.toEqual(expect.arrayContaining(["requiredOff"]));
      expect(briefFindings(project, dict).map(({ id }) => id), at(site)).not.toEqual(expect.arrayContaining(["noDataMismatch"]));
    }
  });

  it("is not changed by an edit of something else", () => {
    for (const { site, project } of OLD) {
      expect(edit(project).body, at(site)).toEqual({});
      expect(edit(project, (o) => ({ ...o, name: "New" })).body, at(site)).toEqual({ name: "New" });
      const { body, stale, view } = edit(project, (o) => withOverride(o, "security.retention", "3y"));
      expect(body, at(site)).toEqual({ security: { ...project.security, retention: "3y" } });
      expect([stale.filter((a) => a.path.startsWith("security.controls")), view.adjustments], at(site)).toEqual([[], []]);
    }
  });

  it("gets every control of its data once the data are ticked, by hand or as a suggestion of the AI", () => {
    for (const { site, project } of OLD) {
      const data = suggestedData(site);
      if (data.length === project.security.data.length) continue;
      const wanted = automatic(securityProfile({ ...choicesOf(site), security: { ...project.security, data } }));
      const byHand = edit(project, (o) => withOverride(o, "security.data", data)).body.security!;
      expect(missingFrom(wanted, byHand.controls), at(site)).toEqual([]);
      const items = data.filter((tag) => !project.security.data.includes(tag)).map((value) => ({ id: value, step: "data" as const, target: "dataTags" as const, value }));
      const { fields } = acceptProposal(project, { id: "p", createdAt: "", items }, items.map(({ id }) => id), dict);
      expect(missingFrom(wanted, (fields.security as ProjectSecurity).controls), at(site)).toEqual([]);
    }
  });

  it("gets the controls that go with its features when these or the level are edited", () => {
    const site = siteOf(SITE_CATEGORIES.find((c) => c.id === "marketplace")!, true, "basic");
    const project = stored(site, []);
    const strict = edit(project, (o) => withOverride(withOverride(o, "security.level", "strict"), "security.controls", undefined)).body.security!;
    expect(missingFrom(protectedProfile({ ...choicesOf(site), security: strict }).controls.map((c) => c.id), strict.controls)).toEqual([]);
    const fewer = edit(project, (o) => ({ ...o, features: site.features.slice(1) }));
    expect(fewer.followed.on.length).toBeGreaterThan(0);
    // Taken back, it is as stored again.
    expect(edit(project, (o) => withOverride(withOverride(o, "security.data", ["files"]), "security.data", [])).body).toEqual({});
  });
});

describe("a data answer", () => {
  it("never takes away a control that a feature or integration calls for, in the wizard or in Edit brief", () => {
    let cases = 0;
    for (const site of SITES) {
      const data = suggestedData(site);
      const { auth, regulations, ops, retention } = defaultSecurity(choicesOf(site));
      const own: WizardOverrides = { template: site.template, features: site.features, targets: ["web"], security: { level: site.level, auth, regulations, ops, retention, data } };
      const all = resolveWizard(own, dict).security;
      const project = stored(site, data);
      for (const less of [[], ...data.map((tag) => [tag])]) {
        cases++;
        const r = resolveWizard(withOverride(own, "security.data", less), dict);
        expect(missingFrom(all.controls, r.security.controls), `${at(site)} ${less}`).toEqual([]);
        expect(r.security.data).toEqual(less);
        const open = data.filter((tag) => tag !== "content" && !less.includes(tag)).map((tag) => dict.wizard.security.data.items[tag].name).join(", ");
        expect(r.warnings.find((w) => w.code === "noDataMismatch")?.detail ?? "", `${at(site)} ${less}`).toBe(open);
        if (less.length === data.length) continue;
        const edited = edit(project, (o) => withOverride(o, "security.data", less));
        expect(missingFrom(project.security.controls, edited.body.security!.controls), `${at(site)} ${less}`).toEqual([]);
        expect(edited.view.warnings.find((w) => w.code === "noDataMismatch")?.detail ?? "").toBe(open);
      }
    }
    expect(cases).toBe(156 + 36);
  });

  it("is protected by a payment gateway as well, on a site without features", () => {
    const { security } = resolveWizard({ template: "custom", needs: { integrations: ["payment"] }, security: { level: "basic", data: [] } }, dict);
    expect(security.controls).toEqual(expect.arrayContaining(["payment.serverPricing", "payment.noCardStorage"]));
  });
});

describe("a control the user switched off", () => {
  const save = (project: EditBriefProject, change: (o: WizardOverrides) => WizardOverrides) => {
    const { body } = edit(project, change);
    const features = (body.features as string[] | undefined) ?? project.features;
    const needs = (body.needs ?? project.needs) as ReturnType<typeof defaultNeeds>;
    const security = body.security ? parseSecurity(body.security, { template: project.template, features, roles: needs.roles, integrations: needs.integrations }) : project.security;
    return { ...project, features, needs, security: security as ProjectSecurity };
  };
  const make = (site: Site, security: WizardOverrides["security"]) => {
    const { needs, security: resolved } = resolveWizard({ template: site.template, features: site.features, targets: ["web"], security: { level: "standard", ...security } }, dict);
    return { ...bare, template: site.template, features: site.features, needs, security: parseSecurity(resolved, { ...choicesOf(site), roles: needs.roles, integrations: needs.integrations })! } satisfies EditBriefProject;
  };
  const STANDARD = SITE_CATEGORIES.map((category) => siteOf(category, true, "standard"));
  const setLevel = (level: SecurityLevel) => (o: WizardOverrides) => withOverride(o, "security.level", level);

  it("is remembered in every new project, listed and off, and does not come back by itself", () => {
    let cases = 0;
    for (const [i, site] of STANDARD.entries()) {
      const all = suggestedData(site);
      for (const data of [i % 2 ? all : []] as ProjectSecurity["data"][]) {
        const { profile } = resolveWizard({ template: site.template, features: site.features, targets: ["web"], security: { level: "standard", data } }, dict);
        for (const { id } of profile.controls.filter((c) => c.status === "recommended")) {
          const label = `${at(site)} ${data.length} ${id}`;
          cases++;
          const project = make(site, { data, controls: { [id]: false } });
          expect([project.security.off, project.security.controls.includes(id)], label).toEqual([[id], false]);
          expect(stageOneExtras(project, {}, dict).leftOff.map((c) => c.id), label).toContain(id);
          const opened = edit(project);
          expect([opened.body, opened.stale, opened.view.adjustments], label).toEqual([{}, [], []]);
          expect(opened.view.profile.controls.map((c) => c.id), label).toContain(id);
          const changes: ((o: WizardOverrides) => WizardOverrides)[] = [
            (o) => withOverride(o, "security.retention", "3y"),
            (o) => withOverride(o, "security.data", data.length > 0 ? [] : all),
            (o) => ({ ...o, features: [...site.features.slice(1), "common.darkMode"] }),
            (o) => withOverride(o, "needs.integrations", ["analytics"]),
          ];
          // Each kind of edit for a part of them: all together take minutes.
          if (cases % 5 === 0) expect(save(project, changes[(cases / 5) % changes.length]).security.controls, label).not.toContain(id);
        }
      }
    }
    expect(cases).toBeGreaterThan(100);
  });

  it("stays off over a lower level or a feature that leaves and comes back, until the user switches it on", () => {
    const site = STANDARD.find((s) => s.template === "marketplace")!;
    const id = "baseline.backups";
    const project = make(site, { controls: { [id]: false } });
    const back = save(save(project, setLevel("basic")), setLevel("standard"));
    expect([back.security.off, back.security.controls.includes(id)]).toEqual([[id], false]);

    const own = protectedProfile({ ...choicesOf(site), security: project.security }).controls.find((c) => c.status === "recommended" && !protectedProfile({ ...choicesOf(site), features: [], security: { ...project.security, data: [] } }).controls.some((other) => other.id === c.id))!;
    const switched = make(site, { controls: { [own.id]: false } });
    const returned = save(save(switched, (o) => ({ ...o, features: ["common.darkMode"] })), (o) => ({ ...o, features: site.features }));
    expect(returned.security.controls).not.toContain(own.id);

    const on = save(project, (o) => withOverride(o, "security.controls", { ...o.security?.controls, [id]: true }));
    expect([on.security.off, on.security.controls.includes(id)]).toEqual([[], true]);
  });

  it("goes on when an edit makes it required, and is named", () => {
    const id = "baseline.backups";
    const project = make(STANDARD[0], { controls: { [id]: false } });
    const { view, body } = edit(project, setLevel("strict"));
    expect(view.adjustments.map((a) => [a.path, a.to])).toEqual([[`security.controls.${id}`, "active"]]);
    expect([body.security!.off, body.security!.controls.includes(id)]).toEqual([[], true]);
  });

  it("is written into an old project only when its controls are worked out anew", () => {
    for (const { site, project } of OLD.filter(({ site }) => site.level === "standard")) {
      const unrelated = edit(project, (o) => withOverride(withOverride(o, "security.retention", "3y"), "ux.tone", "casual")).body.security!;
      expect(unrelated, at(site)).not.toHaveProperty("off");
      const next = edit(project, (o) => withOverride(o, "security.data", suggestedData(site)));
      if (next.body.security) expect(next.body.security.off, at(site)).toEqual([]);
      // One it already had off goes along.
      const off = project.security.controls.find((id) => id.startsWith("baseline.") && id !== "baseline.httpsHeaders" && securityProfile({ ...choicesOf(site), security: project.security }).controls.some((c) => c.id === id && c.status === "recommended"))!;
      const older = { ...project, security: { ...project.security, controls: project.security.controls.filter((id) => id !== off) } };
      const saved = save(older, (o) => ({ ...withOverride(o, "security.data", suggestedData(site)), features: [...site.features, "common.darkMode"] }));
      expect(saved.security.controls, at(site)).not.toContain(off);
    }
  });

  it("makes the project read the new way everywhere, with the hints about its data and level", () => {
    const site = SITES.find((s) => s.template === "news")!;
    const project = make(site, { level: "basic", data: ["health"] });
    expect(briefFindings(project, dict).map(({ id }) => id)).toEqual(expect.arrayContaining(["noDataMismatch", "levelBelow"]));
    const { off, ...older } = project.security;
    expect(off).toEqual([]);
    const ids = briefFindings({ ...project, security: older }, dict).map(({ id }) => id);
    for (const id of ["noDataMismatch", "levelBelow"]) expect(ids).not.toContain(id);
    // A required control of the features that is neither on nor accepted is told to the AI.
    const id = "privacy.dataMinimization";
    const prompt = (security: ProjectSecurity) => composeSystemPrompt({ ...project, features: ["common.contactForm"], security: { ...security, data: [], regulations: [], controls: security.controls.filter((c) => c !== id) }, projectName: "Site", projectDescription: "", stageCode: "analysis", globalSpec: null, languagePlan: null, latestCode: null });
    const missing = `Required but not yet selected: ${dict.wizard.security.controls[id].name}`;
    expect(prompt(project.security)).toContain(missing);
    expect(prompt(older)).not.toContain(missing);
  });
});

describe("a new project that says less about its data than its features do", () => {
  const FILES = "files.privateStorage";
  /** As POST /api/projects stores it. */
  function created(template: string, data: ProjectSecurity["data"], controls?: Record<string, boolean | "waived">) {
    const category = categoryForTemplate(template)!.id;
    const features = featuresFor(category).map((f) => f.id);
    const { needs, security } = resolveWizard({ template, features, targets: ["web"], security: { level: "standard", data, controls } }, dict);
    const checked = parseSecurity(security, { category, features, roles: needs.roles, integrations: needs.integrations })!;
    return { ...bare, template, features, needs, security: checked } satisfies EditBriefProject;
  }

  it("keeps the feature's controls active in Stage 1, the prompts and Edit brief", () => {
    for (const template of ["news", "marketplace", "jobs"])
      for (const data of [[], ["content"]] as ProjectSecurity["data"][]) {
        const project = created(template, data);
        const { controls } = project.security;
        // Those the stored data alone do not call for.
        const asStored = securityProfile({ template, features: project.features, ...project.needs, security: project.security });
        const outside = missingFrom(controls, asStored.controls.map((c) => c.id)) as (typeof FILES)[];
        expect(outside.length, template).toBeGreaterThan(0);

        const { requirementKeys } = seedAnalysis(project, dict);
        expect(missingFrom(controls.map((id) => `control:${id}`), requirementKeys)).toEqual([]);
        expect(stageOneExtras({ ...project }, {}, dict).leftOff.filter(({ id }) => controls.includes(id))).toEqual([]);
        for (const stageCode of ["analysis", "design", "development", "testing"]) {
          const prompt = composeSystemPrompt({ ...project, projectName: "Site", projectDescription: "", stageCode, globalSpec: null, languagePlan: null, latestCode: null });
          for (const id of outside) expect(prompt, `${template} ${stageCode}`).toContain(`- ${dict.wizard.security.controls[id].name}: `);
          expect(prompt).not.toContain("Required but not yet selected");
        }

        const opened = edit(project);
        expect([opened.body, opened.stale, opened.view.adjustments]).toEqual([{}, [], []]);
        expect(missingFrom(outside, opened.view.profile.controls.map((c) => c.id))).toEqual([]);
        expect(opened.view.security.controls).toEqual(expect.arrayContaining(controls));
        // They came with the features, so they are not "set yourself".
        expect(opened.view.meta["security.controls"].source).toBe("auto");
        expect(edit(project, (o) => withOverride(o, "security.retention", "3y")).body).toEqual({ security: { ...project.security, retention: "3y" } });
      }
  });

  it("keeps an accepted risk on such a control through an edit of something else", () => {
    const project = created("news", [], { [FILES]: "waived" });
    expect(project.security.waived).toEqual([FILES]);
    const { body, view, stale } = edit(project, (o) => withOverride(o, "security.retention", "3y"));
    expect([body.security!.waived, view.adjustments, stale]).toEqual([[FILES], [], []]);
    const choices = { template: "news", features: project.features, ...project.needs };
    expect(parseSecurity(body.security, choices)!.waived).toEqual([FILES]);
    const { releasedRisks } = acceptProposal(project, { id: "p", createdAt: "", items: [{ id: "d", step: "data", target: "dataTags", value: "usage" }] }, ["d"], dict);
    expect(releasedRisks).toEqual([]);
    // Still only for a control that something calls for.
    expect(() => parseSecurity({ ...body.security!, waived: ["health.encryptFields"] }, choices)).toThrow();
  });
});
