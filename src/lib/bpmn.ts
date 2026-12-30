import { z } from "zod";

/** Models give ids as numbers too. */
const key = z.union([z.string().min(1).max(40), z.number()]).transform(String);
const choice = <const T extends readonly [string, ...string[]]>(values: T) => z.enum(values).optional().catch(undefined);

const stepSchema = z.object({
  name: z.string().min(1).max(160),
  actor: z.string().max(80).optional(),
  // What a model gets wrong below is left out: the step itself stays.
  id: key.optional().catch(undefined),
  type: choice(["user", "manual", "system", "decision"]),
  /** Where it goes on; without it to the step after it. "end" ends the process. */
  next: z.array(z.object({ to: key, label: z.string().max(60).optional().catch(undefined) })).max(6).optional().catch(undefined),
  data: z
    .array(z.object({ name: z.string().min(1).max(60), access: choice(["read", "write"]), kind: choice(["store", "document"]) }))
    .transform((all) => all.slice(0, 2))
    .optional()
    .catch(undefined),
});

export const processSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  start: z.string().max(80).optional().catch(undefined),
  end: z.string().max(80).optional().catch(undefined),
  steps: z.array(stepSchema).min(1).max(40),
});
export type ProcessPlan = z.infer<typeof processSchema>;
type Step = ProcessPlan["steps"][number];

/** How every prompt asks for a process. */
export const PROCESS_SHAPE = `{ "name": string, "description": string, "start": "what begins it", "end": "how it ends", "steps": [ { "id": "s1", "name": string, "actor": string, "type": "user" | "manual" | "system" | "decision", "next": [ { "to": "s2", "label": string } ], "data": [ { "name": string, "access": "read" | "write", "kind": "store" | "document" } ] } ] }`;
export const PROCESS_RULES = `Rules for a process:
- 5 to 14 concrete steps by 2 to 4 actors; "actor" is the role that performs the step, written the same way every time. Each actor gets a lane of its own.
- "name" starts with a verb and has at most 5 words.
- "type": "user" for work done in the site, "manual" for work done by hand outside it, "system" for what the app does by itself, "decision" for a short question that splits the process.
- A decision has two or more entries in "next", each with a short "label" (yes, no, paid, rejected). Use one wherever the process can really go another way: a payment that fails, a request that is refused, data that is not valid.
- Leave "next" out when a step simply goes on to the one after it. "to" is the id of a step, or "end". A step may lead back to an earlier one.
- "data" names the table a step reads or writes ("store") or the form or file it uses ("document"), at most 2 per step and only where it matters. Use the table names of the database schema.`;

const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const TASK = { w: 120, h: 80 };
const GATE = 50;
const EVENT = 36;
const TRACK = 12;
/** Between the arrow of a line and the line beside it. */
const EDGE = 24;
const DATA = { w: 44, h: 44, space: 104 };
const LABEL = 38;
const HEAD = 30;

interface Node {
  id: string;
  kind: "start" | "end" | "task" | "gate";
  name: string;
  step?: Step;
  lane: number;
  col: number;
  /** Counted over the whole pool. */
  row: number;
}
interface Edge {
  from: Node;
  to: Node;
  label?: string;
}
type Side = "top" | "bottom";
/** A place on a line before the sizes are known: in the gap after a column, beside a row, or at the middle of a cell. */
type X = { col: number } | Turn;
/** Where a line goes up or down in the gap after a column, with the rows it comes along from the left and goes on along to the right. */
interface Turn {
  gap: number;
  track: number;
  left?: number;
  right?: number;
}
type Y = { row: number } | { beside: number; side: Side; track: number };
interface Route {
  exit: "right" | Side;
  points: [X, Y][];
}

