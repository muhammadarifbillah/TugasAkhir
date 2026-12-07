/**
 * The room: polished concrete floor, acoustic wall panels, ceiling troffers,
 * and one overhead cloth banner per stage (no gates: the visitor walks freely).
 * Lit by one hemisphere light and one ceiling light per station; reflections on
 * the floor are faked with additive planes so we never render the scene twice.
 */
import * as THREE from "three";
import { LIGHT } from "./facts";
import { C, PRINT_INK, TEMPER, TEMPER_C } from "./palette";

export const STATION_Z = [0, -20, -40, -60, -80] as const;
export const GATE_OFFSET = 9;
export const HALF_W = 7;
export const ROOM_H = 6.6;
/** Exhibits stand on plinths this far from the centre line, facing the walkway. */
export const EXHIBIT_X = HALF_W - 2.5;
export interface LecternSpot {
  x: number;
  y: number;
  z: number;
  side: -1 | 1;
}
/** Station 5: three lecterns per wall, near -> far; left carries books 0-2, right books 3-5. */
export const LECTERN_GAP = 3.3;
export const LECTERNS: readonly LecternSpot[] = ([-1, 1] as const).flatMap((side) =>
  [1, 0, -1].map((k) => ({ x: side * (EXHIBIT_X + 0.3), y: 1.55, z: STATION_Z[4] + k * LECTERN_GAP, side })),
);

