import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import type { Dictionary } from "@/lib/i18n";
import type { GithubSync } from "@/lib/github-sync";
import { DeliverablesPanel } from "./deliverables-panel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

const render = (githubRepo: string | null, githubSync: GithubSync) =>
  renderToStaticMarkup(
    createElement(DeliverablesPanel, {
      projectId: "p1",
      version: "v1.0",
      codeArtifacts: null,
      badgePublic: false,
      githubRepo,
      githubSync,
      stageLabel: (c: string) => c,
      projectStatus: "in_progress",
      completedStages: 4,
      totalStages: 5,
      dict: en as unknown as Dictionary,
      lang: "en",
    }),
  );
const box = (html: string, id: string) => html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? "";

describe("DeliverablesPanel auto-save", () => {
  it("asks under the connect notice, preset from the stored answer: off stays off, nothing stored is on", () => {
    expect(box(render(null, {}), "githubAutoSaveConnect")).toContain("checked");
    expect(box(render(null, { auto: true }), "githubAutoSaveConnect")).toContain("checked");
    expect(box(render(null, { auto: false }), "githubAutoSaveConnect")).not.toContain("checked");
    const html = render(null, {});
    expect(html.indexOf(en.deliverables.autoSaveConnectNote.slice(0, 20))).toBeLessThan(html.indexOf('id="githubAutoSaveConnect"'));
  });

  it("with a connected repo shows the stored state: the offer when unanswered, the switch otherwise", () => {
    const repo = "https://github.com/me/app";
    expect(render(repo, {})).toContain(en.deliverables.syncOfferYes);
    expect(render(repo, { auto: false })).not.toContain(en.deliverables.syncOfferYes);
    expect(render(repo, { auto: false })).toMatch(/<input[^>]*type="checkbox"(?![^>]*checked)[^>]*>/);
  });
});

describe("M5: Handover progress follows a download", () => {
  it("a successful download refreshes the server data (the ZIP and docs record a deliverable)", () => {
    const source = readFileSync("src/components/studio/deliverables-panel.tsx", "utf8");
    const body = source.slice(source.indexOf("async function downloadBlob"), source.indexOf("function downloadZip"));
    expect(source).toContain("const router = useRouter();");
    expect(body.indexOf("router.refresh()")).toBeGreaterThan(body.indexOf("link.click()"));
    expect(body.slice(0, body.indexOf("link.click()"))).not.toContain("router.refresh()");
  });
});
