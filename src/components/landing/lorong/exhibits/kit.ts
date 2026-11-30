/**
 * Shared pieces for the 3D exhibits. An exhibit is built in its own frame:
 * origin on the floor at the centre of its plinth, facing +z (the viewer),
 * about 5 wide, 2.4 deep and 4 tall. The scene places and turns it.
 */
import * as THREE from "three";
import type { SceneText } from "../copy";
import { formatTime } from "../facts";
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
  ctx.fillStyle = o.color ?? "#f3f5f8";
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

/** Low steel plinth with a lit front lip in the station colour. */
export function plinth(width: number, depth: number, tint: number) {
  const g = new THREE.Group();
  // The scene spins the content on inspect; the plinth stays put.
  g.userData.plinth = true;
  const base = box(width, 0.22, depth, mat(0x122131, { metalness: 0.5, roughness: 0.35 }));
  base.position.y = 0.11;
  g.add(base);
  const top = box(width - 0.1, 0.02, depth - 0.1, mat(0x1b2f44, { metalness: 0.3, roughness: 0.25 }));
  top.position.y = 0.23;
  g.add(top);
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.035), glow(tint, 0.9));
  lip.position.set(0, 0.2, depth / 2 + 0.002);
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
 * A printed sheet on a floor board beside the display: the stage's physical output
 * (requirement register, style guide, sealed manifest, audit report). Painted face toward +z.
 */
export function displayBoard(w: number, h: number, tint: number, draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void) {
  const g = new THREE.Group();
  const paper = mat(0xece6da, { roughness: 0.85 });
  const board = box(w, h, 0.04, [paper, paper, paper, paper, new THREE.MeshStandardMaterial({ map: face(w, h, draw), roughness: 0.6 }), paper]);
  board.position.y = 0.86 + h / 2;
  g.add(board);
  const trim = box(w + 0.05, 0.03, 0.05, glow(tint, 0.8));
  trim.position.set(0, 0.86, 0.01);
  g.add(trim);
  // One post and a floor plate, so it stands like a sign at the plinth's corner rather than an easel.
  const leg = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });
  const post = box(0.06, 0.86, 0.06, leg);
  post.position.set(0, 0.43, -0.06);
  const foot = box(0.26, 0.03, 0.26, leg);
  foot.position.set(0, 0.015, -0.06);
  g.add(post, foot);
  g.rotation.x = -0.06;
  // At the plinth's outer corner, below the chapter list drawn top right and above the controls.
  g.position.set(3.2, 0, 0.25);
  return g;
}

/** A standing book: cover toward +z, bound spine on the left, so it reads as a book. */
export function bookStand(w: number, h: number, d: number, cover: THREE.Texture, spine = 0x14304c) {
  const paper = mat(0xe9e2d3, { roughness: 0.92 });
  const front = new THREE.MeshStandardMaterial({ map: cover, roughness: 0.5, metalness: 0.05 });
  const bind = mat(spine, { roughness: 0.5, metalness: 0.15 });
  const g = new THREE.Group();
  g.add(box(w, h, d, [paper, bind, paper, paper, front, bind]));
  const band = box(0.035, 0.1, d + 0.006, glow(0xb3cfe5, 0.5));
  band.position.set(-w / 2, h * 0.18, 0);
  g.add(band);
  return g;
}

/** A floating file: a thin sheet carrying the extension chip and the real filename. */
export function fileSheet(ext: string, color: string, file: string, w = 0.5, h = 0.64) {
  const map = face(w, h, (ctx, cw, ch) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "rgba(16,24,32,0.12)";
    ctx.beginPath();
    ctx.moveTo(cw * 0.74, 0);
    ctx.lineTo(cw, cw * 0.26);
    ctx.lineTo(cw, 0);
    ctx.fill();
    fillRR(ctx, cw * 0.09, ch * 0.09, cw * 0.52, ch * 0.19, 10, color);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${ch * 0.1}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(ext, cw * 0.14, ch * 0.25);
    ctx.fillStyle = "#1b2533";
    ctx.font = `700 ${ch * 0.082}px ${MONO}`;
    ctx.fillText(file, cw * 0.09, ch * 0.56, cw * 0.84);
    ctx.fillStyle = "rgba(27,37,51,0.14)";
    for (let r = 0; r < 3; r += 1) {
      ctx.fillRect(cw * 0.09, ch * (0.68 + r * 0.075), r === 2 ? cw * 0.45 : cw * 0.8, ch * 0.022);
    }
  });
  const paper = mat(0xece6da, { roughness: 0.8 });
  return box(w, h, 0.02, [paper, paper, paper, paper, new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), paper]);
}
