import { describe, expect, test } from "vitest";
// @ts-expect-error It has no types.
import { BpmnModdle } from "bpmn-moddle";
import { buildBpmnXml, processSchema, type ProcessPlan } from "./bpmn";

interface Box { id: string; x: number; y: number; w: number; h: number }
type Point = [number, number];

/** What is drawn: the boxes of the steps, the lanes, the data, and the lines. */
function drawn(xml: string) {
  const boxes = [...xml.matchAll(/<bpmndi:BPMNShape id="([^"]+)_di"[^>]*><dc:Bounds x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)].map(([, id, x, y, w, h]): Box => ({ id, x: +x, y: +y, w: +w, h: +h }));
  const lines = [...xml.matchAll(/<bpmndi:BPMNEdge id="([^"]+)_di"[^>]*>(.*?)<\/bpmndi:BPMNEdge>/g)].map(([, id, body]) => ({ id, points: [...body.matchAll(/<di:waypoint x="(-?\d+)" y="(-?\d+)"/g)].map(([, x, y]): Point => [+x, +y]) }));
  const is = (box: Box, kind: RegExp) => kind.test(box.id);
  return {
    pools: boxes.filter((b) => is(b, /_Pool$/)),
    lanes: boxes.filter((b) => is(b, /_Lane_\d+$/)),
    nodes: boxes.filter((b) => !is(b, /_Pool$|_Lane_\d+$|_Data_\d+$/)),
    data: boxes.filter((b) => is(b, /_Data_\d+$/)),
    flows: lines.filter(({ id }) => /_Flow_\d+$/.test(id)),
  };
}
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const crosses = ([[ax, ay], [bx, by]]: [Point, Point], box: Box) =>
  overlap({ id: "", x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx) || 0.1, h: Math.abs(ay - by) || 0.1 }, { ...box, x: box.x + 1, y: box.y + 1, w: box.w - 2, h: box.h - 2 });

