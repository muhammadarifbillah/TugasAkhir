/**
 * A hand-over grimoire: leather boards, a thick stack of parchment leaves and a
 * brass-fitted spine. Built in its own frame: spine on local y, pages open toward
 * +x, pages face +z.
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
  paintEdges,
  paintEndpaper,
} from "./panels/book-pages";
import { canvasTexture } from "./room";

const PW = 0.95;
const PH = (PW * PAGE_H) / PAGE_W;
/** Thickness of the paper block: a tome, not a brochure. */
const DEPTH = 0.12;
const GAP = 0.002;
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

/** Boards, endpaper and cut edges are the same for every book, so six books share the textures. */
let shared: { endpaper: THREE.Texture; back: THREE.Texture; edges: THREE.Texture } | null = null;
function sharedPages() {
  shared ??= {
    endpaper: texture(paintEndpaper),
    back: texture(paintBack),
    edges: canvasTexture(256, 256, paintEdges),
  };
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
    const roughness = i === 0 ? 0.8 : 0.9;
    pivot.add(
      new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture(f), roughness, side: THREE.FrontSide })),
      new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture(b, true), roughness: 0.9, side: THREE.BackSide })),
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

  // The page stack on the right: cut edges on three sides, endpaper facing the cover.
  const paper = new THREE.MeshStandardMaterial({ color: 0xe4d7b9, roughness: 0.92 });
  const edge = new THREE.MeshStandardMaterial({ map: sharedPages().edges, roughness: 0.85 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, DEPTH - 0.008), [
    edge,
    paper,
    edge,
    edge,
    new THREE.MeshStandardMaterial({ map: sharedPages().endpaper, roughness: 0.9 }),
    paper,
  ]);
  block.position.set(PW / 2, 0, 0.004 - (DEPTH - 0.008) / 2);
  group.add(block);

  // Boards, spine and its raised brass bands.
  const board = new THREE.MeshStandardMaterial({ map: sharedPages().back, roughness: 0.62, metalness: 0.06 });
  const brass = new THREE.MeshStandardMaterial({ color: 0x9a7434, metalness: 0.72, roughness: 0.34 });
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.05, PH + 0.06, 0.03), board);
  backBoard.position.set(PW / 2, 0, 0.004 - DEPTH - 0.015);
  group.add(backBoard);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.07, PH + 0.06, DEPTH + 0.04), board);
  spine.position.set(0, 0, 0.004 - DEPTH / 2);
  group.add(spine);
  for (const y of [-PH * 0.33, 0, PH * 0.33]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, DEPTH + 0.055), brass);
    band.position.set(0, y, 0.004 - DEPTH / 2);
    group.add(band);
  }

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
        leaf.pivot.position.z = 0.006 + stack * GAP + Math.sin(-leaf.angle) * 0.03 + (pulled ? 0.02 : 0);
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
