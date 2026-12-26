import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { analysisCoverage } from "./analysis-coverage";
import { acceptProposal, readProposal } from "./analysis-proposal";
import { refreshSeedAnalysis, seedAnalysis, summaryUnder, withAdditions } from "./analysis-seed";
import { editBrief, type EditBriefProject } from "./brief-edit";
import { defaultDesignPrefs } from "./design-prefs";
import { defaultNeeds, parseNeeds } from "./project-needs";
import { defaultSecurity, parseSecurity, securityProfile, type ProjectSecurity } from "./security-controls";
import type { AnalysisProposal, ProposalItem } from "./stage-one-check";
import { overridesFromSaved, withOverride } from "./wizard-model";

const dict = id as unknown as Dictionary;
const category = "marketplace" as const;
const features = ["payments"];
const needs = defaultNeeds(category, features);
const security = defaultSecurity({
  category,
  features,
  roles: needs.roles,
  integrations: needs.integrations,
});

/** A stored proposal whose items are named i0, i1, ... */
function proposalOf(...items: [ProposalItem["step"], ProposalItem["target"], ProposalItem["value"]][]): AnalysisProposal {
  return { id: "p1", createdAt: "2026-01-01T00:00:00.000Z", items: items.map(([step, target, value], i) => ({ id: `i${i}`, step, target, value })) };
}
/** What a brief with these requirements gives. */
function seedOf(securityRequirements: string[]) {
  return {
    result: { summary: "Dari brief", roles: ["admin"], securityRequirements, dataClassification: ["account: account data"] },
    briefItems: ["summary", "roles", "security", "data"],
    requirementKeys: securityRequirements.map((_, i) => `control:${i}`),
    requirementCount: securityRequirements.length,
  };
}

describe("Stage 1 seed from the brief", () => {
  it("builds summary, roles, security requirements and data from the brief without recommendations", () => {
    const seed = seedAnalysis(
      {
        name: "Toko Uji",
        description: "Toko online untuk komunitas lokal.",
        template: "marketplace",
        features,
        needs,
        security,
        idea: { problem: "Sulit berbelanja", audience: "Warga kota" },
        outputLanguage: "id",
      },
      dict,
    );
    expect(seed.result.summary).toBeTruthy();
    expect(seed.result.roles?.length).toBeGreaterThan(0);
    expect(seed.result.securityRequirements?.length).toBeGreaterThan(0);
    expect(seed.result.securityRequirements?.some((r) => r.includes("PO.") || r.includes("PW.") || r.includes("A."))).toBe(true);
    expect(seed.result.dataClassification?.length).toBeGreaterThan(0);
    expect(seed.result.recommendations ?? []).toEqual([]);
    expect(seed.briefItems).toEqual(expect.arrayContaining(["summary", "roles", "security", "data"]));
  });

  it("always writes a summary, also for a short brief without an idea", () => {
    const seed = seedAnalysis({ name: "Kopi", description: "", template: "restaurant", features: ["menu"] }, dict);
    expect(seed.result.summary).toMatch(/^Kopi — /);
    expect(seed.briefItems).toContain("summary");
  });

  it("states that no personal data is handled when the user chose none", () => {
    const seed = seedAnalysis({ name: "A", description: "", template: "marketplace", features, security: { ...security, data: [] } }, dict);
    expect(seed.result.dataClassification).toEqual(["none: no personal data is handled (public)"]);
    expect(seedAnalysis({ name: "A", description: "", template: "marketplace", features }, dict).result.dataClassification).toBeUndefined();
  });

  describe("summary of the wizard choices", () => {
    const names = id.wizard.features.ecommerce;
    const shop = {
      name: "Toko",
      description: null,
      template: "e-commerce",
      features: ["cart", "checkout", "productAdmin"],
      needs: { ...defaultNeeds("ecommerce", ["cart"]), laterFeatures: ["productAdmin"] },
      idea: { problem: "Sulit berbelanja", audience: "Warga kota" },
      targets: ["web", "mobile"],
    };
    const summary = (project: Partial<typeof shop> & { designPrefs?: unknown }) => seedAnalysis({ ...shop, ...project }, dict).result.summary;

    it("names MVP and later features, even next to an id the catalogue no longer has", () => {
      for (const list of [shop.features, ["gone", ...shop.features]]) {
        expect(summary({ features: list })).toContain(`MVP features: ${names.cart.name}, ${names.checkout.name}. `);
        expect(summary({ features: list })).toContain(`Later phase: ${names.productAdmin.name}.`);
      }
    });

    it("states the platforms, and the visual style when it was chosen", () => {
      expect(summary({})).toContain("Platforms: Web, Mobile.");
      expect(summary({ targets: ["web"] })).toContain("Platforms: Web.");
      expect(summary({ targets: [] })).not.toContain("Platforms");
      expect(summary({})).not.toContain("Color mode");
      const designPrefs = { ...defaultDesignPrefs("ecommerce", null, ["web"]), colorMode: "dark", navigation: "sidebar" };
      expect(summary({ designPrefs })).toContain("Color mode: Gelap. Navigation: Sidebar.");
      expect(summary({ designPrefs: "nope" })).not.toContain("Color mode");
    });

    it("seeds a static site without needs or security", () => {
      const seed = seedAnalysis(
        { name: "Profil", description: null, template: "company", features: ["services"], idea: shop.idea, targets: ["web"], needs: null, security: null },
        dict,
      );
      expect(seed.result.summary).toContain("Platforms: Web.");
      expect(seed.briefItems).toEqual(["summary"]);
    });
  });

  it("only seeds a custom stack when the user chose one", () => {
    const custom = { ...needs, stack: { mode: "custom" as const, language: "TypeScript", framework: "Next.js", database: "Postgres", hosting: "" } };
    const seed = seedAnalysis({ name: "A", description: "", template: "marketplace", features, needs: custom }, dict);
    expect(seed.result.recommendedStack).toEqual({ language: "TypeScript", framework: "Next.js", database: "Postgres" });
    const empty = seedAnalysis({ name: "B", description: "", template: "marketplace", features, needs }, dict);
    expect(empty.result.recommendedStack).toBeUndefined();
  });
});

