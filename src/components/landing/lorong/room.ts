/**
 * Grand Heritage Architectural Gallery: honed navy stone floor with gold inlays,
 * fluted walls with arched pilaster bays, coffered ceiling lighting, recessed exhibit alcoves,
 * Monumental Entrance Vestibule (+28 m) and Golden Release Archway (-98 m).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mergeBucketMeshes } from "./batch";
import { CORRIDOR, LIGHT, STATION_Z } from "./facts";
import { C, PRINT_INK, TEMPER, TEMPER_C } from "./palette";
import {
  createFiberRiverMaterial,
  createFloorCausticMaterial,
  createGateWaveMaterial,
  createVolumetricBeamMaterial,
  type GateWaveMaterial,
  type VolumetricBeamMaterial,
} from "./shaders";

export { STATION_Z };
export const GATE_OFFSET = 9;
export const HALF_W = 8.4;
export const ROOM_H = 7.6;
/** Exhibits stand in recessed gallery bays at 5.4 m from centre line, leaving ±3.8 m walkable hall. */
export const EXHIBIT_X = HALF_W - 3.0;

export interface LecternSpot {
  x: number;
  y: number;
  z: number;
  side: -1 | 1;
}

/** Station 5: three lecterns per wall (left books 0-2 Action, right books 3-5 Output). */
export const LECTERN_GAP = 3.6;
export const LECTERNS: readonly LecternSpot[] = ([-1, 1] as const).flatMap((side) =>
  [1, 0, -1].map((k) => ({ x: side * (EXHIBIT_X + 0.35), y: 1.55, z: STATION_Z[4] + k * LECTERN_GAP, side })),
);

const Z_FRONT = CORRIDOR.zFront;
const Z_BACK = CORRIDOR.zBack;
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
  return canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, 1024, 1024);
    // Honed obsidian basalt museum terrazzo tiles with subtle stone veining, brushed bevels & brass compass inlays.
    for (let tx = 0; tx < 2; tx += 1) {
      for (let ty = 0; ty < 2; ty += 1) {
        const ox = tx * 512;
        const oy = ty * 512;
        ctx.fillStyle = "#111C33";
        ctx.fillRect(ox + 12, oy + 12, 488, 488);
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(ox + 32, oy + 32, 448, 448);

        ctx.save();
        ctx.beginPath();
        ctx.rect(ox + 32, oy + 32, 448, 448);
        ctx.clip();
        for (let v = 0; v < 5; v += 1) {
          const sx = ox + ((tx * 97 + ty * 131 + v * 103) % 420);
          const sy = oy + 32;
          ctx.strokeStyle = v % 3 === 0 ? "rgba(216,207,192,0.07)" : "rgba(244,242,236,0.055)";
          ctx.lineWidth = v % 2 === 0 ? 2.4 : 1.4;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.bezierCurveTo(
            ox + 120 + ((v * 73) % 240),
            oy + 190,
            ox + 180 + ((v * 59) % 220),
            oy + 330,
            ox + ((sx + 190) % 460),
            oy + 480,
          );
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = "rgba(178,181,184,0.26)";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ox + 28, oy + 28, 456, 456);
        ctx.strokeStyle = "rgba(24,26,28,0.52)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ox + 40, oy + 40, 432, 432);
      }
    }
    for (let i = 0; i < 3600; i += 1) {
      const v = 42 + ((i * 37) % 42);
      ctx.fillStyle =
        i % 8 === 0
          ? `rgba(178,181,184,${0.14 + (i % 5) * 0.025})`
          : i % 17 === 0
            ? `rgba(228,215,185,${0.12 + (i % 4) * 0.025})`
            : `rgba(${v},${v + 2},${v + 4},${0.18 + (i % 7) * 0.025})`;
      ctx.fillRect((i * 137) % 1024, (i * 277) % 1024, 3, 3);
    }
    ctx.fillStyle = "rgba(9,17,34,0.82)";
    for (const pos of [0, 508]) {
      ctx.fillRect(0, pos, 1024, 8);
      ctx.fillRect(pos, 0, 8, 1024);
    }
    ctx.fillStyle = "rgba(178,181,184,0.34)";
    for (const pos of [8, 516]) {
      ctx.fillRect(0, pos, 1024, 3);
      ctx.fillRect(pos, 0, 3, 1024);
    }
    for (const [cx, cy] of [
      [0, 0],
      [512, 512],
      [512, 0],
      [0, 512],
    ]) {
      ctx.fillStyle = "#D8A66C";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx + 22, cy);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx - 22, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#111C33";
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#E4D7B9";
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function wallTexture() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, 512, 512);
    // Subtle matte gallery basalt plaster flecks
    for (let i = 0; i < 700; i += 1) {
      const shade = 34 + ((i * 29) % 24);
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.2)`;
      ctx.fillRect((i * 67) % 512, (i * 113) % 512, 2, 2);
    }
    // Framed Heritage architectural boiserie bays + subtle arch crown hairline
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = "rgba(18,19,21,0.56)";
      ctx.fillRect(x, 0, 4, 512);
      ctx.fillStyle = "rgba(244,242,236,0.14)";
      ctx.fillRect(x + 4, 0, 2, 512);
      ctx.fillStyle = "rgba(244,242,236,0.22)";
      ctx.fillRect(x + 6, 0, 2, 512);
      // Recessed upper boiserie panel border
      ctx.strokeStyle = "rgba(228,215,185,0.2)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 14, 42, 42, 336);
      ctx.strokeStyle = "rgba(18,19,21,0.42)";
      ctx.strokeRect(x + 16, 44, 38, 332);
      // Recessed lower dado wainscoting panel
      ctx.fillStyle = "#111C33";
      ctx.fillRect(x + 14, 412, 42, 72);
      ctx.strokeStyle = "rgba(228,215,185,0.22)";
      ctx.strokeRect(x + 14, 412, 42, 72);
    }
    // Molded limestone chair rail + lower obsidian kick baseboard
    ctx.fillStyle = "#2c2e31";
    ctx.fillRect(0, 400, 512, 92);
    ctx.fillStyle = "rgba(244,242,236,0.55)";
    ctx.fillRect(0, 396, 512, 4);
    ctx.fillStyle = "rgba(17,28,51,0.55)";
    ctx.fillRect(0, 400, 512, 2);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 492, 512, 20);
    ctx.fillStyle = "rgba(244,242,236,0.38)";
    ctx.fillRect(0, 491, 512, 2);
  });
}

function skylightDiffuserTexture() {
  return canvasTexture(256, 512, (ctx) => {
    const g = ctx.createRadialGradient(128, 256, 20, 128, 256, 270);
    g.addColorStop(0, "#fff9ee");
    g.addColorStop(0.68, "#f3e6cc");
    g.addColorStop(1, "#b2b5b8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    // Frosted 2x4 mullion lattice + delicate brass inner beading
    ctx.fillStyle = "rgba(17,28,51,0.42)";
    ctx.fillRect(125, 0, 6, 512);
    for (const y of [126, 254, 382]) ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = "rgba(216,166,108,0.48)";
    ctx.fillRect(123, 0, 2, 512);
    ctx.fillRect(131, 0, 2, 512);
    ctx.strokeStyle = "rgba(17,28,51,0.55)";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 504);
  });
}

function trenchBedTexture() {
  return canvasTexture(256, 512, (ctx) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, 256, 512);
    // Twin dark cable raceway channels beneath titanium conduits
    ctx.fillStyle = "#091122";
    ctx.fillRect(32, 0, 38, 512);
    ctx.fillRect(186, 0, 38, 512);
    ctx.fillStyle = "rgba(69,85,76,0.28)";
    ctx.fillRect(125, 0, 6, 512);
    // Transverse structural trench ribs & subtle cobalt hash marks
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = "rgba(9,17,34,0.65)";
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = "rgba(106,168,255,0.2)";
      ctx.fillRect(114, y + 14, 28, 2);
    }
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

export function radialTexture() {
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

function floorDetailMaps(repX: number, repZ: number) {
  const bumpMap = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#d0d2d8";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1600; i += 1) {
      const shade = 176 + ((i * 29) % 60);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect((i * 107) % 512, (i * 193) % 512, 4, 3);
    }
    ctx.fillStyle = "#303030";
    ctx.fillRect(0, 0, 512, 6);
    ctx.fillRect(0, 0, 6, 512);
    ctx.fillStyle = "#484848";
    ctx.fillRect(0, 254, 512, 6);
    ctx.fillRect(254, 0, 6, 512);
  });
  const roughnessMap = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = "#626262";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#565656";
    for (const [tx, ty] of [
      [20, 20],
      [272, 20],
      [20, 272],
      [272, 272],
    ]) {
      ctx.fillRect(tx, ty, 220, 220);
    }
    for (let i = 0; i < 1000; i += 1) {
      const r = 74 + ((i * 41) % 62);
      ctx.fillStyle = `rgb(${r},${r},${r})`;
      ctx.fillRect((i * 139) % 512, (i * 223) % 512, 6, 6);
    }
    ctx.fillStyle = "#e8e8e8";
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 0, 8, 512);
    ctx.fillRect(0, 254, 512, 6);
    ctx.fillRect(254, 0, 6, 512);
  });
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repZ);
  roughnessMap.repeat.set(repX, repZ);
  return { bumpMap, roughnessMap };
}

function wallBumpTexture(repX: number) {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#a8a8a8";
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = "#484848";
      ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = "#e4e4e4";
      ctx.fillRect(x + 3, 0, 2, 256);
      ctx.strokeStyle = "#767676";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 7, 21, 21, 168);
      ctx.strokeRect(x + 7, 206, 21, 36);
    }
    ctx.fillStyle = "#e6e6e6";
    ctx.fillRect(0, 198, 256, 3);
    ctx.fillStyle = "#525252";
    ctx.fillRect(0, 246, 256, 10);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(repX, 1);
  return tex;
}

function wallRoughnessTexture(repX: number) {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#c2c2c2";
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = "#dcdcdc";
      ctx.fillRect(x, 0, 3, 256);
      ctx.fillStyle = "#5a5a5a";
      ctx.fillRect(x + 3, 0, 2, 256);
    }
    ctx.fillStyle = "#b4b4b4";
    ctx.fillRect(0, 200, 256, 46);
    ctx.fillStyle = "#525252";
    ctx.fillRect(0, 198, 256, 3);
    ctx.fillStyle = "#6c6c6c";
    ctx.fillRect(0, 246, 256, 10);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(repX, 1);
  return tex;
}

function brushedBumpTexture() {
  const tex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const v = 104 + ((y * 37) % 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 128, 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function clerestoryTexture() {
  return canvasTexture(512, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#111C33");
    g.addColorStop(0.55, "#1A2947");
    g.addColorStop(1, "#2c2e31");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    const glowWash = ctx.createRadialGradient(256, 128, 12, 256, 128, 220);
    glowWash.addColorStop(0, "rgba(228,215,185,0.42)");
    glowWash.addColorStop(0.6, "rgba(216,166,108,0.14)");
    glowWash.addColorStop(1, "rgba(17,28,51,0)");
    ctx.fillStyle = glowWash;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = "#D8A66C";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, 468, 212);

    // Architectural lancet dividers + brass arched tracery
    for (const x of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x, 234);
      ctx.stroke();
    }
    for (const cx of [75, 192, 320, 437]) {
      ctx.beginPath();
      ctx.arc(cx, 88, 34, Math.PI, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(244,247,252,0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 128);
    ctx.lineTo(490, 128);
    ctx.stroke();
  });
}

function contactShadowTexture() {
  return canvasTexture(96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 8, 48, 48, 46);
    g.addColorStop(0, "rgba(17,28,51,0.52)");
    g.addColorStop(0.55, "rgba(17,28,51,0.24)");
    g.addColorStop(1, "rgba(17,28,51,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });
}

interface PortalMoteSpec {
  baseX: number;
  z: number;
  phase: number;
  hex: number;
}

function createStaticCollector() {
  const buckets = new Map<THREE.Material, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const toDispose = new Set<THREE.BufferGeometry>();

  return {
    own(geo: THREE.BufferGeometry) {
      toDispose.add(geo);
      return geo;
    },
    stamp(geo: THREE.BufferGeometry, mat: THREE.Material, matrix: THREE.Matrix4) {
      if (!geo.attributes.position || geo.attributes.position.count === 0) return;
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const name of Object.keys(g.attributes)) {
        if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      g.applyMatrix4(matrix);
      let entry = buckets.get(mat);
      if (!entry) {
        entry = { mat, geos: [] };
        buckets.set(mat, entry);
      }
      entry.geos.push(g);
    },
    flush(scene: THREE.Scene) {
      for (const bucket of buckets.values()) {
        if (bucket.geos.length === 0) continue;
        const merged = mergeGeometries(bucket.geos, false);
        for (const g of bucket.geos) g.dispose();
        if (!merged) continue;
        merged.computeBoundingSphere();
        merged.computeBoundingBox();
        const mesh = new THREE.Mesh(merged, bucket.mat);
        mesh.userData.noShadowCast = true;
        scene.add(mesh);
      }
      buckets.clear();
      for (const g of toDispose) g.dispose();
      toDispose.clear();
    },
  };
}

function buildPortalWall(
  scene: THREE.Scene,
  z: number,
  facingSign: 1 | -1,
  label: string,
  accent: number,
  wallMat: THREE.Material,
  steel: THREE.Material,
  darkSteel: THREE.Material,
  brass: THREE.Material,
  radial: THREE.Texture,
  moteSpecs: PortalMoteSpec[],
) {
  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, ROOM_H), wallMat);
  endWall.userData.shadowReceiver = true;
  endWall.userData.noShadowCast = true;
  endWall.position.set(0, ROOM_H / 2, z);
  if (facingSign < 0) endWall.rotation.y = Math.PI;
  scene.add(endWall);

  const portalMap = canvasTexture(360, 480, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 480);
    g.addColorStop(0, "#1A2947");
    g.addColorStop(0.55, "#1A2947");
    g.addColorStop(1, "#091122");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 360, 480);
    ctx.fillStyle = C.navy;
    ctx.fillRect(0, 0, 360, 92);
    ctx.fillStyle = `#${accent.toString(16).padStart(6, "0")}`;
    ctx.fillRect(0, 88, 360, 6);
    ctx.fillStyle = PRINT_INK;
    ctx.font = "700 28px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, 180, 56, 320);
    ctx.strokeStyle = "rgba(17,28,51,0.3)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(180, 96);
    ctx.lineTo(180, 480);
    ctx.stroke();
  });

  const portalGroup = new THREE.Group();
  scene.add(portalGroup);
  const portalStatic: THREE.Mesh[] = [];

  const door = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 5.0),
    new THREE.MeshBasicMaterial({ map: portalMap, toneMapped: false }),
  );
  door.position.set(0, 2.5, z + facingSign * 0.04);
  if (facingSign < 0) door.rotation.y = Math.PI;
  portalGroup.add(door);

  for (const sx of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.28), steel);
    jamb.position.set(sx * 1.92, 2.6, z + facingSign * 0.14);
    const fillet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 5.0, 0.31), brass);
    fillet.position.set(sx * 1.82, 2.55, z + facingSign * 0.16);
    fillet.userData.noShadowCast = true;
    portalGroup.add(jamb, fillet);
    portalStatic.push(jamb, fillet);
  }
  const capBeam = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.28, 0.34), darkSteel);
  capBeam.position.set(0, 5.26, z + facingSign * 0.16);
  const capStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(4.06, 0.06),
    new THREE.MeshBasicMaterial({ color: accent, toneMapped: false }),
  );
  capStrip.position.set(0, 5.26, z + facingSign * 0.34);
  if (facingSign < 0) capStrip.rotation.y = Math.PI;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.06, 0.56), brass);
  sill.position.set(0, 0.03, z + facingSign * 0.26);
  sill.userData.noShadowCast = true;
  portalStatic.push(capBeam, sill);
  // 3D projecting gold-molded recessed door panels + twin vertical brass door pulls + glowing reveal strips
  for (const dx of [-0.88, 0.88]) {
    for (const dy of [1.15, 3.25]) {
      const mTrim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.56, 0.045), brass);
      mTrim.position.set(dx, dy, z + facingSign * 0.055);
      mTrim.userData.noShadowCast = true;
      const mInset = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.44, 0.055), steel);
      mInset.position.set(dx, dy, z + facingSign * 0.06);
      mInset.userData.noShadowCast = true;
      portalGroup.add(mTrim, mInset);
      portalStatic.push(mTrim, mInset);
    }
  }
  const revealMats: THREE.MeshBasicMaterial[] = [];
  for (const rx of [-1.79, 1.79]) {
    const revMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    revealMats.push(revMat);
    const revStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 4.9), revMat);
    revStrip.position.set(rx, 2.5, z + facingSign * 0.08);
    if (facingSign < 0) revStrip.rotation.y = Math.PI;
    portalGroup.add(revStrip);
  }
  for (const px of [-0.28, 0.28]) {
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.35, 10), brass);
    pull.position.set(px, 2.25, z + facingSign * 0.11);
    pull.userData.noShadowCast = true;
    portalGroup.add(pull);
    portalStatic.push(pull);
  }
  const haloMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const doorHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 0.05), haloMat);
  doorHalo.position.set(0, 5.04, z + facingSign * 0.06);
  if (facingSign < 0) doorHalo.rotation.y = Math.PI;
  for (let i = 0; i < 6; i += 1) {
    const bx = -1.45 + (i / 5) * 2.9;
    moteSpecs.push({
      baseX: bx,
      z: z + facingSign * 0.58,
      phase: i * 1.15,
      hex: i % 2 === 0 ? 0xe4d7b9 : accent,
    });
  }
  portalGroup.add(capBeam, capStrip, sill, doorHalo);
  mergeBucketMeshes(portalGroup, portalStatic, { removeEmptyParents: true, coalesceByProperties: true });

  const wash = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), additive(accent, radial, 0.16));
  wash.rotation.x = -Math.PI / 2;
  wash.position.set(0, 0.02, z + facingSign * 3.4);
  portalGroup.add(wash);
  return { group: portalGroup, haloMat, revealMats };
}

