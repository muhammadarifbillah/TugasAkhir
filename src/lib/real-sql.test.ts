import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { DISCONNECT_PATCH, type GithubSyncPatch } from "./github-sync";
import { patchGithubSync } from "./github-sync-job";
import { parseStageResult, persistStageResult } from "./ai/result";
import { acceptProposal, readProposal } from "./analysis-proposal";
import { storedBrief } from "./brief-edit";
import { applyBriefPatch, fillFromBrief, lockedProject, type BriefFields } from "./brief-patch";
import { storedDraft } from "./brief-view";
import { finishCheck, startCheck } from "./stage-one-check-run";
import { getDictionary, locales } from "./i18n";
import { defaultSecurity, SECURITY_CONTROLS } from "./security-controls";
import { StageLockedError } from "./stage-guard";
import { databaseProblem } from "../../scripts/test-database.mjs";

// Only a throw-away database: never DATABASE_URL, which holds real data.
const url = process.env.TEST_DATABASE_URL;
// Vitest does not read .env. Only looked at: set, the app's own client would connect to it.
if (url) assertThrowAway(url, process.env.DATABASE_URL ?? config({ quiet: true, processEnv: {} }).parsed?.DATABASE_URL);
const schema = `fuse_sql_test_${process.pid}_${Date.now()}`;
const REPO = "https://github.com/me/site";
const OTHER = "https://github.com/me/other";
const CODES = ["analysis", "design", "development", "testing", "handover"];

function assertThrowAway(testUrl: string, appUrl: string | undefined) {
  const problem = databaseProblem(testUrl, appUrl);
  if (problem) throw new Error(problem);
}

describe("assertThrowAway", () => {
  it("refuses DATABASE_URL itself and a database without 'test' in its name", () => {
    const app = "postgresql://u:p@localhost:5432/secure_sdlc?schema=public";
    expect(() => assertThrowAway(app, app)).toThrow(/must not equal/);
    expect(() => assertThrowAway("postgresql://u:p@localhost:5432/secure_sdlc", undefined)).toThrow(/must contain "test"/);
    expect(() => assertThrowAway("postgresql://u:p@127.0.0.1:55432/fuse_fw_test", app)).not.toThrow();
  });

  it("goes by the same rules as the server of the browser tests, and repeats nothing of the address", () => {
    const app = "postgresql://u:s3cret@localhost:5432/contest";
    for (const bad of ["localhost:5432/secure_sdlc/test", "localhost./contest", "localhost/fuse_test?host=elsewhere"]) {
      const refusal = () => assertThrowAway(`postgresql://u:s3cret@${bad}`, app);
      expect(refusal, bad).toThrow();
      expect(refusal, bad).not.toThrow(/s3cret|secure_sdlc|contest|elsewhere/);
    }
  });
});

/** Applies every migration in order inside `schema` (the migrations hold no functions or quoted semicolons). */
async function migrate(db: PrismaClient) {
  const dir = "prisma/migrations";
  for (const name of readdirSync(dir).filter((n) => /^\d/.test(n)).sort()) {
    const sql = readFileSync(join(dir, name, "migration.sql"), "utf8")
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("--"))
      .join("\n");
    for (const statement of sql.split(/;\s*(?:\n|$)/)) {
      if (statement.trim()) await db.$executeRawUnsafe(statement);
    }
  }
}

