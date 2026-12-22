import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { SYNC_ERROR_CODES } from "@/lib/github-push-error";
import type { GithubSync } from "@/lib/github-sync";
import { GithubSyncStatus } from "./github-sync-status";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

const render = (sync: GithubSync, onlyFailure = false, dict = en as unknown as Dictionary) =>
  renderToStaticMarkup(
    createElement(GithubSyncStatus, { projectId: "p1", sync, stageLabel: (c: string) => `Stage ${c}`, dict, onlyFailure }),
  );
const at = "2026-12-22T10:00:00.000Z";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

describe("GithubSyncStatus", () => {
  it("renders nothing before the first auto-save", () => {
    expect(render({})).toBe("");
  });

  it("explains a failure in the user's language and offers to try again", () => {
    for (const [dict, d] of [[en, "en"], [id, "id"]] as const) {
      const html = render({ last: { stage: "design", at, ok: false, code: "AUTH" } }, false, dict as unknown as Dictionary);
      expect(html, d).toContain(esc(dict.deliverables.syncReasons.AUTH));
      expect(html, d).toContain(esc(dict.deliverables.syncRetry));
      expect(html, d).toContain("Stage design");
    }
  });

  it("has a sentence for every code the job can record, and falls back for unknown ones", () => {
    for (const code of SYNC_ERROR_CODES) {
      expect(en.deliverables.syncReasons[code], code).toBeTruthy();
      expect(id.deliverables.syncReasons[code], code).toBeTruthy();
    }
    expect(render({ last: { stage: "design", at, ok: false, code: "SOMETHING_NEW" } })).toContain(esc(en.deliverables.syncReasons.FAILED));
  });

  it("links the commit after a successful save and says so when nothing changed", () => {
    const ok = render({ branch: "fuse/v1.0", last: { stage: "design", at, ok: true, commitUrl: "https://github.com/me/app/commit/abc" } });
    expect(ok).toContain('href="https://github.com/me/app/commit/abc"');
    expect(ok).toContain("fuse/v1.0");
    const same = render({ branch: "fuse/v1.0", last: { stage: "design", at, ok: true } });
    expect(same).not.toContain("<a ");
    expect(same).toContain("fuse/v1.0");
  });

  it("near the stage confirmation only failures are shown", () => {
    expect(render({ branch: "fuse/v1.0", last: { stage: "design", at, ok: true } }, true)).toBe("");
    expect(render({ last: { stage: "design", at, ok: false, code: "TIMEOUT" } }, true)).toContain(esc(en.deliverables.syncReasons.TIMEOUT));
  });
});