export function buildRoom(scene: THREE.Scene, releaseLabel = "RILIS →", entranceLabel = "MASUK →") {
  const metalGrain = brushedBumpTexture();
  const steel = new THREE.MeshStandardMaterial({
    color: 0x36383b,
    metalness: 0.56,
    roughness: 0.3,
    bumpMap: metalGrain,
    bumpScale: 0.005,
  });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1a2947, metalness: 0.44, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd8a66c,
    metalness: 0.72,
    roughness: 0.26,
    bumpMap: metalGrain,
    bumpScale: 0.006,
  });
  const limestone = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.78, metalness: 0.04 });
  const glow = glowTexture();
  const radial = radialTexture();

  // Tactile honed sapphire-slate terrazzo floor with micro-grout bump/roughness + illuminated glass trench
  const floorMap = floorTexture();
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(HALF_W / 2, LENGTH / 4);
  const { bumpMap: floorBump, roughnessMap: floorRough } = floorDetailMaps(HALF_W / 2, LENGTH / 4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, LENGTH),
    new THREE.MeshStandardMaterial({
      map: floorMap,
      bumpMap: floorBump,
      bumpScale: 0.015,
      roughnessMap: floorRough,
      roughness: 0.4,
      metalness: 0.12,
    }),
  );
  floor.userData.shadowReceiver = true;
  floor.userData.noShadowCast = true;
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = Z_MID;
  scene.add(floor);

  const floorCausticMat = createFloorCausticMaterial();
  const floorCausticMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2 - 2.2, LENGTH - 10), floorCausticMat);
  floorCausticMesh.rotation.x = -Math.PI / 2;
  floorCausticMesh.position.set(0, 0.0142, Z_MID);
  floorCausticMesh.userData.noShadowCast = true;
  scene.add(floorCausticMesh);

  // Under-floor illuminated glass conduit runway trench along center (flush y <= 0.022, walkable)
  const trenchBedMap = trenchBedTexture();
  trenchBedMap.wrapS = trenchBedMap.wrapT = THREE.RepeatWrapping;
  trenchBedMap.repeat.set(1, (LENGTH - 16) / 6);
  const trenchBed = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, LENGTH - 16),
    new THREE.MeshBasicMaterial({ map: trenchBedMap, toneMapped: false }),
  );
  trenchBed.rotation.x = -Math.PI / 2;
  trenchBed.position.set(0, 0.008, Z_MID);
  const trenchGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.72, LENGTH - 16),
    new THREE.MeshPhysicalMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0.08, roughness: 0.44, clearcoat: 0.14, depthWrite: false }),
  );
  trenchGlass.rotation.x = -Math.PI / 2;
  trenchGlass.position.set(0, 0.021, Z_MID);
  scene.add(trenchBed, trenchGlass);

  const collector = createStaticCollector();
  const cMat = new THREE.Matrix4();
  const cPos = new THREE.Vector3();
  const cQuat = new THREE.Quaternion();
  const cEuler = new THREE.Euler();
  const cScale = new THREE.Vector3(1, 1, 1);
  const stampXform = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    cPos.set(x, y, z);
    cEuler.set(rx, ry, rz);
    cQuat.setFromEuler(cEuler);
    cScale.set(sx, sy, sz);
    cMat.compose(cPos, cQuat, cScale);
    collector.stamp(geo, mat, cMat);
  };

  const curbGeo = collector.own(new THREE.BoxGeometry(0.08, 0.018, LENGTH - 16));
  const innerEdgeGeo = collector.own(new THREE.BoxGeometry(0.05, 0.014, LENGTH - 16));
  for (const bx of [-0.9, 0.9]) {
    stampXform(curbGeo, brass, bx, 0.011, Z_MID);
    stampXform(innerEdgeGeo, darkSteel, bx < 0 ? -0.84 : 0.84, 0.011, Z_MID);
  }
  const fiberRiverMat = createFiberRiverMaterial({ leftColor: 0xd8a66c, rightColor: 0x6aa8ff });
  const fiberRiverMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, LENGTH - 16), fiberRiverMat, 2);
  fiberRiverMesh.userData.noShadowCast = true;
  fiberRiverMesh.frustumCulled = false;
  const frMat = new THREE.Matrix4();
  const frPos = new THREE.Vector3();
  const frQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const frScale = new THREE.Vector3(1, 1, 1);
  ([-0.36, 0.36] as const).forEach((fx, idx) => {
    frPos.set(fx, 0.013, Z_MID);
    frMat.compose(frPos, frQuat, frScale);
    fiberRiverMesh.setMatrixAt(idx, frMat);
  });
  fiberRiverMesh.instanceMatrix.needsUpdate = true;
  scene.add(fiberRiverMesh);

  // Lateral branching floor conduits connecting center runway out into each Station 01-05 bay
  const branchCurbGeo = collector.own(new THREE.BoxGeometry(3.38, 0.012, 0.14));
  const branchGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const branchGlowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.32, 0.056), branchGlowMat, STATION_Z.length * 2);
  branchGlowMesh.userData.noShadowCast = true;
  branchGlowMesh.frustumCulled = false;
  const branchColor = new THREE.Color();
  const branchSurges = new Float32Array(STATION_Z.length * 2);
  const sealedFlags = [false, false, false, false, false];
  STATION_Z.forEach((sz, stIdx) => {
    ([-1, 1] as const).forEach((side, j) => {
      const idx = stIdx * 2 + j;
      stampXform(branchCurbGeo, brass, side * 2.61, 0.008, sz);
      frPos.set(side * 2.61, 0.015, sz);
      frMat.compose(frPos, frQuat, frScale);
      branchGlowMesh.setMatrixAt(idx, frMat);
      branchColor.setHex(side < 0 ? 0xd8a66c : 0x6aa8ff).multiplyScalar(0.55);
      branchGlowMesh.setColorAt(idx, branchColor);
    });
  });
  branchGlowMesh.instanceMatrix.needsUpdate = true;
  if (branchGlowMesh.instanceColor) branchGlowMesh.instanceColor.needsUpdate = true;
  scene.add(branchGlowMesh);

  const pulseColor = new THREE.Color();
  const primaryPulses: { x: number; offset: number; dir: -1 | 1 }[] = [];
  const primaryPulseMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.09, 0.01, 1.35),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    12,
  );
  primaryPulseMesh.frustumCulled = false;
  for (let p = 0; p < 12; p += 1) {
    const side: -1 | 1 = p % 2 === 0 ? -1 : 1;
    primaryPulses.push({ x: side * 0.36, offset: p * 9.0, dir: side });
    pulseColor.setHex(side < 0 ? 0xd8a66c : 0x6aa8ff);
    primaryPulseMesh.setColorAt(p, pulseColor);
  }
  primaryPulseMesh.instanceColor!.needsUpdate = true;

  const expressPulses: { x: number; offset: number; dir: -1 | 1 }[] = [];
  const expressPulseMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.045, 0.008, 0.88),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    8,
  );
  expressPulseMesh.frustumCulled = false;
  for (let ep = 0; ep < 8; ep += 1) {
    const side: -1 | 1 = ep % 2 === 0 ? -1 : 1;
    expressPulses.push({ x: side * 0.56, offset: ep * 13.5, dir: side });
    pulseColor.setHex(side < 0 ? 0xe4d7b9 : 0x93c0ff);
    expressPulseMesh.setColorAt(ep, pulseColor);
  }
  expressPulseMesh.instanceColor!.needsUpdate = true;
  scene.add(primaryPulseMesh, expressPulseMesh);

  // Sub-floor 3D metallic copper conduit pipes, saddle clamps & structural grates under glass trench
  const copperPipeMat = new THREE.MeshStandardMaterial({ color: 0xb87b56, metalness: 0.76, roughness: 0.24 });
  const pipeGeo = collector.own(new THREE.CylinderGeometry(0.02, 0.02, LENGTH - 16, 8));
  for (const px of [-0.64, 0.64]) {
    stampXform(pipeGeo, copperPipeMat, px, 0.011, Z_MID, Math.PI / 2);
  }
  const grateGeo = collector.own(new THREE.BoxGeometry(1.74, 0.008, 0.055));
  const clampGeo = collector.own(new THREE.BoxGeometry(0.075, 0.036, 0.065));
  for (let z = 18; z >= -88; z -= 2.5) {
    stampXform(grateGeo, brass, 0, 0.014, z);
    stampXform(clampGeo, brass, -0.64, 0.014, z);
    stampXform(clampGeo, brass, 0.64, 0.014, z);
  }

  const nodeRingMats: THREE.MeshBasicMaterial[] = [];
  const nodeRingMeshes: THREE.Mesh[] = [];
  const stationRipples: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; z: number; idx: number }[] = [];
  STATION_Z.forEach((sz, idx) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xb2b5b8, transparent: true, opacity: 0.26, toneMapped: false });
    nodeRingMats.push(mat);
    const nodeRing = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.66, 32), mat);
    nodeRing.rotation.x = -Math.PI / 2;
    nodeRing.position.set(0, 0.018, sz);
    nodeRingMeshes.push(nodeRing);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: TEMPER[idx] ?? 0x6aa8ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 36), rippleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(0, 0.019, sz);
    stationRipples.push({ mesh: ripple, mat: rippleMat, z: sz, idx });
    scene.add(nodeRing, ripple);
  });

  for (const side of [-1, 1]) {
    const laneTrim = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, LENGTH),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xd8a66c : 0x6aa8ff, transparent: true, opacity: 0.22, toneMapped: false }),
    );
    laneTrim.rotation.x = -Math.PI / 2;
    laneTrim.position.set(side * 2.1, 0.012, Z_MID);
    scene.add(laneTrim);
  }

  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, -0.32);
  chevronShape.lineTo(0.46, 0.14);
  chevronShape.lineTo(0.32, 0.14);
  chevronShape.lineTo(0, -0.18);
  chevronShape.lineTo(-0.32, 0.14);
  chevronShape.lineTo(-0.46, 0.14);
  chevronShape.closePath();
  const chevronZs: number[] = [];
  for (let z = 19; z >= -91; z -= 5) {
    if (z % 20 !== 9) chevronZs.push(z);
  }
  const chevronMesh = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(chevronShape),
    new THREE.MeshBasicMaterial({ color: 0xb2b5b8, transparent: true, opacity: 0.2, toneMapped: false }),
    chevronZs.length,
  );
  chevronMesh.frustumCulled = false;
  chevronMesh.rotation.x = -Math.PI / 2;
  const cm = new THREE.Matrix4();
  chevronZs.forEach((z, idx) => {
    cm.makeTranslation(0, -z, 0.019);
    chevronMesh.setMatrixAt(idx, cm);
  });
  scene.add(chevronMesh);

  // Flush Entrance Rotunda compass inlay medallion + 8 radial cobalt compass spokes at z = +16.5 m
  const rotundaOuterMat = new THREE.MeshBasicMaterial({ color: 0xd8a66c, transparent: true, opacity: 0.36, toneMapped: false });
  const rotundaRingOuter = new THREE.Mesh(new THREE.RingGeometry(2.08, 2.22, 64), rotundaOuterMat);
  rotundaRingOuter.rotation.x = -Math.PI / 2;
  rotundaRingOuter.position.set(0, 0.022, 16.5);
  const rotundaInnerMat = new THREE.MeshBasicMaterial({ color: 0xb2b5b8, transparent: true, opacity: 0.26, toneMapped: false });
  const rotundaRingInner = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.38, 64), rotundaInnerMat);
  rotundaRingInner.rotation.x = -Math.PI / 2;
  rotundaRingInner.position.set(0, 0.022, 16.5);
  const spokeGeo = collector.own(new THREE.BoxGeometry(0.024, 0.008, 0.72));
  for (let s = 0; s < 8; s += 1) {
    const ang = (s / 8) * Math.PI * 2;
    stampXform(spokeGeo, brass, Math.sin(ang) * 1.72, 0.021, 16.5 + Math.cos(ang) * 1.72, 0, ang, 0);
  }
  const rotundaWash = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), additive(0xe4d7b9, radial, 0.1));
  rotundaWash.rotation.x = -Math.PI / 2;
  rotundaWash.position.set(0, 0.015, 16.5);
  // Suspended Rotunda 5-Gate Kinetic Orrery with nested gimbals and orbiting stage crystals
  const astrolabe = new THREE.Group();
  astrolabe.position.set(0, 5.75, 11.8);
  const astrolabeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.85, 10), brass);
  astrolabeStem.position.y = 0.92;
  const astrolabeOuter = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.022, 8, 40), brass);
  const astrolabeMeridian = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.015, 8, 36), brass);
  astrolabeMeridian.rotation.z = Math.PI / 3;
  astrolabeMeridian.userData.noShadowCast = true;
  const astrolabeInner = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 8, 32), steel);
  const astrolabeCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0xf4f2ec, transparent: true, opacity: 0.88, toneMapped: false }),
  );
  const astrolabeTracks = new THREE.Group();
  const trackRings: THREE.Mesh[] = [];
  astrolabe.add(astrolabeTracks);
  const orreryPlanets = TEMPER.map((hex, gi) => {
    const radius = 0.38 + gi * 0.115;
    const tilt = new THREE.Group();
    tilt.rotation.z = (gi - 2) * 0.11;
    const trackRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.006, 6, 36),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.36, toneMapped: false }),
    );
    trackRing.rotation.x = Math.PI / 2;
    tilt.add(trackRing);
    astrolabeTracks.add(tilt);
    trackRings.push(trackRing);

    const pivot = new THREE.Group();
    pivot.rotation.z = (gi - 2) * 0.11;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.056, 0),
      new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }),
    );
    orb.position.set(radius, 0, 0);
    pivot.add(orb);
    astrolabe.add(pivot);
    return { pivot, orb, speed: (0.48 + gi * 0.15) * (gi % 2 === 0 ? 1 : -1) };
  });
  mergeBucketMeshes(astrolabeTracks, trackRings, {
    removeEmptyParents: true,
    coalesceByProperties: true,
    coalesceVertexColors: true,
  });
  astrolabe.add(astrolabeStem, astrolabeOuter, astrolabeMeridian, astrolabeInner, astrolabeCore);
  scene.add(rotundaRingOuter, rotundaRingInner, rotundaWash, astrolabe);

  // Side walls + architectural boiserie roughness/bump map + chamfered vault haunches
  const wallMap = wallTexture();
  wallMap.wrapS = THREE.RepeatWrapping;
  wallMap.repeat.set(LENGTH / 4, 1);
  const wallBump = wallBumpTexture(LENGTH / 4);
  const wallRough = wallRoughnessTexture(LENGTH / 4);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    bumpMap: wallBump,
    bumpScale: 0.018,
    roughnessMap: wallRough,
    roughness: 0.85,
  });
  const vaultMat = new THREE.MeshStandardMaterial({ color: 0x1A2947, roughness: 0.74, metalness: 0.12 });
  const dadoLedgeGeo = collector.own(new THREE.BoxGeometry(0.24, 1.02, LENGTH));
  const dadoStoneGeo = collector.own(new THREE.BoxGeometry(0.26, 0.52, LENGTH - 2));
  const dadoBrassGeo = collector.own(new THREE.BoxGeometry(0.27, 0.045, LENGTH));
  const haunchGeo = collector.own(new THREE.BoxGeometry(0.14, 3.06, LENGTH));
  const haunchTrimGeo = collector.own(new THREE.BoxGeometry(0.12, 0.06, LENGTH));
  const pictureRailGeo = collector.own(new THREE.BoxGeometry(0.08, 0.04, LENGTH));
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, ROOM_H), wallMat);
    wall.userData.shadowReceiver = true;
    wall.userData.noShadowCast = true;
    wall.rotation.y = -side * (Math.PI / 2);
    wall.position.set(side * HALF_W, ROOM_H / 2, Z_MID);
    scene.add(wall);

    stampXform(dadoLedgeGeo, darkSteel, side * (HALF_W - 0.12), 0.51, Z_MID);
    stampXform(dadoStoneGeo, limestone, side * (HALF_W - 0.13), 0.54, Z_MID);
    stampXform(dadoBrassGeo, brass, side * (HALF_W - 0.135), 1.04, Z_MID);
    stampXform(haunchGeo, vaultMat, side * 7.32, 6.52, Z_MID, 0, 0, side * (Math.PI / 4));
    stampXform(haunchTrimGeo, brass, side * (HALF_W - 0.06), 5.45, Z_MID);
    const haunchGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(LENGTH, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xe4d7b9, transparent: true, opacity: 0.24, toneMapped: false }),
    );
    haunchGlow.rotation.y = -side * (Math.PI / 2);
    haunchGlow.position.set(side * (HALF_W - 0.125), 5.42, Z_MID);
    stampXform(pictureRailGeo, brass, side * (HALF_W - 0.04), 4.92, Z_MID);
    scene.add(haunchGlow);
  }

  // Stepped Coffered Central Ceiling Spine + Arch Keystones, Diffuser Blades & Stage Rosettes
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x111c33, roughness: 0.84 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM_H, Z_MID);
  ceiling.userData.noShadowCast = true;
  scene.add(ceiling);
  const spineBeamGeo = collector.own(new THREE.BoxGeometry(2.55, 0.2, LENGTH));
  const spineInlayGeo = collector.own(new THREE.BoxGeometry(0.16, 0.03, LENGTH));
  stampXform(spineBeamGeo, darkSteel, 0, ROOM_H - 0.1, Z_MID);
  stampXform(spineInlayGeo, brass, 0, ROOM_H - 0.21, Z_MID);

  // Monumental portals at BOTH ends so user sees a finished space everywhere in 360°
  const portalMoteSpecs: PortalMoteSpec[] = [];
  const backPortal = buildPortalWall(scene, Z_BACK, 1, releaseLabel, TEMPER[4], wallMat, steel, darkSteel, brass, radial, portalMoteSpecs);
  const frontPortal = buildPortalWall(scene, Z_FRONT, -1, entranceLabel, TEMPER[0], wallMat, steel, darkSteel, brass, radial, portalMoteSpecs);
  const portalMoteMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.034, 8, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    portalMoteSpecs.length,
  );
  portalMoteMesh.frustumCulled = false;
  const moteMat4 = new THREE.Matrix4();
  const moteColor = new THREE.Color();
  portalMoteSpecs.forEach((ms, idx) => {
    moteMat4.makeTranslation(ms.baseX, 0.6 + (idx % 6) * 0.65, ms.z);
    portalMoteMesh.setMatrixAt(idx, moteMat4);
    moteColor.setHex(ms.hex).multiplyScalar(0.72);
    portalMoteMesh.setColorAt(idx, moteColor);
  });
  portalMoteMesh.instanceColor!.needsUpdate = true;
  scene.add(portalMoteMesh);

  // Sculpted Vaulted Arch Ribs, Curved Cathedral Soffits, Capitals, Keystones & Uplights
  const bayZs = [24, 15, 5, -5, -15, -25, -35, -45, -55, -65, -75, -85, -94];
  const pierGeo = collector.own(new THREE.BoxGeometry(0.38, 5.55, 0.44));
  const pierFootGeo = collector.own(new THREE.BoxGeometry(0.56, 0.36, 0.62));
  const pierCapGeo = collector.own(new THREE.BoxGeometry(0.54, 0.24, 0.58));
  const pierCapTrimGeo = collector.own(new THREE.BoxGeometry(0.58, 0.045, 0.62));
  const pierCollarGeo = collector.own(new THREE.BoxGeometry(0.48, 0.14, 0.54));
  const uplightWellGeo = collector.own(new THREE.CylinderGeometry(0.16, 0.18, 0.016, 16));
  const trimGeo = collector.own(new THREE.BoxGeometry(0.055, 5.35, 0.06));
  const diagRibGeo = collector.own(new THREE.BoxGeometry(0.24, 3.16, 0.38));
  const diagRibBrassGeo = collector.own(new THREE.BoxGeometry(0.045, 3.1, 0.4));
  const ribGeo = collector.own(new THREE.BoxGeometry(HALF_W * 2 - 4.1, 0.28, 0.36));
  const ribBrassTrimGeo = collector.own(new THREE.BoxGeometry(HALF_W * 2 - 4.12, 0.04, 0.4));
  const keystoneGeo = collector.own(new THREE.BoxGeometry(0.92, 0.32, 0.56));
  const keystoneBrassGeo = collector.own(new THREE.BoxGeometry(0.98, 0.04, 0.62));
  const curvedRibGeo = collector.own(new THREE.TorusGeometry(6.95, 0.11, 8, 28, Math.PI));
  const curvedSoffitGeo = collector.own(new THREE.TorusGeometry(6.82, 0.036, 6, 28, Math.PI));
  const crownBossGeo = collector.own(new THREE.CylinderGeometry(0.24, 0.18, 0.14, 8));
  const rosetteGeo = collector.own(new THREE.CylinderGeometry(0.62, 0.72, 0.05, 8));
  const sconceBodyGeo = collector.own(new THREE.BoxGeometry(0.14, 0.36, 0.16));
  const sconceCapGeo = collector.own(new THREE.BoxGeometry(0.17, 0.04, 0.19));
  const corbelGeo = collector.own(new THREE.BoxGeometry(0.24, 0.28, 0.34));
  const crownMedallionGeo = collector.own(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 8));

  const sconceTubeMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.28, 10),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fc, toneMapped: false }),
    bayZs.length * 2,
  );
  sconceTubeMesh.userData.noShadowCast = true;
  sconceTubeMesh.frustumCulled = false;
  const uplightLensMesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.125, 16),
    new THREE.MeshBasicMaterial({ color: 0x93c0ff, transparent: true, opacity: 0.72, toneMapped: false }),
    bayZs.length * 2,
  );
  uplightLensMesh.rotation.x = -Math.PI / 2;
  uplightLensMesh.frustumCulled = false;
  const bladeGlowMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.68, 0.024, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x93c0ff, transparent: true, opacity: 0.42, toneMapped: false }),
    bayZs.length,
  );
  bladeGlowMesh.frustumCulled = false;
  const sconceWashMat = additive(0x93c0ff, glow, 0.18);
  const sconceWashMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.35, 2.8), sconceWashMat, bayZs.length * 2);
  sconceWashMesh.frustumCulled = false;
  const pierUplightMat = additive(0xf4f7fc, glow, 0.145);
  pierUplightMat.side = THREE.DoubleSide;
  const pierUplightMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.45, 3.85),
    pierUplightMat,
    bayZs.length * 2,
  );
  pierUplightMesh.userData.noShadowCast = true;
  pierUplightMesh.frustumCulled = false;
  const pm = new THREE.Matrix4();
  const pq = new THREE.Quaternion();
  const ps = new THREE.Vector3(1, 1, 1);
  const pv = new THREE.Vector3();
  bayZs.forEach((z, idx) => {
    [-1, 1].forEach((side, j) => {
      const i = idx * 2 + j;
      stampXform(pierGeo, darkSteel, side * (HALF_W - 0.19), 2.775, z);
      stampXform(pierFootGeo, steel, side * (HALF_W - 0.28), 0.18, z);
      stampXform(pierCapGeo, darkSteel, side * (HALF_W - 0.24), 5.42, z);
      stampXform(pierCapTrimGeo, brass, side * (HALF_W - 0.24), 5.29, z);
      stampXform(pierCollarGeo, limestone, side * (HALF_W - 0.24), 0.42, z);
      stampXform(uplightWellGeo, brass, side * (HALF_W - 0.72), 0.008, z);
      pm.makeTranslation(side * (HALF_W - 0.72), -z, 0.017);
      uplightLensMesh.setMatrixAt(i, pm);
      stampXform(trimGeo, brass, side * (HALF_W - 0.39), 2.75, z);

      stampXform(sconceBodyGeo, darkSteel, side * (HALF_W - 0.38), 3.25, z);
      stampXform(sconceCapGeo, brass, side * (HALF_W - 0.38), 3.44, z);
      stampXform(sconceCapGeo, brass, side * (HALF_W - 0.38), 3.06, z);
      stampXform(corbelGeo, steel, side * (HALF_W - 0.32), 5.14, z);
      pm.makeTranslation(side * (HALF_W - 0.33), 3.25, z);
      sconceTubeMesh.setMatrixAt(i, pm);

      pv.set(side * (HALF_W - 0.08), 3.25, z);
      pq.setFromEuler(new THREE.Euler(0, -side * (Math.PI / 2), 0));
      pm.compose(pv, pq, ps);
      sconceWashMesh.setMatrixAt(i, pm);

      pv.set(side * (HALF_W - 0.14), 1.98, z);
      pm.compose(pv, pq, ps);
      pierUplightMesh.setMatrixAt(i, pm);

      stampXform(diagRibGeo, darkSteel, side * 7.26, 6.48, z, 0, 0, side * (Math.PI / 4));
      stampXform(diagRibBrassGeo, brass, side * 7.16, 6.38, z, 0, 0, side * (Math.PI / 4));
    });
    stampXform(ribGeo, darkSteel, 0, ROOM_H - 0.14, z);
    stampXform(ribBrassTrimGeo, brass, 0, ROOM_H - 0.29, z);
    stampXform(keystoneGeo, darkSteel, 0, ROOM_H - 0.16, z);
    stampXform(keystoneBrassGeo, brass, 0, ROOM_H - 0.33, z);
    stampXform(curvedRibGeo, darkSteel, 0, 5.22, z, 0, 0, 0, 1.02, 0.31, 1);
    stampXform(curvedSoffitGeo, brass, 0, 5.19, z, 0, 0, 0, 1.02, 0.31, 1);
    stampXform(crownBossGeo, brass, 0, 7.35, z);
    pm.makeTranslation(0, ROOM_H - 0.36, z);
    bladeGlowMesh.setMatrixAt(idx, pm);
  });
  STATION_Z.forEach((sz) => {
    stampXform(rosetteGeo, brass, 0, ROOM_H - 0.22, sz);
    stampXform(crownMedallionGeo, brass, 0, ROOM_H - 0.35, sz);
  });

  // Suspended Cathedral Brass-Alabaster Chandeliers along 11 central bay crowns (zero banner occlusion)
  const chandelierZs = [15, 5, -5, -15, -25, -35, -45, -55, -65, -75, -85];
  const chanStemGeo = collector.own(new THREE.CylinderGeometry(0.018, 0.024, 0.66, 8));
  const chanUpperHoopGeo = collector.own(new THREE.TorusGeometry(0.44, 0.022, 6, 8));
  const chanLowerRingGeo = collector.own(new THREE.TorusGeometry(0.26, 0.016, 6, 8));
  const chanFinialGeo = collector.own(new THREE.CylinderGeometry(0.08, 0.02, 0.14, 8));
  const chanStrutGeo = collector.own(new THREE.BoxGeometry(0.018, 0.34, 0.018));
  const chandelierCoreMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.11, 0.34, 12),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fc, toneMapped: false }),
    chandelierZs.length,
  );
  chandelierCoreMesh.userData.noShadowCast = true;
  chandelierCoreMesh.frustumCulled = false;
  const chandelierHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7fc,
    map: radial,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const chandelierHaloMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    chandelierHaloMat,
    chandelierZs.length * 2,
  );
  chandelierHaloMesh.userData.noShadowCast = true;
  chandelierHaloMesh.frustumCulled = false;
  const chandelierBeamMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7fc,
    map: glow,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const chandelierBeamMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 1.38, 3.55, 14, 1, true),
    chandelierBeamMat,
    chandelierZs.length,
  );
  chandelierBeamMesh.userData.noShadowCast = true;
  chandelierBeamMesh.frustumCulled = false;
  chandelierZs.forEach((cz, idx) => {
    stampXform(chanStemGeo, brass, 0, 6.95, cz);
    stampXform(chanUpperHoopGeo, brass, 0, 6.58, cz, Math.PI / 2, 0, 0);
    stampXform(chanLowerRingGeo, brass, 0, 6.36, cz, Math.PI / 2, 0, 0);
    stampXform(chanFinialGeo, brass, 0, 6.26, cz);
    for (let si = 0; si < 4; si += 1) {
      const a = (si / 4) * Math.PI * 2 + Math.PI / 4;
      stampXform(chanStrutGeo, brass, Math.cos(a) * 0.22, 6.72, cz + Math.sin(a) * 0.22, Math.sin(a) * 0.58, 0, -Math.cos(a) * 0.58);
    }
    pm.makeTranslation(0, 6.52, cz);
    chandelierCoreMesh.setMatrixAt(idx, pm);
    chandelierHaloMesh.setMatrixAt(idx * 2, pm);
    pv.set(0, 6.52, cz);
    pq.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    pm.compose(pv, pq, ps);
    chandelierHaloMesh.setMatrixAt(idx * 2 + 1, pm);
    pm.makeTranslation(0, 4.58, cz);
    chandelierBeamMesh.setMatrixAt(idx, pm);
  });

  // Framed Limestone Alcove Half-Columns & Inlaid Brass Bay Floor Borders across Stages 01-04
  const pilasterGeo = collector.own(new THREE.BoxGeometry(0.16, 4.38, 0.18));
  const pilasterCollarGeo = collector.own(new THREE.BoxGeometry(0.2, 0.08, 0.22));
  const carpetFrontGeo = collector.own(new THREE.BoxGeometry(4.0, 0.008, 0.045));
  const carpetSideGeo = collector.own(new THREE.BoxGeometry(0.045, 0.008, 10.9));
  const carpetDiamondGeo = collector.own(new THREE.BoxGeometry(0.14, 0.01, 0.14));
  for (let st = 0; st < 4; st += 1) {
    const sz = STATION_Z[st];
    for (const side of [-1, 1]) {
      for (const dz of [-2.56, 2.56]) {
        stampXform(pilasterGeo, limestone, side * (HALF_W - 0.16), 3.23, sz + dz);
        stampXform(pilasterCollarGeo, brass, side * (HALF_W - 0.16), 1.08, sz + dz);
        stampXform(pilasterCollarGeo, brass, side * (HALF_W - 0.16), 5.38, sz + dz);
      }
      for (const dz of [-5.45, 5.45]) {
        stampXform(carpetFrontGeo, brass, side * 5.85, 0.011, sz + dz);
        stampXform(carpetDiamondGeo, brass, side * 3.85, 0.012, sz + dz, 0, Math.PI / 4, 0);
        stampXform(carpetDiamondGeo, brass, side * 7.85, 0.012, sz + dz, 0, Math.PI / 4, 0);
      }
      stampXform(carpetSideGeo, brass, side * 3.85, 0.011, sz);
    }
  }

  // Cathedral brass clerestory tracery & illuminated lancet windows set along 45-deg vault haunches
  const clerestoryZs = [19.5, 10, 0, -10, -20, -30, -40, -50, -60, -70, -80, -89.5];
  const clerestoryTex = clerestoryTexture();
  const clerestoryFrameGeo = collector.own(new THREE.BoxGeometry(0.055, 1.56, 2.95));
  const clerestorySillGeo = collector.own(new THREE.BoxGeometry(0.11, 0.06, 2.98));
  const clerestoryPaneMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.72, 1.38),
    new THREE.MeshBasicMaterial({ map: clerestoryTex, transparent: true, opacity: 0.88, toneMapped: false }),
    clerestoryZs.length * 2,
  );
  clerestoryPaneMesh.userData.noShadowCast = true;
  clerestoryPaneMesh.frustumCulled = false;
  const clTilt = new THREE.Quaternion();
  const clYaw = new THREE.Quaternion();
  const clQuat = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);
  clerestoryZs.forEach((cz, idx) => {
    ([-1, 1] as const).forEach((side, j) => {
      const i = idx * 2 + j;
      stampXform(clerestoryFrameGeo, darkSteel, side * 7.21, 6.41, cz, 0, 0, side * (Math.PI / 4));
      stampXform(clerestorySillGeo, brass, side * 6.68, 5.88, cz, 0, 0, side * (Math.PI / 4));

      clTilt.setFromAxisAngle(zAxis, side * (Math.PI / 4));
      clYaw.setFromAxisAngle(yAxis, -side * (Math.PI / 2));
      clQuat.copy(clTilt).multiply(clYaw);
      pv.set(side * 7.18, 6.38, cz);
      pm.compose(pv, clQuat, ps);
      clerestoryPaneMesh.setMatrixAt(i, pm);
    });
  });
  clerestoryPaneMesh.instanceMatrix.needsUpdate = true;
  sconceTubeMesh.instanceMatrix.needsUpdate = true;
  pierUplightMesh.instanceMatrix.needsUpdate = true;
  chandelierBeamMesh.instanceMatrix.needsUpdate = true;

  scene.add(
    uplightLensMesh,
    sconceTubeMesh,
    bladeGlowMesh,
    sconceWashMesh,
    pierUplightMesh,
    clerestoryPaneMesh,
    chandelierCoreMesh,
    chandelierHaloMesh,
    chandelierBeamMesh,
  );

  // Coffered brass troffer frames + mullioned frosted-glass skylights + floor sheen + track-spot housings
  const troffers: number[] = [];
  for (let z = Z_FRONT - 4; z > Z_BACK; z -= 5) troffers.push(z);
  const frameMap = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#b2b5b8";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);
  });
  const skylightMap = skylightDiffuserTexture();
  const trofferBezelMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.74, 3.04),
    new THREE.MeshStandardMaterial({ map: frameMap, metalness: 0.45, roughness: 0.42 }),
    troffers.length * 2,
  );
  trofferBezelMesh.userData.noShadowCast = true;
  trofferBezelMesh.frustumCulled = false;
  trofferBezelMesh.rotation.x = Math.PI / 2;
  const trofferMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.5, 2.8),
    new THREE.MeshBasicMaterial({ map: skylightMap, color: LIGHT.troffer, toneMapped: false }),
    troffers.length * 2,
  );
  trofferMesh.frustumCulled = false;
  trofferMesh.rotation.x = Math.PI / 2;
  const reflectMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.7, 4.4),
    additive(0xf4f2ec, glow, LIGHT.trofferGlow),
    troffers.length * 2,
  );
  reflectMesh.frustumCulled = false;
  reflectMesh.rotation.x = -Math.PI / 2;
  const m = new THREE.Matrix4();
  troffers.forEach((z, i) => {
    [-2.7, 2.7].forEach((x, j) => {
      m.makeTranslation(x, z, -ROOM_H + 0.005);
      trofferBezelMesh.setMatrixAt(i * 2 + j, m);
      m.makeTranslation(x, z, -ROOM_H + 0.014);
      trofferMesh.setMatrixAt(i * 2 + j, m);
      m.makeTranslation(x, -z, 0.015);
      reflectMesh.setMatrixAt(i * 2 + j, m);
    });
  });

  // Overhead brass lighting tracks & aimed museum track-spot cans above every bay
  const trackGeo = collector.own(new THREE.BoxGeometry(0.08, 0.05, LENGTH - 4));
  const trackBrassGeo = collector.own(new THREE.BoxGeometry(0.025, 0.02, LENGTH - 4));
  for (const side of [-1, 1]) {
    stampXform(trackGeo, darkSteel, side * 3.9, ROOM_H - 0.04, Z_MID);
    stampXform(trackBrassGeo, brass, side * 3.9, ROOM_H - 0.072, Z_MID);
  }
  const canBodyGeo = collector.own(new THREE.CylinderGeometry(0.085, 0.11, 0.28, 12));
  const canCollarGeo = collector.own(new THREE.TorusGeometry(0.105, 0.014, 6, 16));
  const canLensMesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.085, 12),
    new THREE.MeshBasicMaterial({ color: 0xf4f2ec, toneMapped: false }),
    bayZs.length * 2,
  );
  canLensMesh.frustumCulled = false;
  const qRot = new THREE.Quaternion();
  const sOne = new THREE.Vector3(1, 1, 1);
  const posV = new THREE.Vector3();
  bayZs.forEach((z, idx) => {
    [-1, 1].forEach((side, j) => {
      const i = idx * 2 + j;
      stampXform(canBodyGeo, darkSteel, side * 3.9, ROOM_H - 0.22, z, 0.18, 0, -side * 0.42);
      stampXform(canCollarGeo, brass, side * 3.96, ROOM_H - 0.34, z + 0.03, Math.PI / 2 + 0.18, 0, -side * 0.42);
      posV.set(side * 3.96, ROOM_H - 0.34, z + 0.03);
      qRot.setFromEuler(new THREE.Euler(Math.PI / 2 + 0.18, 0, -side * 0.42));
      m.compose(posV, qRot, sOne);
      canLensMesh.setMatrixAt(i, m);
    });
  });

  scene.add(trofferBezelMesh, trofferMesh, reflectMesh, canLensMesh);

  // 3D recessed coffer trim frames bounding each overhead skylight bay
  const cofferRailZGeo = collector.own(new THREE.BoxGeometry(0.1, 0.11, 3.04));
  const cofferRailXGeo = collector.own(new THREE.BoxGeometry(1.84, 0.11, 0.1));
  troffers.forEach((z) => {
    [-2.7, 2.7].forEach((x) => {
      stampXform(cofferRailZGeo, darkSteel, x - 0.87, ROOM_H - 0.055, z);
      stampXform(cofferRailZGeo, darkSteel, x + 0.87, ROOM_H - 0.055, z);
      stampXform(cofferRailXGeo, darkSteel, x, ROOM_H - 0.055, z - 1.47);
      stampXform(cofferRailXGeo, darkSteel, x, ROOM_H - 0.055, z + 1.47);
    });
  });
  collector.flush(scene);

  // Volumetric Tyndall skylight god-ray curtains powered by custom GLSL shader (1 InstancedMesh draw call)
  const godRayZs = [16, 4, -8, -20, -32, -44, -56, -68, -80];
  const godRayMat = createVolumetricBeamMaterial({ color: 0xf4f7fc, opacity: 0.16 });
  const godRayMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 6.2), godRayMat, godRayZs.length * 2);
  godRayMesh.userData.noShadowCast = true;
  godRayMesh.frustumCulled = false;
  let rayIdx = 0;
  godRayZs.forEach((rz) => {
    for (const side of [-1, 1]) {
      posV.set(side * 2.95, 4.25, rz);
      qRot.setFromEuler(new THREE.Euler(0, side * 0.14, side * 0.16));
      m.compose(posV, qRot, sOne);
      godRayMesh.setMatrixAt(rayIdx++, m);
    }
  });
  godRayMesh.instanceMatrix.needsUpdate = true;
  scene.add(godRayMesh);

  // Reactive GLSL threshold energy curtains spanning nave entrance of each Stage 01-05 bay
  const gateWaves: { mesh: THREE.Mesh; mat: GateWaveMaterial; z: number; trigger: number }[] = STATION_Z.map((sz, stIdx) => {
    const gwMat = createGateWaveMaterial({ color: TEMPER[stIdx] ?? 0x6aa8ff });
    const gwMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), gwMat);
    gwMesh.position.set(0, 2.72, sz + 7.2);
    gwMesh.userData.noShadowCast = true;
    scene.add(gwMesh);
    return { mesh: gwMesh, mat: gwMat, z: sz + 7.2, trigger: 0 };
  });

  let fiberPhase = 0;
  let lastRoomTime = 0;
  let lastBranchColorUpload = -1;
  let surgeBoost = 0;
  let prevGateCamZ = Number.NaN;
  const pulseMatrix = new THREE.Matrix4();
  return {
    triggerStageSurge(station: number, side: -1 | 0 | 1 = 0) {
      surgeBoost = 1.0;
      if (station >= 0 && station < STATION_Z.length) {
        gateWaves[station].trigger = 1.0;
        if (side <= 0) branchSurges[station * 2] = 1.0;
        if (side >= 0) branchSurges[station * 2 + 1] = 1.0;
        lastBranchColorUpload = -1;
      }
    },
    setSealedStages(sealed: readonly boolean[]) {
      for (let st = 0; st < STATION_Z.length; st += 1) {
        sealedFlags[st] = Boolean(sealed[st]);
        gateWaves[st].mat.uniforms.uSealed.value = sealedFlags[st] ? 1 : 0;
      }
      lastBranchColorUpload = -1;
    },
    update(time: number, camZ = 0, rush = 0, animate = true, lookForward = 0, camX = 0) {
      const dirCull = Math.abs(lookForward) > 0.72;
      const isAheadOrNear = (z: number, backMargin: number, frontRange: number) => {
        if (!dirCull) return Math.abs(camZ - z) < frontRange;
        const ahead = lookForward > 0 ? camZ - z : z - camZ;
        return ahead > -backMargin && ahead < frontRange;
      };
      frontPortal.group.visible = camZ > -18 && (!dirCull || (lookForward > 0 ? camZ - Z_FRONT : Z_FRONT - camZ) > -4);
      backPortal.group.visible = camZ < -35 && (!dirCull || (lookForward > 0 ? camZ - Z_BACK : Z_BACK - camZ) > -4);
      const showRotunda = camZ > -18 && isAheadOrNear(11.8, 3, 30);
      astrolabe.visible = showRotunda;
      const showRotundaRings = camZ > -22 && isAheadOrNear(16.5, 4, 30);
      rotundaRingOuter.visible = showRotundaRings;
      rotundaRingInner.visible = showRotundaRings;
      rotundaWash.visible = showRotundaRings;
      for (const gw of gateWaves) {
        gw.mesh.visible = isAheadOrNear(gw.z, 4, 24);
      }
      for (const sr of stationRipples) {
        const vis = isAheadOrNear(sr.z, 4, 26);
        nodeRingMeshes[sr.idx].visible = vis;
        sr.mesh.visible = vis;
      }
      if (!animate) return;

      const fdt = lastRoomTime === 0 ? 0.016 : Math.max(0, Math.min(0.1, time - lastRoomTime));
      lastRoomTime = time;
      surgeBoost = Math.max(0, surgeBoost - fdt * 0.85);
      fiberPhase += fdt * (0.42 + rush * 2.1 + surgeBoost * 1.6);
      fiberRiverMat.uniforms.uTime.value = time;
      fiberRiverMat.uniforms.uFlowPhase.value = fiberPhase;
      fiberRiverMat.uniforms.uRush.value = rush;
      fiberRiverMat.uniforms.uSurge.value = surgeBoost;

      floorCausticMat.uniforms.uTime.value = time;
      floorCausticMat.uniforms.uCamZ.value = camZ;
      floorCausticMat.uniforms.uCamX.value = camX;
      floorCausticMat.uniforms.uRush.value = rush;
      floorCausticMat.uniforms.uSurge.value = surgeBoost;

      const breathe = 0.92 + 0.08 * Math.sin(time * 1.35);
      const warmBoost = 1 + surgeBoost * 0.22;
      sconceWashMat.opacity = 0.18 * breathe * warmBoost;
      pierUplightMat.opacity = 0.145 * (0.9 + 0.1 * Math.sin(time * 1.15 + 0.8)) * warmBoost;
      chandelierHaloMat.opacity = 0.12 * (0.9 + 0.1 * Math.cos(time * 1.45)) * warmBoost;
      chandelierBeamMat.opacity = 0.06 * breathe * warmBoost;

      if (!Number.isNaN(prevGateCamZ)) {
        for (const gw of gateWaves) {
          if ((prevGateCamZ > gw.z && camZ <= gw.z) || (prevGateCamZ < gw.z && camZ >= gw.z)) {
            gw.trigger = 1.0;
          }
        }
      }
      prevGateCamZ = camZ;
      for (const gw of gateWaves) {
        if (gw.trigger > 0) gw.trigger = Math.max(0, gw.trigger - fdt * 0.72);
        if (gw.mesh.visible) {
          gw.mat.uniforms.uTime.value = time;
          gw.mat.uniforms.uTrigger.value = gw.trigger;
        }
      }

      const needBranchUpload = lastBranchColorUpload < 0 || surgeBoost > 0.01 || time - lastBranchColorUpload >= 0.033;
      for (let st = 0; st < STATION_Z.length; st += 1) {
        const sealedBoost = sealedFlags[st] ? 0.42 : 0;
        for (let j = 0; j < 2; j += 1) {
          const bi = st * 2 + j;
          branchSurges[bi] = Math.max(0, branchSurges[bi] - fdt * 0.82);
          if (needBranchUpload) {
            const wave = 0.75 + 0.25 * Math.sin(time * 2.8 - st * 0.8 - j * 0.9);
            const baseHex = sealedFlags[st] ? 0x5fbf8f : j === 0 ? 0x6aa8ff : 0x5fbf8f;
            const intensity = 0.38 * wave + sealedBoost + branchSurges[bi] * 0.9;
            branchColor.setHex(baseHex).multiplyScalar(intensity);
            branchGlowMesh.setColorAt(bi, branchColor);
          }
        }
      }
      if (needBranchUpload) {
        lastBranchColorUpload = time;
        if (branchGlowMesh.instanceColor) branchGlowMesh.instanceColor.needsUpdate = true;
      }

      godRayMat.uniforms.uTime.value = time;
      godRayMat.uniforms.uCamZ.value = camZ;

      const span = 108;
      primaryPulses.forEach((p, idx) => {
        const travel = (p.offset + time * 11.5) % span;
        const pz = p.dir < 0 ? 20 - travel : -88 + travel;
        pulseMatrix.makeTranslation(p.x, 0.016, pz);
        primaryPulseMesh.setMatrixAt(idx, pulseMatrix);
      });
      primaryPulseMesh.instanceMatrix.needsUpdate = true;

      expressPulses.forEach((ep, idx) => {
        const travel = (ep.offset + time * 18.5) % span;
        const ez = ep.dir < 0 ? 20 - travel : -88 + travel;
        pulseMatrix.makeTranslation(ep.x, 0.017, ez);
        expressPulseMesh.setMatrixAt(idx, pulseMatrix);
      });
      expressPulseMesh.instanceMatrix.needsUpdate = true;

      for (const sr of stationRipples) {
        if (!sr.mesh.visible) continue;
        nodeRingMats[sr.idx].opacity = 0.28 + 0.16 * (0.5 + 0.5 * Math.sin(time * 2.2 - sr.idx * 0.9));
        const prox = Math.max(0, 1 - Math.abs(camZ - sr.z) / 14);
        const wave = ((time * 0.65 + sr.idx * 0.25) % 1 + 1) % 1;
        sr.mesh.scale.setScalar(1 + wave * (0.55 + prox * 0.45));
        sr.mat.opacity = (0.14 + prox * 0.28) * (1 - wave);
      }
      if (showRotundaRings) {
        rotundaOuterMat.opacity = 0.36 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.8));
        rotundaInnerMat.opacity = 0.22 + 0.14 * (0.5 + 0.5 * Math.cos(time * 1.8));
      }
      if (showRotunda) {
        astrolabeOuter.rotation.y = time * 0.34;
        astrolabeOuter.rotation.x = Math.sin(time * 0.5) * 0.24;
        astrolabeMeridian.rotation.y = -time * 0.42;
        astrolabeMeridian.rotation.x = Math.cos(time * 0.38) * 0.28;
        astrolabeInner.rotation.x = -time * 0.48;
        astrolabeInner.rotation.z = time * 0.22;
        astrolabeCore.rotation.y = -time * 0.9;
        orreryPlanets.forEach((planet, gi) => {
          planet.pivot.rotation.y = time * planet.speed + gi * 1.1;
          planet.orb.rotation.y = time * 1.4;
        });
      }
      if (frontPortal.group.visible) {
        const pulseF = 0.38 + 0.22 * (0.5 + 0.5 * Math.sin(time * 2.4));
        frontPortal.haloMat.opacity = pulseF;
        for (const r of frontPortal.revealMats) r.opacity = pulseF * 0.9;
      }
      if (backPortal.group.visible) {
        const pulseB = 0.38 + 0.22 * (0.5 + 0.5 * Math.sin(time * 2.4));
        backPortal.haloMat.opacity = pulseB;
        for (const r of backPortal.revealMats) r.opacity = pulseB * 0.9;
      }
      portalMoteSpecs.forEach((ms, idx) => {
        const cycle = ((time * 0.28 + ms.phase * 0.17) % 1 + 1) % 1;
        const py = 0.4 + cycle * 4.5;
        const px = ms.baseX + Math.sin(time * 1.8 + ms.phase) * 0.16;
        moteMat4.makeTranslation(px, py, ms.z);
        portalMoteMesh.setMatrixAt(idx, moteMat4);
        moteColor.setHex(ms.hex).multiplyScalar(0.25 + 0.55 * Math.sin(cycle * Math.PI));
        portalMoteMesh.setColorAt(idx, moteColor);
      });
      portalMoteMesh.instanceMatrix.needsUpdate = true;
      portalMoteMesh.instanceColor!.needsUpdate = true;
    },
  };
}

