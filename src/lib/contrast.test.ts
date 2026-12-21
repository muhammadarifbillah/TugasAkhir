import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STAGE_HEX, contrastRatio } from "./contrast";
import { PALETTE, findOffPalette, type PaletteName } from "./palette";

const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
/** Body of the first rule whose selector text is exactly `selector` ("" when absent). */
function block(selector: string): string {
  const start = css.indexOf(selector);
  return start < 0 ? "" : css.slice(start, css.indexOf("}", start));
}

/** Value of `--name` declared in a block body. */
function token(body: string, name: string): string {
  const m = body.match(new RegExp(`(?:^|[\\s;{])${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`${name} missing`);
  return m[1].trim();
}

const STAGES = ["--stage-1", "--stage-2", "--stage-3", "--stage-4", "--stage-5"];
const PALETTE_TEXT = [
  "--foreground",
  "--muted-foreground",
  "--fuse-accent-text",
  "--info",
  ...STAGES,
  "--card-foreground",
  "--secondary-foreground",
  "--accent-foreground",
];
/** §0 exception: status token values are not palette colours and stay unchanged. */
const STATUS_TOKENS = ["--destructive", "--destructive-foreground", "--success", "--success-foreground", "--warning", "--danger"];

function expectAA(body: string, texts: string[], surfaces: string[]) {
  expect(body).not.toBe("");
  for (const bg of surfaces)
    for (const fg of texts) {
      const ratio = contrastRatio(token(body, fg), token(body, bg));
      expect(ratio, `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
}

function expectRoles(body: string, roles: Partial<Record<PaletteName, string[]>>) {
  expect(body).not.toBe("");
  for (const [name, tokens] of Object.entries(roles) as [PaletteName, string[]][])
    for (const t of tokens) expect(token(body, t).toUpperCase(), t).toBe(PALETTE[name]);
}

/** Every rule of globals.css with its enclosing at-rule preludes (comments removed). */
function cssRules(): { ctx: string[]; selector: string; body: string }[] {
  const out: { ctx: string[]; selector: string; body: string }[] = [];
  const stack: string[] = [];
  let buf = "";
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, "")) {
    if (ch === "{") {
      stack.push(buf.slice(buf.lastIndexOf(";") + 1).trim());
      buf = "";
    } else if (ch === "}") {
      const selector = stack.pop() ?? "";
      out.push({ ctx: [...stack], selector, body: buf });
      buf = "";
    } else buf += ch;
  }
  return out;
}