describe("summaryUnder", () => {
  const summary = (name: string, description: string) => seedAnalysis({ name, description, template: "marketplace", features }, dict).result.summary;

  it("replaces only the project name at the start, whichever it is", () => {
    for (const from of ["Shop", "a — b", ""]) expect(summaryUnder("Bakery", summary(from, "Roti"), summary("Bakery", "Kue")), from).toBe(summary("Bakery", "Roti"));
    for (const other of [undefined, "Ringkasan AI", "Shop — milik kami"]) expect(summaryUnder("Bakery", other, summary("Bakery", "Roti"))).toBeNull();
    expect(summaryUnder("Bakery", summary("Shop", "Roti"), "Ringkasan AI")).toBeNull();
  });

  it("does not take text that follows the name for a part of it", () => {
    const description = `Roti — ${summary("Shop", "")!.slice("Shop — ".length)}`;
    expect(summaryUnder("Bakery", summary("Shop", description), summary("Bakery", ""))).toBe(summary("Bakery", description));
  });
});

describe("readProposal", () => {
  const proposal = proposalOf(["scope", "idea.value", "Cepat"], ["stack", "stack", { framework: "Gin" }]);

  it("reads what the classification stores", () => {
    expect(readProposal(JSON.parse(JSON.stringify(proposal)))).toEqual(proposal);
  });

  it.each([
    ["nothing", undefined],
    ["the format without a target", { ...proposal, items: [{ id: "p_stack_0", step: "stack", kind: "fill", value: { framework: "Gin" } }] }],
    ["a stack that is no record", proposalOf(["stack", "stack", ["Go"]])],
    ["a text that is a record", proposalOf(["scope", "roles", { name: "Kasir" }])],
  ])("gives null for %s", (_, raw) => {
    expect(readProposal(raw)).toBeNull();
  });
});