/**
 * Station 5: one clean architectural gallery reading lectern per deliverable book.
 */
export function buildLecterns(scene: THREE.Scene, labels: readonly string[]) {
  const metalGrain = brushedBumpTexture();
  const steel = new THREE.MeshStandardMaterial({ color: 0x36383b, metalness: 0.52, roughness: 0.34, bumpMap: metalGrain, bumpScale: 0.004 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x1a2947, metalness: 0.44, roughness: 0.44 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8a66c, metalness: 0.68, roughness: 0.28, bumpMap: metalGrain, bumpScale: 0.005 });
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10);
  const radial = radialTexture();
  const shadowTex = contactShadowTexture();

  return LECTERNS.map((spot, i) => {
    const lectern = new THREE.Group();
    lectern.position.set(spot.x, 0, spot.z);

    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 2.08),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.52, depthWrite: false }),
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = 0.004;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.44), steelDark);
    skirt.position.y = 0.025;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 1.24), steel);
    base.position.y = 0.085;
    lectern.add(floorShadow, skirt, base);
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.54, 0.54]) {
        const stud = new THREE.Mesh(boltGeo, brass);
        stud.position.set(sx, 0.125, sz);
        lectern.add(stud);
      }
    }

    const skirtTrim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.018, 1.46), brass);
    skirtTrim.position.y = 0.056;
    lectern.add(skirtTrim);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.48, spot.y - 0.18, 0.72), steelDark);
    stem.position.y = 0.12 + (spot.y - 0.18) / 2;
    const fluteGeo = new THREE.BoxGeometry(0.028, spot.y - 0.22, 0.028);
    for (const fx of [-0.24, 0.24]) {
      for (const fz of [-0.36, 0.36]) {
        const flute = new THREE.Mesh(fluteGeo, brass);
        flute.position.set(fx, 0.13 + (spot.y - 0.22) / 2, fz);
        lectern.add(flute);
      }
    }
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.96), steel);
    collar.userData.collar = true;
    collar.position.y = spot.y - 0.11;
    const collarLip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.98), brass);
    collarLip.position.y = spot.y - 0.065;
    lectern.add(stem, collar, collarLip);

    const top = new THREE.Group();
    top.position.y = spot.y;
    top.rotation.z = spot.side * 0.42;
    const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 2.8), steel);
    const bookStop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 2.52), brass);
    bookStop.userData.bookStop = true;
    bookStop.position.set(-spot.side * 0.18, 0.068, 0);
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.086, 2.82), brass);
    frontTrim.position.set(-spot.side * 0.745, 0, 0);
    const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.086, 2.82), brass);
    rearTrim.position.set(spot.side * 0.745, 0, 0);
    top.add(deskSlab, bookStop, frontTrim, rearTrim);
    lectern.add(top);

    const plaqueBacking = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.7), steel);
    plaqueBacking.position.set(-spot.side * 0.25, 0.85, 0);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.3),
      new THREE.MeshStandardMaterial({
        roughness: 0.45,
        map: canvasTexture(440, 200, (ctx) => {
          ctx.fillStyle = "#111C33";
          ctx.fillRect(0, 0, 440, 200);
          ctx.strokeStyle = "rgba(216,166,108,0.72)";
          ctx.lineWidth = 4;
          ctx.strokeRect(6, 6, 428, 188);
          ctx.strokeStyle = "rgba(178,181,184,0.3)";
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
    plaque.position.set(-spot.side * 0.268, 0.85, 0);
    plaque.rotation.y = -spot.side * (Math.PI / 2);
    lectern.add(plaqueBacking, plaque);
    scene.add(lectern);

    const wash = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.2), additive(0xe4d7b9, radial, 0.16));
    wash.rotation.x = -Math.PI / 2;
    wash.position.set(-spot.side * 0.6, 0.02, 0);
    lectern.add(wash);
    return lectern;
  });
}

