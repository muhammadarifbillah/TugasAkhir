import { describe, expect, it } from "vitest";
import { AI_PROVIDERS } from "@/lib/landing-facts";
import { NoModelConfiguredError } from "./errors";
import { buildModel } from "./provider";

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
