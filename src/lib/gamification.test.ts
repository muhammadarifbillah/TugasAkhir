import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { PixelFrame } from "@/components/pixel/pixel-frame";
import { PixelIcon } from "@/components/pixel/pixel-icon";
import { BadgePanel } from "@/components/studio/badge-panel";
import { ProjectCard } from "@/components/dashboard/project-card";
import type { ProjectCardData } from "@/components/project-list";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import {
  RETRO_PIXEL_TOKENS,
  deriveBadges,
  findingIconClass,
  findingsLabel,
  levelOf,
  monstersByProject,
  monstersOf,
} from "./gamification";
import { GUIDE } from "./guide";
import { SITE_THEMES } from "./site-themes";

const stages = (done: number) =>
  Array.from({ length: 5 }, (_, i) => ({ status: i < done ? "completed" : i === done ? "active" : "not_started" }));
const base = { completedStages: 0, scanned: false, boss: 0, projectCompleted: false, repoLinked: false };
const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("levelOf", () => {
  it("level is the first unfinished stage, 5 once all are done", () => {
    expect(levelOf(stages(0))).toEqual({ level: 1, completed: 0 });
    expect(levelOf(stages(2))).toEqual({ level: 3, completed: 2 });
    expect(levelOf(stages(5))).toEqual({ level: 5, completed: 5 });
  });
});

describe("monstersOf", () => {
  it("null before any scan; boss = critical + high", () => {
    expect(monstersOf(null)).toBeNull();
    expect(monstersOf([])).toEqual({ open: 0, boss: 0 });
    expect(monstersOf([{ severity: "critical" }, { severity: "high" }, { severity: "low" }])).toEqual({ open: 3, boss: 2 });
  });
});

describe("monstersByProject", () => {
  it("folds one groupBy result into per-project open/boss counts", () => {
    const rows = [
      { projectId: "a", severity: "critical" as const, _count: { _all: 2 } },
      { projectId: "a", severity: "low" as const, _count: { _all: 3 } },
      { projectId: "b", severity: "medium" as const, _count: { _all: 1 } },
    ];
    const byProject = monstersByProject(rows);
    expect(byProject.get("a")).toEqual({ open: 5, boss: 2 });
    expect(byProject.get("b")).toEqual({ open: 1, boss: 0 });
    expect(byProject.get("c")).toBeUndefined();
  });
});

describe("finding labels", () => {
  it("EN has singular and plural, ID keeps one form, boss reads critical-high", () => {
    expect(findingsLabel(en.game, { open: 1, boss: 0 })).toBe("1 open finding · 0 critical-high");
    expect(findingsLabel(en.game, { open: 2, boss: 1 })).toBe("2 open findings · 1 critical-high");
    expect(findingsLabel(id.game, { open: 1, boss: 0 })).toBe("1 temuan terbuka · 0 kritis-tinggi");
    expect(findingsLabel(id.game, { open: 2, boss: 1 })).toBe("2 temuan terbuka · 1 kritis-tinggi");
    for (const g of [en.game, id.game]) expect(`${g.monsters} ${g.monstersOne} ${g.boss}`).not.toMatch(/monster|\bbos+\b/i);
  });

  it("icon colour uses semantic tokens: boss destructive, other open warning, none muted", () => {
    expect(findingIconClass({ open: 3, boss: 1 })).toBe("text-destructive");
    expect(findingIconClass({ open: 3, boss: 0 })).toBe("text-warning");
    expect(findingIconClass({ open: 0, boss: 0 })).toBe("text-muted-foreground");
    expect(findingIconClass(null)).toBe("text-muted-foreground");
  });
});

