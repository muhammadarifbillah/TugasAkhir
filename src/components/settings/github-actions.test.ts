import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { GithubActions } from "./github-actions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
vi.mock("next-auth/react", () => ({ signIn: async () => {} }));

const render = (state: "connected" | "needsToken" | "none", oauthAvailable = false, dict = en as unknown as Dictionary) =>
  renderToStaticMarkup(createElement(GithubActions, { dict, lang: "en", state, oauthAvailable }));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

describe("GithubActions", () => {
  it("shows a labelled password field with a scope hint and GitHub's token page when no token is stored", () => {
    for (const state of ["none", "needsToken"] as const) {
      const html = render(state);
      const input = html.match(/<input[^>]*>/)?.[0] ?? "";
      expect(input, state).toContain('type="password"');
      expect(input, state).toContain('autoComplete="new-password"');
      const idAttr = input.match(/id="([^"]+)"/)?.[1];
      expect(html, state).toContain(`for="${idAttr}"`);
      expect(html, state).toContain(esc(en.settings.githubPatLabel));
      expect(html, state).toContain(esc(en.settings.githubPatHint));
      expect(html, state).toContain('href="https://github.com/settings/personal-access-tokens/new');
      expect(html, state).toContain('target="_blank"');
      expect(html, state).toContain(esc(en.settings.githubPatSave));
    }
  });

  it("offers Disconnect only when something is stored", () => {
    expect(render("none")).not.toContain(en.settings.githubDisconnect);
    expect(render("needsToken")).toContain(en.settings.githubDisconnect);
    expect(render("connected")).toContain(en.settings.githubDisconnect);
  });

  it("hides the field behind Replace token when a token is stored", () => {
    const html = render("connected");
    expect(html).toContain(esc(en.settings.githubPatReplace));
    expect(html).not.toContain('type="password"');
  });

  it("keeps OAuth available next to the token field when it is configured", () => {
    expect(render("none", true)).toContain(en.settings.githubConnect);
    expect(render("none", true)).toContain('type="password"');
    expect(render("none", false)).not.toContain(en.settings.githubConnect);
    expect(render("connected", true)).not.toContain(`>${en.settings.githubConnect}<`);
  });

  it("is localized", () => {
    const html = render("none", false, id as unknown as Dictionary);
    expect(html).toContain(esc(id.settings.githubPatLabel));
    expect(html).toContain(esc(id.settings.githubPatSave));
  });
});