describe("acceptProposal", () => {
  const shop = ["cart", "checkout"];
  const shopNeeds = defaultNeeds("ecommerce", shop);
  const project: EditBriefProject = {
    name: "Toko", description: "Roti", template: "e-commerce", features: shop, targets: ["web"], theme: null, outputLanguage: "id", scopeRequirements: "Tulisan saya", uiPreferences: "",
    needs: shopNeeds,
    designPrefs: null,
    uxPrefs: null,
    security: defaultSecurity({ category: "ecommerce", features: shop }),
    idea: { problem: "Sulit berbelanja" },
  };
  const accept = (change: Partial<EditBriefProject>, ...items: Parameters<typeof proposalOf>) => {
    const proposal = proposalOf(...items);
    return acceptProposal({ ...project, ...change }, proposal, proposal.items.map((i) => i.id), dict);
  };
  const controlsOf = (needsOf: { roles: string[]; integrations: never[] | typeof shopNeeds.integrations }, chosen: ProjectSecurity) =>
    securityProfile({ template: project.template, features: shop, ...needsOf, security: chosen }).controls;

  it("fills the brief as an edit by the user would, and nothing else", () => {
    const { fields, additions, accepted, skipped } = accept(
      {},
      ["scope", "idea.audience", "Warga kota"],
      ["scope", "roles", "staff"],
      ["scope", "roles", "Kasir"],
      ["stack", "stack", { language: "Go", framework: "Gin" }],
      ["security", "requirements", "Log exports"],
      ["data", "data", "loyalty: kartu"],
    );
    expect(accepted).toHaveLength(6);
    expect(skipped).toEqual([]);
    expect(fields.idea).toEqual({ problem: "Sulit berbelanja", audience: "Warga kota" });
    expect(fields.needs).toEqual({ ...shopNeeds, roles: [...shopNeeds.roles, "staff"], customRoles: ["Kasir"], stack: { mode: "custom", language: "Go", framework: "Gin" } });
    expect(additions).toEqual({ requirements: ["Log exports"], data: ["loyalty: kartu"] });
    expect(Object.keys(fields).sort()).toEqual(["idea", "needs", "security"]);
  });

  it("takes only what was chosen and reports ids it does not know", () => {
    const proposal = proposalOf(["scope", "idea.value", "Cepat"], ["scope", "roles", "Kasir"]);
    const { fields, accepted, skipped } = acceptProposal(project, proposal, ["i1", "i1", "gone"], dict);
    expect([accepted, skipped]).toEqual([["i1"], ["gone"]]);
    expect(fields.idea).toBeUndefined();
    expect(fields.needs).toMatchObject({ customRoles: ["Kasir"], stack: { mode: "ai" } });
  });

  it("skips what the user filled in meanwhile", () => {
    const stack = { mode: "custom" as const, framework: "Laravel" };
    const { fields, accepted, skipped } = accept(
      { idea: { audience: "Pelajar" }, needs: { ...shopNeeds, customRoles: ["A", "B", "C", "D", "kasir"], stack } },
      ["scope", "idea.audience", "Warga"],
      ["scope", "roles", "Kasir"],
      ["scope", "roles", "Kurir"],
      ["scope", "roles", "customer"],
      ["stack", "stack", { framework: "Gin" }],
      ["data", "dataTags", "payment"],
      ["data", "data", "payment: kartu"],
    );
    expect(accepted).toEqual([]);
    expect(skipped).toHaveLength(7);
    expect(Object.values(fields).filter((v) => v !== undefined)).toEqual([]);
  });

  it("turns on what a new type of data requires and keeps the user's own choices", () => {
    const plain = defaultSecurity({ category: "ecommerce", features: shop });
    const [waived] = plain.controls.filter((c) => c.startsWith("baseline."));
    const mine = { ...plain, level: "standard" as const, controls: plain.controls.filter((c) => c !== waived && c !== "payment.txNotify"), waived: [waived], aiNotes: ["Catatan"] };
    const { fields } = accept({ security: mine }, ["data", "dataTags", "health"]);
    const saved = parseSecurity(fields.security, { template: project.template, features: shop, roles: shopNeeds.roles, integrations: shopNeeds.integrations })!;
    expect(saved).toEqual(fields.security);
    expect(saved).toMatchObject({ level: "standard", auth: mine.auth, regulations: mine.regulations, waived: [waived], aiNotes: ["Catatan"], data: [...mine.data, "health"] });
    expect(saved.controls).toEqual(expect.arrayContaining(["health.encryptFields", "health.recordAccessLog", "health.explicitConsent"]));
    // Recommended, and turned off by the user.
    expect(saved.controls).not.toContain("payment.txNotify");
    for (const { id, status } of controlsOf(shopNeeds, saved)) if (status === "required") expect([...saved.controls, ...saved.waived], id).toContain(id);
    const saves = overridesFromSaved({ ...project, security: mine }, [dict]);
    expect(saved).toEqual(editBrief({ ...project, security: mine }, saves, withOverride(saves, "security.data", [...mine.data, "health"]), dict).body.security);
  });

  describe("without stored needs", () => {
    it("saves only the accepted stack, no suggested role or integration", () => {
      const { fields } = accept({ needs: null }, ["stack", "stack", { framework: "Gin" }]);
      expect(fields.needs).toEqual({ ...parseNeeds({ stack: { mode: "custom", framework: "Gin" } }) });
      expect(fields.needs).toMatchObject({ roles: [], customRoles: [], integrations: [] });
      expect(fields.security).toBeUndefined();
    });

    it("saves only the accepted roles, and what they require", () => {
      const basic = defaultSecurity({ category: "company", features: [] });
      const { fields } = accept({ template: "company", features: [], needs: null, security: basic }, ["scope", "roles", "admin"], ["scope", "roles", "Kasir"]);
      expect(fields.needs).toMatchObject({ roles: ["admin"], customRoles: ["Kasir"], stack: { mode: "ai" }, integrations: [] });
      expect(basic.controls).not.toContain("access.rbac");
      expect((fields.security as ProjectSecurity).controls).toEqual(expect.arrayContaining([...basic.controls, "access.rbac", "auth.passwordHash"]));
    });

    it("turns no control off, and lets go only of a risk that is none any more", () => {
      const all = defaultSecurity({ category: "ecommerce", features: shop });
      const risks = { ...all, controls: all.controls.filter((c) => c !== "access.rbac" && c !== "baseline.backups"), waived: ["access.rbac", "baseline.backups"] };
      const { fields } = accept({ needs: null, security: risks }, ["stack", "stack", { framework: "Gin" }], ["data", "dataTags", "files"]);
      const own = parseNeeds(fields.needs)!;
      const saved = parseSecurity(fields.security, { template: project.template, features: shop, roles: own.roles, integrations: own.integrations })!;
      expect(saved.controls).toEqual(expect.arrayContaining([...risks.controls, "files.privateStorage"]));
      expect(saved.waived).toEqual(["baseline.backups"]);
    });
  });

  it("writes into no column it cannot read, and brings no security choices of its own", () => {
    const damaged = { idea: { problem: "x", budget: 5 }, needs: { roles: ["pirate"] }, security: { level: "none" } };
    const items: Parameters<typeof proposalOf> = [["scope", "idea.value", "Cepat"], ["scope", "roles", "Kasir"], ["stack", "stack", { framework: "Gin" }], ["data", "dataTags", "payment"], ["data", "data", "payment: kartu"]];
    expect(accept(damaged, ...items)).toMatchObject({ accepted: [], fields: { needs: undefined, security: undefined, idea: undefined } });
    const empty = accept({ security: null }, ["data", "dataTags", "payment"], ["data", "data", "payment: kartu"]);
    expect(empty).toMatchObject({ accepted: ["i1"], skipped: ["i0"], additions: { data: ["payment: kartu"] }, fields: { security: undefined } });
  });
});

