import { describe, expect, it } from "vitest";
import { apiKeyInputError, baseUrlChangeError, baseUrlInputError, requestBaseUrl } from "./key-base-url";

describe("baseUrlInputError (save key / connection test)", () => {
  it("requires a base URL for the custom provider", () => {
    expect(baseUrlInputError("custom", undefined)).toBe("BASE_URL_REQUIRED");
    expect(baseUrlInputError("custom", "  ")).toBe("BASE_URL_REQUIRED");
    expect(baseUrlInputError("custom", "https://llm.example.com/v1")).toBeNull();
  });

  it("rejects a client-sent base URL for every other provider instead of ignoring it", () => {
    expect(baseUrlInputError("openai", "https://evil.example.com/v1")).toBe("BASE_URL_NOT_ALLOWED");
    expect(baseUrlInputError("ollama", "http://localhost:11434")).toBe("BASE_URL_NOT_ALLOWED");
    expect(baseUrlInputError("openai", undefined)).toBeNull();
    expect(baseUrlInputError("openai", "")).toBeNull();
  });
});

describe("baseUrlChangeError (edit key)", () => {
  const stored = "https://llm.example.com/v1";

  it("rejects a base URL change without the key typed again", () => {
    expect(baseUrlChangeError({ providerCode: "custom", storedBaseUrl: stored, nextBaseUrl: "https://other.example.com/v1" })).toBe(
      "KEY_REQUIRED_FOR_BASE_URL",
    );
    expect(
      baseUrlChangeError({ providerCode: "custom", storedBaseUrl: stored, nextBaseUrl: "https://other.example.com/v1", apiKey: " " }),
    ).toBe("KEY_REQUIRED_FOR_BASE_URL");
  });

  it("accepts the change together with the key, or an unchanged URL without it", () => {
    expect(
      baseUrlChangeError({ providerCode: "custom", storedBaseUrl: stored, nextBaseUrl: "https://other.example.com/v1", apiKey: "sk-new" }),
    ).toBeNull();
    expect(baseUrlChangeError({ providerCode: "custom", storedBaseUrl: stored, nextBaseUrl: stored })).toBeNull();
    expect(baseUrlChangeError({ providerCode: "custom", storedBaseUrl: stored })).toBeNull();
  });

  it("rejects a base URL on a provider whose URL is not editable", () => {
    expect(baseUrlChangeError({ providerCode: "openai", storedBaseUrl: null, nextBaseUrl: stored, apiKey: "sk" })).toBe(
      "BASE_URL_NOT_ALLOWED",
    );
  });
});

describe("apiKeyInputError", () => {
  it("requires a key for keyed providers (and unknown codes) only", () => {
    expect(apiKeyInputError("openai", "")).toBe("API_KEY_REQUIRED");
    expect(apiKeyInputError("openai", "  ")).toBe("API_KEY_REQUIRED");
    expect(apiKeyInputError("nope", "")).toBe("API_KEY_REQUIRED");
    expect(apiKeyInputError("openai", "sk-x")).toBeNull();
    expect(apiKeyInputError("ollama", "")).toBeNull();
    expect(apiKeyInputError("lmstudio", "")).toBeNull();
  });
});

describe("requestBaseUrl", () => {
  it("uses only the key's base URL for the custom provider", () => {
    expect(requestBaseUrl("custom", "https://operator.example.com/v1", "https://mine.example.com/v1")).toBe("https://mine.example.com/v1");
    expect(requestBaseUrl("custom", "https://operator.example.com/v1", null)).toBeUndefined();
    expect(requestBaseUrl("custom", "", "")).toBeUndefined();
  });

  it("uses the operator's provider row for every other provider, never the key", () => {
    expect(requestBaseUrl("openai", "https://api.openai.com/v1", "https://evil.example.com/v1")).toBe("https://api.openai.com/v1");
    expect(requestBaseUrl("openai", null, "https://evil.example.com/v1")).toBeUndefined();
  });
});