/**
 * Framed alcove wall header behind each exhibit clearly labelling
 * "YANG ANDA LAKUKAN" (Left) vs "YANG ANDA DAPATKAN" (Right).
 */
export interface BackdropQuad {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  rotX: number;
  rotY: number;
  hex: number;
  opacity: number;
}

export function buildBackdrop(
  scene: THREE.Scene,
  side: -1 | 1,
  z: number,
  tint: number,
  index: number,
  title: string,
  roleTag = side < 0 ? "YANG ANDA LAKUKAN" : "YANG ANDA DAPATKAN",
  sharedRadial?: THREE.Texture,
  quadsOut?: BackdropQuad[],
) {
  const group = new THREE.Group();
  group.position.set(side * (HALF_W - 0.02), 0, z);
  group.rotation.y = -side * (Math.PI / 2);

  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const isAction = side < 0;
  const badgeColor = isAction ? "#D8A66C" : "#6AA8FF";

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.05),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(1024, 245, (ctx) => {
        ctx.fillStyle = "rgba(9,17,34,0.88)";
        ctx.fillRect(0, 0, 1024, 245);
        ctx.fillStyle = badgeColor;
        ctx.fillRect(0, 0, 12, 245);

        // Top pill: Role badge ("YANG ANDA LAKUKAN" / "YANG ANDA DAPATKAN")
        ctx.fillStyle = isAction ? "rgba(216,166,108,0.18)" : "rgba(106,168,255,0.16)";
        ctx.beginPath();
        ctx.roundRect(36, 28, 360, 44, 10);
        ctx.fill();
        ctx.fillStyle = badgeColor;
        ctx.font = "700 24px ui-monospace, monospace";
        ctx.textAlign = "left";
        ctx.fillText(roleTag, 54, 58, 330);

        ctx.fillStyle = "rgba(178,181,184,0.82)";
        ctx.font = "600 28px ui-monospace, monospace";
        ctx.fillText(`${String(index + 1).padStart(2, "0")} / 05`, 420, 58);

        ctx.fillStyle = PRINT_INK;
        ctx.font = "700 58px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(title, 36, 178, 950);

        ctx.fillStyle = hex;
        ctx.fillRect(36, 212, 160, 4);
      }),
      transparent: true,
      toneMapped: false,
    }),
  );
  plate.position.set(0, 5.4, 0.035);
  group.add(plate);

  // Architectural satin-gunmetal bay frame & cornice around each alcove plate (batched into static frame meshes)
  const frameBrass = new THREE.MeshStandardMaterial({ color: 0x4c4e51, metalness: 0.7, roughness: 0.3 });
  const frameDark = new THREE.MeshStandardMaterial({ color: 0x091122, metalness: 0.5, roughness: 0.42 });
  const backdropFrames: THREE.Mesh[] = [];
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.14), frameDark);
  cornice.position.set(0, 6.04, 0.04);
  cornice.userData.noShadowCast = true;
  const corniceBrass = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.03, 0.16), frameBrass);
  corniceBrass.position.set(0, 5.97, 0.05);
  corniceBrass.userData.noShadowCast = true;
  backdropFrames.push(cornice, corniceBrass);
  for (const bx of [-2.38, 2.38]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.9, 0.12), frameDark);
    rib.position.set(bx, 3.0, 0.04);
    rib.userData.noShadowCast = true;
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.03, 5.82, 0.14), frameBrass);
    inlay.position.set(bx - Math.sign(bx) * 0.04, 3.0, 0.05);
    inlay.userData.noShadowCast = true;
    group.add(rib, inlay);
    backdropFrames.push(rib, inlay);
  }
  group.add(cornice, corniceBrass);

  if (quadsOut) {
    quadsOut.push(
      {
        x: side * (HALF_W - 0.03),
        y: 2.7,
        z,
        sx: 7.2,
        sy: 5.8,
        rotX: 0,
        rotY: -side * (Math.PI / 2),
        hex: tint,
        opacity: 0.07,
      },
      {
        x: side * EXHIBIT_X,
        y: 0.02,
        z,
        sx: 3.8,
        sy: 6.4,
        rotX: -Math.PI / 2,
        rotY: 0,
        hex: tint,
        opacity: 0.06,
      },
    );
    scene.add(group);
    mergeBucketMeshes(group, backdropFrames, {
      coalesceByProperties: true,
      coalesceVertexColors: true,
    });
    return plate;
  }

  const haloTex = sharedRadial ?? radialTexture();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.8), additive(tint, haloTex, 0.07));
  halo.position.set(0, 2.7, 0.01);
  group.add(halo);
  scene.add(group);
  mergeBucketMeshes(group, backdropFrames, {
    coalesceByProperties: true,
    coalesceVertexColors: true,
  });

  const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 6.4), additive(tint, haloTex, 0.06));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(side * EXHIBIT_X, 0.02, z);
  scene.add(spill);
  return plate;
}