describe("withAdditions", () => {
  const inEnglish = { ...seedOf(["Hash passwords", "Use CSRF tokens"]), requirementKeys: ["control:a", "control:b"] };
  const inIndonesian = { ...seedOf(["Hash kata sandi", "Pakai token CSRF"]), requirementKeys: ["control:a", "control:b"] };

  it("adds each text once, whichever way it is written", () => {
    const once = withAdditions({ additions: { requirements: ["Rotate keys"] } }, { requirements: ["rotate  KEYS", "Log exports"], data: ["loyalty"] }, [inEnglish]);
    expect(once.additions).toEqual({ requirements: ["Rotate keys", "Log exports"], data: ["loyalty"] });
    expect(withAdditions(once, { requirements: ["log exports"], data: ["Loyalty"] }, [inEnglish])).toEqual(once);
  });

  it("hands the lists an earlier version left to the AI back to the brief without losing one", () => {
    const old = {
      source: "brief", briefItems: ["summary", "ai:scope", "ai:security", "ai:data"], summary: "Ringkasan AI", roles: ["Kasir"],
      securityRequirements: ["hash  passwords", "Dari AI"], dataClassification: ["none: no personal data is handled (public)", "loyalty: kartu"],
    };
    const adopted = withAdditions(old, { requirements: ["Baru"], data: [] }, [inIndonesian, inEnglish]);
    expect(adopted).toMatchObject({ summary: "Ringkasan AI", roles: ["Kasir", "admin"], additions: { requirements: ["Dari AI", "Baru"], data: ["loyalty: kartu"] } });
    expect(adopted.briefItems).toEqual(["summary", "ai:scope"]);
    const { analysis } = refreshSeedAnalysis(adopted, inIndonesian)!;
    expect(analysis).toMatchObject({
      summary: "Ringkasan AI", roles: ["Kasir", "admin"],
      securityRequirements: ["Hash kata sandi", "Pakai token CSRF", "Dari AI", "Baru"], dataClassification: ["account: account data", "loyalty: kartu"],
    });
  });
});

