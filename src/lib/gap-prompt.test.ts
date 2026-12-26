import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { classifyProposal, gapPrompt } from "./gap-prompt";
import { defaultSecurity } from "./security-controls";
import type { AnalysisCoverage } from "./analysis-coverage";

const coverage: AnalysisCoverage = {
  scope: "needsAi",
  stack: "needsAi",
  security: "needsAi",
  data: "needsAi",
  recommendations: "needsAi",
  missing: ["scope", "stack", "security", "data", "recommendations"],
};

describe("gapPrompt", () => {
  it("includes the brief, locked decisions, missing steps and stage_result instruction", () => {
    const text = gapPrompt(
      {
        name: "Toko",
        description: "Toko online kecil",
        scopeRequirements: null,
        uiPreferences: null,
        template: "e-commerce",
        features: ["cart", "checkout"],
        theme: null,
        targets: ["web", "mobile"],
        needs: { roles: ["guest", "customer"], customRoles: [], integrations: ["payment"], stack: { mode: "ai" }, laterFeatures: [], scale: { users: "small", release: "1to3m" } },
        designPrefs: null,
        uxPrefs: null,
        security: null,
        idea: null,
      },
      coverage,
    );
    const decided = text.slice(text.indexOf("ALREADY DECIDED BY THE USER"), text.indexOf("COMPLETE ONLY THESE"));
    expect(decided).toContain("Platforms: Web, Mobile.");
    expect(text).toContain("COMPLETE ONLY THESE: scope, stack, security, data, recommendations");
    expect(text).toContain("extraRequirements");
    expect(text).toContain("[innovation]");
    expect(text).toContain("stage_result");
    expect(text).toContain("User needs:");
  });

  it("counts the controls required by the saved login method, in the brief and the priorities", () => {
    const security = { ...defaultSecurity({ category: "company", features: ["contactForm"] }), auth: ["emailPassword"] };
    const text = gapPrompt(
      { name: "X", description: null, scopeRequirements: null, uiPreferences: null, template: "company", features: ["contactForm"], theme: null, security },
      coverage,
    );
    expect(text).toMatch(new RegExp(`Required but not yet selected: .*${en.wizard.security.controls["auth.passwordHash"].name}`));
    expect(text).toContain("auth.passwordHash (required)");
  });

  it("narrows to a single step", () => {
    const text = gapPrompt(
      { name: "X", description: null, scopeRequirements: null, uiPreferences: null, template: null, features: [], theme: null },
      coverage,
      "stack",
    );
    expect(text).toContain("COMPLETE ONLY THESE: stack");
    expect(text).not.toContain("extraRequirements\" (not the full list");
  });
});

describe("classifyProposal", () => {
  const base = { summary: "Dari brief", roles: ["guest"], securityRequirements: ["R1"], dataClassification: ["account"] };

  it("classifies fill, add, conflict and drops duplicates", () => {
    const items = classifyProposal(["summary", "roles", "security", "data"], base, {
      summary: "Ringkasan baru dari AI",
      roles: ["guest", "Kasir"],
      recommendedStack: { language: "Go" },
      securityRequirements: ["R1", "R2"],
      dataClassification: ["account", "payment"],
    });
    const byStep = (step: string) => items.filter((i) => i.step === step);
    expect(byStep("scope")[0].kind).toBe("conflict");
    expect(byStep("scope")[1].kind).toBe("add");
    expect(byStep("scope")[1].value).toEqual(["Kasir"]);
    expect(byStep("stack")[0].kind).toBe("fill");
    expect(byStep("security")[0].kind).toBe("add");
    expect(byStep("security")[0].value).toEqual(["R2"]);
    expect(byStep("data")[0].value).toEqual(["payment"]);

    const dup = classifyProposal(["summary"], { ...base }, {
      summary: "  dari   brief ",
      securityRequirements: ["R1"],
      dataClassification: ["account"],
    });
    expect(dup).toEqual([]);
  });

  it("marks conflicts when the user chose a stack", () => {
    const items = classifyProposal(["stack"], { ...base, recommendedStack: { language: "Go" } }, {
      recommendedStack: { language: "Rust" },
    });
    expect(items[0].kind).toBe("conflict");
    expect(items[0].previous).toEqual({ language: "Go" });
  });
});
