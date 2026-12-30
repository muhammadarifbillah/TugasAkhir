import { test } from "vitest";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { findProvider } from "./ai/provider-catalog";
import { GUIDE, type GuideSection } from "./guide";
import { panelTabsFor, type PanelTab } from "./panel-tabs";
import { SITE_CATEGORIES } from "./site-categories";
import { SITE_THEMES } from "./site-themes";
import { completionGaps, findingHoldsStage } from "./stages";
import { LAYOUT_IDS } from "./layout-styles";
import { FIXED_ROLES } from "./page-roles";
import { fieldLabel } from "./wizard-detail";
import { REQUIRED_CHOICES } from "./wizard-model";

test("kedua locale punya urutan id bagian yang sama", () => {
  assert.deepEqual(
    GUIDE.en.map((section) => section.id),
    GUIDE.id.map((section) => section.id),
  );
});

test("kedua locale punya jenis blok dan bagian (part) yang sama per bagian", () => {
  assert.deepEqual(
    GUIDE.en.map((section) => [section.part, ...section.blocks.map((block) => block.kind)]),
    GUIDE.id.map((section) => [section.part, ...section.blocks.map((block) => block.kind)]),
  );
});

test("semua blok kode identik di kedua locale", () => {
  const codesOf = (sections: GuideSection[]) =>
    sections.flatMap((section) =>
      section.blocks.flatMap((block) => (block.kind === "code" ? [block.text] : [])),
    );
  assert.deepEqual(codesOf(GUIDE.en), codesOf(GUIDE.id));
});

test("dua bagian berurutan: semua 'use' sebelum semua 'setup'", () => {
  for (const sections of [GUIDE.id, GUIDE.en]) {
    const parts = sections.map((section) => section.part);
    for (const part of parts) assert.ok(part === "use" || part === "setup", String(part));
    const firstSetup = parts.indexOf("setup");
    assert.ok(firstSetup > 0, "bagian A dan B sama-sama ada");
    assert.ok(parts.slice(firstSetup).every((part) => part === "setup"));
  }
});

test("urutan bagian sesuai brief", () => {
  assert.deepEqual(
    GUIDE.id.map((section) => section.id),
    [
      "sign-in",
      "ai-key",
      "new-project",
      "studio-basics",
      "stages",
      "stage-one",
      "reopen",
      "scan",
      "handover",
      "game",
      "appearance",
      "problems",
      "prerequisites",
      "install",
      "prisma-client",
      "environment",
      "database",
      "migrate",
      "run",
      "build-vs-dev",
      "setup-problems",
      "commands",
    ],
  );
});

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const dicts = {
  id: readJson("src/dictionaries/id.json"),
  en: readJson("src/dictionaries/en.json"),
};
const source = (path: string) => readFileSync(path, "utf8");
const helps = {
  id: readJson("src/dictionaries/wizard-help.id.json"),
  en: readJson("src/dictionaries/wizard-help.en.json"),
};

const flatten = (sections: GuideSection[]) =>
  sections
    .flatMap((section) => [
      section.title,
      ...section.blocks.flatMap((block) => {
        switch (block.kind) {
          case "steps":
            return block.items;
          case "table":
            return [...block.head, ...block.rows.flat()];
          default:
            return [block.text];
        }
      }),
    ])
    .join("\n");

const textsOf = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(textsOf) : [];
const known = { id: new Set<string>(), en: new Set<string>() };
for (const locale of ["id", "en"] as const) {
  // A label may end in a colon or full stop that a quote leaves out.
  for (const text of textsOf([dicts[locale], helps[locale]])) known[locale].add(text).add(text.replace(/[.:]$/, ""));
}
/** What the guide quotes as a name on the screen, but no dictionary of that language has. */
const unknownNames = (locale: "id" | "en", text: string) =>
  [...text.matchAll(/“([^”]*)”/g)].map((m) => m[1]).filter((name) => !known[locale].has(name));

