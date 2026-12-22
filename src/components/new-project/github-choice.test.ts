import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import { GITHUB_CHOICE_DEFAULT, GithubChoice, connectProjectRepo, type GithubChoiceValue } from "./github-choice";
import type { InfoControl } from "./info-panel";

const sent: unknown[] = [];
vi.mock("@/lib/csrf-client", () => ({
  csrfFetch: async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
    return new Response("{}", { status: 200 });
  },
}));

const dict = en as unknown as Dictionary;
const info: InfoControl = { openKey: null, panelId: "p", label: (n) => n, open: () => {}, close: () => {} };
const render = (value: GithubChoiceValue) =>
  renderToStaticMarkup(createElement(GithubChoice, { dict, value, onChange: () => {}, emptyHint: false, info }));

describe("GithubChoice auto-save consent", () => {
  it("defaults to on, below the notice, only when connecting now", () => {
    expect(GITHUB_CHOICE_DEFAULT.autoSave).toBe(true);
    const html = render({ ...GITHUB_CHOICE_DEFAULT, mode: "now" });
    const box = html.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0] ?? "";
    expect(box).toContain("checked");
    expect(html).toContain(en.dashboard.githubAutoSave);
    expect(html.indexOf("security.yml")).toBeLessThan(html.indexOf(en.dashboard.githubAutoSave));
    expect(render(GITHUB_CHOICE_DEFAULT)).not.toContain('type="checkbox"');
  });

  it("sends the answer with the connect request", async () => {
    sent.length = 0;
    await connectProjectRepo("p1", { ...GITHUB_CHOICE_DEFAULT, mode: "now", repoName: "app", autoSave: false }, dict);
    await connectProjectRepo("p1", { ...GITHUB_CHOICE_DEFAULT, mode: "now", existingRepoUrl: "https://github.com/me/app" }, dict);
    expect(sent).toEqual([
      { repoName: "app", visibility: "private", autoSave: false },
      { existingRepoUrl: "https://github.com/me/app", visibility: "private", autoSave: true },
    ]);
  });
});