/** The steps as a graph, with start, ends and the diamond after a task that splits; without readable links one after the other. */
function graph(process: ProcessPlan, prefix: string) {
  const { steps } = process;
  const lanes: string[] = [];
  let last = "";
  const laneOf = steps.map(({ actor }) => {
    const name = actor?.trim() || last || steps.find((s) => s.actor?.trim())?.actor?.trim() || "";
    last = name;
    const at = lanes.findIndex((lane) => lane.toLowerCase() === name.toLowerCase());
    return at >= 0 ? at : lanes.push(name) - 1;
  });

  const END = steps.length;
  const ids = new Map<string, number>();
  steps.forEach(({ id }, i) => id && !ids.has(id) && ids.set(id, i));
  const linear = steps.map((_, i) => [{ to: i + 1, label: undefined as string | undefined }]);
  let links = steps.map(({ next }, i) => {
    const found = (next ?? []).flatMap(({ to, label }) => {
      const at = ids.get(to) ?? (/^(end|selesai)$/i.test(to) ? END : undefined);
      return at === undefined ? [] : [{ to: at, label: label?.trim() || undefined }];
    });
    return found.length > 0 ? found : linear[i];
  });
  const seen = new Set([0]);
  for (const at of seen) for (const { to } of links[at] ?? []) if (to !== END) seen.add(to);
  // A step nothing leads to means that the links are wrong.
  if (seen.size < steps.length) links = linear;

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const add = (kind: Node["kind"], id: string, name: string, lane: number, step?: Step) => {
    const node: Node = { id: `${prefix}_${id}`, kind, name, step, lane, col: 0, row: 0 };
    nodes.push(node);
    return node;
  };
  const start = add("start", "Start", process.start ?? "", laneOf[0]);
  const splits = (i: number) => links[i].length > 1;
  const own = steps.map((step, i) => add(step.type === "decision" && splits(i) ? "gate" : "task", `Step_${i + 1}`, step.name, laneOf[i], step));
  const outOf = own.map((node, i) => {
    if (node.kind === "gate" || !splits(i)) return node;
    const gate = add("gate", `Split_${i + 1}`, "", laneOf[i]);
    edges.push({ from: node, to: gate });
    return gate;
  });
  edges.unshift({ from: start, to: own[0] });
  const finals = links.flatMap((all, i) => (all.some(({ to }) => to === END) ? [i] : []));
  links.forEach((all, i) =>
    all.forEach(({ to, label }, k) =>
      edges.push({ from: outOf[i], label, to: to === END ? add("end", `End_${i + 1}_${k + 1}`, i === finals.at(-1) ? (process.end ?? "") : "", laneOf[i]) : own[to] }),
    ),
  );
  return { lanes, nodes, edges, start };
}

/** Columns by the longest way from the start; what leads back does not count. Rows so that no two nodes of a lane share a place. */
function place({ lanes, nodes, edges, start }: ReturnType<typeof graph>) {
  const back = new Set<Edge>();
  const state = new Map<Node, "open" | "done">();
  const order: Node[] = [];
  const visit = (node: Node) => {
    state.set(node, "open");
    // From the last one, so that the first branch comes first in the order and stays in the row.
    for (const edge of edges.filter((e) => e.from === node).reverse()) {
      if (state.get(edge.to) === "open") back.add(edge);
      else if (!state.has(edge.to)) visit(edge.to);
    }
    state.set(node, "done");
    order.unshift(node);
  };
  visit(start);
  for (const node of order) for (const { to } of edges.filter((e) => e.from === node && !back.has(e))) to.col = Math.max(to.col, node.col + 1);

  const taken = new Set<string>();
  const at = (lane: number, col: number, row: number) => `${lane} ${col} ${row}`;
  const rows = lanes.map(() => 1);
  for (const node of [...order].sort((a, b) => a.col - b.col)) {
    const before = edges.find((e) => e.to === node && !back.has(e) && e.from.lane === node.lane)?.from;
    let row = before?.row ?? 0;
    if (taken.has(at(node.lane, node.col, row))) for (row = 0; taken.has(at(node.lane, node.col, row)); row++);
    node.row = row;
    taken.add(at(node.lane, node.col, row));
    // A branch that skips steps keeps the row to itself; the longer way around it goes below.
    const skips = node.kind === "gate" && edges.find((e) => e.from === node && !back.has(e) && e.to.lane === node.lane && e.to.col > node.col + 1);
    if (skips) for (let col = node.col + 1; col < skips.to.col; col++) taken.add(at(node.lane, col, row));
    rows[node.lane] = Math.max(rows[node.lane], row + 1);
  }
  const first = rows.map((_, lane) => rows.slice(0, lane).reduce((sum, n) => sum + n, 0));
  for (const node of nodes) node.row += first[node.lane];
  return { rows, first };
}