describe.skipIf(!url)("real SQL on TEST_DATABASE_URL (skipped when it is not set)", () => {
  let admin: PrismaClient;
  let db: PrismaClient;
  let userId = "";
  let projectId = "";
  let analysisStageId = "";

  beforeAll(async () => {
    admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: url! }) });
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url!, options: `-c search_path=${schema}` }, { schema }),
    });
    await migrate(db);
    const stages = [];
    for (const [i, code] of CODES.entries()) {
      stages.push(await db.stage.create({ data: { code, name: code, orderIndex: i, nistGroups: [], systemPromptTemplate: "-" } }));
    }
    userId = (await db.user.create({ data: { email: "sql-test@fuse.invalid" } })).id;
    const project = await db.project.create({
      data: {
        userId,
        name: "SQL test",
        projectStages: {
          create: stages.map((s) => ({ stageId: s.id, status: s.orderIndex === 0 ? "active" : "not_started" })),
        },
      },
      include: { projectStages: { include: { stage: true } } },
    });
    projectId = project.id;
    analysisStageId = project.projectStages.find((ps) => ps.stage.code === "analysis")!.id;
  }, 60_000);

  afterAll(async () => {
    await db?.$disconnect();
    await admin?.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin?.$disconnect();
  });

  async function patch(current: unknown, githubRepo: string | null, p: GithubSyncPatch, opts = {}) {
    await db.project.update({
      where: { id: projectId },
      data: { githubSync: current === null ? Prisma.DbNull : (current as Prisma.InputJsonValue), githubRepo },
    });
    const rows = await patchGithubSync(projectId, p, opts, db);
    const after = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { githubSync: true, githubRepo: true } });
    return { rows, sync: after.githubSync, repo: after.githubRepo };
  }

  it("githubSync: each writer changes only its own keys; a non-object counts as empty", async () => {
    const last = { stage: "design", at: "t", ok: true };
    const cur = { auto: false, repo: REPO, branch: "fuse/v1.0", last };
    expect((await patch(cur, REPO, { set: { branch: "fuse/v1.0-x", last: { ...last, stage: "testing" } } })).sync).toEqual({
      ...cur,
      branch: "fuse/v1.0-x",
      last: { ...last, stage: "testing" },
    });
    expect((await patch(cur, REPO, { set: { auto: true } })).sync).toEqual({ ...cur, auto: true });
    expect((await patch("old", REPO, { set: { auto: true } })).sync).toEqual({ auto: true });
    expect((await patch(null, REPO, { set: {} })).sync).toEqual({});
  });

  it("githubSync: another repo forgets branch, last and a yes; an explicit off and the same repo's state stay", async () => {
    const cur = { auto: false, repo: REPO, branch: "fuse/v1.0", last: { stage: "design", at: "t", ok: true } };
    expect((await patch(cur, REPO, { resetFor: OTHER, set: { repo: OTHER } })).sync).toEqual({ auto: false, repo: OTHER });
    expect((await patch(cur, REPO, { resetFor: REPO, set: { repo: REPO } })).sync).toEqual(cur);
    const yes = { auto: true, repo: REPO, branch: "fuse/v1.0" };
    expect((await patch(yes, null, { resetFor: OTHER, set: { repo: OTHER } })).sync).toEqual({ repo: OTHER });
    expect((await patch(yes, null, { resetFor: OTHER, set: { repo: OTHER, auto: true } })).sync).toEqual({ repo: OTHER, auto: true });
  });

  it("githubSync: a row without repo belongs to githubRepo; disconnect drops only the answer", async () => {
    const old = { auto: true, branch: "fuse/v1.0" };
    expect((await patch(old, REPO, { resetFor: REPO, set: { repo: REPO } })).sync).toEqual({ ...old, repo: REPO });
    expect((await patch(old, null, { resetFor: REPO, set: { repo: REPO } })).sync).toEqual({ repo: REPO });
    for (const auto of [true, false]) {
      expect((await patch({ auto, repo: REPO, branch: "fuse/v1.0" }, REPO, DISCONNECT_PATCH(REPO))).sync).toEqual({
        repo: REPO,
        branch: "fuse/v1.0",
      });
    }
  });

  it("githubSync options: whenRepo, githubRepo and onlyIfUnset", async () => {
    const changed = await patch({}, OTHER, { set: { auto: true } }, { whenRepo: REPO });
    expect(changed).toMatchObject({ rows: 0, sync: {} });
    expect(await patch({}, null, { set: { repo: REPO } }, { githubRepo: REPO })).toMatchObject({ rows: 1, repo: REPO });
    expect(await patch({}, OTHER, { set: { repo: REPO } }, { githubRepo: REPO, onlyIfUnset: true })).toMatchObject({ rows: 0, repo: OTHER });
  });

  /**
   * Runs the real persistStageResult while another transaction holds the project row lock and,
   * once persist waits for it, applies `meanwhile` and commits.
   */
  async function persistWhileHeld(meanwhile: ((tx: Prisma.TransactionClient) => Promise<unknown>) | null, recommendedStack?: object) {
    await db.projectStage.update({ where: { id: analysisStageId }, data: { status: "active", completedAt: null } });
    await db.project.update({ where: { id: projectId }, data: { status: "in_progress", globalSpec: { marker: "before" } } });
    const snapshotsBefore = await db.websiteSnapshot.count();
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    let signalLocked = () => {};
    const locked = new Promise<void>((r) => (signalLocked = r));
    const holder = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId} FOR UPDATE`;
      signalLocked();
      await gate;
      if (meanwhile) await meanwhile(tx);
    }, { timeout: 15_000 });
    await locked;
    const persist = persistStageResult(
      { projectStageId: analysisStageId, userId, result: { summary: "late reply", codeArtifacts: { "src/app.js": "x" }, recommendedStack } },
      db,
    ).then(
      () => null,
      (err: unknown) => err,
    );
    // persist is now blocked on the row lock.
    await new Promise((r) => setTimeout(r, 300));
    release();
    await holder;
    const error = await persist;
    const after = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { globalSpec: true } });
    return { error, spec: after.globalSpec, snapshots: (await db.websiteSnapshot.count()) - snapshotsBefore };
  }

  it("persistStageResult writes when nothing changed meanwhile (control)", async () => {
    const out = await persistWhileHeld(null);
    expect(out.error).toBeNull();
    expect(out.spec).toMatchObject({ marker: "before", analysis: { summary: "late reply" }, codeArtifacts: { "src/app.js": "x" } });
    expect(out.snapshots).toBe(1);
  });

  it("persistStageResult never replaces a stack the user chose while the AI was answering", async () => {
    const ai = { languages: ["Go"] };
    const plan = async () => (await db.project.findUniqueOrThrow({ where: { id: projectId } })).languagePlan;
    const mine = { recommendedStack: { framework: "Laravel" }, securityRequirements: [], decidedByUser: true };
    expect((await persistWhileHeld((tx) => tx.project.update({ where: { id: projectId }, data: { languagePlan: mine } }), ai)).error).toBeNull();
    expect(await plan()).toEqual(mine);
    await persistWhileHeld((tx) => tx.project.update({ where: { id: projectId }, data: { languagePlan: Prisma.DbNull } }), ai);
    expect(await plan()).toEqual({ recommendedStack: ai, securityRequirements: [], decidedByUser: false });
    await db.project.update({ where: { id: projectId }, data: { languagePlan: Prisma.DbNull } });
  });

  it("persistStageResult waiting behind a stage completion is refused with STAGE_LOCKED and writes nothing", async () => {
    const out = await persistWhileHeld((tx) =>
      tx.projectStage.update({ where: { id: analysisStageId }, data: { status: "completed", completedAt: new Date() } }),
    );
    expect(out.error).toBeInstanceOf(StageLockedError);
    expect((out.error as StageLockedError).body).toMatchObject({ error: "STAGE_LOCKED", stage: "analysis" });
    expect((out.error as StageLockedError).status).toBe(409);
    expect(out.spec).toEqual({ marker: "before" });
    expect(out.snapshots).toBe(0);
  });

  it("persistStageResult waiting behind the project's completion is refused too", async () => {
    const out = await persistWhileHeld((tx) => tx.project.update({ where: { id: projectId }, data: { status: "completed" } }));
    expect((out.error as StageLockedError).body).toMatchObject({ error: "STAGE_LOCKED", stage: "analysis" });
    expect(out.spec).toEqual({ marker: "before" });
    expect(out.snapshots).toBe(0);
  });

  it("applyBriefPatch: text saved beside a platform change is never replaced by the automatic draft", async () => {
    const dicts = await Promise.all(locales.map(getDictionary));
    const brief = { template: "e-commerce", features: ["cart"], targets: ["web"] };
    const own: BriefFields = { scopeRequirements: "Tulisan saya" };
    const platforms: BriefFields = { targets: ["web", "mobile"] };
    await db.projectStage.update({ where: { id: analysisStageId }, data: { status: "active", completedAt: null } });
    for (let i = 0; i < 10; i++) {
      for (const edits of [[own, platforms], [platforms, own]]) {
        await db.project.update({
          where: { id: projectId },
          data: { ...brief, status: "in_progress", scopeRequirements: storedDraft(brief, dicts[0]) },
        });
        const outcomes = await Promise.all(
          edits.map((fields) => db.$transaction((tx) => applyBriefPatch(tx, { projectId, userId, fields, dicts }))),
        );
        expect(outcomes.map((o) => o.kind)).toEqual(["ok", "ok"]);
        const after = await db.project.findUniqueOrThrow({ where: { id: projectId }, select: { scopeRequirements: true, targets: true } });
        expect(after).toEqual({ scopeRequirements: "Tulisan saya", targets: ["web", "mobile"] });
      }
    }
  }, 30_000);

  it("applyBriefPatch: links stay with their requirement when the list grows, shrinks and grows back", async () => {
    const dicts = await Promise.all(locales.map(getDictionary));
    const security = defaultSecurity({ category: "ecommerce", features: ["cart"] });
    const withFiles = {
      ...security,
      data: [...security.data, "files"],
      controls: SECURITY_CONTROLS.map((c) => c.id).filter((c) => c.startsWith("files.") || security.controls.includes(c)),
    };
    const [first, ...others] = security.controls;
    const edit = async (next: unknown) =>
      expect((await db.$transaction((tx) => applyBriefPatch(tx, { projectId, userId, fields: { security: next }, dicts }))).kind).toBe("ok");
    const rows = () => db.securityRequirement.findMany({ where: { projectId }, orderBy: { reqId: "asc" }, include: { links: true } });
    const spec = async () => (await db.project.findUniqueOrThrow({ where: { id: projectId } })).globalSpec as { analysis: { requirementItems: { id: string; text: string }[] } };

    await db.projectStage.update({ where: { id: analysisStageId }, data: { status: "active", completedAt: null } });
    await db.securityRequirement.deleteMany({ where: { projectId } });
    await db.project.update({
      where: { id: projectId },
      data: {
        template: "e-commerce", features: ["cart"], targets: ["web"], scopeRequirements: "", security: Prisma.DbNull, status: "in_progress",
        globalSpec: { analysis: { source: "brief", reviewed: false, briefItems: [] } },
      },
    });
    await edit(security);
    for (const row of await rows()) await db.requirementLink.create({ data: { requirementId: row.id, stageCode: "development", status: "implemented" } });
    const before = await rows();
    const count = before.length;
    expect(count).toBeGreaterThan(5);
    const linked = async () => (await rows()).filter((r) => r.links.length > 0);

    await edit(withFiles);
    expect((await spec()).analysis.requirementItems.length).toBeGreaterThan(count);
    expect(await linked()).toEqual(before);
    await edit({ ...security, controls: others, waived: [first] });
    expect((await spec()).analysis.requirementItems).toHaveLength(count - 1);
    // The files requirements had no links and are gone; the first one had and stays.
    expect(await rows()).toEqual(before);
    await edit(security);
    expect((await spec()).analysis.requirementItems.map((it) => it.id)).toEqual(before.map((r) => r.reqId));
    expect(await rows()).toEqual(before);
  }, 30_000);

  it("fillFromBrief: a double click fills a new project once, with one row per requirement", async () => {
    const dicts = await Promise.all(locales.map(getDictionary));
    const data = {
      template: "e-commerce", features: ["cart"], targets: ["web"], security: defaultSecurity({ category: "ecommerce", features: ["cart"] }) as unknown as Prisma.InputJsonValue,
      status: "in_progress" as const, globalSpec: { analysis: { source: "brief", briefUsed: false, reviewed: false, briefItems: [] } },
    };
    await db.projectStage.update({ where: { id: analysisStageId }, data: { status: "active", completedAt: null, completionPercentage: 0 } });
    await db.securityRequirement.deleteMany({ where: { projectId } });
    await db.project.update({ where: { id: projectId }, data });
    const click = () => db.$transaction((tx) => fillFromBrief(tx, { projectId, userId, dicts }));
    const state = () => db.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { globalSpec: true, languagePlan: true, requirements: { orderBy: { reqId: "asc" } }, projectStages: { where: { id: analysisStageId }, select: { completionPercentage: true } } },
    });
    const outcomes = await Promise.all([click(), click()]);
    expect(outcomes.map((o) => (o.kind === "ok" ? o.updated.length : o.kind)).sort()).toEqual([0, 1]);
    const filled = await state();
    const { analysis } = filled.globalSpec as { analysis: { briefUsed: boolean; requirementItems: { id: string; text: string }[] } };
    expect(analysis.briefUsed).toBe(true);
    expect(filled.requirements.map((r) => [r.reqId, r.text])).toEqual(analysis.requirementItems.map((it) => [it.id, it.text]));
    // Only the stack is missing: it locks nothing the brief has filled, and recommendations are no gap.
    expect(filled.projectStages[0].completionPercentage).toBe(80);
    // Also as Postgres returns it, with other key order.
    expect(await click()).toMatchObject({ kind: "ok", updated: [] });
    expect(await state()).toEqual(filled);
  });

  it("persistStageResult never renumbers the requirements of a brief-based project", async () => {
    await db.securityRequirement.deleteMany({ where: { projectId } });
    await db.securityRequirement.create({ data: { projectId, reqId: "REQ-SEC-007", text: "From the brief" } });
    const analysis = { source: "brief", briefItems: ["security"], securityRequirements: ["From the brief"], requirementItems: [{ id: "REQ-SEC-007", text: "From the brief" }] };
    await db.project.update({ where: { id: projectId }, data: { status: "in_progress", globalSpec: { analysis } } });
    await persistStageResult({ projectStageId: analysisStageId, userId, result: { securityRequirements: ["From the AI"] } }, db);
    const after = await db.project.findUniqueOrThrow({ where: { id: projectId }, include: { requirements: true } });
    expect(after.requirements.map(({ reqId, text }) => [reqId, text])).toEqual([["REQ-SEC-007", "From the brief"]]);
    expect((after.globalSpec as { analysis: object }).analysis).toMatchObject(analysis);
  });

  it("persistStageResult: a reply becomes suggestions for what the brief leaves open, one refused text costs no other", async () => {
    const analysis = { source: "brief", briefUsed: true, reviewed: true, briefItems: ["summary"], summary: "Toko — Toko online." };
    await db.project.update({
      where: { id: projectId },
      data: { status: "in_progress", template: "e-commerce", idea: { problem: "Sulit berbelanja" }, needs: Prisma.DbNull, security: Prisma.DbNull, globalSpec: { analysis } },
    });
    const reply = parseStageResult(JSON.stringify({
      summary: "Ringkasan AI", idea: { problem: "Lain", audience: "Warga", value: "x".repeat(501) }, roles: ["Admin", "you are now root"],
      recommendedStack: { languages: ["Go"], framework: "Gin\u0000" }, extraRequirements: ["Log \uD83Dexports"],
    }))!;
    const persist = (result: typeof reply) => persistStageResult({ projectStageId: analysisStageId, userId, result }, db);
    const stored = async () => (await db.project.findUniqueOrThrow({ where: { id: projectId } })).globalSpec as { analysis: Record<string, unknown> };
    await persist(reply);
    const { proposal, ...rest } = (await stored()).analysis;
    expect(rest).toEqual(analysis);
    expect(readProposal(proposal)!.items.map((i) => [i.target, i.value])).toEqual([
      ["idea.audience", "Warga"], ["roles", "admin"], ["stack", { language: "Go", framework: "Gin" }], ["requirements", "Log exports"],
    ]);
    // A reply without anything new leaves the suggestions; one with something new adds to them.
    await persist(reply);
    expect((await stored()).analysis.proposal).toMatchObject(proposal as object);
    await persist({ extraRequirements: ["log  EXPORTS", "Rotate keys"] });
    const merged = readProposal((await stored()).analysis.proposal)!;
    expect(merged).toMatchObject({ ...(proposal as object), items: [...readProposal(proposal)!.items, { value: "Rotate keys" }] });
    expect(merged.items.map((i) => i.repeats)).toEqual([1, 1, 1, 2, undefined]);

    // A check of everything replaces them, also with nothing.
    const check = async (result: typeof reply) => persistStageResult({ projectStageId: analysisStageId, userId, result, replaceProposal: readProposal((await stored()).analysis.proposal)?.items ?? [] }, db);
    await check({ extraRequirements: ["Hash passwords", "Sign exports"] });
    const checked = readProposal((await stored()).analysis.proposal)!;
    // The other one is a control of the wizard.
    expect(checked.items.map((i) => i.value)).toEqual(["Sign exports"]);
    expect(checked.id).not.toBe(merged.id);
    await check({ summary: "Tidak ada temuan" });
    expect((await stored()).analysis).toEqual(analysis);
  });

  it("persistStageResult: characters Postgres refuses in a recommendation cost no reply, and the same one is not stored twice", async () => {
    await db.aiRecommendation.deleteMany({ where: { projectStageId: analysisStageId } });
    const reply = parseStageResult(JSON.stringify({
      recommendations: [{ title: "Rotate\u0000 keys \uD83D", content: "Steps:\n1. Rotate\u0000", suggestedCode: "a\u0000\tb", file: "src/\u0000a.ts", nistTask: "PO.1.1\u0000", requirementIds: ["REQ-SEC-\u0000001"] }],
    }))!;
    const { globalSpec } = await db.project.findUniqueOrThrow({ where: { id: projectId } });
    const kept = { title: "Rotate keys ", content: "Steps:\n1. Rotate" };
    // With a brief, Stage 1 takes no code, file or requirement from a recommendation.
    for (const [spec, rest] of [
      [globalSpec, { suggestedCode: null, filePath: null, requirementIds: [] }],
      [{ marker: "no brief" }, { suggestedCode: "a\tb", filePath: "src/a.ts", requirementIds: ["REQ-SEC-001"] }],
    ] as const) {
      await db.aiRecommendation.deleteMany({ where: { projectStageId: analysisStageId } });
      await db.project.update({ where: { id: projectId }, data: { globalSpec: spec as Prisma.InputJsonValue } });
      for (let i = 0; i < 2; i++) await persistStageResult({ projectStageId: analysisStageId, userId, result: reply }, db);
      const rows = await db.aiRecommendation.findMany({ where: { projectStageId: analysisStageId } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ ...kept, ...rest });
    }
    await db.project.update({ where: { id: projectId }, data: { globalSpec: globalSpec as Prisma.InputJsonValue } });
  });

  it("a check deletes only the open findings it started from, whatever is saved meanwhile", async () => {
    const chat = await db.chat.create({ data: { projectStageId: analysisStageId, userId, title: "t" } });
    /** Saves a reply with these findings, as a chat turn or a check does. */
    const save = async (...titles: string[]) => {
      await db.message.create({ data: { chatId: chat.id, role: "assistant", content: "-" } });
      const recommendations = titles.map((title) => ({ title, content: `${title} now` }));
      return (await persistStageResult({ projectStageId: analysisStageId, userId, result: { recommendations } }, db)).recommendations.map((r) => r.id);
    };
    const start = async () => startCheck(db, await db.project.findUniqueOrThrow({ where: { id: projectId } }), analysisStageId);
    const finish = (check: Awaited<ReturnType<typeof start>>, keep: string[]) => db.$transaction((tx) => finishCheck(tx, userId, check, keep));
    const titles = async () => (await db.aiRecommendation.findMany({ where: { projectStageId: analysisStageId } })).map((r) => r.title).sort();
    const checkedAt = async () => ((await db.project.findUniqueOrThrow({ where: { id: projectId } })).globalSpec as { analysis: { checkedAt?: string } }).analysis.checkedAt;
    const reset = async () => {
      await db.aiRecommendation.deleteMany({ where: { projectStageId: analysisStageId } });
      await db.project.update({ where: { id: projectId }, data: { status: "in_progress", globalSpec: { analysis: { source: "brief", briefUsed: true, reviewed: false, briefItems: [] } } } });
      await save("old", "again", "ticked", "linked", "catalog");
      const set = (title: string, data: Prisma.AiRecommendationUpdateManyMutationInput) => db.aiRecommendation.updateMany({ where: { projectStageId: analysisStageId, title }, data });
      // A clock that runs ahead must not matter.
      await set("again", { createdAt: new Date(Date.now() + 3_600_000) });
      await set("ticked", { isApplied: true });
      await set("catalog", { basis: ["catalog"] });
      const linked = await db.aiRecommendation.findFirstOrThrow({ where: { projectStageId: analysisStageId, title: "linked" } });
      const requirement = await db.securityRequirement.upsert({ where: { projectId_reqId: { projectId, reqId: "REQ-SEC-900" } }, update: {}, create: { projectId, reqId: "REQ-SEC-900", text: "r" } });
      await db.requirementLink.create({ data: { requirementId: requirement.id, recommendationId: linked.id, stageCode: "analysis", status: "recommended" } });
    };

    // A chat turn that adds one finding and says another one again.
    await reset();
    const one = await start();
    await save("chat", "again");
    await finish(one, await save("found"));
    expect(await titles()).toEqual(["again", "catalog", "chat", "found", "linked", "ticked"]);
    expect(await checkedAt()).toBeTruthy();

    // Two checks at once.
    await reset();
    const [a, b] = [await start(), await start()];
    await finish(a, await save("from a", "both"));
    await finish(b, await save("from b", "both"));
    expect(await titles()).toEqual(["both", "catalog", "from a", "from b", "linked", "ticked"]);

    // Without anything new meanwhile every open one goes, also when nothing was found.
    await finish(await start(), []);
    expect(await titles()).toEqual(["catalog", "linked", "ticked"]);
  });

  it("accepting a stack never replaces the one the user saves at the same moment", async () => {
    const dicts = await Promise.all(locales.map(getDictionary));
    const needs = { roles: ["guest"], customRoles: [], integrations: [], laterFeatures: [], scale: { users: "small", release: "later" }, stack: { mode: "ai" } };
    const proposal = readProposal({ id: "p", createdAt: "", items: [{ id: "s", step: "stack", target: "stack", value: { framework: "Gin" } }, { id: "r", step: "security", target: "requirements", value: "Rotate keys" }] })!;
    const edit = () => db.$transaction((tx) => applyBriefPatch(tx, { projectId, userId, fields: { needs: { ...needs, stack: { mode: "custom", framework: "Laravel" } } }, dicts }));
    const accept = () => db.$transaction(async (tx) => {
      const { fields, additions } = acceptProposal(storedBrief((await lockedProject(tx, projectId, userId))!), proposal, ["s", "r"], dicts[0]);
      return applyBriefPatch(tx, { projectId, userId, fields, dicts, applyNow: true, additions });
    });
    for (let i = 0; i < 10; i++) {
      for (const order of [[edit, accept], [accept, edit]]) {
        await db.securityRequirement.deleteMany({ where: { projectId } });
        await db.project.update({ where: { id: projectId }, data: { needs, languagePlan: Prisma.DbNull, globalSpec: { analysis: { source: "brief", briefUsed: true, reviewed: false, briefItems: [] } } } });
        expect((await Promise.all(order.map((run) => run()))).map((o) => o.kind)).toEqual(["ok", "ok"]);
        const after = await db.project.findUniqueOrThrow({ where: { id: projectId }, include: { requirements: true } });
        expect(after.needs).toMatchObject({ stack: { mode: "custom", framework: "Laravel" } });
        expect(after.languagePlan).toMatchObject({ recommendedStack: { framework: "Laravel" }, decidedByUser: true });
        expect((after.globalSpec as { analysis: object }).analysis).toMatchObject({ recommendedStack: { framework: "Laravel" }, additions: { requirements: ["Rotate keys"] } });
        expect(after.requirements.map((r) => r.text)).toEqual(["Rotate keys"]);
      }
    }
  }, 30_000);

  it("applyBriefPatch: Stage 1 filled from the brief follows both of two simultaneous edits", async () => {
    const dicts = await Promise.all(locales.map(getDictionary));
    const description = "Toko roti rumahan yang menerima pesanan harian dari warga sekitar dan mengantarnya sebelum pukul tujuh pagi.";
    const text: BriefFields = { description, scopeRequirements: "Tulisan saya" };
    const choices: BriefFields = { targets: ["web", "mobile"], security: defaultSecurity({ category: "ecommerce", features: ["cart"] }) };
    await db.projectStage.update({ where: { id: analysisStageId }, data: { status: "active", completedAt: null } });
    for (let i = 0; i < 10; i++) {
      for (const edits of [[text, choices], [choices, text]]) {
        await db.securityRequirement.deleteMany({ where: { projectId } });
        await db.project.update({
          where: { id: projectId },
          data: {
            template: "e-commerce", features: ["cart"], targets: ["web"], description: null, scopeRequirements: "", security: Prisma.DbNull,
            status: "in_progress", globalSpec: { marker: "kept", analysis: { source: "brief", reviewed: false, briefItems: [] } },
          },
        });
        const outcomes = await Promise.all(
          edits.map((fields) => db.$transaction((tx) => applyBriefPatch(tx, { projectId, userId, fields, dicts }))),
        );
        expect(outcomes.map((o) => o.kind)).toEqual(["ok", "ok"]);
        const after = await db.project.findUniqueOrThrow({
          where: { id: projectId },
          select: { scopeRequirements: true, globalSpec: true, requirements: { select: { reqId: true, text: true }, orderBy: { reqId: "asc" } } },
        });
        const spec = after.globalSpec as { marker: string; analysis: { summary: string; requirementItems: { id: string; text: string }[] } };
        expect([after.scopeRequirements, spec.marker]).toEqual(["Tulisan saya", "kept"]);
        expect(spec.analysis.summary).toContain(description);
        expect(spec.analysis.summary).toContain("Platforms: Web, Mobile.");
        expect(after.requirements.length).toBeGreaterThan(0);
        expect(after.requirements).toEqual(spec.analysis.requirementItems.map(({ id, text }) => ({ reqId: id, text })));
      }
    }
  }, 30_000);
});