const Z_FRONT = 32;
const Z_BACK = -96;
const LENGTH = Z_FRONT - Z_BACK;
const Z_MID = (Z_FRONT + Z_BACK) / 2;

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function floorTexture() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#112250";
    ctx.fillRect(0, 0, 512, 512);
    // Aggregate speckle: Deep Night Blue honed slate floor.
    for (let i = 0; i < 2600; i += 1) {
      const v = 30 + Math.random() * 44;
      ctx.fillStyle = `rgba(${v},${v + 6},${v + 22},${0.25 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
    }
    ctx.fillStyle = "rgba(10,21,51,0.65)";
    ctx.fillRect(0, 0, 512, 3);
    ctx.fillRect(0, 0, 3, 512);
  });
}

function wallTexture() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#0D1B42";
    ctx.fillRect(0, 0, 512, 512);
    // Acoustic slats.
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? "rgba(10,21,51,0.55)" : "rgba(224,197,142,0.06)";
      ctx.fillRect(x, 0, 3, 512);
    }
    // Panel seam every 2 m and a dark skirting band.
    ctx.fillStyle = "rgba(10,21,51,0.88)";
    ctx.fillRect(0, 0, 6, 512);
    ctx.fillRect(0, 478, 512, 34);
    ctx.fillStyle = "rgba(224,197,142,0.28)";
    ctx.fillRect(0, 476, 512, 2);
  });
}

function glowTexture() {
  return canvasTexture(128, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    const h = ctx.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0, "rgba(0,0,0,1)");
    h.addColorStop(0.5, "rgba(0,0,0,0)");
    h.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 128, 256);
  });
}

function radialTexture() {
  return canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.4, "rgba(255,255,255,0.3)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

const additive = (color: number, map: THREE.Texture, opacity: number) =>
  new THREE.MeshBasicMaterial({
    color,
    map,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

export function buildRoom(scene: THREE.Scene, releaseLabel = "RILIS →") {
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b507d, metalness: 0.58, roughness: 0.36 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x112250, metalness: 0.52, roughness: 0.44 });
  const glow = glowTexture();
  const radial = radialTexture();

  // -- Shell ------------------------------------------------------------------
  const floorMap = floorTexture();
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(HALF_W / 2, LENGTH / 4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, LENGTH),
    new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.32, metalness: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = Z_MID;
  scene.add(floor);

  const wallMap = wallTexture();
  wallMap.wrapS = THREE.RepeatWrapping;
  wallMap.repeat.set(LENGTH / 2, 1);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(LENGTH, ROOM_H),
      new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.85 }),
    );
    wall.rotation.y = -side * (Math.PI / 2);
    wall.position.set(side * HALF_W, ROOM_H / 2, Z_MID);
    scene.add(wall);

    // Handrail: a human-scale cue that runs the whole length.
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, LENGTH), steel);
    rail.position.set(side * (HALF_W - 0.06), 1.0, Z_MID);
    scene.add(rail);
  }

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x0a1533, roughness: 0.9 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, Z_MID);
  scene.add(ceiling);

  const endWall = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, ROOM_H),
    new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.85 }),
  );
  endWall.position.set(0, ROOM_H / 2, Z_BACK);
  scene.add(endWall);
  const exitMap = canvasTexture(320, 440, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 440);
    g.addColorStop(0, "#E0C58E");
    g.addColorStop(0.55, "#F0DCAD");
    g.addColorStop(1, "#F5F0EA");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 320, 440);
    ctx.fillStyle = C.navy;
    ctx.fillRect(0, 0, 320, 82);
    ctx.fillStyle = `#${TEMPER[4].toString(16).padStart(6, "0")}`;
    ctx.fillRect(0, 78, 320, 6);
    ctx.fillStyle = PRINT_INK;
    ctx.font = "700 28px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(releaseLabel, 160, 50, 288);
    // Double-leaf doorway seam so the surface reads as an architectural threshold.
    ctx.strokeStyle = "rgba(10,21,51,0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(160, 84);
    ctx.lineTo(160, 440);
    ctx.stroke();
  });
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.6), new THREE.MeshBasicMaterial({ map: exitMap, toneMapped: false }));
  exit.position.set(0, 2.3, Z_BACK + 0.03);
  scene.add(exit);
  // Architectural frame: twin jamb posts, top header beam and threshold sill.
  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.76, 0.22), steel);
    jamb.position.set(sx * 1.69, 2.38, Z_BACK + 0.11);
    scene.add(jamb);
  }
  const capBeam = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.22, 0.28), darkSteel);
  capBeam.position.set(0, 4.82, Z_BACK + 0.14);
  const capStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(3.56, 0.05),
    new THREE.MeshBasicMaterial({ color: TEMPER[4], toneMapped: false }),
  );
  capStrip.position.set(0, 4.82, Z_BACK + 0.285);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.05, 0.44), steel);
  sill.position.set(0, 0.025, Z_BACK + 0.22);
  scene.add(capBeam, capStrip, sill);
  const exitWash = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), additive(0xe0c58e, radial, 0.4));
  exitWash.rotation.x = -Math.PI / 2;
  exitWash.position.set(0, 0.02, Z_BACK + 3);
  scene.add(exitWash);

  // -- Ceiling troffers + their reflections on the polished floor -------------
  const troffers: number[] = [];
  for (let z = Z_FRONT - 4; z > Z_BACK; z -= 5) troffers.push(z);
  const trofferMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.4, 2.6),
    new THREE.MeshBasicMaterial({ color: LIGHT.troffer, toneMapped: false }),
    troffers.length * 2,
  );
  trofferMesh.rotation.x = Math.PI / 2;
  const reflectMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.6, 4.2),
    additive(0xf0dcad, glow, LIGHT.trofferGlow),
    troffers.length * 2,
  );
  reflectMesh.rotation.x = -Math.PI / 2;
  const m = new THREE.Matrix4();
  troffers.forEach((z, i) => {
    [-2.4, 2.4].forEach((x, j) => {
      // Rotated meshes: +pi/2 maps local (y, z) to world (-z, y); -pi/2 maps it to (z, -y).
      m.makeTranslation(x, z, -ROOM_H + 0.01);
      trofferMesh.setMatrixAt(i * 2 + j, m);
      m.makeTranslation(x, -z, 0.015);
      reflectMesh.setMatrixAt(i * 2 + j, m);
    });
  });
  scene.add(trofferMesh, reflectMesh);

  scene.add(new THREE.HemisphereLight(0xe8dfd0, 0x0a1533, LIGHT.hemi));

}

/**
 * Station 5: one lectern per hand-over book, in BOOKS order. Each top tilts toward the walkway;
 * a numbered plaque on the stem says which deliverable it carries. One group per lectern, for picking.
 */
