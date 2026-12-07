/**
 * Shared pieces for the 3D exhibits. An exhibit is built in its own frame:
 * origin on the floor at the centre of its plinth, facing +z (the viewer),
 * about 5 wide, 2.4 deep and 4 tall. The scene places and turns it.
 */
import * as THREE from "three";
import type { SceneText } from "../copy";
import { formatTime } from "../facts";
import { PRINT_INK } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import { canvasTexture } from "../room";

export { clamp01, loop, ramp } from "../panels/kit";

export interface Hotspot {
  /** Geometry to raycast; clicking it explains this artifact. */
  object: THREE.Object3D;
  /** Key into ARTIFACTS (content.ts). */
  id: string;
}

export interface Exhibit {
  group: THREE.Group;
  /** Pose the exhibit at `t` seconds into its story. */
  update(t: number): void;
  /** A time whose frame reads well as a still (reduced motion, far stations). */
  rest: number;
  /** Length of one loop, in seconds: the "video" duration shown to the visitor. */
  duration: number;
  /** Clickable pieces inside the exhibit, each with its own explanation. */
  hotspots?: Hotspot[];
}
export type BuildExhibit = (text: SceneText, title: string) => Exhibit;

const PX = 256;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Overshoot then settle: a "snap" into place. */
export const easeBack = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
export const bounce = (t: number) => {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};

export function mat(color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...o });
}

export function glow(color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

export function lit(color: THREE.ColorRepresentation, intensity = 1.4) {
  return mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

export function box(w: number, h: number, d: number, material: THREE.Material | THREE.Material[]) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

export function edges(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, toneMapped: false }),
  );
}

interface LabelOptions {
  size?: number;
  color?: string;
  weight?: number;
  mono?: boolean;
  bg?: string;
  border?: string;
  align?: CanvasTextAlign;
  pad?: number;
}

/** A flat, self-lit text plane `w` × `h` world units. */
export function label(text: string, w: number, h: number, o: LabelOptions = {}) {
  const map = canvasTexture(Math.round(w * PX), Math.round(h * PX), (ctx) => paintLabel(ctx, text, w, h, o));
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }),
  );
  return mesh;
}

function paintLabel(ctx: CanvasRenderingContext2D, text: string, w: number, h: number, o: LabelOptions) {
  const cw = w * PX;
  const ch = h * PX;
  ctx.clearRect(0, 0, cw, ch);
  if (o.bg) fillRR(ctx, 2, 2, cw - 4, ch - 4, Math.min(ch / 2, 28), o.bg);
  if (o.border) {
    ctx.beginPath();
    ctx.roundRect(3, 3, cw - 6, ch - 6, Math.min(ch / 2, 28));
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const size = (o.size ?? 0.5) * ch;
  ctx.font = `${o.weight ?? 600} ${size}px ${o.mono ? MONO : SANS}`;
  ctx.fillStyle = o.color ?? PRINT_INK;
  ctx.textBaseline = "middle";
  ctx.textAlign = o.align ?? "center";
  const pad = (o.pad ?? 0.08) * cw;
  const x = ctx.textAlign === "left" ? pad : ctx.textAlign === "right" ? cw - pad : cw / 2;
  ctx.fillText(text, x, ch / 2 + size * 0.05, cw - pad * 2);
}

/** A label whose text changes (a counter); repaints only when the text does. */
export function liveLabel(w: number, h: number, o: LabelOptions = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * PX);
  canvas.height = Math.round(h * PX);
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }),
  );
  let last = "";
  return {
    mesh,
    set(text: string, color?: string) {
      const key = `${text}|${color}`;
      if (key === last || !ctx) return;
      last = key;
      paintLabel(ctx, text, w, h, { ...o, color: color ?? o.color });
      map.needsUpdate = true;
    },
  };
}

/** A face texture painted once, for UI parts and documents. */
export function face(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void) {
  return canvasTexture(Math.round(w * PX), Math.round(h * PX), (ctx) => draw(ctx, w * PX, h * PX));
}

/** Low steel plinth with stepped foot skirt, corner deck bolts and a lit front lip in the station colour. */
export function plinth(width: number, depth: number, tint: number) {
  const g = new THREE.Group();
  // The scene spins the content on inspect; the plinth stays put.
  g.userData.plinth = true;
  const skirt = box(width + 0.14, 0.05, depth + 0.14, mat(0x0d1926, { metalness: 0.55, roughness: 0.42 }));
  skirt.position.y = 0.025;
  const base = box(width, 0.17, depth, mat(0x122131, { metalness: 0.5, roughness: 0.35 }));
  base.position.y = 0.135;
  const top = box(width - 0.08, 0.025, depth - 0.08, mat(0x1b2f44, { metalness: 0.35, roughness: 0.25 }));
  top.position.y = 0.232;
  g.add(skirt, base, top);
  const boltMat = mat(0x65798c, { metalness: 0.72, roughness: 0.28 });
  const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(sx * (width / 2 - 0.12), 0.248, sz * (depth / 2 - 0.12));
      g.add(bolt);
    }
  }
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.04, 0.035), glow(tint, 0.9));
  lip.position.set(0, 0.195, depth / 2 + 0.002);
  g.add(lip);
  return g;
}

