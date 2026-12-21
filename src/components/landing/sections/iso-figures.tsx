/**
 * Small isometric objects for the landing sections, drawn in FUSE tokens. World units: x/y on the floor, z up; solids are
 * painted back to front in the order they are listed.
 */
const C = Math.cos(Math.PI / 6);

export function isoPoint(x: number, y: number, z: number): [number, number] {
  return [(x - y) * C, (x + y) * 0.5 - z];
}

type Tone = "plain" | "lit";
interface Slab { x: number; y: number; z: number; w: number; d: number; h: number; tone?: Tone; label?: string }
interface Guide { x: number; y: number; z0: number; z1: number }

const pts = (...p: [number, number, number][]) => p.map((q) => isoPoint(...q).map((v) => v.toFixed(1)).join(",")).join(" ");

function faces({ x, y, z, w, d, h }: Slab) {
  return {
    top: pts([x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]),
    right: pts([x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]),
    left: pts([x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]),
  };
}

const TONES: Record<Tone, { top: string; left: string; right: string; edge: string }> = {
  plain: { top: "fill-fuse-harbor", left: "fill-fuse-deep", right: "fill-fuse-ink", edge: "stroke-fuse-steel" },
  lit: { top: "fill-primary", left: "fill-primary/75", right: "fill-primary/50", edge: "stroke-primary" },
};

function SlabShape(s: Slab) {
  const f = faces(s);
  const t = TONES[s.tone ?? "plain"];
  const [cx, cy] = isoPoint(s.x + s.w / 2, s.y + s.d / 2, s.z + s.h);
  return (
    <g strokeWidth={0.75} strokeLinejoin="round" className={t.edge}>
      {/* Lit faces are translucent cobalt, so an ink underlay keeps the solid opaque. */}
      {s.tone === "lit" && (
        <g className="fill-fuse-ink">
          <polygon points={f.left} />
          <polygon points={f.right} />
        </g>
      )}
      <polygon points={f.left} className={t.left} />
      <polygon points={f.right} className={t.right} />
      <polygon points={f.top} className={t.top} />
      {s.label && (
        <text
          transform={`matrix(${C} 0.5 ${-C} 0.5 ${cx.toFixed(1)} ${cy.toFixed(1)})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.min(s.w, s.d) * 0.28}
          fontWeight={700}
          stroke="none"
          className={s.tone === "lit" ? "fill-fuse-ink" : "fill-fuse-snow"}
        >
          {s.label}
        </text>
      )}
    </g>
  );
}

function GuideLine({ x, y, z0, z1 }: Guide) {
  const [ax, ay] = isoPoint(x, y, z0);
  const [bx, by] = isoPoint(x, y, z1);
  return (
    <g className="fill-fuse-steel stroke-fuse-steel/70">
      <line x1={ax} y1={ay} x2={bx} y2={by} strokeWidth={0.75} />
      <circle cx={ax} cy={ay} r={1.4} stroke="none" />
    </g>
  );
}

type Part = Slab | Guide;
const isGuide = (p: Part): p is Guide => "z0" in p;

function IsoFigure({ name, parts, className = "" }: { name: string; parts: Part[]; className?: string }) {
  const all = parts.filter((p): p is Slab => !isGuide(p)).flatMap(({ x, y, z, w, d, h }) =>
    [x, x + w].flatMap((px) => [y, y + d].flatMap((py) => [isoPoint(px, py, z), isoPoint(px, py, z + h)])),
  );
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const pad = 4;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  const vb = [minX, minY, Math.max(...xs) - minX + pad, Math.max(...ys) - minY + pad].map((v) => v.toFixed(1)).join(" ");
  return (
    <svg viewBox={vb} aria-hidden="true" focusable="false" data-iso={name} className={`block h-auto ${className}`}>
      {parts.map((p, i) => (isGuide(p) ? <GuideLine key={i} {...p} /> : <SlabShape key={i} {...p} />))}
    </svg>
  );
}

/** Six deliverable tiles on a plinth, guide rods up to the one CSV that maps them. */
export function DeliverableStack({ className }: { className?: string }) {
  const tiles = [0, 1, 2]
    .flatMap((c) => [0, 1].map((r) => ({ x: 8 + c * 64, y: 8 + r * 64, z: 10, w: 56, d: 56, h: 10 })))
    .sort((a, b) => a.x + a.y - (b.x + b.y));
  const rods = [[40, 30], [160, 30], [40, 110], [160, 110]].map(([x, y]) => ({ x: x!, y: y!, z0: 20, z1: 84 }));
  return (
    <IsoFigure
      name="stack"
      className={className}
      parts={[
        { x: 0, y: 0, z: 0, w: 200, d: 136, h: 10 },
        ...tiles,
        ...rods,
        { x: 40, y: 30, z: 84, w: 120, d: 80, h: 8, tone: "lit", label: "CSV" },
      ]}
    />
  );
}

/** The gate itself: two posts on a plinth under a cobalt lintel. */
export function Gate({ className }: { className?: string }) {
  return (
    <IsoFigure
      name="gate"
      className={className}
      parts={[
        { x: 0, y: 0, z: 0, w: 140, d: 56, h: 8 },
        { x: 16, y: 20, z: 8, w: 16, d: 16, h: 88 },
        { x: 108, y: 20, z: 8, w: 16, d: 16, h: 88 },
        { x: 6, y: 16, z: 96, w: 128, d: 24, h: 12, tone: "lit" },
      ]}
    />
  );
}
