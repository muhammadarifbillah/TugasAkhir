import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { defaultSecurity } from "@/lib/security-controls";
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

  it("the engine builds its system prompt here", () => {
    const engine = readFileSync("src/lib/ai/engine.ts", "utf8");
    expect(engine).toContain('from "@/lib/ai/system-prompt"');
    expect(engine).not.toMatch(/function composeSystemPrompt/);
    const calls = engine.split("composeSystemPrompt({").slice(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) expect(call.slice(0, call.indexOf("});"))).toContain("targets: project.targets,");
  });
});