for (const locale of ["id", "en"] as const) {
  const sections = GUIDE[locale];
  const text = flatten(sections);
  const dict = dicts[locale];
  const sectionText = (id: string) => {
    const section = sections.find((s) => s.id === id);
    assert.ok(section, `bagian ${id} ada`);
    return flatten([section]);
  };

  test(`${locale}: tidak ada klaim yang tidak sesuai aplikasi`, () => {
    for (const stale of [
      /Node\.js 20/,
      /cd fuse/,
      /::/,
      /claude-3-5-sonnet-latest/,
      /(ketik|type): init/,
      /revisi|revision/i,
    ]) {
      assert.doesNotMatch(text, stale);
    }
  });

  test(`${locale}: setiap nama yang dikutip ada di kamus, tombol lama Tahap 1 tidak disebut lagi`, () => {
    assert.deepEqual(unknownNames(locale, text), []);
    assert.deepEqual(unknownNames(locale, `“${dict.studio.markReviewed}” “Tombol Karangan”`), ["Tombol Karangan"]);
    for (const old of ["Lengkapi kekurangan dengan AI", "Sudah saya tinjau", "Fill the gaps with AI", "I have reviewed it"]) {
      assert.ok(!text.includes(old), old);
      assert.ok(!known[locale].has(old), old);
    }
  });

  test(`${locale}: Tahap 1 memakai brief: tombol, pengesahan, dan syarat tiga rekomendasi sesuai completionGaps`, () => {
    const s = dict.studio;
    const stageOne = sectionText("stage-one");
    for (const name of [
      s.briefSheet.use, s.parts.checkTitle, s.briefSheet.ownStack, s.briefSheet.askStack, s.briefSheet.apply,
      s.stageSteps.recommendations, s.findings.attention, s.findings.fix, s.findings.check, s.findings.changes,
      s.findings.ignore, s.findings.serious, s.findings.extra, s.markReviewed, s.completeStage, s.editBrief,
      dict.workspace.reopenStage,
    ])
      assert.ok(stageOne.includes(`“${name}”`), name);
    assert.ok(sectionText("new-project").includes(`“${s.briefSheet.use}”`));

    const filled = { summary: "s", recommendedStack: { framework: "f" }, securityRequirements: ["r"], dataClassification: ["d"] };
    const gaps = (analysis: object) => completionGaps("analysis", { analysis }, { recommendationCount: 0 });
    assert.deepEqual(gaps({ ...filled, source: "brief" }), []);
    assert.deepEqual(gaps(filled), ["recommendations"]);
    assert.ok(completionGaps("design", {}, { recommendationCount: 0 }).includes("recommendations"));
    assert.doesNotMatch(text, /Setiap tahap butuh minimal tiga|Every stage needs at least three/);
    assert.match(sectionText("stages"), locale === "id" ? /Tahap 2 sampai 5 masing-masing butuh minimal tiga rekomendasi/ : /Stages 2 to 5 each need at least three security recommendations/);
    assert.match(sectionText("stages"), locale === "id" ? /jumlah rekomendasinya tidak ditentukan/ : /no set number of recommendations/);
    assert.match(stageOne, locale === "id" ? /minimal tiga rekomendasi/ : /at least three security recommendations/);
    assert.ok(stageOne.includes(`“${s.editBriefDiscardTitle}”`));
  });

  test(`${locale}: tidak menjanjikan ringkasan Tahap Pengujian, yang tidak ditampilkan di mana pun`, () => {
    const promise = /ringkasan Tahap Pengujian|menyebutnya di ringkasan|summary of the Testing stage|mentions it in its summary/;
    assert.deepEqual([...text.split("\n"), ...textsOf(dict)].filter((line) => promise.test(line)), []);
  });

  test(`${locale}: temuan audit AI yang berat menahan Pengujian, dan cara melepasnya, sesuai findingHoldsStage`, () => {
    assert.ok(findingHoldsStage({ category: "ux", severity: "high", file: "" }, null));
    assert.ok(!findingHoldsStage({ category: "ux", severity: "medium", file: "" }, null));
    const scan = sectionText("scan");
    assert.match(scan, locale === "id" ? /apa pun kategorinya/ : /whatever its category/);
    assert.match(scan, locale === "id" ? /mengaudit ulang/ : /audit it again/);
    assert.match(scan, locale === "id" ? /Remediasi & Saran Perbaikan belum mengubah kode Anda/ : /Remediation & Fix Suggestions has not changed your code/);
    assert.match(scan, locale === "id" ? /Temuan sedang atau rendah, termasuk/ : /Medium and low findings, including/);
    assert.ok(scan.includes(`“${dict.workspace.approveBuild}”`));
    assert.doesNotMatch(sectionText("new-project"), /Tahap Pengujian menandainya|Testing stage flags it/);
  });

  test(`${locale}: judul tanpa penomoran Langkah/Step`, () => {
    for (const section of sections) assert.doesNotMatch(section.title, /^(Langkah|Step)\s+\d/i);
  });

  test(`${locale}: versi Node minimum sesuai engines Prisma/Next/Vitest`, () => {
    const engines = (pkg: string) => readJson(`node_modules/${pkg}/package.json`).engines.node as string;
    const prereq = sectionText("prerequisites");
    for (const range of [engines("prisma"), engines("next"), engines("vitest")]) {
      const lowest = /(\d+\.\d+)/.exec(range);
      assert.ok(lowest, range);
      assert.ok(prereq.includes(lowest[1]), `${range} -> ${lowest[1]}`);
    }
  });

  test(`${locale}: Docker untuk Scan/Run, label tombol dari kamus`, () => {
    assert.match(text, /Scan/);
    assert.ok(text.includes(`“${dict.dashboard.newProject}”`));
    assert.ok(text.includes("claude-sonnet-5-5"));
    assert.ok(text.includes("npm run db:generate"));
  });

  test(`${locale}: semua jenis situs di dialog Proyek Baru tercantum`, () => {
    const keys = [...source("src/components/new-project/type-step.tsx").matchAll(/label: "(template\w+)"/g)].map((m) => m[1]);
    assert.equal(keys.length, SITE_CATEGORIES.length + 1);
    assert.ok(keys.includes("templateCustom"));
    const newProject = sectionText("new-project");
    for (const key of keys) assert.ok(newProject.includes(dict.dashboard[key]), key);
    assert.ok(newProject.includes(dict.wizard.willCheck.replace(/:$/, "")));
    assert.ok(newProject.includes(`“${dict.wizard.agree}”`));
    // Card first opens the info panel; its button opens the feature list.
    const help = helps[locale];
    assert.ok(newProject.includes(`“${help.ui.chooseFeatures}”`));
    assert.ok(newProject.includes(`“${help.ui.customNext}”`));
    assert.ok(newProject.indexOf(`“${help.ui.chooseFeatures}”`) < newProject.indexOf(`“${dict.wizard.agree}”`));
    for (const section of ["summary", "suitedFor", "pages", "coreFeatures", "aiFeatures", "checks", "character", "visual"] as const)
      assert.ok(newProject.toLowerCase().includes(help.ui[section].toLowerCase()), section);
    assert.ok(newProject.includes("ⓘ"));
    // The feature pop-up's explanations.
    for (const section of ["example", "dataHandled", "aiRisk", "aiSafeguard"] as const)
      assert.ok(newProject.toLowerCase().includes(help.ui[section].toLowerCase()), section);
    assert.ok(newProject.includes(`“${dict.dashboard.githubRepoNow}”`));
    assert.ok(newProject.includes(`“${dict.dashboard.githubRepoLater}”`));
  });

  test(`${locale}: semua tema situs tercantum`, () => {
    const newProject = sectionText("new-project");
    for (const theme of SITE_THEMES) assert.ok(newProject.includes(dict.wizard.themes[theme.id].name), theme.id);
  });

  test(`${locale}: gaya tata letak opsional dan pola baku tercantum`, () => {
    const newProject = sectionText("new-project");
    assert.ok(newProject.includes(`“${dict.wizard.layouts.auto.name}”`));
    for (const l of LAYOUT_IDS) assert.ok(newProject.includes(dict.wizard.layouts[l].name), l);
    for (const role of FIXED_ROLES) assert.ok(newProject.includes(dict.wizard.layoutPatterns.fixed[role]), role);
    // Dashboards are not only seller/admin panels.
    for (const word of locale === "id" ? ["akun pelanggan", "dasbor pemberi kerja"] : ["customer account", "employer dashboard"])
      assert.ok(newProject.includes(word), word);
  });

  test(`${locale}: pintasan studio sesuai kode`, () => {
    const workspace = source("src/components/studio/studio-workspace.tsx");
    const editor = source("src/components/studio/code-workspace.tsx");
    const composer = source("src/components/studio/studio-composer.tsx");
    assert.match(composer, /e\.key === "Enter" && \(e\.metaKey \|\| e\.ctrlKey\)/);
    assert.match(workspace, /mod && e\.shiftKey && e\.key === "Enter"/);
    assert.match(workspace, /e\.key\.toLowerCase\(\) === "k"/);
    assert.match(workspace, /e\.altKey && !mod && \/\^Digit/);
    assert.match(editor, /e\.key\.toLowerCase\(\) !== "s"/);
    const basics = sectionText("studio-basics");
    for (const shortcut of ["Ctrl/⌘ + Enter", "Ctrl/⌘ + Shift + Enter", "Ctrl/⌘ + K", "Alt + 1–5", "Ctrl/⌘ + S"]) {
      assert.ok(basics.includes(shortcut), shortcut);
    }
    assert.ok(basics.includes(`“${dict.workspace.modePlan}”`));
    assert.ok(basics.includes(`“${dict.workspace.modeBuild}”`));
  });

  test(`${locale}: satu butir per langkah wizard, dengan pilihan wajibnya, GitHub di Detail`, () => {
    const w = dict.wizard;
    const { blocks } = sections.find((s) => s.id === "new-project")!;
    const steps = blocks.find((b) => b.kind === "steps");
    assert.ok(steps && steps.kind === "steps");
    const names = [w.stepType, w.stepTheme, w.stepDesign, w.stepUx, w.stepNeeds, w.stepSecurity, w.stepDetails];
    assert.equal(steps.items.length, Number(/(\d+)\D*$/.exec(w.steps)![1]));
    assert.deepEqual(steps.items.map((item) => item.split(":")[0]), names);
    // What each step will not go on without, as in REQUIRED_CHOICES.
    for (const { step, path } of REQUIRED_CHOICES) {
      if (path === "template") continue;
      const label = path === "theme" ? w.stepTheme : fieldLabel(dict, path);
      assert.ok(steps.items[step - 1].toLowerCase().includes(label.toLowerCase()), `${step} ${path}: ${label}`);
    }
    assert.ok(steps.items[6].includes("GitHub"));
    const intro = blocks[0];
    assert.ok(intro.kind === "p");
    for (const name of names) assert.ok(intro.text.includes(name), name);
    for (const badge of ["required", "recommended", "automatic"]) assert.ok(intro.text.includes(`“${w.choice[badge]}”`), badge);
  });

  test(`${locale}: wizard tidak lagi memilihkan tema, menanyakan hosting, atau membuat analisis dengan AI`, () => {
    const newProject = sectionText("new-project");
    for (const stale of [
      /tiga langkah|three steps/i,
      /FUSE memakai tema pertama|FUSE uses the first/i,
      /hosting/i,
      /dibuat otomatis|generated automatically/i,
      /kolom kanan|right column|panel info|info panel/i,
    ])
      assert.doesNotMatch(newProject, stale);
    assert.ok(newProject.includes(`“${dict.studio.findings.check}”`));
    assert.ok(newProject.includes(`“${dict.studio.editBrief}”`));
  });

  test(`${locale}: "Minta AI" ada di bilah Langkah berikutnya dan chip mulai cepat`, () => {
    assert.match(source("src/components/studio/next-action-bar.tsx"), /\{w\.askAiForStep\}/);
    assert.match(source("src/components/studio/studio-workspace.tsx"), /\{w\.quickStartTitle\}/);
    const basics = sectionText("studio-basics");
    assert.ok(basics.includes(`“${dict.workspace.askAiForStep}”`));
    assert.ok(basics.includes(`“${dict.workspace.nextActionLabel}”`));
    assert.ok(basics.includes(`“${dict.workspace.quickStartTitle}”`));
  });

  test(`${locale}: tab panel keamanan sesuai panel-tabs.ts`, () => {
    const labelKey: Record<PanelTab, string> = {
      score: "tabScore",
      findings: "tabFindings",
      recommendations: "tabRecsShort",
      compliance: "tabCompliance",
      traceability: "tabTraceability",
    };
    const common = panelTabsFor("analysis");
    for (const code of ["design", "development", "handover"]) assert.deepEqual(panelTabsFor(code), common, code);
    const testingOnly = panelTabsFor("testing").filter((t) => !common.includes(t));
    assert.ok(testingOnly.length > 0);
    const basics = sectionText("studio-basics");
    const testingAt = basics.indexOf(dict.stages.testing.name);
    assert.ok(testingAt > 0);
    for (const tab of common) {
      const at = basics.indexOf(dict.workspace[labelKey[tab]]);
      assert.ok(at >= 0 && at < testingAt, tab);
    }
    for (const tab of testingOnly) assert.ok(basics.indexOf(dict.workspace[labelKey[tab]]) > testingAt, tab);
    // A Stage 1 made from the brief shows its suggestions elsewhere.
    assert.deepEqual(common.filter((t) => !panelTabsFor("analysis", true).includes(t)), ["recommendations"]);
    assert.match(basics, locale === "id" ? /Tahap 1 yang memakai brief tidak punya tab Saran/ : /A Stage 1 made from the brief has no Fixes tab/);
  });

  test(`${locale}: tahap, kunci tahap, dan Kembali ke tahap`, () => {
    const stages = sectionText("stages");
    for (const code of ["analysis", "design", "development", "testing", "handover"]) {
      assert.ok(stages.includes(dict.stages[code].name), code);
    }
    assert.ok(stages.includes(`“${dict.studio.completeStage}”`));
    assert.ok(stages.includes(`“${dict.studio.finishProject}”`));
    const reopen = sectionText("reopen");
    assert.ok(reopen.includes(`“${dict.workspace.reopenStage}”`));
    assert.ok(reopen.includes("v1.0"));
  });

  test(`${locale}: scan menyebut semua pemindai di ScannerTool`, () => {
    const union = /export type ScannerTool = ([^;]+);/.exec(source("src/lib/scanner/run.ts"));
    assert.ok(union);
    const tools = [...union[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    assert.ok(tools.length >= 4);
    const scan = sectionText("scan").toLowerCase();
    for (const tool of tools) assert.ok(scan.includes(tool), tool);
    const scanCased = sectionText("scan");
    for (const key of ["levelCritical", "levelHigh", "levelMedium", "levelLow"]) {
      assert.ok(scanCased.includes(dict.workspace[key]), key);
    }
    assert.ok(scanCased.includes(`“${dict.workspace.fixWithAi}”`));
    assert.ok(scanCased.includes(`“${dict.studio.scanRun}”`));
  });

  test(`${locale}: npm-audit/pip-audit hanya untuk manifest yang cocok`, () => {
    const run = source("src/lib/scanner/run.ts");
    assert.match(run, /stack\?\.id === "node"[\s\S]{0,120}"npm-audit"/);
    assert.match(run, /stack\?\.id === "python"[\s\S]{0,120}"pip-audit"/);
    const scan = sectionText("scan");
    assert.ok(scan.includes("package.json"));
    assert.ok(scan.includes("requirements.txt"));
  });

  test(`${locale}: dokumen serah terima terbuka setelah Selesaikan Proyek, ZIP/SBOM/push kapan saja`, () => {
    const panel = source("src/components/studio/deliverables-panel.tsx");
    const gated = [
      ...new Set([...panel.matchAll(/label: dict\.deliverables\.(\w+),[^\n]*requiresComplete: true/g)].map((m) => m[1])),
    ];
    assert.ok(gated.length >= 3);
    assert.match(panel, /\|\| !projectDone\}/);
    assert.match(source("src/app/api/export/doc/route.ts"), /every\(\(ps\) => ps\.status === "completed"\)/);
    const docName = (key: string) => (dict.deliverables[key] as string).replace(/^(Unduh|Download)\s+/, "").toLowerCase();
    const handover = sectionText("handover").toLowerCase();
    const sentences = handover.split(/(?<=\.)\s+/);
    const unlock = sentences.find((s) => s.includes(`“${dict.studio.finishProject.toLowerCase()}”`));
    assert.ok(unlock, "kalimat syarat Selesaikan Proyek");
    for (const key of [...gated, "developmentBook"]) assert.ok(unlock.includes(docName(key)), key);
    for (const key of ["downloadZip", "downloadSbom"]) {
      assert.ok(!gated.includes(key), key);
      assert.ok(handover.includes(docName(key)) && !unlock.includes(docName(key)), key);
    }
  });

  test(`${locale}: syarat ekspor Serah Terima: ZIP sejak Serah Terima atau push, SBOM tidak`, () => {
    assert.match(source("src/lib/deliverables.ts"), /createdAt: \{ gte: startedAt \}/);
    assert.doesNotMatch(source("src/app/api/export/sbom/route.ts"), /deliverable\.create/);
    assert.match(source("src/app/api/export/zip/route.ts"), /shouldRecordZip\(/);
    assert.ok(sectionText("stages").includes(`“${dict.workspace.reopenStage}”`));
    assert.match(source("src/app/api/github/push/route.ts"), /deliverable\.create/);
    const note = sectionText("stages");
    for (const needle of ["ZIP", "GitHub", "SBOM"]) assert.ok(note.includes(needle), needle);
  });

  test(`${locale}: serah terima sesuai rute push`, () => {
    const push = source("src/app/api/github/push/route.ts");
    assert.match(push, /`fuse\/\$\{project\.currentVersion\}`/);
    assert.match(push, /pushViaPullRequest\(/);
    assert.match(push, /if \(!project\.githubRepo \|\| sameRepo\)/);
    const handover = sectionText("handover");
    assert.equal(handover.split("Pull Request").length - 1, 3, "PR dibuka lalu dipakai ulang");
    for (const needle of ["ZIP", "SBOM", "PDF", "fuse/", "Pull Request", ".env", "repo", "workflow"]) {
      assert.ok(handover.includes(needle), needle);
    }
  });

  test(`${locale}: tahap, sub-langkah, temuan, capaian dari kamus`, () => {
    const game = sectionText("game");
    for (const id of ["firstStage", "noBoss", "shipped", "repoLinked"]) {
      assert.ok(game.includes(dict.game.badges[id].name), id);
    }
    assert.ok(game.includes(dict.game.badgesTitle));
    assert.doesNotMatch(game, /\b(Level|Quest|Quests|Badges?|Lencana|dimainkan|Now playing|poin|XP)\b/i);
    assert.doesNotMatch(sectionText("studio-basics"), /\(Quest\)|\(Quests\)/);
  });

  test(`${locale}: tampilan terang/gelap/sistem dari kamus`, () => {
    const appearance = sectionText("appearance");
    for (const key of ["themeTitle", "themeDark", "themeLight", "themeSystem"]) {
      assert.ok(appearance.includes(dict.settings[key]), key);
    }
    assert.ok(appearance.includes(dict.a11y.title));
  });

  test(`${locale}: masalah umum mencakup Docker, RUNNER_MODE, token GitHub, tahap`, () => {
    const problems = sectionText("problems");
    assert.ok(problems.includes("Docker"));
    assert.ok(problems.includes("RUNNER_MODE=disabled"));
    assert.ok(problems.includes(dict.dashboard.githubPatInvalid));
    assert.ok(problems.includes(dict.workspace.completeFailedGaps.split(":")[0]));
  });

  test(`${locale}: .env lengkap sesuai .env.example`, () => {
    const keys = [...source(".env.example").matchAll(/^([A-Z_]+)=/gm)].map((m) => m[1]);
    assert.ok(keys.length > 10);
    const env = sectionText("environment");
    for (const key of [...keys, "OMNIROUTE_BASE_URL"]) assert.ok(env.includes(key), key);
  });

  test(`${locale}: satu blok perintah, tanpa tabel perintah duplikat`, () => {
    assert.equal(sections.filter((s) => s.id === "commands").length, 1);
    assert.ok(!sections.some((s) => s.id === "summary"));
    const commands = sections.find((s) => s.id === "commands")!;
    assert.deepEqual(
      commands.blocks.filter((b) => b.kind !== "p").map((b) => b.kind),
      ["code", "code"],
    );
    assert.ok(sectionText("build-vs-dev").includes(".next"));
  });

  test(`${locale}: ringkasan perintah terbagi Windows dan macOS/Linux, tiap blok jalan tanpa diedit`, () => {
    const commands = sections.find((s) => s.id === "commands")!;
    const [win, unix] = commands.blocks.flatMap((b) => (b.kind === "code" ? [b.text] : []));
    assert.match(win, /^copy \.env\.example \.env$/m);
    assert.doesNotMatch(win, /^cp /m);
    assert.match(unix, /^cp \.env\.example \.env$/m);
    assert.doesNotMatch(unix, /^copy /m);
    assert.equal(win.replace(/^copy /m, "cp "), unix);
    assert.doesNotMatch(flatten([commands]), /hanya baris|only the line/);
    const labels = commands.blocks.flatMap((b) => (b.kind === "p" ? [b.text] : []));
    assert.ok(labels.includes("Windows (PowerShell)") && labels.includes("macOS / Linux"));
  });

  test(`${locale}: OMNIROUTE_BASE_URL berlaku lewat seed, ringkasan menyebut placeholder`, () => {
    const row = sections
      .find((s) => s.id === "environment")!
      .blocks.flatMap((b) => (b.kind === "table" ? b.rows : []))
      .find((r) => r[0] === "OMNIROUTE_BASE_URL");
    assert.ok(row);
    assert.match(row[2], /db:seed/);
    const commands = sections.find((s) => s.id === "commands")!;
    const intro = commands.blocks.find((b) => b.kind === "p");
    assert.ok(intro && intro.kind === "p");
    assert.match(intro.text, /<url-repo>/);
    assert.match(intro.text, /<folder-repo>/);
  });

  test(`${locale}: tidak ada blok kode yang mencampur perintah Windows dan macOS/Linux`, () => {
    for (const section of sections) {
      for (const block of section.blocks) {
        if (block.kind !== "code") continue;
        assert.doesNotMatch(block.text, /^# (Windows|macOS)/m, section.id);
        assert.ok(!(/^copy /m.test(block.text) && /^cp /m.test(block.text)), section.id);
        assert.ok(!(/Remove-Item/.test(block.text) && /\brm -rf/.test(block.text)), section.id);
      }
    }
  });

  test(`${locale}: faqHelp.body hanya menyebut topik yang ada bagiannya`, () => {
    const body: string = dict.landing.faqHelp.body;
    const ids = new Set(sections.map((s) => s.id));
    const topics: [RegExp, string][] = [
      [/pindai|scan/i, "scan"],
      [/tahap|stage/i, "stages"],
      [/kembali ke tahap|go back/i, "reopen"],
      [/serah terima|handover/i, "handover"],
      [/github/i, "handover"],
      [/lokal|local/i, "environment"],
    ];
    assert.match(body, topics[0][0]);
    assert.match(body, topics[1][0]);
    for (const [pattern, id] of topics) if (pattern.test(body)) assert.ok(ids.has(id), id);
    assert.doesNotMatch(body, /revisi|revision|komunitas|community/i);
  });

  test(`${locale}: FW-B5/B8 label wizard, kunci database, Batalkan, pengecualian buka lagi, pindai kedaluwarsa, README`, () => {
    assert.ok(sectionText("new-project").includes(`“${dict.wizard.createProject}”`));
    assert.ok(!sectionText("new-project").includes(`klik “${dict.dashboard.newProject}”.`), "tombol akhir wizard bukan Proyek Baru");
    const handover = sectionText("handover");
    for (const key of ["finalizeProject", "unfinalizeProject", "createDatabase"]) assert.ok(handover.includes(`“${dict.studio[key]}”`), key);
    assert.ok(sectionText("studio-basics").includes(`“${dict.workspace.cancelTurn}”`));
    const reopen = sectionText("reopen");
    assert.ok(reopen.includes(`“${dict.studio.finishProject}”`) && reopen.includes(`“${dict.workspace.reopenStage}”`));
    const scan = sectionText("scan");
    assert.ok(scan.includes(dict.stages.testing.name.split(" ")[0]));
    assert.match(scan, locale === "id" ? /tahap Pengujian yang sudah selesai/ : /completed Testing stage/);
    assert.match(handover, locale === "id" ? /bagian FUSE/ : /FUSE section/);
    // Fix round 1 (9): the repo's README stays only when the project has none of its own.
    assert.match(handover, locale === "id" ? /Hanya bila proyek tidak punya README\.md sendiri/ : /Only when the project has no README\.md of its own/);
    assert.match(handover, /\.env\.example/);
  });

  test(`${locale}: teks halaman panduan dan tautan Panduan ada di kamus`, () => {
    for (const key of ["partUse", "partSetup", "toc", "copyLink", "copied"]) {
      assert.equal(typeof dict.guide[key], "string", key);
    }
    assert.equal(typeof dict.nav.guide, "string");
  });
}

test("halaman panduan: dua bagian, daftar isi di ponsel, tautan salin", () => {
  const page = source("src/app/[lang]/guide/page.tsx");
  const toc = source("src/app/[lang]/guide/toc-details.tsx");
  assert.match(page, /dict\.guide\.partUse/);
  assert.match(page, /dict\.guide\.partSetup/);
  assert.match(page, /<TocDetails/);
  assert.match(toc, /<details/);
  assert.match(toc, /closest\("a"\)\) event\.currentTarget\.open = false/);
  assert.match(page, /CopyButton/);
  assert.doesNotMatch(page, /Langkah|Step\\s/);
});

test("studio dan dasbor menautkan ke panduan", () => {
  for (const path of ["src/components/studio/studio-workspace.tsx", "src/app/[lang]/dashboard/page.tsx"]) {
    const code = source(path);
    assert.ok(code.includes("/${lang}/guide"), path);
    assert.ok(code.includes("dict.nav.guide"), path);
  }
});

test("model default Anthropic di katalog (sumber seed) bukan model lama", () => {
  assert.equal(findProvider("anthropic")?.defaultModel, "claude-sonnet-5-5");
});