export function buildLecterns(scene: THREE.Scene, labels: readonly string[]) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b507d, metalness: 0.58, roughness: 0.36 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x112250, metalness: 0.5, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9ab6e, metalness: 0.72, roughness: 0.34 });
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10);
  const radial = radialTexture();
  return LECTERNS.map((spot, i) => {
    const lectern = new THREE.Group();
    lectern.position.set(spot.x, 0, spot.z);

    // Stepped beveled plinth base with brass corner studs to match the grimoire craft.
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.44), steelDark);
    skirt.position.y = 0.025;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 1.24), steel);
    base.position.y = 0.085;
    lectern.add(skirt, base);
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.54, 0.54]) {
        const stud = new THREE.Mesh(boltGeo, brass);
        stud.position.set(sx, 0.125, sz);
        lectern.add(stud);
      }
    }

    // Column stem + neck collar supporting the tilted reading desk.
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.48, spot.y - 0.18, 0.72), steelDark);
    stem.position.y = 0.12 + (spot.y - 0.18) / 2;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.96), steel);
    collar.userData.collar = true;
    collar.position.y = spot.y - 0.11;
    lectern.add(stem, collar);

    const top = new THREE.Group();
    top.position.y = spot.y;
    top.rotation.z = spot.side * 0.42;
    const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 2.8), steel);
    // Raised brass-trimmed book-stop ledge right below the tome's lower edge, plus a front brass trim bar.
    const bookStop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 2.52), brass);
    bookStop.userData.bookStop = true;
    bookStop.position.set(-spot.side * 0.18, 0.068, 0);
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.086, 2.82), brass);
    frontTrim.position.set(-spot.side * 0.745, 0, 0);
    top.add(deskSlab, bookStop, frontTrim);
    lectern.add(top);

    const plaqueBacking = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.7), steel);
    plaqueBacking.position.set(-spot.side * 0.25, 0.85, 0);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.3),
      new THREE.MeshStandardMaterial({
        roughness: 0.45,
        map: canvasTexture(440, 200, (ctx) => {
          ctx.fillStyle = "#112250";
          ctx.fillRect(0, 0, 440, 200);
          ctx.strokeStyle = "rgba(224,197,142,0.72)";
          ctx.lineWidth = 4;
          ctx.strokeRect(6, 6, 428, 188);
          ctx.strokeStyle = "rgba(185,195,216,0.3)";
          ctx.lineWidth = 2;
          ctx.strokeRect(14, 14, 412, 172);
          ctx.fillStyle = `#${TEMPER[4].toString(16).padStart(6, "0")}`;
          ctx.font = "700 62px ui-monospace, monospace";
          ctx.fillText(String(i + 1).padStart(2, "0"), 28, 90);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "600 37px ui-sans-serif, system-ui, sans-serif";
          ctx.fillText(labels[i] ?? "", 28, 158, 384);
        }),
      }),
    );
    // On the stem's walkway face, at hip height.
    plaque.position.set(-spot.side * 0.268, 0.85, 0);
    plaque.rotation.y = -spot.side * (Math.PI / 2);
    lectern.add(plaqueBacking, plaque);
    scene.add(lectern);

    // Inside the group, so hiding the lectern hides its pool of light too.
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.2), additive(TEMPER[4], radial, 0.24));
    wash.rotation.x = -Math.PI / 2;
    wash.position.set(-spot.side * 0.6, 0.02, 0);
    lectern.add(wash);
    return lectern;
  });
}

/**
 * Wall text behind an exhibit, like a museum: station number, title, a soft
 * wash of the station colour on the wall and the floor in front of it.
 */
export function buildBackdrop(scene: THREE.Scene, side: -1 | 1, z: number, tint: number, index: number, title: string) {
  const group = new THREE.Group();
  group.position.set(side * (HALF_W - 0.02), 0, z);
  group.rotation.y = -side * (Math.PI / 2);

  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.88),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(960, 235, (ctx) => {
        ctx.fillStyle = hex;
        ctx.fillRect(0, 38, 8, 154);
        ctx.fillStyle = "rgba(154,169,184,0.75)";
        ctx.font = "600 32px ui-monospace, monospace";
        ctx.fillText(`${String(index + 1).padStart(2, "0")} / 05`, 34, 80);
        ctx.fillStyle = PRINT_INK;
        ctx.font = "700 72px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(title, 34, 168, 896);
      }),
      transparent: true,
      toneMapped: false,
    }),
  );
  plate.position.set(0, 4.75, 0.01);
  group.add(plate);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 5.2), additive(tint, radialTexture(), 0.16));
  halo.position.set(0, 2.4, 0.02);
  group.add(halo);
  scene.add(group);

  const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), additive(tint, radialTexture(), 0.12));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(side * EXHIBIT_X, 0.02, z);
  scene.add(spill);
}

/** Overhead stage banner: centre height `y`, bottom edge well above the 2.65 m eye so it never blocks the view. */
export const BANNER = { w: 5.2, h: 1.6, y: 5.4 } as const;