describe("refreshSeedAnalysis", () => {
  const seed = {
    result: {
      summary: "Ringkasan baru",
      roles: ["admin"],
      recommendedStack: { framework: "Laravel" },
      securityRequirements: ["REQ baru"],
      dataClassification: ["account: account data"],
    },
    briefItems: ["summary", "roles", "stack", "security", "data"],
    requirementKeys: ["control:forms.csrf"],
    requirementCount: 1,
  };

  it("rebuilds brief-owned items, adds new ones and keeps the proposal", () => {
    const analysis = {
      source: "brief",
      reviewed: true,
      summary: "Ringkasan lama",
      roles: ["user"],
      securityRequirements: ["REQ lama"],
      briefItems: ["summary"],
      proposal: { id: "p1", createdAt: "2026-01-01T00:00:00.000Z", items: [] },
    };
    const refreshed = refreshSeedAnalysis(analysis, seed)!;
    expect(refreshed.analysis.summary).toBe("Ringkasan baru");
    expect(refreshed.analysis.roles).toEqual(["admin"]);
    expect(refreshed.analysis.securityRequirements).toEqual(["REQ baru"]);
    expect(refreshed.analysis.requirementItems).toEqual([{ id: "REQ-SEC-001", text: "REQ baru", key: "control:forms.csrf" }]);
    expect(refreshed.analysis.dataClassification).toEqual(["account: account data"]);
    expect(refreshed.analysis.briefItems).toEqual(expect.arrayContaining(["summary", "roles", "stack", "security", "data"]));
    expect(refreshed.analysis.reviewed).toBe(false);
    expect(refreshed.analysis.proposal).toEqual(analysis.proposal);
    expect(refreshed.requirements).toEqual(refreshed.analysis.requirementItems);
    expect(refreshed.stack).toEqual({ framework: "Laravel" });
  });

  it("preserves AI-owned steps and clears removed brief-only items", () => {
    const aiOwned = {
      source: "brief",
      briefItems: ["ai:scope", "ai:stack", "ai:security", "ai:data"],
      summary: "Ringkasan AI",
      roles: ["ai-role"],
      recommendedStack: { framework: "Next.js" },
      securityRequirements: ["REQ AI"],
      dataClassification: ["usage: usage history"],
    };
    const kept = refreshSeedAnalysis(aiOwned, seed)!;
    expect(kept.analysis.summary).toBe("Ringkasan AI");
    expect(kept.analysis.securityRequirements).toEqual(["REQ AI"]);
    expect(kept.analysis.dataClassification).toEqual(["usage: usage history"]);
    expect(kept.requirements).toBeNull();
    // The user's own stack always wins, and the marker goes with the stack it stood for.
    expect(kept.analysis.recommendedStack).toEqual({ framework: "Laravel" });
    expect(kept.stack).toEqual({ framework: "Laravel" });
    expect(kept.analysis.briefItems).toEqual(["ai:scope", "ai:security", "ai:data", "stack"]);

    const aiChooses = { ...seed, result: { ...seed.result, recommendedStack: undefined } };
    const left = refreshSeedAnalysis(aiOwned, aiChooses)!;
    expect(left.analysis.recommendedStack).toEqual({ framework: "Next.js" });
    expect(left.stack).toBeUndefined();
    expect(left.analysis.briefItems).toEqual(aiOwned.briefItems);

    const emptied = refreshSeedAnalysis(
      { source: "brief", briefItems: ["summary", "roles", "stack", "security", "data"], summary: "x", roles: ["y"], recommendedStack: { framework: "x" }, securityRequirements: ["z"], dataClassification: ["d"] },
      { result: {}, briefItems: [], requirementKeys: [], requirementCount: 0 },
    )!;
    expect(emptied.analysis.summary).toBeUndefined();
    expect(emptied.analysis.roles).toBeUndefined();
    expect(emptied.analysis.recommendedStack).toBeUndefined();
    expect(emptied.analysis.securityRequirements).toBeUndefined();
    expect(emptied.analysis.dataClassification).toBeUndefined();
    expect(emptied.analysis.briefItems).toEqual([]);
    expect(emptied.requirements).toEqual([]);
    expect(emptied.stack).toBeNull();
  });

  it("puts accepted additions after the brief's own, once, on every refresh", () => {
    const additions = { requirements: ["Hapus nomor telepon setelah 30 hari", " req BARU "], data: ["loyalty: nomor kartu member"] };
    const once = refreshSeedAnalysis({ source: "brief", briefItems: [], additions }, seed)!;
    const twice = refreshSeedAnalysis(once.analysis, seed)!;
    for (const { analysis, requirements } of [once, twice]) {
      expect(analysis.securityRequirements).toEqual(["REQ baru", "Hapus nomor telepon setelah 30 hari"]);
      expect(requirements?.map((it) => it.key)).toEqual(["control:forms.csrf", "extra:hapus nomor telepon setelah 30 hari"]);
      expect(analysis.dataClassification).toEqual(["account: account data", "loyalty: nomor kartu member"]);
      expect(analysis.additions).toEqual(additions);
    }
    expect(twice.analysis).toEqual(once.analysis);
    // An added type of data replaces the statement that there is none.
    const noData = { ...seed, result: { ...seed.result, dataClassification: ["none: no personal data is handled (public)"] } };
    expect(refreshSeedAnalysis({ source: "brief", briefItems: [], additions }, noData)!.analysis.dataClassification).toEqual(["loyalty: nomor kartu member"]);
  });

  it("clears the stack of a brief that is used for the first time without one", () => {
    const noStack = { ...seed, result: { ...seed.result, recommendedStack: undefined } };
    expect(refreshSeedAnalysis({ source: "brief", briefUsed: false, briefItems: [] }, noStack)!.stack).toBeNull();
    expect(refreshSeedAnalysis({ source: "brief", briefItems: [] }, noStack)!.stack).toBeUndefined();
  });

  it("leaves legacy projects without source untouched", () => {
    expect(refreshSeedAnalysis({ summary: "lama", briefItems: [] }, seed)).toBeNull();
  });
});

