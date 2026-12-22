import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { ByokManager } from "./byok-manager";

const html = renderToStaticMarkup(
  createElement(ByokManager, {
    providers: [
      { code: "anthropic", name: "Anthropic", requiresKey: true },
      { code: "custom", name: "Custom (OpenAI-compatible)", requiresKey: true },
    ],
    apiKeys: [{ id: "k1", providerCode: "custom", keyMasked: "sk-fus...0001", label: null, baseUrl: null, isActive: true }],
    models: [
      { id: "m1", providerCode: "custom", modelName: "fuse-stub-1", temperature: 0.7, maxTokens: 16384, isDefault: true, apiKeyMasked: null },
    ],
    dict: id as unknown as Dictionary,
  }),
);

describe("L4: Settings names the provider, not its code", () => {
  it("key and model rows show the provider label", () => {
    expect(html.match(new RegExp(id.settings.customProvider.replace(/[()]/g, "\\$&"), "g"))?.length).toBe(2);
    expect(html).not.toMatch(/>custom</);
  });
});

describe("L5: Tambah model starts from the only key", () => {
  it("with exactly one key, opening the form preselects its provider and key", () => {
    const source = readFileSync("src/components/settings/byok-manager.tsx", "utf8");
    expect(source).toMatch(
      /if \(!showModelForm && keys\.length === 1\) \{\s*setModelProvider\(keys\[0\]\.providerCode\);\s*setModelKey\(keys\[0\]\.id\);/,
    );
  });
});