/** Overhead stage banner above eye height so sightlines remain open. */
export const BANNER = { w: 5.4, h: 1.32, y: 4.72 } as const;

export interface Banner {
  group: THREE.Group;
  edge: THREE.MeshBasicMaterial;
}

type BannerText = { kicker: string; title: string };

export function buildBanner(scene: THREE.Scene, index: number, front: BannerText, back: BannerText, tint: number): Banner {
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const face = ({ kicker, title }: BannerText, returning: boolean) =>
    canvasTexture(1040, 320, (ctx) => {
      ctx.fillStyle = C.navy;
      ctx.fillRect(0, 0, 1040, 320);
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, 1040, 12);
      ctx.fillStyle = "rgba(159,179,212,0.85)";
      ctx.font = "600 30px ui-monospace, monospace";
      ctx.fillText(kicker, 56, 96);
      ctx.fillStyle = PRINT_INK;
      ctx.font = "700 80px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(returning ? `◀ ${title}` : title, 56, 220, 928);
    });

  const group = new THREE.Group();
  group.position.set(0, BANNER.y + BANNER.h / 2, STATION_Z[index] + 1.5);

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
  const rodMaterial = new THREE.MeshStandardMaterial({ color: 0x9fb3d4, metalness: 0.65, roughness: 0.3 });
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rodLength, 6), rodMaterial);
    rod.position.set(side * (BANNER.w / 2 - 0.35), rodLength / 2, 0);
    group.add(rod);
  }

  scene.add(group);
  return { group, edge };
}