describe("catalog wording", () => {
  it("usage analytics and the translated Sage palette", () => {
    expect(id.wizard.features.saas.analytics.name).toBe("Analitik penggunaan");
    expect(en.wizard.features.saas.analytics.name).toBe("Usage analytics");
    expect(id.wizard.palettes["smooth-sage"]).toBe("Hijau sage");
  });

  it("the guide no longer says monster or boss for findings", () => {
    const guide = read("src/lib/guide.ts");
    expect(guide).not.toMatch(/\["(Monster|Bos|Boss)"/);
    expect(guide).toContain('["Temuan terbuka"');
    expect(guide).toContain('["Open findings"');
  });

  it("no user-visible game string or guide text uses Monster/Bos/Boss as a word", () => {
    const word = /\b(monsters?|bos|boss(es)?)\b/i;
    const strings = (o: unknown): string[] =>
      typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(strings) : [];
    for (const [lang, dict] of [["en", en], ["id", id]] as const) {
      expect(strings(dict.game).filter((s) => word.test(s)), `game.* ${lang}`).toEqual([]);
      expect(strings(GUIDE[lang]).filter((s) => word.test(s)), `guide ${lang}`).toEqual([]);
    }
  });

  it("the guide's badge paragraph names the badge exactly as the dictionary does", () => {
    for (const [lang, dict] of [["en", en], ["id", id]] as const) {
      const game = GUIDE[lang].find((s) => s.id === "game")!;
      expect(JSON.stringify(game.blocks)).toContain(dict.game.badges.noBoss.name);
    }
    expect(id.game.badges.noBoss.name).toBe("Tanpa kritis-tinggi");
    expect(en.game.badges.noBoss.name).toBe("No critical-high");
  });
});

describe("deriveBadges", () => {
  it("never gives noBoss before a scan, only when scanned with zero boss", () => {
    expect(deriveBadges(base)).toEqual([]);
    expect(deriveBadges({ ...base, boss: 0, scanned: false })).not.toContain("noBoss");
    expect(deriveBadges({ ...base, scanned: true, boss: 1 })).not.toContain("noBoss");
    expect(deriveBadges({ ...base, scanned: true, boss: 0 })).toContain("noBoss");
  });

  it("first stage, shipped and repo linked come from real data", () => {
    expect(deriveBadges({ ...base, completedStages: 1 })).toEqual(["firstStage"]);
    const done = deriveBadges({ ...base, completedStages: 5, projectCompleted: true, repoLinked: true });
    expect(done).toContain("shipped");
    expect(done).toContain("repoLinked");
    expect(done).toContain("firstStage");
  });
});

describe("PixelIcon / PixelFrame", () => {
  it("renders a crisp pixel svg, labelled only when titled", () => {
    const titled = renderToStaticMarkup(createElement(PixelIcon, { name: "bug", title: "Monster" }));
    expect(titled).toMatch(/^<svg/);
    expect(titled).toContain('shape-rendering="crispEdges"');
    expect(titled).toContain('role="img"');
    expect(titled).toContain("<title>Monster</title>");
    const plain = renderToStaticMarkup(createElement(PixelIcon, { name: "shield", size: 24 }));
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).not.toContain('role="img"');
    expect(plain).toContain('width="24"');
    for (const name of ["shield", "scanner", "terminal", "lock", "file", "bug", "star"] as const)
      expect(renderToStaticMarkup(createElement(PixelIcon, { name })), name).toContain("<rect");
  });

  it("frame has a retro title bar whose window buttons are decorative", () => {
    const html = renderToStaticMarkup(createElement(PixelFrame, { title: "Badges" } as ComponentProps<typeof PixelFrame>, "x"));
    expect(html).toContain("px-frame");
    expect(html).toContain("px-titlebar");
    expect(html).toContain("Badges");
    const controls = html.slice(html.indexOf('data-px-controls'));
    expect(html.slice(html.lastIndexOf("<", html.indexOf("data-px-controls")), html.indexOf(">", html.indexOf("data-px-controls")))).toContain('aria-hidden="true"');
    for (const c of ["□", "─", "✕"]) expect(controls).toContain(c);
  });
});

describe("pixel styles share the Retro Pixel theme tokens", () => {
  it("token values match the site theme and globals.css uses them", () => {
    const retro = SITE_THEMES.find((t) => t.id === "retro-pixel")!.tokens;
    expect(RETRO_PIXEL_TOKENS).toEqual({ radius: retro.radius, borderWidth: "2px", motion: retro.motion });
    const css = read("src/app/globals.css");
    const frame = css.slice(css.indexOf(".px-frame {"), css.indexOf("}", css.indexOf(".px-frame {")));
    expect(frame).toContain("border-radius: 0");
    expect(frame).toContain("2px solid var(--border-strong)");
    expect(frame).toContain("var(--card)");
    for (const cls of [".px-titlebar", ".px-button", ".px-steps"]) expect(css, cls).toContain(cls + " {");
    expect(css).toContain(retro.motion);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.px-button,\s*\.px-steps/);
    expect(css).toMatch(/html\[data-contrast="high"\] \.px-frame/);
  });
});

describe("game copy", () => {
  it("every game label exists in both dictionaries", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((s) => `${k}.${s}`) : [k]));
    expect(keys(id.game).sort()).toEqual(keys(en.game).sort());
    for (const b of ["firstStage", "noBoss", "shipped", "repoLinked"] as const) {
      expect(en.game.badges[b].name).toBeTruthy();
      expect(id.game.badges[b].hint).toBeTruthy();
    }
  });
});

