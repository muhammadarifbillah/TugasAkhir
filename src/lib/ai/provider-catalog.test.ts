import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE } from "@/lib/guide";
import { NoModelConfiguredError } from "./errors";
import { buildModel } from "./provider";
import { PROVIDER_CATALOG, findProvider, getProvider, keyHintMismatch, providerSeedRows } from "./provider-catalog";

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
      expect(["openai", "static"], p.code).toContain(p.modelsEndpoint);
      if (p.baseUrlEditable) continue; // checked in "has one custom provider"
      expect(() => new URL(p.baseUrl), p.code).not.toThrow();
      expect(p.defaultModel.trim(), p.code).not.toBe("");
      if (p.modelsEndpoint === "static") expect(p.staticModels?.length, p.code).toBeGreaterThan(0);
      if (p.docsUrl) expect(p.docsUrl, p.code).toMatch(/^https:\/\//);
    }
  });

  it("has unique codes", () => {
    const codes = PROVIDER_CATALOG.map((p) => p.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("has one custom provider whose base URL comes only from the user's key", () => {
    const editable = PROVIDER_CATALOG.filter((p) => p.baseUrlEditable);
    expect(editable.map((p) => p.code)).toEqual(["custom"]);
    const custom = editable[0];
    // Empty on purpose: there is no operator URL to fall back to, and buildModel refuses an empty one.
    expect(custom.baseUrl).toBe("");
    expect(custom.defaultModel).toBe("");
    expect(custom.staticModels).toBeUndefined();
    expect(custom.keyRequired).toBe(true);
    expect(custom.kind).toBe("openai-compatible");
    expect(custom.modelsEndpoint).toBe("openai");
    expect(custom.docsUrl).toBeUndefined();
    expect(custom.keyHint).toBeUndefined();
  });

  it("keeps static maxTokens within the default output cap, or null", () => {
    for (const p of PROVIDER_CATALOG) {
      for (const m of p.staticModels ?? []) {
        if (m.maxTokens !== null) expect(m.maxTokens, `${p.code} ${m.id}`).toBeLessThanOrEqual(16384);
      }
    }
  });

  it("uses https except for local keyless providers on localhost", () => {
    for (const p of PROVIDER_CATALOG) {
      if (p.baseUrlEditable) expect(p.baseUrl, p.code).toBe("");
      else if (p.keyRequired) expect(p.baseUrl, p.code).toMatch(/^https:\/\//);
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
    // custom: the user's own endpoint has no key page.
    const unconfirmed = ["deepseek", "omniroute", "custom"];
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

describe("keyHintMismatch", () => {
  it("only flags a key that does not start with the documented prefix", () => {
    const openrouter = getProvider("openrouter");
    expect(keyHintMismatch(openrouter, "sk-or-v1-abc")).toBe(false);
    expect(keyHintMismatch(openrouter, "pplx-abc")).toBe(true);
    expect(keyHintMismatch(openrouter, "")).toBe(false);
  });

  it("never flags a provider without a hint", () => {
    expect(keyHintMismatch(getProvider("groq"), "anything")).toBe(false);
    expect(keyHintMismatch(getProvider("custom"), "anything")).toBe(false);
  });
});

// Shut down or deprecated on the providers' own pages (checked 2026-12-22, see T9a-report.md Fix round 1).
const RETIRED_MODEL_IDS = [
  // Groq console.groq.com/docs/deprecations
  "llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768",
  // Cerebras inference-docs.cerebras.ai/support/deprecation
  "llama-3.3-70b", "llama3.1-8b",
  // Together docs.together.ai/docs/serverless-models (no longer listed)
  "meta-llama/Llama-3.3-70B-Instruct-Turbo", "meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo",
  "Qwen/Qwen2.5-72B-Instruct-Turbo", "deepseek-ai/DeepSeek-V3",
  // xAI docs.x.ai/docs/models (no longer listed)
  "grok-2-latest", "grok-2-vision-latest", "grok-beta",
  // Anthropic platform.claude.com models overview (retired / not listed)
  "claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022", "claude-3-opus-20240229",
  // OpenAI developers.openai.com/api/docs/deprecations
  "gpt-4o", "gpt-4o-mini", "gpt-4.1", "o4-mini",
  // Gemini ai.google.dev/gemini-api/docs/models
  "gemini-2.5-flash", "gemini-2.5-pro",
  // Mistral docs.mistral.ai/models (deprecated table)
  "mistral-medium-latest", "codestral-latest",
  // OpenRouter openrouter.ai/api/v1/models (absent)
  "anthropic/claude-3.5-sonnet", "google/gemini-flash-1.5",
];

describe("model ids are current", () => {
  it("records when the ids were last checked", () => {
    expect(readFileSync("src/lib/ai/provider-catalog.ts", "utf8")).toMatch(
      /Model ids last checked on the providers' official pages: 2026-12-22/,
    );
  });

  it("keeps every defaultModel inside its static list", () => {
    for (const p of PROVIDER_CATALOG.filter((p) => p.staticModels?.length)) {
      expect(p.staticModels!.map((m) => m.id), p.code).toContain(p.defaultModel);
    }
  });

  it("contains no retired model id in the catalog, guide, .env.example or model-name placeholder", () => {
    const catalogIds = PROVIDER_CATALOG.flatMap((p) => [p.defaultModel, ...(p.staticModels ?? []).map((m) => m.id)]);
    const guide = JSON.stringify(GUIDE);
    const env = readFileSync(".env.example", "utf8");
    const placeholders = ["src/dictionaries/en.json", "src/dictionaries/id.json"].map(
      (f) => (JSON.parse(readFileSync(f, "utf8")) as { settings: { phModelName: string } }).settings.phModelName,
    );
    for (const id of RETIRED_MODEL_IDS) {
      expect(catalogIds, id).not.toContain(id);
      expect(guide, id).not.toMatch(new RegExp(`[\\s"'\`]${id.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[\\s"'\`,]`));
      expect(env, id).not.toMatch(new RegExp(`["=]${id.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}["\\s]`));
      for (const ph of placeholders) expect(ph.split(/,\s*/), id).not.toContain(id);
    }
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
    for (const p of PROVIDER_CATALOG.filter((p) => p.keyRequired && !p.baseUrlEditable)) {
      const model = buildModel(p.code, p.defaultModel, "sk-test") as { modelId: string };
      expect(model.modelId, p.code).toBe(p.defaultModel);
    }
  });

  it("never lets an empty custom base URL reach the SDK (it would default to api.openai.com)", () => {
    expect(() => buildModel("custom", "my-model", "sk-test")).toThrow(NoModelConfiguredError);
    expect(() => buildModel("custom", "my-model", "sk-test", "")).toThrow(NoModelConfiguredError);
    const model = buildModel("custom", "my-model", "sk-test", "https://llm.example.com/v1") as unknown as {
      modelId: string;
      config: { url: (o: { path: string }) => string; fetch?: unknown };
    };
    expect(model.modelId).toBe("my-model");
    expect(model.config.url({ path: "/chat/completions" })).toBe("https://llm.example.com/v1/chat/completions");
    expect(typeof model.config.fetch).toBe("function");
  });
});

describe("single source of truth", () => {
  it("seed rows equal the catalog", () => {
    expect(providerSeedRows()).toEqual(
      PROVIDER_CATALOG.map((p) => ({
        code: p.code,
        name: p.name,
        baseUrl: p.baseUrl || null,
        requiresKey: p.keyRequired,
        defaultModel: p.defaultModel || null,
      })),
    );
    expect(providerSeedRows().find((r) => r.code === "custom")).toMatchObject({ baseUrl: null, defaultModel: null });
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
      for (const p of PROVIDER_CATALOG.filter((p) => !p.baseUrlEditable)) {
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

  it("the guide table lists every catalog provider usable from .env", () => {
    // custom has no base URL in .env, so it can only be set up per user in Settings.
    const envUsable = PROVIDER_CATALOG.filter((p) => !p.baseUrlEditable);
    for (const locale of ["en", "id"] as const) {
      const table = GUIDE[locale]
        .flatMap((s) => s.blocks)
        .find((b) => b.kind === "table" && b.head.includes("DEFAULT_AI_PROVIDER"));
      expect(table?.kind).toBe("table");
      if (table?.kind !== "table") return;
      expect(table.rows.map((r) => r[1])).toEqual(envUsable.map((p) => p.code));
      expect(table.rows.map((r) => r[2])).toEqual(envUsable.map((p) => p.defaultModel));
    }
  });

  it("the guide documents the custom provider and ALLOW_LOCAL_AI_ENDPOINTS in both languages", () => {
    const en = JSON.stringify(GUIDE.en);
    const id = JSON.stringify(GUIDE.id);
    expect(en).toContain("Custom (OpenAI-compatible)");
    expect(id).toContain("Kustom (OpenAI-compatible)");
    for (const text of [en, id]) {
      expect(text).toContain("ALLOW_LOCAL_AI_ENDPOINTS");
      expect(text).toContain("base URL");
    }
    expect(readFileSync(".env.example", "utf8")).toMatch(/^ALLOW_LOCAL_AI_ENDPOINTS="false"$/m);
  });
});
