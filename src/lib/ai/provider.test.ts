import { generateText } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AI_PROVIDERS } from "@/lib/landing-facts";
import { classifyProviderError, NoModelConfiguredError } from "./errors";
import { buildModel } from "./provider";

describe("custom-endpoint errors are recognisable wherever they are classified", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const notFound = async () => new Response("<html><a href='/models'>Models</a> 404</html>", { status: 404 });

  it("a 404 from the custom base URL says 'check the base URL' without a flag from the route", async () => {
    vi.stubGlobal("fetch", vi.fn(notFound));
    // IP literal: the guard needs no DNS; it is public, so the request reaches the stubbed fetch.
    const model = buildModel("custom", "my-model", "sk-test", "https://93.184.216.34/v1");
    const err = await generateText({ model, prompt: "ping", maxRetries: 0 }).catch((e: unknown) => e);
    expect(classifyProviderError(err)?.code).toBe("AI_BASE_URL");
  });

  it("the same 404 from a built-in provider stays neutral", async () => {
    vi.stubGlobal("fetch", vi.fn(notFound));
    const model = buildModel("openai", "gpt-6-luna", "sk-test");
    const err = await generateText({ model, prompt: "ping", maxRetries: 0 }).catch((e: unknown) => e);
    expect(classifyProviderError(err)?.code).toBe("AI_ENDPOINT");
  });
});

describe("buildModel", () => {
  it("routes omniroute through the OpenAI-compatible client", () => {
    const model = buildModel("omniroute", "opencode-go/deepseek-v4.1-flash", "sk-test") as {
      provider: string;
      modelId: string;
    };
    expect(model.provider).toContain("omniroute");
    expect(model.modelId).toBe("opencode-go/deepseek-v4.1-flash");
  });

  it("refuses omniroute without a key instead of falling back to an env key", () => {
    expect(() => buildModel("omniroute", "opencode-go/deepseek-v4.1-flash")).toThrow(
      NoModelConfiguredError,
    );
  });

  it("advertises every provider buildModel handles", () => {
    expect(AI_PROVIDERS).toContain("OmniRoute");
  });

  it("builds an Ollama model the installed ai SDK accepts, without an env key", () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-operator-must-not-leak";
    try {
      const model = buildModel("ollama", "llama3.2", undefined, "http://localhost:11434/v1") as {
        specificationVersion: string;
        provider: string;
        modelId: string;
      };
      // ollama-ai-provider@1 returned spec "v1", which ai@7 rejects at call time.
      expect(model.specificationVersion).not.toBe("v1");
      expect(model.provider).toContain("ollama");
      expect(model.modelId).toBe("llama3.2");
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });
});