/** Film tiap tahap: digantung di atas jalur, menghadap pengunjung, di atas kepala. */
export const FILM = { w: 4.0, h: 2.34, y: 3.7, gap: 6.4, tilt: -0.05 } as const;

export interface Banner {
  /** Pivots at the top hem, so a sway swings the cloth from its rods. */
  group: THREE.Group;
  /** Tint strip along the bottom hem; scene.ts lights it as the visitor nears. */
  edge: THREE.MeshBasicMaterial;
}

type BannerText = { kicker: string; title: string };

/**
 * A cloth banner hung from the ceiling where a gate used to stand. The front
 * (toward the approaching visitor) names the stage ahead; the back names the
 * stage behind, for someone facing the way back.
 */
export function buildBanner(scene: THREE.Scene, index: number, front: BannerText, back: BannerText, tint: number): Banner {
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const face = ({ kicker, title }: BannerText, returning: boolean) =>
    canvasTexture(1040, 320, (ctx) => {
      ctx.fillStyle = C.navy;
      ctx.fillRect(0, 0, 1040, 320);
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, 1040, 12);
      ctx.fillStyle = "rgba(154,169,184,0.8)";
      ctx.font = "600 30px ui-monospace, monospace";
      ctx.fillText(kicker, 56, 96);
      ctx.fillStyle = PRINT_INK;
      ctx.font = "700 84px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(returning ? `◀ ${title}` : title, 56, 220, 928);
    });

  const group = new THREE.Group();
  group.position.set(0, BANNER.y + BANNER.h / 2, STATION_Z[index] + GATE_OFFSET);

  // Two single-sided cloths back to back: each face reads the right way round.
  [face(front, false), face(back, true)].forEach((map, i) => {
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(BANNER.w, BANNER.h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    cloth.position.y = -BANNER.h / 2;
    cloth.rotation.y = i * Math.PI;
    group.add(cloth);
  });

  const edge = new THREE.MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const hem = new THREE.Mesh(new THREE.PlaneGeometry(BANNER.w, 0.08), edge);
  hem.position.y = -BANNER.h - 0.04;
  group.add(hem);

  const rodLength = ROOM_H - group.position.y;
  const rodMaterial = new THREE.MeshStandardMaterial({ color: 0x3b507d, metalness: 0.58, roughness: 0.36 });
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, rodLength, 6), rodMaterial);
    rod.position.set(side * (BANNER.w / 2 - 0.3), rodLength / 2, 0);
    group.add(rod);
  }

  scene.add(group);
  return { group, edge };
}

/** Wall panel at each stage boundary: centre height `y`, between the 1.0 m handrail and the banner. */
export const PREVIEW = { w: 2.8, h: 1.5, y: 2.3 } as const;

type PreviewText = { label: string; kicker: string; title: string; chips: readonly string[] };

/**
 * A lit panel on both walls at the boundary into stage `index`: what the visitor is about to see
 * (kicker, title and three items). Flush on the wall, so it never stands in the walkway.
 */
export function buildPreview(scene: THREE.Scene, index: number, next: PreviewText, tint: number): { strips: THREE.MeshBasicMaterial[] } {
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const map = canvasTexture(880, 470, (ctx) => {
    ctx.fillStyle = C.navy;
    ctx.fillRect(0, 0, 880, 470);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 10, 470);
    ctx.fillRect(44, 230, 120, 6);
    ctx.fillStyle = "rgba(154,169,184,0.85)";
    ctx.font = "600 30px ui-monospace, monospace";
    ctx.fillText(`${next.label} · ${next.kicker}`.toUpperCase(), 44, 76, 780);
    ctx.fillStyle = PRINT_INK;
    ctx.font = "700 76px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(next.title, 44, 200, 780);
    ctx.fillStyle = "rgba(154,169,184,0.75)";
    ctx.font = "500 30px ui-monospace, monospace";
    ctx.fillText(next.chips.join("  ·  "), 44, 404, 780);
  });
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const plateMaterial = new THREE.MeshStandardMaterial({ color: 0x0a1533, metalness: 0.45, roughness: 0.48 });
  const strips: THREE.MeshBasicMaterial[] = [];
  for (const side of [-1, 1] as const) {
    const group = new THREE.Group();
    group.position.set(side * (HALF_W - 0.01), PREVIEW.y, STATION_Z[index] + GATE_OFFSET);
    group.rotation.y = -side * (Math.PI / 2);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(PREVIEW.w + 0.1, PREVIEW.h + 0.1, 0.06), plateMaterial);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(PREVIEW.w, PREVIEW.h), face);
    screen.position.z = 0.035;
    const strip = new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(PREVIEW.w + 0.1, 0.05), strip);
    top.position.set(0, PREVIEW.h / 2 + 0.1, 0.035);
    group.add(plate, screen, top);
    scene.add(group);
    strips.push(strip);
  }
  return { strips };
}

