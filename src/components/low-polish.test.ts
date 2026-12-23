import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { GITHUB_CHOICE_DEFAULT, GithubChoice, connectProjectRepo } from "./new-project/github-choice";
import { finalizeErrorText } from "./studio/finalize-error";

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/csrf-client", () => ({ csrfFetch: fetchMock }));

describe("Fix round 1 minor findings", () => {
  it("6: databases subtitle names the lock, and the server's finalize sentence never reaches the user", () => {
    expect(id.databases.subtitle).not.toMatch(/\bfix\b/i);
    expect(en.databases.subtitle).not.toMatch(/finali[sz]ed/i);
    for (const d of [id, en]) {
      const dict = d as unknown as Dictionary;
      expect(finalizeErrorText(409, dict)).toBe(dict.studio.finalizeNeedsFinish);
      expect(finalizeErrorText(429, dict)).toBe(dict.studio.rateLimited);
      expect(finalizeErrorText(500, dict)).toBe(dict.studio.requestFailed);
    }
    const ws = read("src/components/studio/studio-workspace.tsx");
    const toggle = ws.slice(ws.indexOf("async function toggleFinalize"), ws.indexOf("async function toggleFinalize") + 1200);
    expect(toggle).toContain("finalizeErrorText(res.status, dict)");
    expect(toggle).not.toMatch(/data\.error \?\?/);
  });

  it("7: when locked the button says the action, the state stands next to it, the reason is linked", () => {
    const ws = read("src/components/studio/studio-workspace.tsx");
    expect(ws).toMatch(/\{finalizedAt \? dict\.studio\.unfinalizeProject : dict\.studio\.finalizeProject\}/);
    expect(ws).toMatch(/\{finalizedAt && <Badge[^>]*>\{dict\.studio\.finalizedLabel\}<\/Badge>\}/);
    expect(ws).toMatch(/aria-describedby=\{!finalizedAt && !canFinalize \? finalizeReasonId : undefined\}/);
    expect(ws).toMatch(/<span id=\{finalizeReasonId\}/);
  });

  it("8: the wizard maps REPO_EMPTY and the token codes; every fallback is a full sentence", async () => {
    const dict = id as unknown as Dictionary;
    const value = { ...GITHUB_CHOICE_DEFAULT, mode: "now" as const, repoName: "toko" };
    const answer = (status: number, code?: string) =>
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: "English", ...(code ? { code } : {}) }), { status }));
    answer(400, "REPO_EMPTY");
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.deliverables.syncReasons.REPO_EMPTY);
    answer(400, "AUTH");
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.deliverables.syncReasons.AUTH);
    answer(400, "FORBIDDEN");
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.deliverables.syncReasons.FORBIDDEN);
    for (const d of [id, en]) expect(d.studio.requestFailed).toMatch(/\.$/);
    expect(id.dashboard.createProjectInvalid).toMatch(/nama/);
    expect(id.dashboard.createProjectInvalid).toMatch(/tema/);
    expect(id.dashboard.createProjectInvalid).not.toMatch(/deskripsi|fitur/);
    expect(en.dashboard.createProjectInvalid).toMatch(/name/);
    expect(en.dashboard.createProjectInvalid).toMatch(/theme/);
  });

  it("11: no success box while problems are open; projectLocked names the Testing stage scan", () => {
    const panel = read("src/components/studio/deliverables-panel.tsx");
    expect(panel).toMatch(/allDone \? "border-success\/30 bg-success\/5" : "border-\[var\(--border-strong\)\] bg-\[var\(--surface-inset\)\]"/);
    expect(id.workspace.projectLocked).toContain("pindai ulang di Tahap Pengujian");
    expect(en.workspace.projectLocked).toContain("new scan in the Testing stage");
  });

  it("12: the login page never says the app has no sign-in; RESCAN_FIRST names the scanner", () => {
    const login = read("src/app/[lang]/login/page.tsx");
    expect(login).not.toMatch(/no authentication provider/);
    expect(login).toContain("{dict.auth.githubNotConfigured}");
    expect(id.workspace.reopenRescanFirst).toContain("Kalau pemindai tidak tersedia, hubungi pengelola server.");
    expect(en.workspace.reopenRescanFirst).toContain("If the scanner is not available, contact the server administrator.");
  });

  it("10: the applied label is not broken inside the word", () => {
    const panel = read("src/components/studio/studio-right-panel.tsx");
    const label = panel.slice(panel.lastIndexOf("<div", panel.indexOf("{w.applied}")), panel.indexOf("{w.applied}"));
    expect(label).not.toMatch(/overflow-wrap|break-all|break-words/);
  });
});

const read = (path: string) => readFileSync(path, "utf8");

describe("FW-B9 low findings", () => {
  it("the GitHub choice radios move with the arrow keys and only the checked one is in the tab order", () => {
    const html = renderToStaticMarkup(
      createElement(GithubChoice, {
        dict: id as unknown as Dictionary,
        value: GITHUB_CHOICE_DEFAULT,
        onChange: () => {},
        emptyHint: false,
        info: { openKey: null, panelId: "p", label: (n: string) => n, open: () => {}, close: () => {} },
      }),
    );
    const radios = html.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];
    expect(radios.length).toBe(2);
    expect(radios.filter((r) => r.includes('tabindex="0"'))).toHaveLength(1);
    expect(radios.filter((r) => r.includes('tabindex="-1"'))).toHaveLength(1);
    expect(read("src/components/new-project/github-choice.tsx")).toMatch(/role="radiogroup"[^>]*onKeyDown=\{\(e\) => tabKeyNav\(/);
  });

  it("the applied counter label wraps instead of being cut off", () => {
    const panel = read("src/components/studio/studio-right-panel.tsx");
    const label = panel.slice(panel.lastIndexOf("<div", panel.indexOf("{w.applied}")), panel.indexOf("{w.applied}"));
    expect(label).not.toContain("truncate");
  });

  it("finished projects are not called 'ready for handover'", () => {
    for (const d of [id, en]) {
      expect(d.dashboard.statCompletedHint).not.toMatch(/siap serah terima|ready for handover/);
      expect(d.deliverables.filesReady).not.toMatch(/siap serah terima|ready for handover/);
    }
  });

  it("copying the badge is confirmed in words through a live region", () => {
    const panel = read("src/components/studio/deliverables-panel.tsx");
    expect(panel).toContain('<span role="status" className="sr-only">{badgeCopied ? dict.deliverables.badgeCopied : ""}</span>');
  });

  it("the security panel has one name on phones and desktops", () => {
    const ws = read("src/components/studio/studio-workspace.tsx");
    expect(ws).not.toContain("w.toggleSecurityPanel");
    expect(ws).toContain("<span>{dict.studio.securityPanel}</span>");
  });

  it("the show-password toggle has its own name, not the field's", () => {
    expect(id.auth.showPassword).toBe("Tampilkan kata sandi");
    expect(en.auth.showPassword).toBe("Show password");
    for (const form of ["src/components/auth/login-form.tsx", "src/components/auth/register-form.tsx"]) {
      const src = read(form);
      expect(src, form).toContain("aria-label={dict.auth.showPassword}");
      expect(src, form).not.toMatch(/aria-label=\{dict\.auth\.passwordLabel\}\s*aria-pressed/);
    }
  });
});
