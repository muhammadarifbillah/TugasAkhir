import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE } from "@/lib/guide";
import { NoModelConfiguredError } from "./errors";
import { buildModel } from "./provider";
import { PROVIDER_CATALOG, findProvider, getProvider, providerSeedRows } from "./provider-catalog";

const EXISTING = {
  openai: "OpenAI",
  openrouter: "OpenRouter",
  anthropic: "Anthropic",
  deepseek: "DeepSeek",
  ollama: "Ollama (local)",
  gemini: "Google Gemini",
  omniroute: "OmniRoute",
  groq: "Groq",
  mistral: "Mistral AI",
  xai: "xAI (Grok)",
  together: "Together AI",
  cerebras: "Cerebras",
};

describe("PROVIDER_CATALOG", () => {
  it("has complete entries", () => {
    for (const p of PROVIDER_CATALOG) {
      expect(p.code, p.code).toMatch(/^[a-z]+$/);
      expect(p.name.trim(), p.code).not.toBe("");
      expect(["openai-compatible", "anthropic"], p.code).toContain(p.kind);
      expect(() => new URL(p.baseUrl), p.code).not.toThrow();
      expect(["openai", "static"], p.code).toContain(p.modelsEndpoint);
      expect(p.defaultModel.trim(), p.code).not.toBe("");
      if (p.modelsEndpoint === "static") expect(p.staticModels?.length, p.code).toBeGreaterThan(0);
      if (p.docsUrl) expect(p.docsUrl, p.code).toMatch(/^https:\/\//);
    }
  });

  it("has unique codes", () => {
    const codes = PROVIDER_CATALOG.map((p) => p.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("uses https except for local keyless providers on localhost", () => {
    for (const p of PROVIDER_CATALOG) {
      if (p.keyRequired) expect(p.baseUrl, p.code).toMatch(/^https:\/\//);
      else expect(new URL(p.baseUrl).hostname, p.code).toBe("localhost");
    }
  });

  it("keeps the 12 existing providers with their names", () => {
    for (const [code, name] of Object.entries(EXISTING)) {
      expect(findProvider(code)?.name, code).toBe(name);
    }
  });

  it("gives every keyed provider a verified key page, except the ones whose page could not be confirmed", () => {
    // deepseek: docs unreachable when verified; omniroute: operator's router, no public docs.
    const unconfirmed = ["deepseek", "omniroute"];
    for (const p of PROVIDER_CATALOG.filter((p) => p.keyRequired && !unconfirmed.includes(p.code))) {
      expect(p.docsUrl, p.code).toMatch(/^https:\/\//);
    }
  });

  it("contains the providers added under the verification rule and not the dropped ones", () => {
    const codes = PROVIDER_CATALOG.map((p) => p.code);
    for (const code of [
      "fireworks", "perplexity", "deepinfra", "huggingface", "moonshot", "novita", "hyperbolic",
      "lmstudio", "nvidia", "zai", "sambanova", "nebius", "cohere",
    ]) {
      expect(codes, code).toContain(code);
    }
    expect(codes).not.toContain("qwen");
  });

  it("throws for an unknown code", () => {
    expect(findProvider("nope")).toBeUndefined();
    expect(() => getProvider("nope")).toThrow(NoModelConfiguredError);
  });
});

describe("buildModel reads the catalog", () => {
  it("refuses an unknown provider instead of falling back to OpenAI", () => {
    expect(() => buildModel("nope", "gpt-4o-mini", "sk-test")).toThrow(NoModelConfiguredError);
  });

  it("derives keyless providers from keyRequired", () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-operator-must-not-leak";
    try {
      for (const p of PROVIDER_CATALOG) {
        if (p.keyRequired) {
          expect(() => buildModel(p.code, p.defaultModel), p.code).toThrow(NoModelConfiguredError);
        } else {
          const model = buildModel(p.code, p.defaultModel) as { provider: string; modelId: string };
          expect(model.provider, p.code).toContain(p.code);
          expect(model.modelId, p.code).toBe(p.defaultModel);
        }
      }
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });

  it("builds every keyed provider with a key", () => {
    for (const p of PROVIDER_CATALOG.filter((p) => p.keyRequired)) {
      const model = buildModel(p.code, p.defaultModel, "sk-test") as { modelId: string };
      expect(model.modelId, p.code).toBe(p.defaultModel);
    }
  });
});

describe("single source of truth", () => {
  it("seed rows equal the catalog", () => {
    expect(providerSeedRows()).toEqual(
      PROVIDER_CATALOG.map((p) => ({
        code: p.code,
        name: p.name,
        baseUrl: p.baseUrl,
        requiresKey: p.keyRequired,
        defaultModel: p.defaultModel,
      })),
    );
    const seed = readFileSync("prisma/seed.ts", "utf8");
    expect(seed).toMatch(/import \{ providerSeedRows \} from "\.\.\/src\/lib\/ai\/provider-catalog"/);
    expect(seed).toContain("providerSeedRows()");
  });

  for (const path of [
    "src/lib/ai/provider.ts",
    "src/app/api/models/list/route.ts",
    "src/app/api/keys/test/route.ts",
    "src/lib/ai/resolve-model.ts",
    "prisma/seed.ts",
  ]) {
    it(`${path} repeats no catalog base URL or default model`, () => {
      const source = readFileSync(path, "utf8");
      for (const p of PROVIDER_CATALOG) {
        expect(source, `${p.code} baseUrl`).not.toContain(`"${p.baseUrl}"`);
        expect(source, `${p.code} defaultModel`).not.toContain(`"${p.defaultModel}"`);
      }
    });
  }

  it("the guide states the catalog's provider count", () => {
    const n = PROVIDER_CATALOG.length;
    const text = (locale: "en" | "id") =>
      JSON.stringify(GUIDE[locale]);
    expect(text("en")).toContain(`Seeded ${n} providers`);
    expect(text("en")).toContain(`${n} providers including`);
    expect(text("en")).toContain(`The seed adds ${n} AI providers`);
    expect(text("id")).toContain(`${n} provider termasuk`);
    expect(text("id")).toContain(`Seed mengisi ${n} provider AI`);
    expect(text("en")).not.toMatch(/\b12 (AI )?providers\b/);
  });

  it("the guide table lists every catalog provider", () => {
    for (const locale of ["en", "id"] as const) {
      const table = GUIDE[locale]
        .flatMap((s) => s.blocks)
        .find((b) => b.kind === "table" && b.head.includes("DEFAULT_AI_PROVIDER"));
      expect(table?.kind).toBe("table");
      if (table?.kind !== "table") return;
      expect(table.rows.map((r) => r[1])).toEqual(PROVIDER_CATALOG.map((p) => p.code));
      expect(table.rows.map((r) => r[2])).toEqual(PROVIDER_CATALOG.map((p) => p.defaultModel));
    }
  });
});
