import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { DISCONNECT_PATCH, type GithubSyncPatch } from "./github-sync";
import { patchGithubSync } from "./github-sync-job";
import { loadStageGuard, lockedAfterWait } from "./stage-guard";

// Only a throw-away database: never DATABASE_URL, which holds real data.
const url = process.env.TEST_DATABASE_URL;
const schema = `fuse_sql_test_${process.pid}_${Date.now()}`;
const REPO = "https://github.com/me/site";
const OTHER = "https://github.com/me/other";
const CODES = ["analysis", "design", "development", "testing", "handover"];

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
  let testingStageId = "";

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
          create: stages.map((s) => ({ stageId: s.id, status: s.orderIndex < 3 ? "completed" : s.orderIndex === 3 ? "active" : "not_started" })),
        },
      },
      include: { projectStages: { include: { stage: true } } },
    });
    projectId = project.id;
    testingStageId = project.projectStages.find((ps) => ps.stage.code === "testing")!.id;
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

  it("row lock: a write that waits behind a completing stage re-reads it and is refused (complete under lock)", async () => {
    const order: string[] = [];
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    let signalLocked = () => {};
    const locked = new Promise<void>((r) => (signalLocked = r));

    // The "complete" transaction holds the project row and completes Testing.
    const complete = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId} FOR UPDATE`;
      signalLocked();
      await gate;
      await tx.projectStage.update({ where: { id: testingStageId }, data: { status: "completed", completedAt: new Date() } });
      order.push("complete wrote");
    }, { timeout: 15_000 });
    await locked;

    // The "apply" transaction started earlier with an active stage; it must wait, then see the new status.
    const apply = db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${projectId} FOR UPDATE`;
      order.push("apply locked");
      const stageNow = await tx.projectStage.findUniqueOrThrow({ where: { id: testingStageId }, select: { status: true } });
      const project = await tx.project.findUniqueOrThrow({ where: { id: projectId }, select: { status: true } });
      const guard = await loadStageGuard(testingStageId, userId, tx);
      return { refusal: lockedAfterWait("testing", stageNow.status, project.status), guard };
    }, { timeout: 15_000 });

    await new Promise((r) => setTimeout(r, 300));
    expect(order).toEqual([]);
    release();
    const [, outcome] = await Promise.all([complete, apply]);
    expect(order).toEqual(["complete wrote", "apply locked"]);
    expect(outcome.refusal?.body).toMatchObject({ error: "STAGE_LOCKED", stage: "testing" });
    expect(outcome.guard?.completed).toBe(true);
  });
});