/** Why this is not a tidy diagram; empty when it is. */
function untidy(xml: string): string[] {
  const { pools, lanes, nodes, data, flows } = drawn(xml);
  const found: string[] = [];
  const things = [...nodes, ...data];
  things.forEach((a, i) => things.slice(i + 1).forEach((b) => overlap(a, b) && found.push(`${a.id} lies on ${b.id}`)));
  for (const thing of things) if (!(lanes.length > 0 ? lanes : pools).some((l) => thing.x >= l.x && thing.y >= l.y && thing.x + thing.w <= l.x + l.w && thing.y + thing.h <= l.y + l.h)) found.push(`${thing.id} is outside its lane`);
  for (const { id, points } of flows)
    points.slice(1).forEach((to, i) => {
      const from = points[i];
      if (from[0] !== to[0] && from[1] !== to[1]) found.push(`${id} is slanted`);
      for (const box of things) if (crosses([from, to], box)) found.push(`${id} runs through ${box.id}`);
    });
  // Two lines may only run together where they leave the same step or arrive at the same one.
  const ends = new Map([...xml.matchAll(/<bpmn:sequenceFlow id="([^"]+)"[^>]*sourceRef="([^"]+)" targetRef="([^"]+)"/g)].map(([, id, from, to]) => [id, [from, to]]));
  const parts = flows.flatMap(({ id, points }) => points.slice(1).map((to, i) => ({ id, a: points[i], b: to })));
  parts.forEach((p, i) =>
    parts.slice(i + 1).forEach((q) => {
      if (p.id === q.id || ends.get(p.id)!.some((end, k) => end === ends.get(q.id)![k])) return;
      for (const [along, across] of [[0, 1], [1, 0]]) {
        if (p.a[across] !== p.b[across] || q.a[across] !== q.b[across] || p.a[across] !== q.a[across]) continue;
        const shared = Math.min(Math.max(p.a[along], p.b[along]), Math.max(q.a[along], q.b[along])) - Math.max(Math.min(p.a[along], p.b[along]), Math.min(q.a[along], q.b[along]));
        if (shared > 1) found.push(`${p.id} runs along ${q.id}`);
      }
    }),
  );
  return found;
}

const RETURN: ProcessPlan = processSchema.parse({
  name: "Pengembalian", start: "Ingin mengembalikan", end: "Selesai",
  steps: [
    { id: "a", name: "Mengisi form", actor: "Pelanggan", type: "user", data: [{ name: "form", kind: "document", access: "read" }, { name: "returns", access: "write" }] },
    { id: "b", name: "Memeriksa produk", actor: "Penjual", type: "manual" },
    { id: "c", name: "Sesuai kondisi awal?", actor: "Penjual", type: "decision", next: [{ to: "e", label: "Ya" }, { to: "d", label: "Tidak" }] },
    { id: "d", name: "Membayar denda", actor: "Pelanggan", type: "user" },
    { id: "e", name: "Mencatat pengembalian", actor: "penjual ", type: "system" },
  ],
});

describe("buildBpmnXml", () => {
  test("draws a pool with a lane per actor, kinds of tasks, a decision with labels, and the data", async () => {
    const xml = buildBpmnXml([RETURN]);
    expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    expect([...xml.matchAll(/<bpmn:lane id="[^"]+" name="([^"]+)"/g)].map((m) => m[1])).toEqual(["Pelanggan", "Penjual"]);
    for (const [tag, n] of [["userTask", 2], ["manualTask", 1], ["serviceTask", 1], ["exclusiveGateway", 1], ["dataStoreReference", 1], ["dataObjectReference", 1], ["startEvent", 1], ["endEvent", 1]] as const) expect(xml.split(`<bpmn:${tag} `).length - 1, tag).toBe(n);
    expect(xml).toMatch(/<bpmn:sequenceFlow [^>]*name="Ya"/);
    expect(untidy(xml)).toEqual([]);
    // "Yes" goes straight on in the row; the detour is beside it.
    const yes = xml.match(/<bpmn:sequenceFlow id="([^"]+)" name="Ya"/)![1];
    expect(drawn(xml).flows.find(({ id }) => id === yes)!.points).toHaveLength(2);
    const { warnings } = await new BpmnModdle().fromXML(xml);
    expect(warnings).toEqual([]);
  });

  test("draws the plain lists of older projects, with lanes and without", () => {
    const xml = buildBpmnXml([{ name: "Checkout", steps: [{ name: "Pilih", actor: "Pembeli" }, { name: "Bayar", actor: "Pembeli" }, { name: "Kirim", actor: "Admin" }] }]);
    expect(xml.split("<bpmn:task ").length - 1).toBe(3);
    expect(drawn(xml).lanes).toHaveLength(2);
    expect(untidy(xml)).toEqual([]);
    expect(buildBpmnXml([{ name: "A", steps: [{ name: "B" }] }])).not.toContain("<bpmn:lane");
  });

  test("goes one after the other where the links are wrong", () => {
    const xml = buildBpmnXml([processSchema.parse({ name: "A", steps: [{ id: 1, name: "X", next: [{ to: 3 }] }, { id: 2, name: "Y" }, { id: 3, name: "Z", next: [{ to: "nowhere" }] }] })]);
    expect(drawn(xml).flows).toHaveLength(4);
    expect(untidy(xml)).toEqual([]);
  });

  test("keeps a step whose extras cannot be read", () => {
    expect(processSchema.parse({ name: "A", steps: [{ name: "X", type: "robot", next: "later", data: [{ access: "read" }] }] }).steps[0]).toEqual({ name: "X" });
  });

  test("is tidy for any process", async () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let run = 0; run < 400; run++) {
      const n = 2 + random(14);
      const process = processSchema.parse({
        name: `P${run}`, start: "Mulai", end: "Selesai",
        steps: Array.from({ length: n }, (_, i) => {
          const splits = random(3) === 0;
          return {
            id: `s${i}`, name: `Langkah ${i}`, actor: ["Tamu", "Admin", "Sistem", "Kurir"][random(1 + (run % 4))], type: splits ? "decision" : ["user", "manual", "system"][random(3)],
            ...(splits ? { next: [{ to: `s${i + 1}` === `s${n}` ? "end" : `s${i + 1}`, label: "Ya" }, ...Array.from({ length: 1 + random(2) }, () => ({ to: random(5) === 0 ? "end" : `s${random(n)}`, label: "Tidak" }))] } : {}),
            data: random(3) === 0 ? [{ name: "tabel", access: "read" }, { name: "berkas", kind: "document" }].slice(0, 1 + random(2)) : undefined,
          };
        }),
      });
      const xml = buildBpmnXml([process]);
      expect(untidy(xml), JSON.stringify(process)).toEqual([]);
      if (run % 40 === 0) expect((await new BpmnModdle().fromXML(xml)).warnings).toEqual([]);
    }
  });

  test("escapes XML, stays the same for the same input, stacks several processes, and is empty for none", () => {
    const one = [{ name: "A & B", steps: [{ name: "<x>", actor: 'Q "R"' }] }];
    expect(buildBpmnXml(one)).toContain("A &amp; B");
    expect(buildBpmnXml(one)).toContain("&lt;x&gt;");
    expect(buildBpmnXml(one)).toBe(buildBpmnXml(one));
    const [first, second] = drawn(buildBpmnXml([RETURN, RETURN])).pools;
    expect(overlap(first, second)).toBe(false);
    expect(buildBpmnXml([])).not.toContain("<bpmn:process");
  });
});