describe("stage colours as text", () => {
  // Starlight Cobalt :root dark palette paired with Porcelain Citadel light workspace & landing tokens.
  const ROOT = block(":root {");
  const SURFACES = [PALETTE.starlightBg, PALETTE.starlightCard, PALETTE.starlightElevated];

  it.each(SURFACES)("every stage colour is AA on %s", (bg) => {
    for (const fg of STAGE_HEX) expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("matches the stage tokens in globals.css", () => {
    STAGE_HEX.forEach((hex, i) => expect(ROOT).toContain(`--stage-${i + 1}: ${hex};`));
  });

  it(":root follows the Starlight Cobalt role map", () => {
    expectRoles(ROOT, {
      starlightBg: ["--background", "--fuse-ink", "--corak-ink", "--primary-foreground", "--fuse-btn-fg", "--fuse-action-fg"],
      porcelainPage: ["--foreground", "--card-foreground", "--popover-foreground", "--secondary-foreground", "--accent-foreground", "--fuse-snow"],
      starlightCard: ["--card", "--popover", "--fuse-deep"],
      starlightElevated: ["--secondary", "--muted", "--accent", "--fuse-harbor"],
      cloudPeriwinkle: ["--muted-foreground", "--info", "--fuse-mist"],
      delftBorder: ["--border", "--input", "--fuse-steel"],
      skyCobalt: ["--primary", "--ring", "--fuse-btn-bg", "--fuse-action"],
    });
  });

  it(":root keeps its text AA and its lines visible", () => {
    expectAA(ROOT, [...PALETTE_TEXT.filter((t) => t !== "--fuse-accent-text"), "--popover-foreground"], ["--background", "--card", "--secondary"]);
    for (const fg of ["--border", "--input", "--ring"])
      for (const bg of ["--background", "--card"])
        expect(contrastRatio(token(ROOT, fg), token(ROOT, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
  });

  it(":root uses only palette colours outside the status exceptions", () => {
    for (const [, name, value] of ROOT.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
      if (STATUS_TOKENS.includes(name)) continue;
      expect(findOffPalette(value), `${name}: ${value}`).toEqual([]);
    }
  });

  it("status, action and brass tokens are AA on page and card", () => {
    expectAA(ROOT, ["--success", "--warning", "--danger", "--fuse-action", "--fuse-brass"], ["--background", "--card"]);
    for (const bg of [PALETTE.starlightCard, PALETTE.starlightElevated])
      for (const fg of ["--success", "--warning", "--danger"])
        expect(contrastRatio(token(ROOT, fg), bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it("button and status-fill pairs are AA", () => {
    for (const [fg, bg] of [
      ["--primary-foreground", "--primary"],
      ["--fuse-btn-fg", "--fuse-btn-bg"],
      ["--fuse-action-fg", "--fuse-action"],
      ["--destructive-foreground", "--destructive"],
      ["--success-foreground", "--success"],
    ])
      expect(contrastRatio(token(ROOT, fg), token(ROOT, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it("high-contrast overrides (OS and header toggle) reach 7:1 with a sky-cobalt line", () => {
    const hc = cssRules().filter(
      (r) =>
        (r.ctx.includes("@media (prefers-contrast: more)") && r.selector === ":root") || r.selector === 'html[data-contrast="high"]',
    );
    expect(hc).toHaveLength(2);
    for (const r of hc) {
      expect(token(r.body, "--muted-foreground").toUpperCase()).toBe(PALETTE.porcelainPage);
      expect(token(r.body, "--border").toUpperCase()).toBe(PALETTE.skyCobalt);
    }
    for (const bg of ["--background", "--muted"]) expect(contrastRatio(PALETTE.porcelainPage, token(ROOT, bg)), bg).toBeGreaterThanOrEqual(7);
  });

  it("no violet clay or retired emerald colours remain in globals.css", () => {
    const lower = css.toLowerCase();
    for (const banned of [
      "#7c3aed",
      "#5b21b6",
      "#b9a6ff",
      "#a78bfa",
      "#2e1065",
      "rgba(124, 58, 237",
      "rgba(139, 92, 246",
      "rgba(167, 139, 250",
      "rgba(120, 110, 255",
      "#02d564",
      "#2ac66a",
      "#047842",
      "#070709",
    ])
      expect(lower, banned).not.toContain(banned);
  });

  it("matches a known pair", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("Porcelain Citadel landing uses one art-directed palette across light and dark-navy bands with WCAG AA contrast", () => {
    expect(css).not.toContain("html:not(.dark) .landing-audit");
    expect(css).not.toContain("html:not(.dark):has(.landing-audit)");
    const synBase = block(".landing-audit {");
    const synLight = block(".landing-audit .syn-band-light {");
    const synDark = block(".landing-audit .syn-band-dark {");
    for (const body of [synBase, synLight, synDark]) {
      expect(body).not.toBe("");
      expectAA(body, ["--foreground", "--muted-foreground", "--primary", "--fuse-action"], ["--background", "--card"]);
      expect(contrastRatio(token(body, "--primary-foreground"), token(body, "--primary")), "primary button").toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(token(body, "--fuse-action-fg"), token(body, "--fuse-action")), "action button").toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of [PALETTE.heritageNavy, PALETTE.deepCobalt, PALETTE.cobaltStage]) {
      expect(contrastRatio(PALETTE.porcelainPage, bg), `porcelainPage on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("Porcelain Citadel light workspace tokens meet WCAG AA and 7:1 high-contrast", () => {
    const lightBody =
      cssRules().find(
        (r) => r.ctx.length === 0 && r.selector === 'html[data-workspace-surface="light"]:not(:has(.landing))',
      )?.body ?? "";
    expectAA(
      lightBody,
      ["--foreground", "--muted-foreground", "--primary", "--primary-hover", "--accent-ink", "--destructive", "--warning", ...STAGES],
      ["--background", "--card", "--secondary"],
    );
    for (const [fg, bg] of [
      ["--primary-foreground", "--primary"],
      ["--primary-foreground", "--primary-hover"],
      ["--destructive-foreground", "--destructive"],
      ["--success-foreground", "--success"],
      ["--success", "--success-surface"],
      ["--warning", "--warning-surface"],
      ["--danger", "--danger-surface"],
    ]) {
      expect(contrastRatio(token(lightBody, fg), token(lightBody, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of ["--background", "--card"]) {
      expect(contrastRatio(token(lightBody, "--border"), token(lightBody, bg)), `--border on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(token(lightBody, "--ring"), token(lightBody, bg)), `--ring on ${bg}`).toBeGreaterThanOrEqual(3);
    }

    const osLightHc = cssRules().filter(
      (r) =>
        r.ctx.includes("@media (prefers-contrast: more)") &&
        r.selector === 'html[data-workspace-surface="light"]:not(:has(.landing))',
    );
    expect(osLightHc).toHaveLength(1);
    expect(token(osLightHc[0].body, "--muted-foreground").toUpperCase()).toBe("#12284C");
    expect(token(osLightHc[0].body, "--border").toUpperCase()).toBe("#12284C");

    const lightHc = block('html[data-workspace-surface="light"][data-contrast="high"]:not(:has(.landing)) {');
    expect(lightHc).not.toBe("");
    expect(token(lightHc, "--muted-foreground").toUpperCase()).toBe("#12284C");
    expect(token(lightHc, "--border").toUpperCase()).toBe("#12284C");
    for (const bg of ["--background", "--card", "--secondary"]) {
      expect(contrastRatio(token(lightHc, "--muted-foreground"), token(lightBody, bg)), `hc muted on ${bg}`).toBeGreaterThanOrEqual(7);
    }
    for (const bg of ["--background", "--card"]) {
      expect(contrastRatio(token(lightHc, "--border"), token(lightBody, bg)), `hc border on ${bg}`).toBeGreaterThanOrEqual(7);
    }

    const heroLight = block('html[data-workspace-surface="light"]:not(:has(.landing)) .fuse-hero-banner {');
    expect(heroLight).not.toBe("");
    for (const fg of ["--foreground", "--muted-foreground", "--fuse-snow", "--fuse-mist", "--accent-ink"]) {
      expect(contrastRatio(token(heroLight, fg), "#091122"), `hero ${fg} on #091122`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(token(heroLight, "--primary-foreground"), token(heroLight, "--primary")), "hero primary button").toBeGreaterThanOrEqual(4.5);
  });
});