/** Scale every material's own opacity under `object` by `opacity` (0 hides it). */
export function fade(object: THREE.Object3D, opacity: number) {
  object.visible = opacity > 0.01;
  object.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    for (const mm of Array.isArray(m) ? m : [m]) {
      const base = (mm.userData.baseOpacity ??= mm.opacity) as number;
      mm.transparent = true;
      mm.opacity = base * opacity;
    }
  });
}

/**
 * The museum label on the plinth's front edge: exhibit name on the left, loop length on the
 * right (null where the exhibit has no video player). It carries `plinth` so the close-up spin
 * turns the display, not the label.
 */
export function plaque(title: string, seconds: number | null, tint: number, side: 1 | -1 = 1) {
  const g = new THREE.Group();
  g.userData.plinth = true;
  const w = 1.7;
  const h = 0.3;
  const plate = new THREE.Group();
  plate.add(box(w, h, 0.03, mat(0x0b1622, { metalness: 0.5, roughness: 0.3 })));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), glow(tint, 1));
  dot.position.set(-w / 2 + 0.11, 0.04, 0.018);
  const name = label(title, w - 0.72, h - 0.08, { size: 0.62, weight: 700, align: "left" });
  name.position.set(-w / 2 + 0.2 + (w - 0.72) / 2, 0.03, 0.017);
  plate.add(dot, name);
  if (seconds !== null) {
    const meta = label(formatTime(seconds), 0.46, h - 0.1, { size: 0.62, mono: true, color: "#9aa9b8", align: "right" });
    meta.position.set(w / 2 - 0.28, 0.03, 0.017);
    plate.add(meta);
  }
  plate.rotation.x = -0.55;
  // A label stand at the plinth's far corner: two legs on the deck, plate tipped to the visitor,
  // in the free band between the caption card and the centre controls.
  const legMat = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });
  for (const x of [-0.62, 0.62]) {
    const leg = box(0.035, 0.52, 0.035, legMat);
    leg.position.set(x, -0.384, 0.08);
    g.add(leg);
  }
  g.add(plate);
  g.position.set(side * 1.6, 0.88, 0.7);
  return g;
}

/**
 * A printed sheet in a steel museum frame beside the display: the stage's physical output
 * (requirement register, style guide, STRIDE matrix, sealed manifest, audit report). Painted face toward +z.
 */
export function displayBoard(
  w: number,
  h: number,
  tint: number,
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  side: 1 | -1 = 1,
) {
  const g = new THREE.Group();
  g.userData.plinth = true;
  g.userData.displayBoard = true;
  const steel = mat(0x1c2e42, { metalness: 0.62, roughness: 0.32 });
  const dark = mat(0x0e1a28, { metalness: 0.55, roughness: 0.38 });
  const paper = mat(0xece6da, { roughness: 0.85 });

  const frame = box(w + 0.09, h + 0.09, 0.045, dark);
  frame.position.set(0, 0.86 + h / 2, -0.012);
  const board = box(w, h, 0.036, [
    paper,
    paper,
    paper,
    paper,
    new THREE.MeshStandardMaterial({ map: face(w, h, draw), roughness: 0.6 }),
    paper,
  ]);
  board.position.y = 0.86 + h / 2;
  const clampBar = box(w + 0.11, 0.055, 0.065, steel);
  clampBar.position.set(0, 0.86 + h + 0.04, 0);
  const trim = box(w + 0.07, 0.026, 0.055, glow(tint, 0.85));
  trim.position.set(0, 0.835, 0.012);
  g.add(frame, board, clampBar, trim);

  // Twin steel legs with a cross-brace and floor pads so the sheet stands like a real spec easel.
  const spanX = Math.max(0.22, w * 0.32);
  for (const lx of [-spanX, spanX]) {
    const post = box(0.045, 0.84, 0.045, steel);
    post.position.set(lx, 0.42, -0.045);
    const foot = box(0.14, 0.028, 0.24, dark);
    foot.position.set(lx, 0.014, -0.045);
    g.add(post, foot);
  }
  const brace = box(spanX * 2 + 0.05, 0.036, 0.036, steel);
  brace.position.set(0, 0.28, -0.045);
  g.add(brace);

  g.rotation.x = -0.06;
  // At the plinth's outer corner, clear of the display deck and HUD controls.
  g.position.set(side * 3.2, 0, 0.25);
  return g;
}
