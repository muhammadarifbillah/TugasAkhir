import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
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

describe("FW-B5: Handover texts", () => {
  const done = (completedStages: number) =>
    renderToStaticMarkup(
      createElement(DeliverablesPanel, {
        projectId: "p1",
        version: "v1.0",
        codeArtifacts: null,
        badgePublic: false,
        githubRepo: null,
        githubSync: {},
        stageLabel: (c: string) => c,
        projectStatus: "completed",
        completedStages,
        totalStages: 5,
        dict: en as unknown as Dictionary,
        lang: "en",
      }),
    );

  it("the congratulation shows only while no problems are open", () => {
    expect(done(5)).toContain(en.deliverables.congrats);
    expect(done(4)).not.toContain(en.deliverables.congrats);
  });

  it("the database lock says why it is disabled in visible text, not only in a title", () => {
    const ws = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");
    expect(ws).toMatch(/disabled=\{dbBusy \|\| \(!finalizedAt && !canFinalize\)\}/);
    expect(ws).toContain("const canFinalize = projectCompleted && allStagesComplete;");
    expect(ws).toMatch(/\{!finalizedAt && !canFinalize && \(\s*<span[^>]*>\{dict\.studio\.finalizeNeedsFinish\}<\/span>/);
  });
});

describe("FW-B5: approved texts in both languages", () => {
  const get = (d: unknown, path: string) => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
  const TEXTS: [string, string, string][] = [
    ["studio.finalizeProject", "Kunci untuk database", "Lock for database"],
    ["studio.unfinalizeProject", "Buka kunci database", "Unlock database"],
    ["studio.finalizedLabel", "Terkunci untuk database", "Locked for database"],
    [
      "deliverables.incompleteNotice",
      'Proyek berjalan: {completed}/{total} tahap selesai. Buku Panduan, Laporan ISO 27001, dan Matriks Ketertelusuran terbuka setelah "Selesaikan Proyek". Sebelum itu Anda masih bisa kembali ke tahap sebelumnya.',
      'Project in progress: {completed}/{total} stages completed. The Manual Book, ISO 27001 report and Traceability Matrix unlock after "Finish Project". Until then you can still go back to an earlier stage.',
    ],
    ["workspace.exportHint", 'Pakai "Unduh ZIP" atau "Push ke GitHub" di tab Hasil akhir.', 'Use "Download ZIP" or "Push to GitHub" in the Deliverables tab.'],
    ["deliverables.disconnectRepo", "Lepas repo", "Disconnect repo"],
    ["settings.githubDisconnect", "Hapus token", "Remove token"],
    [
      "settings.githubDisconnectDesc",
      "Token GitHub dihapus dari FUSE. Simpan otomatis dan push berhenti sampai Anda menempel token lagi.",
      "The GitHub token is removed from FUSE. Auto-save and push stop until you paste a token again.",
    ],
    ["workspace.tabTraceability", "Ketertelusuran", "Traceability"],
    ["deliverables.congrats", "Kelima tahap Secure SDLC sudah selesai.", "All five Secure SDLC stages are completed."],
    ["deliverables.pushGithub", "Push ke repositori GitHub Anda", "Push to your GitHub repository"],
    ["studio.fixed", "Sudah diperbaiki", "Fixed"],
    ["studio.autoFix", "Perbaiki otomatis", "Auto-Fix"],
  ];

  it("matches the approved wording", () => {
    for (const [key, idText, enText] of TEXTS) {
      expect(get(id, key), key).toBe(idText);
      expect(get(en, key), key).toBe(enText);
    }
  });

  it("the database empty state names the new lock label", () => {
    expect(id.databases.emptyNext).toContain(`"${id.studio.finalizeProject}"`);
    expect(en.databases.emptyNext).toContain(`"${en.studio.finalizeProject}"`);
  });

  it("no English leftovers, no 'aman' promises in placeholders, one spelling of Restoran & Kafe and Ketertelusuran", () => {
    const values = (o: unknown): string[] => (typeof o === "string" ? [o] : Object.values(o as object).flatMap(values));
    const all = values(id).map((v) => `"${v}"`).join("\n");
    for (const word of ["Deliverable", '"Error"', "Auto-Fix", "Download ZIP", "Keterlacakan", "keterlacakan", "Finalisasi", "Putuskan"]) expect(all, word).not.toContain(word);
    expect(id.dashboard.phName).toMatch(/^contoh: /);
    expect(id.deliverables.phRepoName).toMatch(/^contoh: /);
    for (const ph of [id.dashboard.phName, id.deliverables.phRepoName]) expect(ph).not.toMatch(/aman/i);
    expect(all).not.toContain("Restoran & kafe");
    expect(values(en).join("\n")).not.toContain("Restaurant & café");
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
