/**
 * Stage 02 film as a pure function of time: nine parts fly in and lock into a
 * three-layer structure (browser → server → database). No three.js, no DOM.
 */
export const STRUKTUR_LOOP = 12;
export const LAYER_Y = [1.55, 0, -1.55] as const;
export const COLUMN_X = [-2.55, 2.55] as const;
export const PART_START = 0.9;
export const PART_STEP = 0.26;
export const PART_SPAN = 1.15;

export type PartShape = "box" | "cyl";
type Vec3 = readonly [number, number, number];

export interface StrukturPart {
  id: string;
  shape: PartShape;
  /** box: [w, h, d]; cyl: [r, h, r] */
  size: Vec3;
  slot: Vec3;
  from: Vec3;
  spin: Vec3;
  /** Kapan bagian ini mulai terbang masuk. */
  start: number;
  /** Hanya untuk chip berlabel. */
  label?: { layer: 0 | 1 | 2; index: 0 | 1 };
}

export interface PartState {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  progress: number;
}

export interface StrukturState {
  parts: PartState[];
  boundary: number;
  beams: number;
  stubs: number;
  packets: { x: number; y: number; alpha: number }[];
  shell: number;
  fade: number;
  camera: { x: number; y: number; z: number };
}

const SLAB: Vec3 = [4.6, 0.18, 2.5];
const CHIP: Vec3 = [1.45, 0.3, 0.85];
const DB_CYL: Vec3 = [0.64, 0.34, 0.64];

const TABLE: Omit<StrukturPart, "start">[] = [
  { id: "layer-0", shape: "box", size: SLAB, slot: [0, 1.55, 0], from: [0, 7.5, -4], spin: [0.55, -0.5, 0.35] },
  { id: "chip-0-0", shape: "box", size: CHIP, slot: [-1.35, 1.79, 0.25], from: [-8, 3.6, -3], spin: [0.4, 0.9, -0.5], label: { layer: 0, index: 0 } },
  { id: "chip-0-1", shape: "box", size: CHIP, slot: [1.35, 1.79, 0.25], from: [8, 3.2, -3], spin: [-0.4, -0.9, 0.5], label: { layer: 0, index: 1 } },
  { id: "layer-1", shape: "box", size: SLAB, slot: [0, 0, 0], from: [0, -8, -4], spin: [-0.55, 0.4, -0.3] },
  { id: "chip-1-0", shape: "box", size: CHIP, slot: [-1.35, 0.24, 0.25], from: [-8, -1.4, -3], spin: [0.5, 0.8, 0.4], label: { layer: 1, index: 0 } },
  { id: "chip-1-1", shape: "box", size: CHIP, slot: [1.35, 0.24, 0.25], from: [8, -1.8, -3], spin: [-0.5, -0.8, -0.4], label: { layer: 1, index: 1 } },
  { id: "layer-2", shape: "box", size: SLAB, slot: [0, -1.55, 0], from: [0, -8.5, 3], spin: [0.5, -0.35, 0.25] },
  { id: "chip-2-0", shape: "cyl", size: DB_CYL, slot: [-1.35, -1.29, 0.25], from: [-8, -5, 3], spin: [-0.45, 0.75, 0.5], label: { layer: 2, index: 0 } },
  { id: "chip-2-1", shape: "cyl", size: DB_CYL, slot: [1.35, -1.29, 0.25], from: [8, -5.4, 3], spin: [0.45, -0.75, -0.5], label: { layer: 2, index: 1 } },
];

export const PARTS: readonly StrukturPart[] = TABLE.map((p, i) => ({ ...p, start: PART_START + i * PART_STEP }));

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const smooth = (x: number) => x * x * (3 - 2 * x);
const span = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));

const lerp3 = (a: Vec3, b: Vec3, k: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

export function strukturAt(t: number): StrukturState {
  t = ((t % STRUKTUR_LOOP) + STRUKTUR_LOOP) % STRUKTUR_LOOP;

  const parts = PARTS.map((p) => {
    const progress = easeOut(clamp01((t - p.start) / PART_SPAN));
    const rest = 1 - progress;
    return {
      id: p.id,
      position: lerp3(p.from, p.slot, progress),
      rotation: [p.spin[0] * rest, p.spin[1] * rest, p.spin[2] * rest] as [number, number, number],
      progress,
    };
  });

  const alpha = t > 7.1 ? span(t, 7.1, 7.5) * (1 - span(t, 9.2, 9.6)) : 0;
  const packets = COLUMN_X.flatMap((x) =>
    [0, 1].map((j) => {
      if (t <= 7.1) return { x, y: 1.55, alpha: 0 };
      const u = ((t - 7.1) / 2.1 + j / 2) % 1;
      return { x, y: 1.55 + -3.1 * u, alpha };
    }),
  );

  return {
    parts,
    boundary: span(t, 4.6, 5.9),
    beams: span(t, 6.1, 7.1),
    stubs: span(t, 4.6, 5.6),
    packets,
    shell: span(t, 8.3, 9.3),
    fade: span(t, 0, 0.45) * (1 - span(t, 11.1, 12)),
    camera: { x: Math.sin(t * 0.16) * 0.8, y: 3.2 + Math.sin(t * 0.1 + 0.5) * 0.18, z: 16.8 },
  };
}
