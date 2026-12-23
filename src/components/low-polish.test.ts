import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { GITHUB_CHOICE_DEFAULT, GithubChoice } from "./new-project/github-choice";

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