describe("BadgePanel", () => {
  const dict = en as unknown as Dictionary;
  it("shows level, monsters and every badge, earned ones marked", () => {
    const html = renderToStaticMarkup(
      createElement(BadgePanel, { dict, level: 3, monsters: { open: 4, boss: 1 }, badges: ["firstStage"] }),
    );
    expect(html).toContain(fmt(en.game.level, { n: 3 }));
    expect(html).toContain("4 open findings · 1 critical-high");
    expect(html).toContain("text-destructive");
    for (const b of ["firstStage", "noBoss", "shipped", "repoLinked"] as const) {
      expect(html).toContain(en.game.badges[b].name);
      expect(html).toContain(en.game.badges[b].hint);
    }
    expect(html.match(/data-earned="true"/g)).toHaveLength(1);
    expect(html.match(/data-earned="false"/g)).toHaveLength(3);
  });

  it("before a scan it says so instead of showing zero monsters", () => {
    const html = renderToStaticMarkup(createElement(BadgePanel, { dict, level: 1, monsters: null, badges: [] }));
    expect(html).toContain(en.game.notScanned);
    expect(html).not.toContain(fmt(en.game.monsters, { n: 0 }));
  });
});

describe("ProjectCard game strip", () => {
  const BASE: ProjectCardData = {
    id: "p1", name: "Toko", description: null, status: "in_progress", version: "v1.0", stack: "nextjs",
    score: null, scoreSource: null, scoreStale: false, activeStage: "development",
    stageProgress: { completed: 2, total: 5 }, updatedAt: "2026-11-24T08:00:00.000Z", scannedAt: null, template: null, design: null,
  };
  const card = (o: Partial<ProjectCardData>) =>
    renderToStaticMarkup(createElement(ProjectCard, { project: { ...BASE, ...o }, dict: en as unknown as Dictionary, lang: "en" }));

  const stripOf = (html: string) => html.slice(html.indexOf('data-card-part="game"'), html.indexOf("</p>", html.indexOf('data-card-part="game"')));

  it("shows the level and open findings from real data", () => {
    const html = card({ monsters: { open: 2, boss: 1 } });
    const strip = stripOf(html);
    expect(strip).toContain(fmt(en.game.level, { n: 3 }));
    expect(strip).toContain("2 open findings · 1 critical-high");
    expect(card({ monsters: null })).toContain(en.game.notScanned);
    expect(card({ stageProgress: { completed: 5, total: 5 }, activeStage: "handover", monsters: { open: 0, boss: 0 } })).toContain(
      fmt(en.game.level, { n: 5 }),
    );
  });

  it("finding icon colour follows severity through semantic tokens, with text and aria-label beside it", () => {
    const boss = stripOf(card({ monsters: { open: 2, boss: 1 } }));
    expect(boss).toContain("text-destructive");
    expect(boss).toContain('aria-label="2 open findings · 1 critical-high"');
    expect(stripOf(card({ monsters: { open: 2, boss: 0 } }))).toContain("text-warning");
    const none = stripOf(card({ monsters: { open: 0, boss: 0 } }));
    expect(none).toContain("text-muted-foreground");
    expect(none).not.toContain("text-destructive");
    for (const s of [boss, none]) expect(s).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(stripOf(card({ monsters: { open: 1, boss: 0 } }))).toContain("1 open finding ·");
  });

  it("dashboard counts findings with one groupBy, not per-project include", () => {
    const src = read("src/app/[lang]/dashboard/page.tsx");
    expect(src.match(/securityFinding\.groupBy\(/g)).toHaveLength(1);
    expect(src).toContain('by: ["projectId", "severity"]');
    expect(src).not.toContain("findings: {");
    expect(src).toContain("monstersByProject(");
  });
});

describe("studio wiring", () => {
  it("stepper says Level, sub-steps are quests, right panel carries the badges", () => {
    const ws = read("src/components/studio/studio-workspace.tsx");
    expect(ws).toContain("<StageStepper");
    const stepper = read("src/components/studio/stage-stepper.tsx");
    expect(stepper).toContain("px-steps");
    expect(stepper).toContain("game.levelShort");
    expect(ws).toContain("game.quests");
    expect(ws).not.toContain('<span className="sr-only">{dict.studio.subSteps}</span>');
    expect(ws).toContain("aria-label={dict.studio.subSteps}");
    for (const src of [ws, stepper, read("src/components/dashboard/project-card.tsx")]) {
      expect(src.match(/<PixelIcon[^>]*size-3[^>]*>/g) ?? []).toEqual([]);
    }
    expect(ws).toContain("deriveBadges(");
    expect(read("src/components/studio/studio-right-panel.tsx")).toContain("<BadgePanel");
    const page = read("src/app/[lang]/studio/[projectId]/[stage]/page.tsx");
    expect(page).toContain("monstersOf(");
  });
});
