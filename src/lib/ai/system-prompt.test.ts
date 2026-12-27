import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { SECURITY_DATA_TAGS, defaultSecurity } from "@/lib/security-controls";
import { CHECK_KEYS, briefContext } from "@/lib/stage-one-check";
import { composeSystemPrompt } from "./system-prompt";

const base = {
  projectName: "Toko",
  projectDescription: null,
  scopeRequirements: null,
  uiPreferences: null,
  template: "e-commerce",
  features: ["cart", "common.aiSummary"],
  theme: null,
  outputLanguage: "en",
  globalSpec: null,
  languagePlan: null,
  latestCode: null,
};

describe("composeSystemPrompt", () => {
  it.each(["analysis", "design", "development", "testing"])("the %s prompt carries the security checks of the chosen features", (stageCode) => {
    const prompt = composeSystemPrompt({ ...base, stageCode });
    expect(prompt).toContain("Security checks to cover");
    expect(prompt).toContain(en.categories.items.ecommerce.checks.clientPrice);
    expect(prompt).toContain(en.wizard.commonChecks.promptInjection);
  });

  it("the testing prompt asks the auditor to report each check that is not met", () => {
    const prompt = composeSystemPrompt({ ...base, stageCode: "testing" });
    expect(prompt).toMatch(/Audit the code against every check below/);
  });

  it("counts the controls required by the saved login method", () => {
    const security = { ...defaultSecurity({ category: "company", features: ["contactForm"] }), auth: ["emailPassword"] };
    const prompt = composeSystemPrompt({ ...base, template: "company", features: ["contactForm"], security, stageCode: "design" });
    expect(prompt).toMatch(new RegExp(`Required but not yet selected: .*${en.wizard.security.controls["auth.passwordHash"].name}`));
  });

  it.each(["analysis", "design", "development", "testing"])("the %s prompt states the chosen platforms", (stageCode) => {
    const web = composeSystemPrompt({ ...base, stageCode, targets: ["web"] });
    expect(web).toContain("Platforms: Web.");
    expect(web).not.toMatch(/Platforms: .*Mobile/);
    expect(composeSystemPrompt({ ...base, stageCode, targets: ["web", "mobile"] })).toContain("Platforms: Web, Mobile.");
    expect(composeSystemPrompt({ ...base, stageCode })).not.toContain("Platforms:");
    expect(composeSystemPrompt({ ...base, stageCode, targets: ["tv"] })).not.toContain("Platforms:");
  });

  it("the testing prompt lists the security checks once", () => {
    const prompt = composeSystemPrompt({ ...base, stageCode: "testing", targets: ["web"] });
    expect(prompt.split("Security checks to cover")).toHaveLength(2);
  });

  it("a custom project without a type gets no checks section", () => {
    expect(composeSystemPrompt({ ...base, template: "custom", features: null, stageCode: "testing" })).not.toContain("Security checks to cover");
  });

  describe("in Stage 1", () => {
    const analysis = (globalSpec: { analysis: object } | null) => composeSystemPrompt({ ...base, stageCode: "analysis", globalSpec });

    it("keeps asking for a full result and three recommendations without a brief", () => {
      for (const prompt of [analysis(null), analysis({ analysis: { summary: "Old" } })]) {
        expect(prompt).toContain("Provide AT LEAST 3 actionable recommendations that refer to the user's actual choices.");
        expect(prompt).toContain('Include AT LEAST 1 innovation idea whose title starts with "[innovation] ".');
        for (const key of ["summary", "securityRequirements"]) expect(prompt).toContain(`   - "${key}": `);
        expect(prompt).toContain('"recommendations": array of at least 3 items');
        expect(prompt).not.toContain('"idea"');
        expect(prompt).not.toMatch(/\{\{\w+\}\}/);
      }
    });

    it("asks a brief-based project only for what the brief leaves open, also in chat", () => {
      const prompt = analysis({ analysis: { source: "brief", briefUsed: true } });
      expect(prompt).toContain("An empty list is a valid answer; do not invent findings.");
      expect(prompt).toContain('Add at most one idea titled "[innovation] …", only when it clearly fits this project.');
      expect(prompt).not.toMatch(/at least \d/i);
      expect([...prompt.matchAll(/^   - "(\w+)": /gm)].map((m) => m[1])).toEqual(CHECK_KEYS);
      expect(prompt).toContain(SECURITY_DATA_TAGS.join(", "));
      expect(prompt).not.toMatch(/\{\{\w+\}\}/);
    });

    it("leaves the question block out of a check, and only that", () => {
      const globalSpec = { analysis: { source: "brief", briefUsed: true } };
      const chat = analysis(globalSpec);
      const check = composeSystemPrompt({ ...base, stageCode: "analysis", globalSpec, check: true });
      expect(chat).toContain("=== CLARIFICATION ===");
      expect(check).not.toContain("choices\":");
      expect(chat.startsWith(check)).toBe(true);
    });

    it("holds the brief a check judges", () => {
      const project = { ...base, name: base.projectName, description: "Roti", scopeRequirements: "Bayar di tempat", uiPreferences: "Hangat", security: defaultSecurity({ category: "ecommerce", features: ["cart"] }), idea: { problem: "Antre" } };
      const prompt = composeSystemPrompt({ ...project, projectDescription: project.description, stageCode: "analysis", globalSpec: { analysis: { source: "brief" } }, check: true });
      for (const part of ["Roti", "Bayar di tempat", "Hangat", briefContext(project)]) expect(prompt).toContain(part);
    });

    it("leaves the other stages at three, with a brief as well", () => {
      for (const stageCode of ["design", "development", "testing", "handover"]) {
        expect(composeSystemPrompt({ ...base, stageCode, globalSpec: { analysis: { source: "brief" } } })).toContain("Provide AT LEAST 3");
      }
    });
  });

  it("the engine builds its system prompt here", () => {
    const engine = readFileSync("src/lib/ai/engine.ts", "utf8");
    expect(engine).toContain('from "@/lib/ai/system-prompt"');
    expect(engine).not.toMatch(/function composeSystemPrompt/);
    const calls = engine.split("composeSystemPrompt({").slice(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) for (const part of ["targets: project.targets,", "languagePlan: project.languagePlan,"]) expect(call.slice(0, call.indexOf("});"))).toContain(part);
  });
});
