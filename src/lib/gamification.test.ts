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
  deriveBadges,
  findingIconClass,
  findingsLabel,
  levelOf,
  monstersByProject,
  monstersOf,
} from "./gamification";
import { GUIDE } from "./guide";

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
  it("renders a clean line icon, labelled only when titled", () => {
    const titled = renderToStaticMarkup(createElement(PixelIcon, { name: "bug", title: "Monster" }));
    expect(titled).toMatch(/^<svg/);
    expect(titled).toContain('role="img"');
    expect(titled).toContain("<title>Monster</title>");
    expect(titled).not.toContain("crispEdges");
    const plain = renderToStaticMarkup(createElement(PixelIcon, { name: "shield", size: 24 }));
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).not.toContain('role="img"');
    expect(plain).toContain('width="24"');
    expect(plain).not.toContain("<rect");
    for (const name of ["shield", "scanner", "terminal", "lock", "file", "bug", "check"] as const)
      expect(renderToStaticMarkup(createElement(PixelIcon, { name })), name).toMatch(/^<svg/);
  });

  it("frame keeps its title bar without decorative window buttons", () => {
    const html = renderToStaticMarkup(createElement(PixelFrame, { title: "Milestones" } as ComponentProps<typeof PixelFrame>, "x"));
    expect(html).toContain("px-frame");
    expect(html).toContain("px-titlebar");
    expect(html).toContain("Milestones");
    expect(html).not.toContain("data-px-controls");
  });
});

describe("app card frame styles", () => {
  it("uses a clean modern card without pixel borders, uppercase titles or animations", () => {
    const css = read("src/app/globals.css");
    const frame = css.slice(css.indexOf(".px-frame {"), css.indexOf("}", css.indexOf(".px-frame {")));
    expect(frame).toContain("border: 1px solid var(--border-subtle)");
    expect(frame).toContain("border-radius: 0.875rem");
    expect(frame).not.toContain("border-radius: 0;");
    expect(frame).not.toContain("solid var(--border-strong)");
    for (const cls of [".px-titlebar"]) expect(css, cls).toContain(cls + " {");
    const box = css.slice(css.indexOf(".px-titlebar {"), css.indexOf("}", css.indexOf(".px-titlebar {")));
    expect(box).toContain("text-transform: none");
    expect(box).not.toContain("monospace");
    expect(css).not.toContain(".px-steps {");
    expect(css).not.toContain("px-step-in");
    expect(css).not.toContain("steps(4)");
    expect(css).toMatch(/html\[data-contrast="high"\] \.px-frame/);
    expect(read("src/lib/gamification.ts")).not.toContain("RETRO_PIXEL_TOKENS");
  });
});

describe("progress copy", () => {
  const values = (o: unknown): string[] =>
    typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(values) : [];

  it("speaks of stages, sub-steps and milestones instead of game terms", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((s) => `${k}.${s}`) : [k]));
    expect(keys(id.game).sort()).toEqual(keys(en.game).sort());
    for (const b of ["firstStage", "noBoss", "shipped", "repoLinked"] as const) {
      expect(en.game.badges[b].name).toBeTruthy();
      expect(id.game.badges[b].hint).toBeTruthy();
    }
    for (const [dict, expected] of [
      [id, { level: "Tahap {n}", levelShort: "Tahap {n}", quests: "Sub-langkah", nowPlaying: "Sedang dikerjakan", title: "Capaian", earned: "Tercapai", locked: "Belum tercapai", first: "Tahap pertama selesai", shipped: "Semua tahap selesai" }],
      [en, { level: "Stage {n}", levelShort: "Stage {n}", quests: "Sub-steps", nowPlaying: "In progress", title: "Milestones", earned: "Achieved", locked: "Not yet achieved", first: "First stage done", shipped: "All stages done" }],
    ] as const) {
      expect(dict.game.level).toBe(expected.level);
      expect(dict.game.levelShort).toBe(expected.levelShort);
      expect(dict.game.quests).toBe(expected.quests);
      expect(dict.game.nowPlaying).toBe(expected.nowPlaying);
      expect(dict.game.badgesTitle).toBe(expected.title);
      expect(dict.game.earned).toBe(expected.earned);
      expect(dict.game.locked).toBe(expected.locked);
      expect(dict.game.badges.firstStage.name).toBe(expected.first);
      expect(dict.game.badges.shipped.name).toBe(expected.shipped);
    }
    for (const dict of [id, en]) {
      expect(values(dict.game).join("\n")).not.toMatch(/\b(Level|LV|Quest|Quests|Badges?|Lencana|Didapat|Earned|Now playing|Sedang dimainkan|XP)\b/i);
    }
    expect(id.settings.themeLightDesc).not.toMatch(/gamifikasi/i);
  });
});

describe("BadgePanel", () => {
  const dict = en as unknown as Dictionary;
  it("shows stage, findings and every milestone, achieved ones marked", () => {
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

  it("shows the stage and open findings from real data", () => {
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
  it("stepper speaks of stages and sub-steps, completed marks use the line check", () => {
    const ws = read("src/components/studio/studio-workspace.tsx");
    expect(ws).toContain("<StageStepper");
    const stepper = read("src/components/studio/stage-stepper.tsx");
    expect(stepper).not.toContain("px-steps");
    expect(stepper).toContain("game.levelShort");
    expect(ws).toContain("game.quests");
    expect(ws).toContain('<PixelIcon name="check" className="text-success" />');
    expect(stepper).toContain('<PixelIcon name="check"');
    for (const file of [
      "src/components/studio/stage-stepper.tsx",
      "src/components/studio/studio-workspace.tsx",
      "src/components/studio/badge-panel.tsx",
      "src/components/dashboard/dashboard-empty.tsx",
    ]) {
      expect(read(file), file).not.toMatch(/name="star"|"star"/);
    }
    expect(read("src/components/dashboard/dashboard-empty.tsx")).toContain('<PixelIcon name="shield" size={32}');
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