/** A walkway-wide band on the floor at the boundary into stage `index`, its number painted in the middle. */
export function buildThreshold(scene: THREE.Scene, index: number, tint: number) {
  const z = STATION_Z[index] + GATE_OFFSET;
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const map = canvasTexture(2048, 102, (ctx) => {
    ctx.fillStyle = "#112250";
    ctx.fillRect(0, 0, 2048, 102);
    ctx.fillStyle = hex;
    ctx.font = "700 84px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1).padStart(2, "0"), 1024, 54);
  });
  const band = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, 0.7),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.set(0, 0.02, z);
  scene.add(band);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: tint, toneMapped: false });
  for (const edge of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, 0.06), lineMaterial);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.022, z + edge * (0.35 - 0.03));
    scene.add(line);
  }
}

/**
 * Between-station dressing so the corridor reads as a room, not a tunnel:
 * framed gate prints, benches, plants, ceiling beams and guide lines.
 */
export function buildDressing(
  scene: THREE.Scene,
  stages: readonly { tint: number; nist: string; iso: string }[],
) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b507d, metalness: 0.52, roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x1c3163, metalness: 0.18, roughness: 0.58 });
  const conduitMat = new THREE.MeshStandardMaterial({ color: 0x67779b, metalness: 0.68, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a1533, metalness: 0.42, roughness: 0.52 });

  // Wall wash strips and a pair of floor guide lines run the whole way, so the length reads.
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.05, LENGTH),
      new THREE.MeshBasicMaterial({ color: 0xe0c58e, transparent: true, opacity: LIGHT.wallWash, toneMapped: false }),
    );
    strip.position.set(side * (HALF_W - 0.02), 3.35, Z_MID);
    scene.add(strip);

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.05, LENGTH),
      new THREE.MeshBasicMaterial({ color: 0xe0c58e, transparent: true, opacity: LIGHT.guideLine, toneMapped: false }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(side * 1.6, 0.012, Z_MID);
    scene.add(line);
  }

  const beamGeo = new THREE.BoxGeometry(HALF_W * 2, 0.28, 0.3);
  for (let z = Z_FRONT - 4; z > Z_BACK; z -= 8) {
    const beam = new THREE.Mesh(beamGeo, dark);
    beam.position.set(0, ROOM_H - 0.15, z);
    scene.add(beam);
  }

  // One printed gate sheet per gap, a bench and a plant on the other wall.
  const gaps = stages.map((_, i) => ({ z: STATION_Z[i] - 10, i }));
  gaps.push({ z: 14, i: 0 });
  for (const { z, i } of gaps) {
    const stage = stages[i];
    const hex = `#${stage.tint.toString(16).padStart(6, "0")}`;
    const posterSide = i % 2 === 0 ? 1 : -1;

    const poster = new THREE.Group();
    poster.position.set(posterSide * (HALF_W - 0.01), 4.45, z);
    poster.rotation.y = -posterSide * (Math.PI / 2);
    const w = 2;
    const h = 1.44;
    poster.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.06), dark));
    const print = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: canvasTexture(640, 460, (ctx) => {
          ctx.fillStyle = "#112250";
          ctx.fillRect(0, 0, 640, 460);
          ctx.fillStyle = hex;
          ctx.fillRect(0, 0, 12, 460);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "700 148px ui-sans-serif, system-ui, sans-serif";
          ctx.fillText(String(i + 1).padStart(2, "0"), 44, 268);
          ctx.fillStyle = hex;
          ctx.fillRect(44, 306, 92, 6);
          ctx.fillStyle = C.mist;
          ctx.font = "600 20px ui-monospace, monospace";
          ctx.fillText("NIST SP 800-218", 240, 124);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "700 36px ui-monospace, monospace";
          ctx.fillText(stage.nist, 240, 168);
          ctx.fillStyle = C.mist;
          ctx.font = "600 20px ui-monospace, monospace";
          ctx.fillText("ISO 27001", 240, 262);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "700 30px ui-monospace, monospace";
          ctx.fillText(stage.iso, 240, 304, 360);
          ctx.fillStyle = hex;
          ctx.font = "600 20px ui-monospace, monospace";
          ctx.fillText(`${TEMPER_C[i]} °C`, 240, 392);
        }),
        toneMapped: false,
      }),
    );
    print.position.z = 0.04;
    poster.add(print);
    scene.add(poster);

    const benchSide = -posterSide;
    const benchX = benchSide * (HALF_W - 0.46);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 2), wood);
    seat.position.set(benchX, 0.45, z);
    const legGeo = new THREE.BoxGeometry(0.42, 0.44, 0.1);
    for (const dz of [-0.84, 0.84]) {
      const leg = new THREE.Mesh(legGeo, steel);
      leg.position.set(benchX, 0.22, z + dz);
      scene.add(leg);
    }
    scene.add(seat);

    // Vertical conduit stanchion + junction box beside the bench, fitting the forged-steel plant room.
    const stanchionX = benchSide * (HALF_W - 0.36);
    const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.34), dark);
    jbox.position.set(stanchionX, 1.32, z + 1.55);
    const jstrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.03),
      new THREE.MeshBasicMaterial({ color: stage.tint, transparent: true, opacity: 0.75, toneMapped: false }),
    );
    jstrip.position.set(stanchionX - benchSide * 0.125, 1.44, z + 1.55);
    jstrip.rotation.y = -benchSide * (Math.PI / 2);
    for (const dz of [-0.08, 0.08]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, ROOM_H - 0.65, 10), conduitMat);
      pipe.position.set(stanchionX + benchSide * 0.06, (ROOM_H - 0.65) / 2, z + 1.55 + dz);
      scene.add(pipe);
    }
    scene.add(jbox, jstrip);
  }

  // Ducting, vents and ceiling pendants: the corridor reads as a working plant room.
  for (const side of [-1, 1]) {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, LENGTH), steel);
    duct.position.set(side * (HALF_W - 0.3), ROOM_H - 0.62, Z_MID);
    scene.add(duct);
    for (let z = Z_FRONT - 3; z > Z_BACK + 3; z -= 7) {
      // The boundary preview panel owns that stretch of wall (z = 8 sat behind the first one).
      if (STATION_Z.some((s) => Math.abs(z - (s + GATE_OFFSET)) < PREVIEW.w / 2 + 0.7)) continue;
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.66, 1.1), dark);
      vent.position.set(side * (HALF_W - 0.05), 2.35, z);
      const grille = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xb9c3d8, transparent: true, opacity: 0.07, toneMapped: false }),
      );
      grille.position.set(side * (HALF_W - 0.08), 2.35, z);
      grille.rotation.y = -side * (Math.PI / 2);
      scene.add(vent, grille);
    }
  }

  // Over each station: a pendant light, two rope posts and a stack of crates against the wall.
  for (let i = 0; i < stages.length; i += 1) {
    const z = STATION_Z[i];
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.34, 20, 1, true), steel);
    shade.position.set(0, ROOM_H - 0.95, z);
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf0dcad, toneMapped: false }));
    bulb.position.set(0, ROOM_H - 1.14, z);
    scene.add(bulb);

    for (const side of [-1, 1]) {
      const postX = side * 2.55;
      for (const dz of [-1.5, 1.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 8), steel);
        post.position.set(postX, 0.47, z + dz);
        scene.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), dark);
        cap.position.set(postX, 0.96, z + dz);
        scene.add(cap);
      }
      const rope = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 3), dark);
      rope.position.set(postX, 0.9, z);
      scene.add(rope);
    }

    const crateSide = i % 2 === 0 ? -1 : 1;
    const caseX = crateSide * (HALF_W - 0.8);
    for (let n = 0; n < 2; n += 1) {
      const cy = 0.24 + n * 0.48;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.72), dark);
      body.position.set(caseX, cy, z - 3.4);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.75), steel);
      lid.position.set(caseX, cy + 0.22, z - 3.4);
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.14), conduitMat);
      latch.position.set(caseX - crateSide * 0.37, cy + 0.16, z - 3.4);
      scene.add(body, lid, latch);
    }
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.12),
      new THREE.MeshBasicMaterial({ color: stages[i].tint, transparent: true, opacity: 0.75, toneMapped: false }),
    );
    tag.position.set(caseX - crateSide * 0.365, 0.62, z - 3.4);
    tag.rotation.y = -crateSide * (Math.PI / 2);
    scene.add(tag);
  }
}