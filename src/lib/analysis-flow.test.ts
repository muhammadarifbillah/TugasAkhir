import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { analysisCoverage } from "./analysis-coverage";
import { applyProposal } from "./analysis-proposal";
import { refreshSeedAnalysis, seedAnalysis } from "./analysis-seed";
import { defaultDesignPrefs } from "./design-prefs";
import { defaultNeeds } from "./project-needs";
import { defaultSecurity } from "./security-controls";
import type { AnalysisProposal } from "./gap-prompt";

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

  it("leaves the summary empty when the brief has no scope substance", () => {
    const seed = seedAnalysis(
      { name: "Kosong", description: "Singkat.", template: "marketplace", features },
      dict,
    );
    expect(seed.result.summary).toBeUndefined();
    expect(seed.briefItems).not.toContain("summary");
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

describe("applyProposal", () => {
  it("appends accepted security requirements, sets the stack and leaves brief text alone", () => {
    const proposal: AnalysisProposal = {
      id: "p1",
      createdAt: "2026-01-01T00:00:00.000Z",
      items: [
        { id: "p_scope", step: "scope", kind: "fill", value: "Ringkasan AI" },
        { id: "p_stack", step: "stack", kind: "conflict", value: { framework: "Laravel" }, previous: { framework: "Next.js" } },
        { id: "p_sec", step: "security", kind: "add", value: ["Tambahan keamanan baru"] },
        { id: "p_data", step: "data", kind: "add", value: ["usage: usage history"] },
      ],
    };
    const analysis = {
      summary: "Ringkasan user",
      recommendedStack: { framework: "Next.js" },
      securityRequirements: ["REQ-1 lama"],
      dataClassification: ["account: account data"],
      briefItems: ["summary", "stack", "security", "data"],
    };
    const applied = applyProposal(analysis, proposal, ["p_stack", "p_sec", "p_data"]);
    expect(applied.accepted).toEqual(["p_stack", "p_sec", "p_data"]);
    expect(applied.analysis.recommendedStack).toEqual({ framework: "Laravel" });
    expect(applied.analysis.securityRequirements).toEqual(["REQ-1 lama", "Tambahan keamanan baru"]);
    expect(applied.analysis.dataClassification).toEqual(["account: account data", "usage: usage history"]);
    expect(applied.analysis.summary).toBe("Ringkasan user");
    expect(applied.analysis.reviewed).toBe(false);
    expect(applied.analysis.proposal).toBeUndefined();
    expect(applied.addedRequirements).toEqual(["Tambahan keamanan baru"]);
    expect(applied.stackAccepted).toBe(true);
    expect(applied.analysis.briefItems).toEqual(
      expect.arrayContaining(["ai:stack", "ai:security", "ai:data"]),
    );
  });

  it("marks accepted empty-brief items only as AI-owned, never as brief-owned", () => {
    const proposal: AnalysisProposal = {
      id: "p2",
      createdAt: "2026-01-01T00:00:00.000Z",
      items: [
        { id: "p_scope", step: "scope", kind: "fill", value: "Ringkasan AI" },
        { id: "p_stack", step: "stack", kind: "fill", value: { framework: "Laravel" } },
        { id: "p_sec", step: "security", kind: "fill", value: ["Satu keamanan"] },
        { id: "p_data", step: "data", kind: "fill", value: ["account: account data"] },
      ],
    };
    const applied = applyProposal({ briefItems: [] }, proposal, ["p_scope", "p_stack", "p_sec", "p_data"]);
    expect(applied.analysis.briefItems).toEqual(["ai:scope", "ai:stack", "ai:security", "ai:data"]);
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
    expect(kept.analysis.recommendedStack).toEqual({ framework: "Next.js" });
    expect(kept.analysis.securityRequirements).toEqual(["REQ AI"]);
    expect(kept.analysis.dataClassification).toEqual(["usage: usage history"]);
    expect(kept.requirements).toBeNull();
    expect(kept.stack).toBeUndefined();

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

    const catalog = analysisCoverage({ analysis: { briefItems: [] } }, 3, { catalog: 3, ai: 0 });
    expect(catalog.recommendations).toBe("catalog");
  });
});