describe("analysisCoverage", () => {
  it("reads brief items and accepted AI items per sub-step", () => {
    const spec = {
      languagePlan: { recommendedStack: { framework: "Next.js" } },
      analysis: {
        briefItems: ["summary", "roles", "stack", "security", "data"],
        summary: "Ringkasan",
        roles: ["admin"],
        securityRequirements: ["REQ-1"],
        dataClassification: ["account: account data"],
      },
    };
    const brief = analysisCoverage(spec, 0);
    expect(brief.scope).toBe("brief");
    expect(brief.stack).toBe("brief");
    expect(brief.security).toBe("brief");
    expect(brief.data).toBe("brief");
    expect(brief.recommendations).toBe("needsAi");
    expect(brief.missing).toEqual(["recommendations"]);

    const accepted = analysisCoverage(
      {
        analysis: {
          briefItems: ["summary", "roles", "stack", "security", "data", "ai:stack"],
          summary: "Ringkasan",
          roles: ["admin"],
          recommendedStack: { framework: "Laravel" },
          securityRequirements: ["REQ-1"],
          dataClassification: ["account: account data"],
        },
      },
      3,
      { catalog: 0, ai: 3 },
    );
    expect(accepted.stack).toBe("ai");
    expect(accepted.recommendations).toBe("ai");
    expect(accepted.missing).toEqual([]);

    // No roles is the user's choice: the scope of a used brief is not partial.
    const noRoles = { source: "brief", briefItems: ["summary"], summary: "Ringkasan" };
    expect(analysisCoverage({ analysis: noRoles }, 0).scope).toBe("brief");
    expect(analysisCoverage({ analysis: { ...noRoles, source: undefined } }, 0).scope).toBe("partial");
    // Before the brief is used nothing is filled in, and the user's stack is not the AI's.
    const unused = analysisCoverage({ analysis: { source: "brief", briefUsed: false, briefItems: [] }, languagePlan: { recommendedStack: {} } }, 0);
    expect(unused).toMatchObject({ scope: "needsAi", stack: "brief", security: "needsAi", data: "needsAi" });

    const catalog = analysisCoverage({ analysis: { briefItems: [] } }, 3, { catalog: 3, ai: 0 });
    expect(catalog.recommendations).toBe("catalog");
  });
});