/** The turns of one gap from left to right, so that no two lines run along the same row there; null when there is no such order. */
function inOrder(turns: readonly Turn[]): Turn[] | null {
  const rest = [...turns];
  const sorted: Turn[] = [];
  while (rest.length > 0) {
    const next = rest.findIndex((turn) => !rest.some((other) => other !== turn && other.left !== undefined && other.left === turn.right));
    if (next < 0) return null;
    sorted.push(...rest.splice(next, 1));
  }
  return sorted;
}

/** A way for every line that goes around the nodes and never along another line. */
function route(nodes: readonly Node[], edges: readonly Edge[]) {
  const used = new Set(nodes.map(({ col, row }) => `${col} ${row}`));
  const gaps: Turn[][] = [];
  const sides = new Map<string, number>();
  const gap = (col: number, rows: Pick<Turn, "left" | "right">): Turn | null => {
    const turn: Turn = { gap: col, track: 0, ...rows };
    if (!inOrder([...(gaps[col] ?? []), turn])) return null;
    (gaps[col] ??= []).push(turn);
    return turn;
  };
  const beside = (row: number, side: Side): Y => {
    const track = (sides.get(`${row} ${side}`) ?? 0) + 1;
    sides.set(`${row} ${side}`, track);
    return { beside: row, side, track };
  };
  /** Takes these cells for a line, if all of them are empty. */
  const cross = (cells: string[]) => {
    if (cells.some((cell) => used.has(cell))) return false;
    cells.forEach((cell) => used.add(cell));
    return true;
  };
  const between = (row: number, a: number, b: number) => Array.from({ length: Math.max(0, b - a - 1) }, (_, i) => `${a + 1 + i} ${row}`);
  const exits = new Map<Node, Route["exit"][]>();

  const routes = edges.map((edge): Route => {
    const { from, to } = edge;
    const taken = exits.get(from) ?? [];
    exits.set(from, taken);
    const toward: Side = to.row < from.row ? "top" : "bottom";
    const away: Side = toward === "top" ? "bottom" : "top";
    const exit = from.kind !== "gate" || !taken.includes("right") ? "right" : !taken.includes(toward) ? toward : !taken.includes(away) ? away : "right";
    taken.push(exit);
    const [sx, sy, ty]: [X, Y, Y] = [{ col: from.col }, { row: from.row }, { row: to.row }];
    const end: [X, Y] = [{ col: to.col }, ty];
    const start: [X, Y] = [sx, sy];

    if (exit === "right" && to.col > from.col) {
      if (from.row === to.row && cross(between(from.row, from.col, to.col))) return { exit, points: [start, end] };
      if (from.row !== to.row && cross(between(to.row, from.col, to.col))) {
        const turn = gap(from.col, { left: from.row, right: to.row });
        if (turn) return { exit, points: [start, [turn, sy], [turn, ty], end] };
      }
      if (from.row !== to.row && to.col > from.col + 1 && cross(between(from.row, from.col, to.col))) {
        const turn = gap(to.col - 1, { left: from.row, right: to.row });
        if (turn) return { exit, points: [start, [turn, sy], [turn, ty], end] };
      }
    }
    if (exit !== "right" && exit === toward && to.row !== from.row && to.col > from.col) {
      const [low, high] = [Math.min(from.row, to.row), Math.max(from.row, to.row)];
      const down = Array.from({ length: high - low - 1 }, (_, i) => `${from.col} ${low + 1 + i}`);
      if (cross([...down, `${from.col} ${to.row}`, ...between(to.row, from.col, to.col)])) return { exit, points: [start, [sx, ty], end] };
    }
    const along = beside(from.row, exit === "right" ? toward : exit);
    // One end in a row each: these always find a place.
    const last = gap(to.col - 1, { right: to.row })!;
    if (exit !== "right") return { exit, points: [start, [sx, along], [last, along], [last, ty], end] };
    const first = gap(from.col, { left: from.row })!;
    return { exit, points: [start, [first, sy], [first, along], [last, along], [last, ty], end] };
  });
  for (const turns of gaps) if (turns) inOrder(turns)!.forEach((turn, i) => (turn.track = i + 1));
  return { routes, gaps, sides, exits };
}