export const PREVIEW = { w: 3.0, h: 1.55, y: 2.35 } as const;

type PreviewText = { label: string; kicker: string; title: string; chips: readonly string[] };

export function buildPreview(
  scene: THREE.Scene,
  index: number,
  next: PreviewText,
  tint: number,
): { strips: THREE.MeshBasicMaterial[]; cullables: THREE.Object3D[] } {
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const map = canvasTexture(880, 470, (ctx) => {
    ctx.fillStyle = C.navy;
    ctx.fillRect(0, 0, 880, 470);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 10, 470);
    ctx.fillRect(44, 230, 120, 6);
    ctx.fillStyle = "rgba(159,179,212,0.85)";
    ctx.font = "600 30px ui-monospace, monospace";
    const kickerLine = next.kicker.toUpperCase().startsWith(next.label.toUpperCase())
      ? next.kicker
      : `${next.label} · ${next.kicker}`;
    ctx.fillText(kickerLine.toUpperCase(), 44, 76, 780);
    ctx.fillStyle = PRINT_INK;
    ctx.font = "700 72px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(next.title, 44, 200, 780);
    ctx.fillStyle = "rgba(159,179,212,0.78)";
    ctx.font = "500 28px ui-monospace, monospace";
    ctx.fillText(next.chips.join("  ·  "), 44, 404, 780);
  });
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const plateMaterial = new THREE.MeshStandardMaterial({ color: 0x091122, metalness: 0.45, roughness: 0.48 });
  const strips: THREE.MeshBasicMaterial[] = [];
  const cullables: THREE.Object3D[] = [];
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
    cullables.push(screen, top);
  }
  return { strips, cullables };
}

export function buildThreshold(scene: THREE.Scene, index: number, tint: number): THREE.Object3D[] {
  const z = STATION_Z[index] + GATE_OFFSET;
  const hex = `#${tint.toString(16).padStart(6, "0")}`;
  const map = canvasTexture(2048, 102, (ctx) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, 2048, 102);
    ctx.fillStyle = hex;
    ctx.font = "700 84px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1).padStart(2, "0"), 1024, 54);
  });
  const band = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, 0.72),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.set(0, 0.02, z);
  scene.add(band);
  const cullables: THREE.Object3D[] = [band];
  const lineMaterial = new THREE.MeshBasicMaterial({ color: tint, toneMapped: false });
  for (const edge of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, 0.06), lineMaterial);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.022, z + edge * (0.36 - 0.03));
    scene.add(line);
    cullables.push(line);
  }
  return cullables;
}

/**
 * Sculpted museum gallery bench with brass armrest sleds and dual floor-wash bollards.
 */
interface FloorQuadInstance {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  rotY?: number;
  hex?: number;
  opacity?: number;
}

function buildMuseumBench(
  scene: THREE.Scene,
  x: number,
  z: number,
  side: -1 | 1,
  navy: THREE.Material,
  dark: THREE.Material,
  brass: THREE.Material,
  staticBucket: THREE.Mesh[],
  shadowInstances: FloorQuadInstance[],
  poolInstances: FloorQuadInstance[],
  lanternCoords: { x: number; y: number; z: number }[],
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  shadowInstances.push({ x, y: 0.004, z, sx: 1.18, sy: 2.95 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 2.45), dark);
  plinth.position.y = 0.03;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 2.24), navy);
  cushion.position.y = 0.48;
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 2.24), navy);
  bolster.position.set(side * 0.24, 0.68, 0);
  bolster.userData.noShadowCast = true;
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 2.28), brass);
  backTrim.position.set(side * 0.24, 0.81, 0);
  backTrim.userData.noShadowCast = true;
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 2.26), brass);
  frontTrim.position.set(-side * 0.28, 0.45, 0);
  frontTrim.userData.noShadowCast = true;
  g.add(plinth, cushion, bolster, backTrim, frontTrim);
  staticBucket.push(plinth, cushion, bolster, backTrim, frontTrim);

  for (const dz of [-1.05, 0, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.08), dark);
    leg.position.set(0, 0.24, dz);
    g.add(leg);
    staticBucket.push(leg);
    if (dz !== 0) {
      const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.05), brass);
      armTop.position.set(0, 0.66, dz);
      armTop.userData.noShadowCast = true;
      const armFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), brass);
      armFront.position.set(-side * 0.23, 0.56, dz);
      armFront.userData.noShadowCast = true;
      g.add(armTop, armFront);
      staticBucket.push(armTop, armFront);
    }
  }

  // Two brass architectural light bollards flanking the bench
  for (const bz of [-1.52, 1.52]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.88, 16), dark);
    col.position.set(0.05 * side, 0.44, bz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16), brass);
    ring.position.set(0.05 * side, 0.89, bz);
    ring.userData.noShadowCast = true;
    lanternCoords.push({ x: x + 0.05 * side, y: 0.98, z: z + bz });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.035, 16), brass);
    cap.position.set(0.05 * side, 1.06, bz);
    cap.userData.noShadowCast = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), brass);
    finial.position.set(0.05 * side, 1.09, bz);
    finial.userData.noShadowCast = true;
    poolInstances.push({
      x: x - 0.25 * side,
      y: 0.018,
      z: z + bz,
      sx: 1.4,
      sy: 1.4,
      hex: 0x6aa8ff,
      opacity: 0.28,
    });
    g.add(col, ring, cap, finial);
    staticBucket.push(col, ring, cap, finial);
  }
  scene.add(g);
}

/**
 * Glass-encased architectural pipeline conduit vitrine connecting stages along the gallery walls.
 */
function buildConduitVitrine(
  scene: THREE.Scene,
  x: number,
  z: number,
  side: -1 | 1,
  tint: number,
  handoffText: string,
  steel: THREE.Material,
  dark: THREE.Material,
  brass: THREE.Material,
  staticBucket: THREE.Mesh[],
  shadowInstances: FloorQuadInstance[],
  poolInstances: FloorQuadInstance[],
) {
  const g = new THREE.Group();
  const rotY = -side * (Math.PI / 2);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  shadowInstances.push({ x, y: 0.004, z, sx: 2.85, sy: 1.32, rotY });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.82), dark);
  ped.position.y = 0.17;
  const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(2.39, 0.03, 0.86), brass);
  pedTrim.position.y = 0.34;
  pedTrim.userData.noShadowCast = true;
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.1, 0.74), dark);
  roofCap.position.y = 3.22;
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.03, 0.78), brass);
  roofTrim.position.y = 3.16;
  roofTrim.userData.noShadowCast = true;
  g.add(ped, pedTrim, roofCap, roofTrim);
  staticBucket.push(ped, pedTrim, roofCap, roofTrim);

  // Matte glass cabinet + 4 vertical brass mullions
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.08, 2.74, 0.64),
    new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: 0.08, roughness: 0.42, clearcoat: 0.1, depthWrite: false }),
  );
  glass.position.y = 1.74;
  g.add(glass);

  const mullionGeo = new THREE.BoxGeometry(0.04, 2.78, 0.04);
  for (const mx of [-1.04, 1.04]) {
    for (const mz of [-0.32, 0.32]) {
      const m = new THREE.Mesh(mullionGeo, brass);
      m.position.set(mx, 1.74, mz);
      m.userData.noShadowCast = true;
      g.add(m);
      staticBucket.push(m);
    }
  }

  // Rotating dual glowing helical optical conduit strands + rising energy spheres
  const centralCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.66, 12), brass);
  centralCore.position.set(0, 1.74, 0);
  centralCore.userData.noShadowCast = true;
  g.add(centralCore);
  staticBucket.push(centralCore);
  const helixRotor = new THREE.Group();
  helixRotor.position.set(0, 1.74, 0);
  g.add(helixRotor);
  const coreMat = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.9, toneMapped: false });
  const nodeGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16);
  for (const phase of [0, Math.PI]) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s += 1) {
      const k = s / 18;
      const a = phase + k * Math.PI * 3.5;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.42, (k - 0.5) * 2.52, Math.sin(a) * 0.16));
    }
    const helix = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.035, 8), coreMat);
    helixRotor.add(helix);
  }
  const orbs = [-0.42, 0.42].map((ox) => {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf7f8fa, toneMapped: false }),
    );
    orb.position.set(ox, 1.0, 0.12);
    g.add(orb);
    return orb;
  });
  for (const ny of [0.85, 1.74, 2.65]) {
    const ring = new THREE.Mesh(nodeGeo, steel);
    ring.position.set(0, ny, 0);
    ring.userData.noShadowCast = true;
    g.add(ring);
    staticBucket.push(ring);
  }

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.62),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(640, 220, (ctx) => {
        ctx.fillStyle = "#091122";
        ctx.fillRect(0, 0, 640, 220);
        ctx.strokeStyle = "#6AA8FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, 632, 212);
        ctx.fillStyle = `#${tint.toString(16).padStart(6, "0")}`;
        ctx.fillRect(24, 24, 96, 6);
        ctx.fillStyle = "#6AA8FF";
        ctx.font = "700 22px ui-monospace, monospace";
        ctx.fillText("ESTAFET ARTEFAK TAHAP", 24, 68);
        ctx.fillStyle = PRINT_INK;
        ctx.font = "700 34px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(handoffText, 24, 146, 592);
      }),
      toneMapped: false,
    }),
  );
  plate.position.set(0, 1.74, 0.22);
  poolInstances.push({
    x: x - side * 0.9,
    y: 0.02,
    z,
    sx: 2.8,
    sy: 2.0,
    rotY,
    hex: tint,
    opacity: 0.28,
  });
  g.add(plate);
  scene.add(g);
  return { group: g, z, helixRotor, orbs };
}

/**
 * Architectural Entrance Foyer kiosks (z = +16.5) & Release Chamber ceremonial columns (z = -91.5).
 */
