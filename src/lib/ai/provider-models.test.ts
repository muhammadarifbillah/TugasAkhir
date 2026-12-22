import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOpenAICompatibleModels, isOpenAIChatModelId } from "./provider-models";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isOpenAIChatModelId", () => {
  it("keeps chat models with the allowed prefixes", () => {
    for (const id of ["gpt-6-luna", "gpt-6.3-astra", "gpt-5", "gpt-4.1-mini", "o3", "o5-pro"]) {
      expect(isOpenAIChatModelId(id), id).toBe(true);
    }
  });

  it("drops non-chat ids that share those prefixes", () => {
    for (const id of [
      "gpt-4o-mini-tts", "gpt-4o-transcribe", "gpt-4o-mini-transcribe", "gpt-4o-realtime-preview",
      "gpt-realtime", "gpt-4o-audio-preview", "gpt-5-image", "gpt-4o-search-preview", "gpt-5-cyber",
      "dall-e-3", "text-embedding-3-small", "whisper-1",
    ]) {
      expect(isOpenAIChatModelId(id), id).toBe(false);
    }
  });
});

describe("fetchOpenAICompatibleModels", () => {
  it("sends the request through an injected fetch (the SSRF guard)", async () => {
    const fetchImpl = vi.fn(async () => json({ data: [{ id: "my-model" }] }));
    const models = await fetchOpenAICompatibleModels("sk-test", "https://llm.example.com/v1", fetchImpl);
    expect(models.map((m) => m.id)).toEqual(["my-model"]);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("keeps router ids that are not gpt/o-series (OmniRoute catalog)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          data: [
            { id: "auto" },
            { id: "cc/claude-opus-5-5" },
            { id: "opencode-go/deepseek-v4.1-flash" },
          ],
        }),
      ),
    );

    const models = await fetchOpenAICompatibleModels("sk-test", "https://router.example/v1/");

    expect(models.map((m) => m.id)).toEqual([
      "auto",
      "cc/claude-opus-5-5",
      "opencode-go/deepseek-v4.1-flash",
    ]);
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://router.example/v1/models");
  });

  it("keeps only string ids of reasonable length, at most 1000", async () => {
    const many = Array.from({ length: 1500 }, (_, i) => ({ id: `m-${i}` }));
    const fetchImpl = vi.fn(async () =>
      json({ data: [{ id: 42 }, { id: "" }, { id: "x".repeat(201) }, null, { name: "no id" }, { id: "ok" }, ...many] }),
    );
    const models = await fetchOpenAICompatibleModels("sk", "https://llm.example.com/v1", fetchImpl);
    expect(models).toHaveLength(1000);
    expect(models[0].id).toBe("ok");
  });

  it("sends no Authorization header to a keyless local server", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ data: [{ id: "ibm/granite-4-micro" }] })));
    const models = await fetchOpenAICompatibleModels(undefined, "http://localhost:1234/v1");
    expect(models.map((m) => m.id)).toEqual(["ibm/granite-4-micro"]);
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    expect(init.headers).toEqual({});
  });

  it("throws on a rejected key instead of returning an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 401)));
    await expect(fetchOpenAICompatibleModels("bad", "https://router.example/v1")).rejects.toThrow(
      "Provider API 401",
    );
  });
});
