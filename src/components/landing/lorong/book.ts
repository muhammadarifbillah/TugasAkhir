/**
 * The Manual Book: four leaves (cover + three paper leaves) over a page block.
 * Built in its own frame: spine on local y, pages open toward +x, pages face +z.
 *
 * Each leaf is one bendable strip; front and back are the same geometry drawn
 * with FrontSide / BackSide materials. A turning leaf curls (its free edge
 * trails when it turns on its own, leads when a cursor pulls it).
 */
import * as THREE from "three";
import type { BookDef } from "./facts";
import {
  PAGE_H,
  PAGE_W,
  paintBack,
  paintChapter,
  paintColophon,
  paintContents,
  paintCover,
  paintEndpaper,
} from "./panels/book-pages";
import { canvasTexture } from "./room";

const PW = 0.95;
const PH = (PW * PAGE_H) / PAGE_W;
const GAP = 0.007;
const SEG = 24;

type Paint = (ctx: CanvasRenderingContext2D) => void;

export const BOOK_SPREADS = 4;

export interface Book {
  group: THREE.Group;
  /** Advance the leaves; `k` is this frame's easing factor (0..1). */
  update(k: number): void;
  open(): void;
  close(): void;
  /** Turn one leaf; returns the new spread (0 = closed, BOOK_SPREADS = last). */
  flip(dir: -1 | 1): number;
  spread(): number;
  hit(raycaster: THREE.Raycaster): "left" | "right" | null;
  /** Start pulling a leaf from one side; false when there is nothing to turn that way. */
  grab(side: "left" | "right"): boolean;
  /** How far the pulled leaf has travelled, 0..1. */
  pull(fraction: number): void;
  /** Let go: past halfway the leaf completes its turn, otherwise it falls back. */
  release(): number;
  dragging(): boolean;
}

/** Endpaper and back board are the same for every book, so six books share two textures. */
let shared: { endpaper: THREE.Texture; back: THREE.Texture } | null = null;
function sharedPages() {
  shared ??= { endpaper: texture(paintEndpaper), back: texture(paintBack) };
  return shared;
}

function texture(paint: Paint, mirror = false) {
  const t = canvasTexture(PAGE_W, PAGE_H, paint);
  if (mirror) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1;
    t.offset.x = 1;
  }
  return t;
}

export function createBook(def: BookDef): Book {
  const group = new THREE.Group();

  const faces: [Paint, Paint][] = [
    [(c) => paintCover(c, def), (c) => paintContents(c, def)],
    [(c) => paintChapter(c, def, 0), (c) => paintChapter(c, def, 1)],
    [(c) => paintChapter(c, def, 2), (c) => paintChapter(c, def, 3)],
    [(c) => paintChapter(c, def, 4), (c) => paintColophon(c, def)],
  ];

  const leaves = faces.map(([f, b], i) => {
    const geometry = new THREE.PlaneGeometry(PW, PH, SEG, 1).translate(PW / 2, 0, 0);
    const base = Float32Array.from(geometry.attributes.position.array);
    const pivot = new THREE.Group();
    const roughness = i === 0 ? 0.45 : 0.85;
    pivot.add(
      new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture(f), roughness, side: THREE.FrontSide })),
      new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture(b, true), roughness: 0.85, side: THREE.BackSide })),
    );
    group.add(pivot);
    return { pivot, geometry, base, angle: 0, shaped: Number.NaN };
  });

  /** Lay the strip along a curve: base angle `a` at the spine, curling toward the free edge. */
  const shape = (leaf: (typeof leaves)[number], a: number, lead: boolean) => {
    const lift = Math.sin(-a);
    const bend = 0.55 * lift * (lead ? 1 : -1);
    const key = a * 1000 + bend;
    if (Math.abs(key - leaf.shaped) < 1e-3) return;
    leaf.shaped = key;
    const pos = leaf.geometry.attributes.position as THREE.BufferAttribute;
    const xs = new Float32Array(SEG + 1);
    const zs = new Float32Array(SEG + 1);
    const ds = PW / SEG;
    for (let i = 1; i <= SEG; i += 1) {
      const s = (i - 0.5) / SEG;
      const theta = Math.max(-Math.PI, Math.min(0, a * (1 + bend * s * s)));
      xs[i] = xs[i - 1] + Math.cos(theta) * ds;
      zs[i] = zs[i - 1] - Math.sin(theta) * ds;
    }
    for (let v = 0; v < pos.count; v += 1) {
      const col = v % (SEG + 1);
      pos.setXYZ(v, xs[col], leaf.base[v * 3 + 1], zs[col]);
    }
    pos.needsUpdate = true;
    leaf.geometry.computeVertexNormals();
    leaf.geometry.computeBoundingSphere();
  };

  // Page block and back board on the right.
  const paper = new THREE.MeshStandardMaterial({ color: 0xe9e2d3, roughness: 0.9 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 0.05), [
    paper,
    paper,
    paper,
    paper,
    new THREE.MeshStandardMaterial({ map: sharedPages().endpaper, roughness: 0.9 }),
    paper,
  ]);
  block.position.set(PW / 2, 0, -0.025);
  group.add(block);
  const board = new THREE.MeshStandardMaterial({ map: sharedPages().back, roughness: 0.5 });
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.03, PH + 0.04, 0.02), board);
  backBoard.position.set(PW / 2, 0, -0.06);
  group.add(backBoard);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, PH + 0.04, 0.09), board);
  spine.position.set(0, 0, -0.03);
  group.add(spine);

  let spread = 0;
  let held: { leaf: number; dir: -1 | 1; f: number } | null = null;

  return {
    group,
    update(k) {
      leaves.forEach((leaf, i) => {
        const pulled = held?.leaf === i;
        if (pulled && held) {
          // Forward pulls go 0 → −π; backward pulls go −π → 0.
          leaf.angle = held.dir === 1 ? -Math.PI * held.f : -Math.PI * (1 - held.f);
        } else {
          const target = i < spread ? -Math.PI : 0;
          leaf.angle += (target - leaf.angle) * k;
        }
        shape(leaf, leaf.angle, pulled);
        const flipped = leaf.angle < -Math.PI / 2;
        const stack = flipped ? i : leaves.length - i;
        leaf.pivot.position.z = stack * GAP + Math.sin(-leaf.angle) * 0.03 + (pulled ? 0.02 : 0);
      });
    },
    open() {
      if (spread === 0) spread = 1;
    },
    close() {
      spread = 0;
    },
    flip(dir) {
      spread = Math.min(BOOK_SPREADS, Math.max(0, spread + dir));
      return spread;
    },
    spread: () => spread,
    hit(raycaster) {
      const [first] = raycaster.intersectObject(group, true);
      if (!first) return null;
      return group.worldToLocal(first.point.clone()).x < 0 ? "left" : "right";
    },
    grab(side) {
      if (side === "right" && spread < BOOK_SPREADS) held = { leaf: spread, dir: 1, f: 0 };
      else if (side === "left" && spread > 0) held = { leaf: spread - 1, dir: -1, f: 0 };
      else held = null;
      return held !== null;
    },
    pull(fraction) {
      if (held) held.f = Math.min(1, Math.max(0, fraction));
    },
    release() {
      if (held) {
        if (held.f > 0.35) spread = Math.min(BOOK_SPREADS, Math.max(0, spread + held.dir));
        // Hand the leaf back to the easing loop from wherever the cursor left it.
        held = null;
      }
      return spread;
    },
    dragging: () => held !== null,
  };
}