function buildMonuments(
  scene: THREE.Scene,
  steel: THREE.Material,
  dark: THREE.Material,
  brass: THREE.Material,
  staticBucket: THREE.Mesh[],
  shadowInstances: FloorQuadInstance[],
  poolInstances: FloorQuadInstance[],
) {
  const foyerCards = [
    {
      side: -1 as const,
      kicker: "SISI KIRI · AKSI PENGGUNA",
      title: "5 Tahap Kontrol Aktif",
      rows: ["01  Brief & 5 Sub-Langkah", "02  UI Plan, Studio & Diagram", "03  Editor Aman & Sandbox", "04  Pemindai & Perbaikan", "05  Manual, ISO & Matriks"],
      tint: TEMPER[0],
    },
    {
      side: 1 as const,
      kicker: "SISI KANAN · BUKTI TERUKUR",
      title: "Kepatuhan & Keluaran Nyata",
      rows: ["REQ-SEC  -> NIST PW.1.1 / PW.5.1", "STRIDE   -> Trust Gate + Mitigasi", "run.json -> Query Berparameter $1", "SARIF    -> Skor 0..100 Berbobot", "Rilis    -> ZIP, GitHub & Badge"],
      tint: TEMPER[4],
    },
  ];

  const foyerGroups: THREE.Group[] = [];
  for (const card of foyerCards) {
    const g = new THREE.Group();
    const cx = card.side * 5.05;
    const rotY = -card.side * 0.42;
    g.position.set(cx, 0, 16.5);
    g.rotation.y = rotY;
    foyerGroups.push(g);
    shadowInstances.push({ x: cx, y: 0.004, z: 16.5, sx: 2.35, sy: 1.25, rotY });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 0.72), dark);
    base.position.y = 0.11;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.03, 0.75), brass);
    trim.position.y = 0.23;
    trim.userData.noShadowCast = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.38, 0.28), steel);
    body.position.y = 1.44;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.36), dark);
    cap.position.y = 2.68;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 2.12),
      new THREE.MeshBasicMaterial({
        map: canvasTexture(520, 760, (ctx) => {
          ctx.fillStyle = "#091122";
          ctx.fillRect(0, 0, 520, 760);
          ctx.fillStyle = `#${card.tint.toString(16).padStart(6, "0")}`;
          ctx.fillRect(0, 0, 520, 12);
          ctx.fillStyle = "#6AA8FF";
          ctx.font = "700 22px ui-monospace, monospace";
          ctx.fillText(card.kicker, 32, 66, 456);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "700 38px ui-sans-serif, system-ui, sans-serif";
          ctx.fillText(card.title, 32, 126, 456);
          ctx.fillStyle = "rgba(106,168,255,0.3)";
          ctx.fillRect(32, 158, 456, 2);
          card.rows.forEach((line, idx) => {
            const ry = 230 + idx * 96;
            ctx.fillStyle = "rgba(26,41,71,0.7)";
            ctx.fillRect(32, ry - 44, 456, 68);
            ctx.fillStyle = PRINT_INK;
            ctx.font = "600 24px ui-monospace, monospace";
            ctx.fillText(line, 48, ry - 2, 424);
          });
        }),
        toneMapped: false,
      }),
    );
    face.position.set(0, 1.46, 0.145);
    const foyerRotY = -card.side * 0.42;
    poolInstances.push({
      x: card.side * 5.05 + Math.sin(foyerRotY) * 0.55,
      y: 0.018,
      z: 16.5 + Math.cos(foyerRotY) * 0.55,
      sx: 2.8,
      sy: 2.8,
      rotY: foyerRotY,
      hex: card.tint,
      opacity: 0.22,
    });
    g.add(base, trim, body, cap, face);
    staticBucket.push(base, trim, body, cap);
    scene.add(g);
  }

  // Ceremonial Release Chamber Totems flanking Golden Exit Archway (z = -91.5) + Flush Floor Seal Medallion
  const sealHaloOuter = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.28, 64),
    new THREE.MeshBasicMaterial({ color: 0x6aa8ff, transparent: true, opacity: 0.44, toneMapped: false }),
  );
  sealHaloOuter.rotation.x = -Math.PI / 2;
  sealHaloOuter.position.set(0, 0.016, -87.5);
  const sealHaloMid = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 1.8, 16),
    new THREE.MeshBasicMaterial({
      color: 0x6aa8ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sealHaloMid.rotation.x = -Math.PI / 2;
  sealHaloMid.position.set(0, 0.018, -87.5);
  const sealHaloInner = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.44, 48),
    new THREE.MeshBasicMaterial({ color: 0x5fbf8f, transparent: true, opacity: 0.32, toneMapped: false }),
  );
  sealHaloInner.rotation.x = -Math.PI / 2;
  sealHaloInner.position.set(0, 0.017, -87.5);
  poolInstances.push({ x: 0, y: 0.014, z: -87.5, sx: 5.8, sy: 5.8, hex: 0x6aa8ff, opacity: 0.16 });

  const sealTicks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.01, 0.36), brass, 8);
  sealTicks.userData.noShadowCast = true;
  sealTicks.frustumCulled = false;
  const tMat = new THREE.Matrix4();
  const tQuat = new THREE.Quaternion();
  const tPos = new THREE.Vector3();
  const tScale = new THREE.Vector3(1, 1, 1);
  for (let t = 0; t < 8; t += 1) {
    const ang = (t / 8) * Math.PI * 2;
    tPos.set(Math.sin(ang) * 1.78, 0.016, -87.5 + Math.cos(ang) * 1.78);
    tQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    tMat.compose(tPos, tQuat, tScale);
    sealTicks.setMatrixAt(t, tMat);
  }
  scene.add(sealHaloOuter, sealHaloMid, sealHaloInner, sealTicks);

  const releaseGroups: THREE.Object3D[] = [sealHaloOuter, sealHaloMid, sealHaloInner, sealTicks];
  const totemCrowns: THREE.Mesh[] = [];
  const releaseCurtainMats: VolumetricBeamMaterial[] = [];
  for (const side of [-1, 1] as const) {
    const g = new THREE.Group();
    const tx = side * 4.75;
    g.position.set(tx, 0, -91.5);
    releaseGroups.push(g);
    shadowInstances.push({ x: tx, y: 0.004, z: -91.5, sx: 1.75, sy: 1.75 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.26, 8), dark);
    base.position.y = 0.13;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 8), brass);
    collar.position.y = 0.29;
    collar.userData.noShadowCast = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 4.1, 8), steel);
    shaft.position.y = 2.36;
    const glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 3.85, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x6aa8ff, toneMapped: false }),
    );
    glowStrip.position.set(-side * 0.14, 2.36, 0.36);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.4, 0.22, 8), brass);
    crown.position.y = 4.52;
    crown.userData.noShadowCast = true;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.18, 16),
      new THREE.MeshBasicMaterial({ color: 0x93c0ff, toneMapped: false }),
    );
    beacon.position.y = 4.72;
    const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 8, 28), brass);
    crownHalo.position.y = 5.05;
    totemCrowns.push(crownHalo);
    poolInstances.push({ x: side * 4.75, y: 0.02, z: -91.5, sx: 2.6, sy: 2.6, hex: 0x6aa8ff, opacity: 0.24 });
    g.add(base, collar, shaft, glowStrip, crown, beacon, crownHalo);
    staticBucket.push(base, collar, shaft, crown);
    scene.add(g);

    const curtainMat = createVolumetricBeamMaterial({ color: 0x93c0ff, opacity: 0.16 });
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.2), curtainMat);
    curtain.position.set(side * 3.55, 2.75, -90.6);
    curtain.rotation.y = side * 0.28;
    curtain.userData.noShadowCast = true;
    releaseCurtainMats.push(curtainMat);
    releaseGroups.push(curtain);
    scene.add(curtain);
  }
  return { foyerGroups, releaseGroups, totemCrowns, sealHaloMid, releaseCurtainMats };
}

/**
 * Open vaulted inter-stage architectural archway with overhead kinetic brass halos and proximity-reactive light rails.
 */
function buildTransitionArchway(
  scene: THREE.Scene,
  z: number,
  fromTint: number,
  toTint: number,
  transitionText: string,
  steel: THREE.Material,
  dark: THREE.Material,
  brass: THREE.Material,
  limestoneCol: THREE.Material,
  staticBucket: THREE.Mesh[],
  shadowInstances: FloorQuadInstance[],
  poolInstances: FloorQuadInstance[],
) {
  const g = new THREE.Group();
  g.position.set(0, 0, z);
  const glowMats: THREE.MeshBasicMaterial[] = [];
  for (const side of [-1, 1]) {
    shadowInstances.push({ x: side * 5.05, y: 0.004, z, sx: 1.28, sy: 1.28 });
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.68), dark);
    foot.position.set(side * 5.05, 0.17, 0);
    const footBrass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.72), brass);
    footBrass.position.set(side * 5.05, 0.35, 0);
    footBrass.userData.noShadowCast = true;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.45, 0.46), dark);
    col.position.set(side * 5.05, 2.58, 0);
    const innerPilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.15, 0.36), limestoneCol);
    innerPilaster.position.set(side * 4.86, 2.58, 0);
    const colInlay = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.2, 0.48), brass);
    colInlay.position.set(side * 4.78, 2.58, 0);
    colInlay.userData.noShadowCast = true;
    const glowMat = new THREE.MeshBasicMaterial({ color: fromTint, transparent: true, opacity: 0.65, toneMapped: false });
    glowMats.push(glowMat);
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.4, 0.04), glowMat);
    glowBar.position.set(side * 4.78, 2.5, 0.25);

    // 45-degree diagonal arch knee connecting top of pillar (x=±5.05, y=4.8) to crown lintel
    const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.25, 0.42), steel);
    haunch.rotation.z = side * 0.72;
    haunch.position.set(side * 4.22, 5.55, 0);
    haunch.userData.noShadowCast = true;
    poolInstances.push({ x: side * 5.05, y: 0.02, z, sx: 1.9, sy: 1.9, hex: fromTint, opacity: 0.24 });
    g.add(foot, footBrass, col, innerPilaster, colInlay, glowBar, haunch);
    staticBucket.push(foot, footBrass, col, innerPilaster, colInlay, haunch);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.38, 0.48), dark);
  lintel.position.set(0, 6.32, 0);
  lintel.userData.noShadowCast = true;
  const lintelTrim = new THREE.Mesh(new THREE.BoxGeometry(7.14, 0.045, 0.52), brass);
  lintelTrim.position.set(0, 6.12, 0);
  lintelTrim.userData.noShadowCast = true;
  const haloStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 8), brass);
  haloStem.position.set(0, 5.65, 0);
  haloStem.userData.noShadowCast = true;
  const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.02, 8, 32), brass);
  haloOuter.position.set(0, 5.15, 0);
  const haloInnerMat = new THREE.MeshBasicMaterial({ color: toTint, transparent: true, opacity: 0.75, toneMapped: false });
  glowMats.push(haloInnerMat);
  const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 8, 28), haloInnerMat);
  haloInner.position.set(0, 5.15, 0);
  g.add(lintel, lintelTrim, haloStem, haloOuter, haloInner);
  staticBucket.push(lintel, lintelTrim, haloStem);

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.62),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(720, 140, (ctx) => {
        ctx.fillStyle = "#091122";
        ctx.fillRect(0, 0, 720, 140);
        ctx.strokeStyle = "#6AA8FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, 712, 132);
        ctx.fillStyle = `#${toTint.toString(16).padStart(6, "0")}`;
        ctx.fillRect(16, 16, 12, 108);
        ctx.fillStyle = "#F7F8FA";
        ctx.font = "700 42px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(transitionText, 368, 72, 660);
      }),
      toneMapped: false,
    }),
  );
  badge.position.set(0, 6.32, 0.25);
  const badgeBack = badge.clone();
  badgeBack.rotation.y = Math.PI;
  badgeBack.position.set(0, 6.32, -0.25);
  g.add(badge, badgeBack);
  scene.add(g);
  return { group: g, z, glowMats, haloOuter, haloInner };
}

/**
 * Tall flanking hardware telemetry pillar seated next to inter-stage glass conduit vitrines.
 */
function buildTelemetryColumn(
  scene: THREE.Scene,
  x: number,
  z: number,
  steel: THREE.Material,
  dark: THREE.Material,
  brass: THREE.Material,
  staticBucket: THREE.Mesh[],
  shadowInstances: FloorQuadInstance[],
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  shadowInstances.push({ x, y: 0.004, z, sx: 1.18, sy: 1.18 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), dark);
  base.position.y = 0.12;
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.75, 0.52), steel);
  col.position.y = 1.62;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.58), brass);
  cap.position.y = 3.04;
  cap.userData.noShadowCast = true;
  g.add(base, col, cap);
  staticBucket.push(base, col, cap);
  scene.add(g);
}

/**
 * Clean Heritage Gallery wall dressing between stations:
 * continuous light washes, vaulted inter-stage arches, glass pipeline conduit vitrines,
 * sculpted museum benches with lighting bollards, foyer monoliths, and NIST/ISO plaques.
 */
