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

const REPO = "https://github.com/me/app";
const render = (sync: GithubSync, compact = false, dict = en as unknown as Dictionary) =>
  renderToStaticMarkup(
    createElement(GithubSyncStatus, { projectId: "p1", repo: REPO, sync, stageLabel: (c: string) => `Stage ${c}`, dict, compact }),
  );
const at = "2026-12-22T10:00:00.000Z";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const checkbox = (html: string) => html.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0] ?? "";

describe("GithubSyncStatus", () => {
  it("asks a project that never answered, in every stage, and shows no switch until then", () => {
    for (const compact of [true, false]) {
      const html = render({}, compact);
      expect(html).toContain(esc(en.deliverables.syncOfferTitle.replace("{repo}", "me/app")));
      expect(html).toContain(`>${esc(en.deliverables.syncOfferYes)}<`);
      expect(html).toContain(`>${esc(en.deliverables.syncOfferNo)}<`);
      expect(checkbox(html)).toBe("");
    }
  });

  it("on phones the offer keeps question, public-repo warning and buttons in view and folds the rest into a details", () => {
    for (const dict of [en, id]) {
      const d = dict.deliverables;
      expect(d.syncOfferDesc).toContain(d.syncOfferPublic);
      expect(d.syncOfferWhat).toBeTruthy();
      const html = render({}, true, dict as unknown as Dictionary);
      const details = html.match(/<details class="([^"]*)"><summary[^>]*>([^<]*)<\/summary>(.*?)<\/details>/);
      expect(details?.[1]).toContain("md:hidden");
      expect(details?.[2]).toBe(esc(d.syncOfferWhat));
      expect(details?.[3]).toContain(esc(d.syncOfferDesc));
      const outside = html.replace(details?.[0] ?? "", "");
      expect(outside).toMatch(new RegExp(`<p class="[^"]*md:hidden[^"]*">${esc(d.syncOfferPublic)}</p>`));
      expect(outside).toMatch(new RegExp(`<p class="hidden [^"]*md:block">${esc(d.syncOfferDesc).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</p>`));
    }
  });

  it("shows the off switch in every stage once answered", () => {
    expect(checkbox(render({ auto: true }, true))).toContain("checked");
    expect(checkbox(render({ auto: false }, true))).not.toContain("checked");
    expect(render({ auto: true }, true)).toContain(esc(en.deliverables.autoSaveLabel));
  });

  it("explains a failure in the user's language and offers to try again", () => {
    for (const [dict, d] of [[en, "en"], [id, "id"]] as const) {
      const html = render({ auto: true, last: { stage: "design", at, ok: false, code: "AUTH" } }, true, dict as unknown as Dictionary);
      expect(html, d).toContain(esc(dict.deliverables.syncReasons.AUTH));
      expect(html, d).toContain(esc(dict.deliverables.syncRetry));
      expect(html, d).toContain("Stage design");
    }
  });

  it("shows an interrupted save as unfinished, not as a failure or as the previous success", () => {
    const html = render({ auto: true, last: { stage: "design", at, ok: false, code: "PENDING" } }, true);
    expect(html).toContain(esc(en.deliverables.syncPending.replace("{stage}", "Stage design")));
    expect(html).toContain(esc(en.deliverables.syncRetry));
    expect(html).not.toContain(esc(en.deliverables.syncFailed.replace("{stage}", "Stage design")));
  });

  it("has a sentence for every code the job can record, and falls back for unknown ones", () => {
    for (const code of SYNC_ERROR_CODES) {
      expect(en.deliverables.syncReasons[code], code).toBeTruthy();
      expect(id.deliverables.syncReasons[code], code).toBeTruthy();
    }
    expect(render({ auto: true, last: { stage: "design", at, ok: false, code: "SOMETHING_NEW" } })).toContain(
      esc(en.deliverables.syncReasons.FAILED),
    );
  });

  it("links the commit after a successful save and says so when nothing changed; compact hides successes", () => {
    const ok = render({ auto: true, branch: "fuse/v1.0", last: { stage: "design", at, ok: true, commitUrl: "https://github.com/me/app/commit/abc" } });
    expect(ok).toContain('href="https://github.com/me/app/commit/abc"');
    expect(ok).toContain("fuse/v1.0");
    const same = render({ auto: true, branch: "fuse/v1.0", last: { stage: "design", at, ok: true } });
    expect(same).not.toContain("<a ");
    expect(same).toContain("fuse/v1.0");
    // A repo's own default branch may hold signs that mean something to replace.
    expect(render({ auto: true, branch: "rilis$'", last: { stage: "design", at, ok: true } })).toContain(esc(en.deliverables.syncUnchanged.replace("{stage}", "Stage design").replace("{branch}", () => "rilis$'")));
    expect(render({ auto: true, branch: "fuse/v1.0", last: { stage: "design", at, ok: true } }, true)).not.toContain("fuse/v1.0");
  });

  it("the notices name the paths FUSE writes, say commits in a public repo are visible to everyone, and that the switch is in every stage", () => {
    for (const dict of [en, id]) {
      const d = dict.deliverables;
      for (const text of [d.autoSaveDesc, d.syncOfferDesc, d.autoSaveConnectNote, dict.dashboard.githubRepoHint]) {
        expect(text).toContain(".github/workflows/security.yml");
        expect(text).toContain("docs/");
        expect(text).toMatch(/publi[ck]/i);
      }
    }
    expect(en.dashboard.githubRepoHint).not.toMatch(/turn it off in the Handover stage/);
    expect(id.dashboard.githubRepoHint).not.toMatch(/dimatikan di Tahap Serah Terima/);
  });

  it("never claims FUSE overwrites nothing", () => {
    expect(id.deliverables.syncReasons.CONFLICT).not.toMatch(/tanpa menimpa apa pun/);
    expect(id.deliverables.syncReasons.CONFLICT).toContain("tanpa menghapus berkas Anda atau menulis ulang riwayat");
    expect(en.deliverables.syncReasons.CONFLICT).toContain("without deleting your files or rewriting history");
  });
});