const bounds = (x: number, y: number, w: number, h: number) => `<dc:Bounds x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" />`;
const labelAt = (x: number, y: number, w: number, h: number) => `<bpmndi:BPMNLabel>${bounds(x, y, w, h)}</bpmndi:BPMNLabel>`;
const shape = (id: string, box: string, attributes = "", label = "") => `<bpmndi:BPMNShape id="${id}_di" bpmnElement="${id}"${attributes}>${box}${label}</bpmndi:BPMNShape>`;
const line = (id: string, points: readonly (readonly [number, number])[], label = "") =>
  `<bpmndi:BPMNEdge id="${id}_di" bpmnElement="${id}">${points.map(([x, y]) => `<di:waypoint x="${Math.round(x)}" y="${Math.round(y)}" />`).join("")}${label}</bpmndi:BPMNEdge>`;
const TAGS = { user: "userTask", manual: "manualTask", system: "serviceTask", decision: "userTask" } as const;
const GREEN = ' color:background-color="#C8E6C9" color:border-color="#205022"';
const RED = ' color:background-color="#FFCDD2" color:border-color="#831311"';

/** One process as a pool with a lane per actor, from `top` down. */
function pool(process: ProcessPlan, index: number, top: number) {
  const prefix = `P${index + 1}`;
  const drawn = graph(process, prefix);
  const { lanes, nodes, edges } = drawn;
  const { rows, first } = place(drawn);
  const { routes, gaps, sides, exits } = route(nodes, edges);

  // The question of a diamond stands below it, or above where a line leaves it there.
  const nameAbove = (node: Node) => node.kind === "gate" && (exits.get(node) ?? []).includes("bottom");
  const inRow = (row: number) => nodes.filter((node) => node.row === row);
  /** For the data a task uses, or the question over a diamond. */
  const spaceAbove = (row: number) => Math.max(0, ...inRow(row).map((node) => (node.kind === "task" && node.step?.data?.length ? DATA.space : nameAbove(node) ? LABEL : 0)));
  const room = (row: number, side: Side) => 14 + (sides.get(`${row} ${side}`) ?? 0) * TRACK;
  const rowTop: number[] = [];
  const laneBox: { y: number; h: number }[] = [];
  let y = top;
  rows.forEach((count, lane) => {
    const from = y;
    for (let row = first[lane]; row < first[lane] + count; row++) {
      const below = inRow(row).some((node) => node.kind !== "task" && node.name && !nameAbove(node)) ? LABEL : 0;
      rowTop[row] = y + room(row, "top") + spaceAbove(row);
      y = rowTop[row] + TASK.h + below + room(row, "bottom");
    }
    laneBox.push({ y: from, h: y - from });
  });

  const named = lanes.some(Boolean);
  const x0 = 100;
  const content = x0 + HEAD + (named ? HEAD : 0) + 24;
  const columns = Math.max(...nodes.map(({ col }) => col)) + 1;
  const colLeft: number[] = [];
  let x = content;
  for (let col = 0; col < columns; col++) {
    colLeft[col] = x;
    x += TASK.w + EDGE * 2 + (gaps[col]?.length ?? 0) * TRACK;
  }
  const width = colLeft[columns - 1] + TASK.w + 24 - x0;
  const middle = (node: Node) => ({ x: colLeft[node.col] + TASK.w / 2, y: rowTop[node.row] + TASK.h / 2 });
  const half = (node: Node) => (node.kind === "task" ? [TASK.w / 2, TASK.h / 2] : node.kind === "gate" ? [GATE / 2, GATE / 2] : [EVENT / 2, EVENT / 2]);
  const toX = (at: X) => ("col" in at ? colLeft[at.col] + TASK.w / 2 : colLeft[at.gap] + TASK.w + EDGE / 2 + (at.track - 0.5) * TRACK);
  const toY = (at: Y) => {
    if ("row" in at) return rowTop[at.row] + TASK.h / 2;
    if (at.side === "bottom") {
      const lane = laneBox.findIndex((_, i) => at.beside < first[i] + rows[i]);
      const isLast = at.beside === first[lane] + rows[lane] - 1;
      const bottom = isLast ? laneBox[lane].y + laneBox[lane].h : rowTop[at.beside + 1] - room(at.beside + 1, "top") - spaceAbove(at.beside + 1);
      return bottom - at.track * TRACK;
    }
    return rowTop[at.beside] - spaceAbove(at.beside) - room(at.beside, "top") + at.track * TRACK;
  };

  const parts: string[] = [];
  const shapes: string[] = [];
  const lines: string[] = [];
  const flows = edges.map((edge, i) => ({ ...edge, id: `${prefix}_Flow_${i + 1}`, route: routes[i] }));
  for (const { id, from, to, label, route: way } of flows) {
    const points = way.points.map(([px, py]) => [toX(px), toY(py)] as [number, number]);
    const [w, h] = half(from);
    if (way.exit === "right") points[0][0] += w;
    else points[0][1] += way.exit === "top" ? -h : h;
    points[points.length - 1][0] -= half(to)[0];
    const [sx, sy] = points[0];
    const text = !label ? "" : way.exit === "right" ? labelAt(sx + 4, sy - 18, 62, 14) : labelAt(sx + 6, way.exit === "top" ? sy - 16 : sy + 2, 62, 14);
    parts.push(`<bpmn:sequenceFlow id="${id}"${label ? ` name="${esc(label)}"` : ""} sourceRef="${from.id}" targetRef="${to.id}" />`);
    lines.push(line(id, points, text));
  }

  for (const node of nodes) {
    const { x: cx, y: cy } = middle(node);
    const links = `${flows.filter((f) => f.to === node).map((f) => `<bpmn:incoming>${f.id}</bpmn:incoming>`).join("")}${flows.filter((f) => f.from === node).map((f) => `<bpmn:outgoing>${f.id}</bpmn:outgoing>`).join("")}`;
    const name = node.name ? ` name="${esc(node.name)}"` : "";
    if (node.kind === "start" || node.kind === "end") {
      const tag = `bpmn:${node.kind}Event`;
      parts.push(`<${tag} id="${node.id}"${name}>${links}</${tag}>`);
      shapes.push(shape(node.id, bounds(cx - EVENT / 2, cy - EVENT / 2, EVENT, EVENT), node.kind === "start" ? GREEN : RED, name && labelAt(cx - 55, cy + EVENT / 2 + 5, 110, 27)));
      continue;
    }
    if (node.kind === "gate") {
      parts.push(`<bpmn:exclusiveGateway id="${node.id}"${name}>${links}</bpmn:exclusiveGateway>`);
      const above = nameAbove(node);
      // Beside the line where one leaves at the top as well.
      const left = above && exits.get(node)!.includes("top") ? cx - 118 : cx - 58;
      shapes.push(shape(node.id, bounds(cx - GATE / 2, cy - GATE / 2, GATE, GATE), ' isMarkerVisible="true"', name && labelAt(left, above ? cy - GATE / 2 - 32 : cy + GATE / 2 + 5, 116, 27)));
      continue;
    }
    const data = node.step?.data ?? [];
    const uses = data.map(({ name: title, access, kind }, i) => {
      const id = `${node.id}_Data_${i + 1}`;
      const isDocument = kind === "document";
      const w = isDocument ? 34 : DATA.w;
      const dx = data.length === 1 ? cx : cx + (i === 0 ? -34 : 34);
      const bottom = cy - TASK.h / 2 - 26;
      parts.push(
        isDocument
          ? `<bpmn:dataObject id="${id}_Object" /><bpmn:dataObjectReference id="${id}" name="${esc(title)}" dataObjectRef="${id}_Object" />`
          : `<bpmn:dataStoreReference id="${id}" name="${esc(title)}" />`,
      );
      const names = data.length === 1 ? 110 : 66;
      shapes.push(shape(id, bounds(dx - w / 2, bottom - DATA.h, w, DATA.h), "", labelAt(dx - names / 2, bottom - DATA.h - 28, names, 27)));
      const [store, task] = [[dx, bottom], [dx, cy - TASK.h / 2]] as const;
      const reads = access === "read";
      lines.push(line(`${id}_Link`, reads ? [store, task] : [task, store]));
      return reads
        ? { input: `<bpmn:dataInputAssociation id="${id}_Link"><bpmn:sourceRef>${id}</bpmn:sourceRef><bpmn:targetRef>${node.id}_Input</bpmn:targetRef></bpmn:dataInputAssociation>`, output: "" }
        : { input: "", output: `<bpmn:dataOutputAssociation id="${id}_Link"><bpmn:targetRef>${id}</bpmn:targetRef></bpmn:dataOutputAssociation>` };
    });
    const input = uses.map((use) => use.input).join("");
    const tag = `bpmn:${node.step?.type ? TAGS[node.step.type] : "task"}`;
    parts.push(`<${tag} id="${node.id}"${name}>${links}${input && `<bpmn:property id="${node.id}_Input" name="__targetRef_placeholder" />`}${input}${uses.map((use) => use.output).join("")}</${tag}>`);
    shapes.push(shape(node.id, bounds(cx - TASK.w / 2, cy - TASK.h / 2, TASK.w, TASK.h)));
  }

  const height = y - top;
  const laneShapes = named ? laneBox.map((box, i) => shape(`${prefix}_Lane_${i + 1}`, bounds(x0 + HEAD, box.y, width - HEAD, box.h), ' isHorizontal="true"')) : [];
  const laneSet = named
    ? `<bpmn:laneSet id="${prefix}_Lanes">${lanes.map((lane, i) => `<bpmn:lane id="${prefix}_Lane_${i + 1}" name="${esc(lane)}">${nodes.filter((node) => node.lane === i).map((node) => `<bpmn:flowNodeRef>${node.id}</bpmn:flowNodeRef>`).join("")}</bpmn:lane>`).join("")}</bpmn:laneSet>`
    : "";
  return {
    participant: `<bpmn:participant id="${prefix}_Pool" name="${esc(process.name)}" processRef="Process_${index + 1}" />`,
    xml: `<bpmn:process id="Process_${index + 1}" name="${esc(process.name)}" isExecutable="false">${laneSet}${parts.join("")}</bpmn:process>`,
    diagram: [shape(`${prefix}_Pool`, bounds(x0, top, width, height), ' isHorizontal="true"'), ...laneShapes, ...lines, ...shapes].join(""),
    bottom: top + height,
  };
}

/** Every process as a pool of one diagram: lanes by actor, decisions, tasks by kind and the data they use. */
export function buildBpmnXml(processes: ProcessPlan[]): string {
  let top = 80;
  const pools = processes.map((process, i) => {
    const drawn = pool(process, i, top);
    top = drawn.bottom + 60;
    return drawn;
  });
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:color="http://www.omg.org/spec/BPMN/non-normative/color/1.0" id="Definitions_1" targetNamespace="http://fuse.local/bpmn">`,
    ...(pools.length === 0
      ? []
      : [
          `<bpmn:collaboration id="Collaboration_1">${pools.map((p) => p.participant).join("")}</bpmn:collaboration>`,
          ...pools.map((p) => p.xml),
          `<bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane bpmnElement="Collaboration_1" id="BPMNPlane_1">${pools.map((p) => p.diagram).join("")}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`,
        ]),
    `</bpmn:definitions>`,
  ].join("");
}
