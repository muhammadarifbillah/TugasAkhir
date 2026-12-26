import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import idDict from "@/dictionaries/id.json";
import type { BriefAdditions } from "./analysis-seed";
import { applyBriefPatch, fillFromBrief, type BriefFields } from "./brief-patch";
import type { Dictionary } from "./i18n";
import { defaultNeeds } from "./project-needs";
import { backfillProjectRequirements } from "./requirements";
import { defaultSecurity, SECURITY_CONTROLS } from "./security-controls";

type Row = { id: string; projectId: string; reqId: string; text: string; nistControlId: number | null; links: string[] };
const store = vi.hoisted(() => ({ project: {} as Record<string, unknown>, rows: [] as unknown[], mentioned: [] as string[], next: 1 }));
const rows = () => store.rows as Row[];

vi.mock("@/lib/stage-guard", () => ({ writeErrorUnderLock: async () => null, stageWriteError: () => null }));
vi.mock("@/lib/prisma", () => {
  const all = () => store.rows as Row[];
  const at = (where: { projectId_reqId: { reqId: string } }) => all().find((r) => r.reqId === where.projectId_reqId.reqId) ?? null;
  const securityRequirement = {
    findMany: async () => all().map(({ reqId, text }) => ({ reqId, text })),
    findUnique: async ({ where }: { where: { projectId_reqId: { reqId: string } } }) => at(where),
    create: async ({ data }: { data: Partial<Row> }) => {
      all().push({ id: `row${store.next++}`, nistControlId: null, links: [], ...data } as Row);
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => Object.assign(all().find((r) => r.id === where.id)!, data),
    upsert: async ({ where, update, create }: { where: { projectId_reqId: { reqId: string } }; update: Partial<Row>; create: Partial<Row> }) => {
      const row = at(where);
      if (row) Object.assign(row, update);
      else await securityRequirement.create({ data: create });
    },
    deleteMany: async ({ where }: { where: { reqId: { in: string[] } } }) => {
      store.rows = all().filter((r) => !where.reqId.in.includes(r.reqId) || r.links.length > 0);
    },
  };
  const project = {
    findUnique: async () => store.project,
    findUniqueOrThrow: async () => structuredClone(store.project),
    update: async ({ data }: { data: Record<string, unknown> }) => Object.assign(store.project, structuredClone(data)),
  };
  return {
    prisma: {
      project,
      securityRequirement,
      projectStage: { findFirst: async () => ({ id: "ps1" }), updateMany: async () => {} },
      aiRecommendation: { findMany: async () => [{ requirementIds: store.mentioned }] },
      $queryRaw: async () => [{ id: "p1", userId: "u1" }],
    },
  };
});

const dicts = [en, idDict] as unknown as Dictionary[];
const features = ["cart"];
const needs = defaultNeeds("ecommerce", features);
const security = defaultSecurity({ category: "ecommerce", features, roles: needs.roles, integrations: needs.integrations });
const withFiles = {
  ...security,
  data: [...security.data, "files"],
  // In catalogue order, as the wizard sends them: the new ones land in the middle.
  controls: SECURITY_CONTROLS.map((c) => c.id).filter((id) => id.startsWith("files.") || security.controls.includes(id)),
};
const [first, ...others] = security.controls;
const withoutFirst = { ...security, controls: others, waived: [first] };

async function edit(fields: BriefFields) {
  const { prisma } = await import("./prisma");
  const outcome = await applyBriefPatch(prisma as never, { projectId: "p1", userId: "u1", fields, dicts });
  expect(outcome.kind).toBe("ok");
}
const analysis = () => (store.project.globalSpec as { analysis: Record<string, unknown> }).analysis;
const items = () => analysis().requirementItems as { id: string; text: string; key?: string }[];
/** Links are named after the text they were made for, so a link on another text shows up. */
const linkAll = () => rows().forEach((r, i) => Object.assign(r, { links: [r.text], nistControlId: i + 1 }));
const linked = () => rows().filter((r) => r.links.length > 0);
const idsByText = () => Object.fromEntries(items().map((i) => [i.text, i.id]));

beforeEach(async () => {
  Object.assign(store, {
    rows: [],
    mentioned: [],
    next: 1,
    project: {
      id: "p1", userId: "u1", name: "Shop", description: "", template: "e-commerce", features, targets: ["web"], theme: null, scopeRequirements: "",
      needs, security, designPrefs: null, uxPrefs: null, idea: null, outputLanguage: "en", languagePlan: null,
      globalSpec: { analysis: { source: "brief", reviewed: false, briefItems: [] } },
    },
  });
  await edit({ security });
});

describe("requirement ids of a brief-based project", () => {
  it("numbers a first list from one and remembers what each requirement stands for", () => {
    expect(items()[0]).toMatchObject({ id: "REQ-SEC-001", key: `control:${first}` });
    expect(items().every((i) => /^(control|check):/.test(i.key!))).toBe(true);
    expect(rows().map(({ reqId, text }) => ({ id: reqId, text }))).toEqual(items().map(({ id, text }) => ({ id, text })));
  });

  it.each([["gains requirements", withFiles], ["loses the first one", withoutFirst]])("keeps every link on its own text when the brief %s", async (_, next) => {
    linkAll();
    const before = structuredClone(rows());
    await edit({ security: next });
    expect(analysis().securityRequirements).not.toEqual(before.map((r) => r.text));
    expect(linked()).toEqual(before);
    expect(items().map((i) => i.text)).toEqual(analysis().securityRequirements);
    for (const item of items()) expect(rows().find((r) => r.reqId === item.id)?.text).toBe(item.text);
  });

  it("gives a linked requirement that returns its id, row and links back, and never lends the id out", async () => {
    linkAll();
    const [{ id, text }] = items();
    const row = structuredClone(rows()[0]);
    await edit({ security: withoutFirst });
    expect(items().some((i) => i.id === id)).toBe(false);
    await edit({ security: { ...withFiles, controls: withFiles.controls.slice(1), waived: [first] } });
    expect(items().some((i) => i.id === id)).toBe(false);
    // Also when it returns in the other language.
    await edit({ security: withFiles, outputLanguage: "id" });
    expect(items()[0]).toMatchObject({ id, key: `control:${first}` });
    expect(items()[0].text).not.toBe(text);
    expect(rows()[0]).toEqual({ ...row, text: items()[0].text });
  });

  it("keeps ids and links when only the language changes, also for items stored without keys", async () => {
    for (const keyless of [false, true]) {
      if (keyless) analysis().requirementItems = items().map(({ id, text }) => ({ id, text }));
      linkAll();
      const before = structuredClone(rows());
      const texts = items().map((i) => i.text);
      await edit({ outputLanguage: keyless ? "en" : "id" });
      expect(items().map((i) => i.text)).not.toEqual(texts);
      expect(items().map((i) => i.id)).toEqual(before.map((r) => r.reqId));
      expect(rows()).toEqual(before.map((r, i) => ({ ...r, text: items()[i].text })));
      expect(items().every((i) => i.key)).toBe(true);
    }
  });

  it("changes nothing when the same brief is applied again", async () => {
    await edit({ security: withFiles });
    const before = structuredClone({ rows: rows(), analysis: analysis() });
    await edit({ security: withFiles });
    expect({ rows: rows(), analysis: analysis() }).toEqual(before);
  });

  it("leaves rows and links alone while a change waits, and keeps them on the click that applies it", async () => {
    const { prisma } = await import("./prisma");
    const apply = async () => expect((await fillFromBrief(prisma as never, { projectId: "p1", userId: "u1", dicts })).kind).toBe("ok");
    linkAll();
    analysis().reviewed = true;
    const before = structuredClone(rows());
    await edit({ security: withFiles });
    expect(analysis()).toMatchObject({ reviewed: false, briefPending: true });
    expect(rows()).toEqual(before);

    await apply();
    const applied = structuredClone({ rows: rows(), analysis: analysis() });
    expect(applied.analysis).toMatchObject({ briefUsed: true, briefPending: false, reviewed: false });
    expect(linked()).toEqual(before);
    expect(rows().length).toBeGreaterThan(before.length);
    await apply();
    expect({ rows: rows(), analysis: analysis() }).toEqual(applied);
  });

  it("keeps the ids of items stored without keys while the list changes", async () => {
    analysis().requirementItems = items().map(({ id, text }) => ({ id, text }));
    const before = idsByText();
    await edit({ security: withFiles });
    expect(idsByText()).toMatchObject(before);
    expect(items().every((i) => i.key)).toBe(true);
  });

  it("numbers a new requirement above every id the project has used", async () => {
    const seen = new Map(items().map((i) => [i.id, i.text]));
    // Without links the rows of requirements that leave are deleted; their numbers stay taken, the highest too.
    for (const next of [withFiles, { ...security, controls: [] }, security]) {
      await edit({ security: next });
      for (const { id, text } of items()) {
        expect(seen.get(id) ?? text).toBe(text);
        seen.set(id, text);
      }
      expect(rows()).toHaveLength(items().length);
    }
    store.mentioned = ["REQ-SEC-090", "not an id"];
    const before = idsByText();
    await edit({ security: withFiles });
    expect(idsByText()).toMatchObject(before);
    expect(Object.values(idsByText()).filter((id) => !Object.values(before).includes(id))).toContain("REQ-SEC-091");
  });

  it("ignores impossible numbers, named by the model or stored before", async () => {
    const before = idsByText();
    store.mentioned = ["REQ-SEC-77777777777777777777", "REQ-SEC-1000000"];
    analysis().lastRequirement = 77777777777777777777;
    await edit({ security: withFiles });
    const ids = Object.values(idsByText());
    expect(new Set(ids).size).toBe(items().length);
    expect(idsByText()).toMatchObject(before);
    expect(ids.every((id) => /^REQ-SEC-0\d\d$/.test(id))).toBe(true);
    expect(analysis().lastRequirement).toBe(items().length);
  });

  it("never lends out an id at the top of the range", async () => {
    store.mentioned = ["REQ-SEC-999999"];
    await edit({ security: withFiles });
    const before = idsByText();
    analysis().additions = { requirements: ["Hapus nomor telepon"] };
    await edit({ security: withFiles });
    expect(idsByText()).toMatchObject(before);
    expect(new Set(Object.values(idsByText())).size).toBe(items().length);
  });

  it("never reuses an id past the limit for ids the model names", async () => {
    store.mentioned = ["REQ-SEC-999999"];
    const seen = new Map(items().map((i) => [i.id, i.text]));
    const some = (from: number) => ({ ...security, controls: [...security.controls, ...withFiles.controls.filter((c) => c.startsWith("files.")).slice(from, from + 1)] });
    for (const next of [some(0), security, some(1), security, some(2)]) {
      await edit({ security: next });
      for (const { id, text } of items()) {
        expect(seen.get(id) ?? text, id).toBe(text);
        seen.set(id, text);
      }
    }
    expect([...seen.keys()]).toEqual(expect.arrayContaining(["REQ-SEC-1000000", "REQ-SEC-1000001", "REQ-SEC-1000002"]));
  });

  it("keeps the row of a removed addition only while it has links, and gives it back when it returns", async () => {
    const { prisma } = await import("./prisma");
    const change = async (options: { additions?: BriefAdditions; removed?: BriefAdditions }) =>
      expect((await applyBriefPatch(prisma as never, { projectId: "p1", userId: "u1", fields: {}, dicts, applyNow: true, ...options })).kind).toBe("ok");
    const both = { requirements: ["Rotate keys", "Log exports"], data: [] };
    const count = items().length;
    await change({ additions: both });
    const [keys, logs] = rows().slice(-2);
    Object.assign(keys, { links: ["evidence"] });
    await change({ removed: both });
    expect(items()).toHaveLength(count);
    expect(rows()).toHaveLength(count + 1);
    expect(rows().at(-1)).toEqual(keys);
    await change({ additions: both });
    const id = (text: string) => items().find((i) => i.text === text)!.id;
    expect(id("Rotate keys")).toBe(keys.reqId);
    expect(id("Log exports")).not.toBe(logs.reqId);
  });

  it("keeps one id per requirement through any order of edits, accepted suggestions and named ids", async () => {
    const { prisma } = await import("./prisma");
    const texts = ["Rotate keys", "rotate  KEYS", "Log exports", "Hapus nomor telepon", " log exports"];
    const plain = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
    let seed = 7;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const seen = new Map(items().map((i) => [i.id, i.key]));
    const accepted = new Set<string>();
    for (let step = 0; step < 60; step++) {
      const action = pick(4);
      if (action === 0) await edit({ security: [security, withFiles, withoutFirst][pick(3)] });
      else if (action === 1) await edit({ outputLanguage: pick(2) ? "id" : "en" });
      else if (action === 2) store.mentioned.push(`REQ-SEC-${String(pick(60) + 1).padStart(3, "0")}`);
      else {
        const text = texts[pick(texts.length)];
        accepted.add(plain(text));
        const outcome = await applyBriefPatch(prisma as never, { projectId: "p1", userId: "u1", fields: {}, dicts, applyNow: true, additions: { requirements: [text], data: [] } });
        expect(outcome.kind).toBe("ok");
      }
      for (const { id, key } of items()) {
        expect(seen.get(id) ?? key, id).toBe(key);
        seen.set(id, key);
      }
      expect(new Set(items().map((i) => i.id)).size).toBe(items().length);
      expect(items().filter((i) => i.key!.startsWith("extra:")).map((i) => plain(i.text)).sort()).toEqual([...accepted].sort());
      expect(rows().map(({ reqId, text }) => [reqId, text]).sort()).toEqual(items().map(({ id, text }) => [id, text]).sort());
    }
    expect(accepted.size).toBe(3);
  });

  it.each([1.5, -3, Number.MAX_SAFE_INTEGER, 1e300, "12", null])("numbers on normally after a stored number that cannot be one: %s", async (lastRequirement) => {
    const count = items().length;
    analysis().lastRequirement = lastRequirement;
    await edit({ security: withFiles });
    expect(analysis().lastRequirement).toBe(items().length);
    expect(items().length).toBeGreaterThan(count);
    expect(new Set(items().map((i) => i.id)).size).toBe(items().length);
  });

  it("every list of requirements that is shown or exported is read in id order", () => {
    for (const path of [
      "src/app/api/projects/[id]/traceability/route.ts",
      "src/lib/export-files.ts",
      "src/app/[lang]/studio/[projectId]/page.tsx",
      "src/app/[lang]/studio/[projectId]/controls/page.tsx",
    ]) {
      expect(readFileSync(path, "utf8"), path).toMatch(/requirements: \{\s*orderBy: \{ reqId: "asc" \},/);
    }
  });

  it("backfills missing rows under the stored ids, and by position without a brief", async () => {
    await edit({ security: withoutFirst });
    const wanted = items().map(({ id, text }) => ({ id, text }));
    const have = () => rows().map((r) => ({ id: r.reqId, text: r.text }));
    store.rows = [];
    expect(await backfillProjectRequirements("p1")).toBe(wanted.length);
    expect(have()).toEqual(wanted);
    expect(await backfillProjectRequirements("p1")).toBe(0);
    store.rows = [];
    store.project = { globalSpec: { analysis: { securityRequirements: ["A", "B"], requirementItems: [{ id: "REQ-SEC-007", text: "A" }] } } };
    await backfillProjectRequirements("p1");
    expect(have()).toEqual([{ id: "REQ-SEC-001", text: "A" }, { id: "REQ-SEC-002", text: "B" }]);
  });
});
