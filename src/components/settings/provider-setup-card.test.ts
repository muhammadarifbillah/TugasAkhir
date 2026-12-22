import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { getProvider } from "@/lib/ai/provider-catalog";
import type { Dictionary } from "@/lib/i18n";
import { ProviderSetupCard } from "./provider-setup-card";

const card = (code: string, dict: Dictionary = en as unknown as Dictionary) =>
  renderToStaticMarkup(
    createElement(ProviderSetupCard, {
      entry: getProvider(code),
      providerName: getProvider(code).name,
      dict,
      baseUrl: "",
      onBaseUrlChange: () => {},
    }),
  );
const links = (html: string) => [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]);

describe("ProviderSetupCard", () => {
  it("links to the key page in a new tab and shows the documented key format", () => {
    const html = card("openrouter");
    const [link] = links(html);
    expect(link).toContain('href="https://openrouter.ai/settings/keys"');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(html).toContain(en.settings.getApiKey);
    expect(html).toContain("sk-or-...");
    expect(html).not.toContain('id="keyBaseUrl"');
  });

  it("has no link when the key page is unknown, only the text steps", () => {
    for (const code of ["deepseek", "omniroute"]) {
      const html = card(code);
      expect(links(html), code).toEqual([]);
      expect(html, code).toContain(en.settings.setupStepDashboard.replace("{provider}", getProvider(code).name));
      expect(html, code).not.toContain(en.settings.keyFormatExample.split("{hint}")[0]);
      // "create a key" and "copy it" are one step when there is no page to open first.
      expect(html.match(/<li>/g), code).toHaveLength(2);
      expect(html, code).not.toContain(en.settings.setupStepCopy);
    }
    expect(card("groq").match(/<li>/g)).toHaveLength(3);
  });

  it("shows no key example when the provider documents none", () => {
    const html = card("groq");
    expect(links(html)).toHaveLength(1);
    expect(html).not.toContain(en.settings.keyFormatExample.split("{hint}")[0]);
  });

  it("asks for a base URL only for the custom provider", () => {
    const html = card("custom");
    expect(html).toContain('id="keyBaseUrl"');
    expect(html).toContain('type="url"');
    expect(links(html)).toEqual([]);
    expect(html).toContain(en.settings.setupStepBaseUrl);
  });

  it("tells keyless local servers that no key is needed", () => {
    const html = card("ollama");
    expect(html).toContain(en.settings.setupKeyless);
    expect(html).not.toContain('id="keyBaseUrl"');
    // Local means the machine or server FUSE runs on, not the visitor's own computer.
    expect(en.settings.setupKeyless).toMatch(/where FUSE runs/);
    expect(id.settings.setupKeyless).toMatch(/tempat FUSE berjalan/);
  });

  it("does not mark the API key as required for keyless providers (form agrees with the server)", () => {
    const source = readFileSync("src/components/settings/byok-manager.tsx", "utf8");
    const keyInput = source.match(/<Input id="apiKey"[\s\S]*?\/>/)?.[0] ?? "";
    expect(keyInput).toContain("required={keyEntry?.keyRequired !== false}");
    expect(keyInput).not.toMatch(/\srequired\s/);
  });

  it("renders in Indonesian", () => {
    const html = card("openrouter", id as unknown as Dictionary);
    expect(html).toContain(id.settings.getApiKey);
    expect(id.settings.getApiKey).not.toBe(en.settings.getApiKey);
  });
});