export function buildDressing(
  scene: THREE.Scene,
  stages: readonly { tint: number; nist: string; iso: string }[],
) {
  const metalGrain = brushedBumpTexture();
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8a66c, metalness: 0.66, roughness: 0.28, bumpMap: metalGrain, bumpScale: 0.005 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x36383b, metalness: 0.52, roughness: 0.34, bumpMap: metalGrain, bumpScale: 0.004 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x1a2947, metalness: 0.18, roughness: 0.56 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111c33, metalness: 0.34, roughness: 0.48 });
  const limestoneCol = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.76, metalness: 0.04 });
  const radial = radialTexture();
  const shadowTex = contactShadowTexture();

  const dressingStaticRoot = new THREE.Group();
  scene.add(dressingStaticRoot);
  const dressingMeshes: THREE.Mesh[] = [];
  const shadowInstances: FloorQuadInstance[] = [];
  const poolInstances: FloorQuadInstance[] = [];
  const lanternCoords: { x: number; y: number; z: number }[] = [];

  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.05, LENGTH),
      new THREE.MeshBasicMaterial({ color: 0xf4f2ec, transparent: true, opacity: LIGHT.wallWash * 0.45, toneMapped: false }),
    );
    strip.position.set(side * (HALF_W - 0.02), 3.65, Z_MID);
    scene.add(strip);

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.05, LENGTH),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xd8a66c : 0x6aa8ff, transparent: true, opacity: LIGHT.guideLine, toneMapped: false }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(side * 2.95, 0.012, Z_MID);
    scene.add(line);
  }

  const { foyerGroups, releaseGroups, totemCrowns, sealHaloMid, releaseCurtainMats } = buildMonuments(
    scene,
    steel,
    dark,
    brass,
    dressingMeshes,
    shadowInstances,
    poolInstances,
  );

  // Museum brass flanking wing stanchion rails widened to dz = +/-5.55m for Stage 01-04 symmetric dual-wing machines
  const stPostGeo = new THREE.CylinderGeometry(0.024, 0.03, 0.62, 10);
  const stBaseGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.04, 14);
  const stCapGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const stRailGeo = new THREE.BoxGeometry(1.12, 0.024, 0.024);
  for (let st = 0; st < 4; st += 1) {
    const sz = STATION_Z[st];
    for (const side of [-1, 1]) {
      for (const dz of [-5.55, 5.55]) {
        const rail = new THREE.Mesh(stRailGeo, brass);
        rail.position.set(side * 4.67, 0.56, sz + dz);
        rail.userData.noShadowCast = true;
        dressingStaticRoot.add(rail);
        dressingMeshes.push(rail);
        for (const px of [side * 4.12, side * 5.22]) {
          const post = new THREE.Mesh(stPostGeo, brass);
          post.position.set(px, 0.31, sz + dz);
          post.userData.noShadowCast = true;
          const b = new THREE.Mesh(stBaseGeo, dark);
          b.position.set(px, 0.02, sz + dz);
          b.userData.noShadowCast = true;
          const cap = new THREE.Mesh(stCapGeo, brass);
          cap.position.set(px, 0.64, sz + dz);
          cap.userData.noShadowCast = true;
          dressingStaticRoot.add(post, b, cap);
          dressingMeshes.push(post, b, cap);
        }
      }
    }
  }

  const handoffs = [
    "01 -> 02  REQ-SEC ke Desain",
    "02 -> 03  STRIDE ke Kode Aman",
    "03 -> 04  run.json ke Pemindai",
    "04 -> 05  Skor 91 ke Serah Terima",
    "05  Rilis Paket & Audit",
  ];
  const archLabels = [
    "01 ANALISIS  ->  02 DESAIN",
    "02 DESAIN  ->  03 KODE AMAN",
    "03 KODE  ->  04 AUDIT SARIF",
    "04 AUDIT  ->  05 SERAH TERIMA",
  ];

  const vitrines: { group: THREE.Group; z: number; helixRotor: THREE.Group; orbs: THREE.Mesh[] }[] = [];
  const louvers: { idx: number; baseHex: number; columnIdx: number; b: number }[] = [];
  const louverMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.56, 0.06, 0.56),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false }),
    4 * 5,
  );
  louverMesh.frustumCulled = false;
  const louverMat = new THREE.Matrix4();
  const louverColor = new THREE.Color();
  let colIdx = 0;
  let lIdx = 0;

  const archways: {
    group: THREE.Group;
    z: number;
    glowMats: THREE.MeshBasicMaterial[];
    haloOuter: THREE.Mesh;
    haloInner: THREE.Mesh;
  }[] = [];
  const posters: { group: THREE.Group; z: number }[] = [];
  const gaps = stages.map((_, i) => ({ z: STATION_Z[i] - 10, i }));
  gaps.push({ z: 14, i: 0 });
  for (const { z, i } of gaps) {
    const stage = stages[i];
    const hex = `#${stage.tint.toString(16).padStart(6, "0")}`;
    const posterSide: -1 | 1 = i % 2 === 0 ? 1 : -1;

    const poster = new THREE.Group();
    poster.position.set(posterSide * (HALF_W - 0.01), 4.45, z);
    poster.rotation.y = -posterSide * (Math.PI / 2);
    const w = 2.1;
    const h = 1.48;
    const posterFrame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.06), dark);
    posterFrame.userData.noShadowCast = true;
    poster.add(posterFrame);
    const print = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: canvasTexture(640, 460, (ctx) => {
          ctx.fillStyle = "#111C33";
          ctx.fillRect(0, 0, 640, 460);
          ctx.fillStyle = hex;
          ctx.fillRect(0, 0, 12, 460);
          ctx.fillStyle = PRINT_INK;
          ctx.font = "700 144px ui-sans-serif, system-ui, sans-serif";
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
    posters.push({ group: poster, z });
    dressingMeshes.push(posterFrame);

    // Populate the inter-stage alcoves (-10, -30, -50, -70) with Vaulted Archways, Vitrines & Server Pillars
    const benchSide: -1 | 1 = posterSide < 0 ? 1 : -1;
    if (z <= -10 && z >= -70) {
      archways.push(
        buildTransitionArchway(
          scene,
          z,
          stage.tint,
          stages[i + 1]?.tint ?? stage.tint,
          archLabels[i] ?? "",
          steel,
          dark,
          brass,
          limestoneCol,
          dressingMeshes,
          shadowInstances,
          poolInstances,
        ),
      );
      vitrines.push(
        buildConduitVitrine(
          scene,
          posterSide * 6.85,
          z + 3.0,
          posterSide,
          stage.tint,
          handoffs[i] ?? handoffs[0],
          steel,
          dark,
          brass,
          dressingMeshes,
          shadowInstances,
          poolInstances,
        ),
      );
      buildTelemetryColumn(scene, benchSide * 7.15, z + 3.0, steel, dark, brass, dressingMeshes, shadowInstances);
      for (let b = 0; b < 5; b += 1) {
        const baseHex = b === 4 ? 0x5fbf8f : stage.tint;
        louverMat.makeTranslation(benchSide * 7.15, 0.78 + b * 0.44, z + 3.0);
        louverMesh.setMatrixAt(lIdx, louverMat);
        louverColor.setHex(baseHex).multiplyScalar(0.75);
        louverMesh.setColorAt(lIdx, louverColor);
        louvers.push({ idx: lIdx, baseHex, columnIdx: colIdx, b });
        lIdx += 1;
      }
      colIdx += 1;
    }

    buildMuseumBench(
      scene,
      benchSide * (z <= -10 && z >= -70 ? 6.5 : HALF_W - 0.85),
      z,
      benchSide,
      navy,
      dark,
      brass,
      dressingMeshes,
      shadowInstances,
      poolInstances,
      lanternCoords,
    );
  }

  const qQuad = new THREE.Quaternion();
  const pQuad = new THREE.Vector3();
  const sQuad = new THREE.Vector3(1, 1, 1);
  const mQuad = new THREE.Matrix4();
  const cQuad = new THREE.Color();

  const dressingShadowMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false }),
    shadowInstances.length,
  );
  dressingShadowMesh.userData.noShadowCast = true;
  dressingShadowMesh.frustumCulled = false;
  shadowInstances.forEach((item, idx) => {
    pQuad.set(item.x, item.y, item.z);
    qQuad.setFromEuler(new THREE.Euler(-Math.PI / 2, item.rotY ?? 0, 0, "YXZ"));
    sQuad.set(item.sx, item.sy, 1);
    mQuad.compose(pQuad, qQuad, sQuad);
    dressingShadowMesh.setMatrixAt(idx, mQuad);
  });

  const dressingPoolMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    additive(0xffffff, radial, 1),
    poolInstances.length,
  );
  dressingPoolMesh.userData.noShadowCast = true;
  dressingPoolMesh.frustumCulled = false;
  poolInstances.forEach((item, idx) => {
    pQuad.set(item.x, item.y, item.z);
    qQuad.setFromEuler(new THREE.Euler(-Math.PI / 2, item.rotY ?? 0, 0, "YXZ"));
    sQuad.set(item.sx, item.sy, 1);
    mQuad.compose(pQuad, qQuad, sQuad);
    dressingPoolMesh.setMatrixAt(idx, mQuad);
    cQuad.setHex(item.hex ?? 0x6aa8ff).multiplyScalar(item.opacity ?? 0.25);
    dressingPoolMesh.setColorAt(idx, cQuad);
  });
  if (dressingPoolMesh.instanceColor) dressingPoolMesh.instanceColor.needsUpdate = true;

  const lanternMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.14, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fc, toneMapped: false }),
    lanternCoords.length,
  );
  lanternMesh.userData.noShadowCast = true;
  lanternMesh.frustumCulled = false;
  lanternCoords.forEach((lc, idx) => {
    mQuad.makeTranslation(lc.x, lc.y, lc.z);
    lanternMesh.setMatrixAt(idx, mQuad);
  });

  louverMesh.instanceColor!.needsUpdate = true;
  scene.add(louverMesh, dressingShadowMesh, dressingPoolMesh, lanternMesh);

  // Overhead Pneumatic Evidence Transit Rails + 10 Gliding Capsules (2 consolidated InstancedMeshes)
  const railSpan = 106;
  const railMid = -35;
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c0ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.28,
    metalness: 0.1,
    depthWrite: false,
  });
  for (const side of [-1, 1] as const) {
    const rx = side * 3.65;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, railSpan), brass);
    spine.position.set(rx, 6.82, railMid);
    spine.userData.noShadowCast = true;
    dressingStaticRoot.add(spine);
    dressingMeshes.push(spine);

    const glassTube = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, railSpan, 12, 1, true), tubeMat);
    glassTube.rotation.x = Math.PI / 2;
    glassTube.position.set(rx, 6.62, railMid);
    glassTube.userData.noShadowCast = true;
    scene.add(glassTube);

    for (let hz = 16; hz >= -84; hz -= 14) {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.06), steel);
      hanger.position.set(rx, 7.18, hz);
      hanger.userData.noShadowCast = true;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.08, 12), brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(rx, 6.62, hz);
      collar.userData.noShadowCast = true;
      dressingStaticRoot.add(hanger, collar);
      dressingMeshes.push(hanger, collar);
    }
  }

  const capsuleGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.56, 12);
  capsuleGeo.rotateX(Math.PI / 2);
  const capsuleShellMesh = new THREE.InstancedMesh(capsuleGeo, brass, 10);
  capsuleShellMesh.userData.noShadowCast = true;
  capsuleShellMesh.frustumCulled = false;

  const coreGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.34, 10);
  coreGeo.rotateX(Math.PI / 2);
  const capsuleCoreMesh = new THREE.InstancedMesh(
    coreGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    10,
  );
  capsuleCoreMesh.userData.noShadowCast = true;
  capsuleCoreMesh.frustumCulled = false;
  const capColor = new THREE.Color();
  const capSpecs = Array.from({ length: 10 }, (_, i) => {
    const dir: -1 | 1 = i < 5 ? -1 : 1;
    capColor.setHex(TEMPER[i % 5]);
    capsuleCoreMesh.setColorAt(i, capColor);
    return { x: (i < 5 ? -1 : 1) * 3.65, dir, offset: (i % 5) * 21.2 };
  });
  capsuleCoreMesh.instanceColor!.needsUpdate = true;
  const capMat4 = new THREE.Matrix4();
  capSpecs.forEach((cs, idx) => {
    const cz = cs.dir < 0 ? 18 - cs.offset : -88 + cs.offset;
    capMat4.makeTranslation(cs.x, 6.62, cz);
    capsuleShellMesh.setMatrixAt(idx, capMat4);
    capsuleCoreMesh.setMatrixAt(idx, capMat4);
  });
  capsuleShellMesh.instanceMatrix.needsUpdate = true;
  capsuleCoreMesh.instanceMatrix.needsUpdate = true;
  scene.add(capsuleShellMesh, capsuleCoreMesh);

  let capsulePhase = 0;
  let lastDressingTime = 0;
  let lastLouverUpload = -1;

  const mergedDressing = mergeBucketMeshes(dressingStaticRoot, dressingMeshes, {
    removeEmptyParents: false,
    coalesceByProperties: true,
    coalesceVertexColors: true,
  });
  for (const m of mergedDressing) m.userData.noShadowCast = true;

  return {
    update(time: number, camZ = 0, animate = true, rush = 0, lookForward = 0) {
      const dirCull = Math.abs(lookForward) > 0.72;
      const isAheadOrNear = (z: number, backMargin: number, frontRange: number) => {
        if (!dirCull) return Math.abs(camZ - z) < frontRange;
        const ahead = lookForward > 0 ? camZ - z : z - camZ;
        return ahead > -backMargin && ahead < frontRange;
      };
      vitrines.forEach((v, idx) => {
        const vis = isAheadOrNear(v.z, 5, 25);
        v.group.visible = vis;
        if (!animate || !vis) return;
        v.helixRotor.rotation.y = time * 0.72 + idx;
        v.orbs.forEach((orb, j) => {
          const p = (time * 0.42 + j * 0.5 + idx * 0.25) % 1;
          orb.position.y = 0.55 + p * 2.4;
        });
      });
      for (const p of posters) p.group.visible = isAheadOrNear(p.z, 5, 25);
      const showFoyer = camZ > -10 && isAheadOrNear(16.5, 4, 28);
      for (const fg of foyerGroups) fg.visible = showFoyer;
      const showRelease = camZ < -42 && (!dirCull || (lookForward > 0 ? camZ - (-89.5) : -89.5 - camZ) > -6);
      for (const rg of releaseGroups) rg.visible = showRelease;
      archways.forEach((arch, idx) => {
        const vis = isAheadOrNear(arch.z, 5, 28);
        arch.group.visible = vis;
        if (!animate || !vis) return;
        const prox = Math.max(0, 1 - Math.abs(camZ - arch.z) / 16);
        const speed = 0.7 + prox * 1.1;
        arch.haloOuter.rotation.y = time * speed + idx * 0.8;
        arch.haloInner.rotation.x = -time * speed * 1.2;
        arch.glowMats.forEach((m, mi) => {
          m.opacity = (0.45 + prox * 0.45) * (0.78 + 0.22 * Math.sin(time * 3.0 + mi + idx));
        });
      });
      if (!animate) return;
      const ddt = lastDressingTime === 0 ? 0.016 : Math.max(0, Math.min(0.1, time - lastDressingTime));
      lastDressingTime = time;
      capsulePhase += ddt * (5.6 + rush * 9.5);
      capSpecs.forEach((cs, idx) => {
        const travel = (cs.offset + capsulePhase) % railSpan;
        const cz = cs.dir < 0 ? 18 - travel : -88 + travel;
        capMat4.makeTranslation(cs.x, 6.62, cz);
        capsuleShellMesh.setMatrixAt(idx, capMat4);
        capsuleCoreMesh.setMatrixAt(idx, capMat4);
      });
      capsuleShellMesh.instanceMatrix.needsUpdate = true;
      capsuleCoreMesh.instanceMatrix.needsUpdate = true;

      if (lastLouverUpload < 0 || time - lastLouverUpload >= 0.033) {
        lastLouverUpload = time;
        for (const lv of louvers) {
          const wave = 0.5 + 0.5 * Math.sin(time * 3.2 - lv.b * 0.7 - lv.columnIdx);
          louverColor.setHex(lv.baseHex).multiplyScalar(0.38 + 0.62 * wave);
          louverMesh.setColorAt(lv.idx, louverColor);
        }
        louverMesh.instanceColor!.needsUpdate = true;
      }
      if (showRelease) {
        sealHaloMid.rotation.z = time * 0.14;
        totemCrowns.forEach((crownHalo, ci) => {
          crownHalo.rotation.y = time * (ci === 0 ? 0.65 : -0.65);
          crownHalo.rotation.x = Math.sin(time * 1.2 + ci) * 0.28;
        });
        releaseCurtainMats.forEach((cm) => {
          cm.uniforms.uTime.value = time;
          cm.uniforms.uCamZ.value = camZ;
        });
      }
    },
  };
}
