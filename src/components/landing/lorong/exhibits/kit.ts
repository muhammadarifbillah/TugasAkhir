/**
 * Shared pieces for the 3D exhibits and game-style interactive hotspots.
 * Origin sits on the floor at the centre of the plinth facing +z (toward the walkway).
 */
import * as THREE from "three";
import type { HotspotRole, MarkerIcon } from "../content";
import type { SceneText } from "../copy";
import { createFloatingMarker, createMarkerAssets, type FloatingMarker, markerPositionAbove } from "../markers";
import { PRINT_INK } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import { canvasTexture } from "../room";

export { clamp01, loop, ramp } from "../panels/kit";

export interface Hotspot {
  /** Geometry group or mesh to raycast; clicking it explains this artifact. */
  object: THREE.Object3D;
  /** Key matching HOTSPOT_DETAILS (content.ts). */
  id: string;
  role: HotspotRole;
  icon: MarkerIcon;
  /** Optional explicit exhibit-local coordinates [x, y, z] for the floating game marker. */
  markerPos?: readonly [number, number, number];
}

export interface BuildExhibitOptions {
  /** When false (e.g. non-clickable overview turntable), floating click icons are omitted. */
  showMarkers?: boolean;
}

export interface Exhibit {
  group: THREE.Group;
  update(t: number): void;
  rest: number;
  duration: number;
  hotspots?: Hotspot[];
  markers: FloatingMarker[];
}

export type BuildExhibit = (text: SceneText, title: string, options?: BuildExhibitOptions) => Exhibit;

const PX = 256;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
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

let sharedBrushedBump: THREE.CanvasTexture | null = null;
function getBrushedMetalBump(): THREE.CanvasTexture {
  if (!sharedBrushedBump) {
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
    tex.repeat.set(2, 2);
    tex.userData = { ...tex.userData, shared: true };
    sharedBrushedBump = tex;
  }
  return sharedBrushedBump;
}

export function mat(color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const metalness = o.metalness ?? 0.15;
  const brushed = metalness >= 0.3 && !o.map && !o.bumpMap ? { bumpMap: getBrushedMetalBump(), bumpScale: 0.0045 } : {};
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness, ...brushed, ...o });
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

/**
 * Chamfered extruded architectural slab centered around (0, 0, 0) for contoured hardware shells.
 */
export function beveledSlab(w: number, h: number, d: number, radius: number, material: THREE.Material) {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const bThick = Math.min(0.02, d * 0.25);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, d - bThick * 2),
    bevelEnabled: true,
    bevelThickness: bThick,
    bevelSize: Math.min(0.02, r * 0.4),
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}

/**
 * Shrouded turbine cooling fan module with brass stator ring, central hub, and 6 pitched blades.
 */
export function coolingFan(radius: number, bodyMat: THREE.Material, brassMat: THREE.Material) {
  const g = new THREE.Group();
  const shroud = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.14, 8, 22), brassMat);
  shroud.rotation.x = Math.PI / 2;
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, radius * 0.28, 20, 1, true), bodyMat);
  const rotor = new THREE.Group();
  rotor.userData.fanRotor = true;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, radius * 0.34, 14), brassMat);
  rotor.add(hub);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const blade = box(radius * 0.56, 0.014, radius * 0.22, bodyMat);
    blade.position.set(Math.cos(a) * radius * 0.52, 0, Math.sin(a) * radius * 0.52);
    blade.rotation.set(0.32, -a, 0);
    rotor.add(blade);
  }
  g.add(housing, shroud, rotor);
  return g;
}

/**
 * Machined brass analog pressure dial with warm parchment dial face and live oscillating 3D needle.
 */
export function pressureGauge(radius: number, accent: string | number = 0xd8a66c) {
  const g = new THREE.Group();
  const brassMat = mat(0xb2b5b8, { metalness: 0.62, roughness: 0.34 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.12, 8, 28), brassMat);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, radius * 0.38, 22), mat(0x1a2947, { metalness: 0.45, roughness: 0.42 }));
  cup.rotation.x = Math.PI / 2;
  cup.position.z = -radius * 0.18;
  const accentHex = typeof accent === "number" ? `#${accent.toString(16).padStart(6, "0")}` : accent;
  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.94, 24),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(128, 128, (ctx) => {
        ctx.fillStyle = "#ece6da";
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = "#111C33";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(64, 64, 54, Math.PI * 0.78, Math.PI * 2.22);
        ctx.stroke();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(64, 64, 44, Math.PI * 1.1, Math.PI * 2.1);
        ctx.stroke();
      }),
      toneMapped: false,
    }),
  );
  dialFace.position.z = 0.012;
  const needlePivot = new THREE.Group();
  needlePivot.userData.gaugeNeedle = true;
  needlePivot.position.z = 0.018;
  const needle = box(radius * 0.7, radius * 0.08, 0.012, mat(0x091122, { roughness: 0.4 }));
  needle.position.x = radius * 0.3;
  needlePivot.add(needle);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, 0.025, 10), brassMat);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.022;
  g.add(cup, rim, dialFace, needlePivot, pin);
  return g;
}

/**
 * Bank-vault mechanical handwheel with outer torus grip, 4 radial spokes, and protruding crank handles.
 */
export function vaultWheel(radius: number, brassMat: THREE.Material) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.12, 10, 28), brassMat);
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, radius * 0.28, 14), brassMat);
  boss.rotation.x = Math.PI / 2;
  g.add(ring, boss);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const spoke = box(radius * 1.88, radius * 0.12, radius * 0.1, brassMat);
    spoke.rotation.z = a;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.075, radius * 0.075, radius * 0.26, 8), brassMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92, radius * 0.14);
    g.add(spoke, grip);
  }
  return g;
}

/**
 * Recessed diagnostic LED status strip with crisp instanced indicator pips (1 draw call).
 */
export function statusBar(count: number, spacing: number, colors: readonly (string | number)[]) {
  const g = new THREE.Group();
  const w = Math.max(0.14, count * spacing + 0.08);
  g.add(box(w, 0.048, 0.026, mat(0x1a2947, { metalness: 0.45, roughness: 0.44 })));
  const safeCount = Math.max(1, count);
  const inst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.015, 8, 8),
    glow(0xffffff, 0.95),
    safeCount,
  );
  inst.userData.noShadowCast = true;
  inst.frustumCulled = false;
  const barColors: number[] = [];
  const barCoords: [number, number, number][] = [];
  const c = new THREE.Color();
  const m = new THREE.Matrix4();
  for (let i = 0; i < safeCount; i += 1) {
    const x = -((safeCount - 1) * spacing) / 2 + i * spacing;
    const hex = c.set(colors[i % colors.length]).getHex();
    barColors.push(hex);
    barCoords.push([x, 0, 0.016]);
    m.makeTranslation(x, 0, 0.016);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, c);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.userData.statusBarColors = barColors;
  inst.userData.statusBarCoords = barCoords;
  g.add(inst);
  return g;
}

/**
 * Single-pass collector animating cooling fans, analog dial needles, and LED strips without per-frame traversal.
 */
export function createKineticAnimator(root: THREE.Object3D): (time: number) => void {
  const fanRotors: THREE.Object3D[] = [];
  const gaugeNeedles: THREE.Object3D[] = [];
  const statusLeds: THREE.Mesh[] = [];
  const statusBars: { mesh: THREE.InstancedMesh; colors: number[]; coords: [number, number, number][] }[] = [];
  const spinZList: { obj: THREE.Object3D; speed: number }[] = [];
  const spinYList: { obj: THREE.Object3D; speed: number }[] = [];
  const pulseGlows: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj.userData.fanRotor) fanRotors.push(obj);
    if (obj.userData.gaugeNeedle) gaugeNeedles.push(obj);
    if (obj.userData.statusLed !== undefined && obj instanceof THREE.Mesh) statusLeds.push(obj);
    if (
      obj instanceof THREE.InstancedMesh &&
      Array.isArray(obj.userData.statusBarColors) &&
      Array.isArray(obj.userData.statusBarCoords)
    ) {
      statusBars.push({
        mesh: obj,
        colors: obj.userData.statusBarColors as number[],
        coords: obj.userData.statusBarCoords as [number, number, number][],
      });
    }
    if (typeof obj.userData.spinZ === "number") spinZList.push({ obj, speed: obj.userData.spinZ as number });
    if (typeof obj.userData.spinY === "number") spinYList.push({ obj, speed: obj.userData.spinY as number });
    if (obj.userData.pulseGlow && obj instanceof THREE.Mesh) pulseGlows.push(obj);
  });
  const sMat = new THREE.Matrix4();
  const sPos = new THREE.Vector3();
  const sQuat = new THREE.Quaternion();
  const sScale = new THREE.Vector3();
  const sCol = new THREE.Color();
  return (time: number) => {
    for (let i = 0; i < fanRotors.length; i += 1) {
      fanRotors[i].rotation.y = time * 5.2 + i * 0.8;
    }
    for (let i = 0; i < gaugeNeedles.length; i += 1) {
      gaugeNeedles[i].rotation.z = -0.35 + Math.sin(time * 2.1 + i * 1.3) * 0.44 + Math.sin(time * 5.4 + i) * 0.08;
    }
    for (let i = 0; i < statusLeds.length; i += 1) {
      const led = statusLeds[i];
      const idx = (led.userData.statusLed as number) ?? i;
      const w = 0.5 + 0.5 * Math.sin(time * 4.2 - idx * 0.85);
      led.scale.setScalar(0.86 + 0.24 * w);
      const m = led.material as THREE.MeshBasicMaterial;
      m.opacity = 0.48 + 0.5 * w;
    }
    for (let b = 0; b < statusBars.length; b += 1) {
      const bar = statusBars[b];
      for (let i = 0; i < bar.coords.length; i += 1) {
        const w = 0.5 + 0.5 * Math.sin(time * 4.2 - i * 0.85);
        const [x, y, z] = bar.coords[i];
        sPos.set(x, y, z);
        sScale.setScalar(0.86 + 0.24 * w);
        sMat.compose(sPos, sQuat, sScale);
        bar.mesh.setMatrixAt(i, sMat);
        sCol.setHex(bar.colors[i]).multiplyScalar(0.5 + 0.5 * w);
        bar.mesh.setColorAt(i, sCol);
      }
      bar.mesh.instanceMatrix.needsUpdate = true;
      if (bar.mesh.instanceColor) bar.mesh.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < spinZList.length; i += 1) {
      spinZList[i].obj.rotation.z = time * spinZList[i].speed + i * 0.6;
    }
    for (let i = 0; i < spinYList.length; i += 1) {
      spinYList[i].obj.rotation.y = time * spinYList[i].speed + i * 0.6;
    }
    for (let i = 0; i < pulseGlows.length; i += 1) {
      const m = pulseGlows[i].material as THREE.MeshBasicMaterial;
      m.opacity = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(time * 3.1 + i * 0.9));
    }
  };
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

export function label(text: string, w: number, h: number, o: LabelOptions = {}) {
  const map = canvasTexture(Math.round(w * PX), Math.round(h * PX), (ctx) => paintLabel(ctx, text, w, h, o));
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }),
  );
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

export function face(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void) {
  return canvasTexture(Math.round(w * PX), Math.round(h * PX), (ctx) => draw(ctx, w * PX, h * PX));
}

let sharedPlinthShadow: THREE.CanvasTexture | null = null;
function getPlinthShadowTexture() {
  if (!sharedPlinthShadow) {
    const tex = canvasTexture(96, 96, (ctx) => {
      const g = ctx.createRadialGradient(48, 48, 8, 48, 48, 46);
      g.addColorStop(0, "rgba(17,28,51,0.56)");
      g.addColorStop(0.6, "rgba(17,28,51,0.25)");
      g.addColorStop(1, "rgba(17,28,51,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
    });
    tex.userData = { ...tex.userData, shared: true };
    sharedPlinthShadow = tex;
  }
  return sharedPlinthShadow;
}

export function plinth(width: number, depth: number, tint: number) {
  const g = new THREE.Group();
  g.userData.plinth = true;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.05, depth + 0.95),
    new THREE.MeshBasicMaterial({ map: getPlinthShadowTexture(), transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  shadow.userData.noShadowCast = true;
  const skirt = box(width + 0.18, 0.05, depth + 0.18, mat(0x1a2947, { metalness: 0.4, roughness: 0.48 }));
  skirt.position.y = 0.025;
  const brassMat = mat(0xd8a66c, { metalness: 0.64, roughness: 0.32 });
  const reveal = box(width + 0.05, 0.018, depth + 0.05, brassMat);
  reveal.position.y = 0.058;
  const base = beveledSlab(width, depth, 0.16, 0.14, mat(0x1a2947, { metalness: 0.38, roughness: 0.42 }));
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.142;
  base.userData.shadowReceiver = true;
  const top = box(width - 0.1, 0.025, depth - 0.1, mat(0x36383b, { metalness: 0.32, roughness: 0.4 }));
  top.position.y = 0.232;
  top.userData.shadowReceiver = true;
  const deckInlay = box(Math.max(0.4, width - 0.64), 0.008, Math.max(0.4, depth - 0.54), mat(0x36383b, { metalness: 0.4, roughness: 0.42 }));
  deckInlay.position.y = 0.246;
  deckInlay.userData.shadowReceiver = true;
  const kickplate = box(width - 0.16, 0.016, 0.02, brassMat);
  kickplate.position.set(0, 0.088, depth / 2 + 0.016);
  const floorHalo = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.6, depth + 0.5), glow(tint, 0.14));
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.y = 0.006;
  floorHalo.userData.noShadowCast = true;
  const coveBar = box(width - 0.18, 0.022, 0.025, glow(tint, 0.72));
  coveBar.position.set(0, 0.028, depth / 2 + 0.095);
  coveBar.userData.noShadowCast = true;
  g.add(shadow, floorHalo, skirt, coveBar, reveal, base, top, deckInlay, kickplate);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bracketX = box(0.16, 0.13, 0.024, brassMat);
      bracketX.position.set(sx * (width / 2 - 0.08), 0.14, sz * (depth / 2 + 0.008));
      const bracketZ = box(0.024, 0.13, 0.16, brassMat);
      bracketZ.position.set(sx * (width / 2 + 0.008), 0.14, sz * (depth / 2 - 0.08));
      g.add(bracketX, bracketZ);
    }
  }

  for (const fx of [-width / 2 - 0.01, width / 2 + 0.01]) {
    for (const vz of [-depth * 0.24, 0, depth * 0.24]) {
      const vent = box(0.024, 0.055, 0.16, brassMat);
      vent.position.set(fx, 0.135, vz);
      g.add(vent);
    }
  }

  for (const ax of [-width * 0.28, width * 0.28]) {
    const hatch = box(0.68, 0.095, 0.026, mat(0x1a2947, { metalness: 0.34, roughness: 0.5 }));
    hatch.position.set(ax, 0.12, depth / 2 + 0.01);
    const hatchTrim = box(0.7, 0.016, 0.03, brassMat);
    hatchTrim.position.set(ax, 0.165, depth / 2 + 0.01);
    g.add(hatch, hatchTrim);
  }

  const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.018, 12);
  const grommetGeo = new THREE.TorusGeometry(0.045, 0.01, 6, 16);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cap = box(0.12, 0.034, 0.12, brassMat);
      cap.position.set(sx * (width / 2 - 0.09), 0.236, sz * (depth / 2 - 0.09));
      const bolt = new THREE.Mesh(boltGeo, brassMat);
      bolt.position.set(sx * (width / 2 - 0.09), 0.26, sz * (depth / 2 - 0.09));
      const grommet = new THREE.Mesh(grommetGeo, brassMat);
      grommet.rotation.x = Math.PI / 2;
      grommet.position.set(sx * (width * 0.36), 0.252, sz * (depth * 0.32));
      const cornerPip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glow(tint, 0.88));
      cornerPip.position.set(sx * (width * 0.36), 0.258, sz * (depth * 0.32));
      cornerPip.userData.noShadowCast = true;
      g.add(cap, bolt, grommet, cornerPip);
    }
  }
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.1, 0.035), glow(tint, 0.95));
  lip.position.set(0, 0.195, depth / 2 + 0.004);
  lip.userData.noShadowCast = true;
  g.add(lip);
  return g;
}

/**
 * Compact museum annex pedestal (top deck at y = 0.36m) for sidecar equipment
 * beside main exhibit tables. Marked as `plinth` so batching preserves its brass trim.
 */
export function annexPedestal(width: number, depth: number, tint: number) {
  const g = new THREE.Group();
  g.userData.plinth = true;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.34, depth + 0.34),
    new THREE.MeshBasicMaterial({ map: getPlinthShadowTexture(), transparent: true, opacity: 0.52, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  shadow.userData.noShadowCast = true;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.24, depth + 0.24), glow(tint, 0.18));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.006;
  halo.userData.noShadowCast = true;

  const navyDark = mat(0x1a2947, { metalness: 0.42, roughness: 0.46 });
  const navyBody = mat(0x1A2947, { metalness: 0.38, roughness: 0.44 });
  const deckSteel = mat(0x36383b, { metalness: 0.36, roughness: 0.38 });
  const brassMat = mat(0xd8a66c, { metalness: 0.66, roughness: 0.3 });

  const skirt = box(width + 0.12, 0.06, depth + 0.12, navyDark);
  skirt.position.y = 0.03;
  const reveal = box(width + 0.04, 0.02, depth + 0.04, brassMat);
  reveal.position.y = 0.068;
  const body = beveledSlab(width, depth, 0.25, 0.1, navyBody);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.195;
  body.userData.shadowReceiver = true;
  const topDeck = box(width - 0.08, 0.032, depth - 0.08, deckSteel);
  topDeck.position.y = 0.344;
  topDeck.userData.shadowReceiver = true;

  const frontCove = box(width - 0.16, 0.022, 0.022, glow(tint, 0.85));
  frontCove.position.set(0, 0.035, depth / 2 + 0.064);
  frontCove.userData.noShadowCast = true;
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.14, 0.032), glow(tint, 0.9));
  lip.position.set(0, 0.285, depth / 2 + 0.006);
  lip.userData.noShadowCast = true;

  g.add(shadow, halo, skirt, reveal, body, topDeck, frontCove, lip);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cap = box(0.09, 0.036, 0.09, brassMat);
      cap.position.set(sx * (width / 2 - 0.06), 0.342, sz * (depth / 2 - 0.06));
      const rib = box(0.026, 0.22, 0.026, brassMat);
      rib.position.set(sx * (width / 2 - 0.03), 0.195, sz * (depth / 2 - 0.03));
      g.add(cap, rib);
    }
  }
  return g;
}

/**
 * Grounded armored brass-and-steel umbilical power/data raceway linking an annex pedestal into the main plinth.
 */
export function umbilicalConduit(fromX: number, toX: number, z: number, tint: number): THREE.Group {
  const g = new THREE.Group();
  g.userData.plinth = true;
  const minX = Math.min(fromX, toX);
  const maxX = Math.max(fromX, toX);
  const midX = (minX + maxX) / 2;
  const span = Math.abs(maxX - minX) + 0.14;

  const housing = box(span, 0.036, 0.18, mat(0x1a2947, { metalness: 0.45, roughness: 0.44 }));
  housing.position.set(midX, 0.022, z);
  housing.userData.shadowReceiver = true;

  const coreStrip = box(Math.max(0.1, span - 0.08), 0.012, 0.048, glow(tint, 0.78));
  coreStrip.position.set(midX, 0.044, z);
  coreStrip.userData.noShadowCast = true;
  g.add(housing, coreStrip);

  const clampMat = mat(0xb2b5b8, { metalness: 0.68, roughness: 0.3 });
  for (const frac of [0.18, 0.5, 0.82]) {
    const clamp = box(0.065, 0.044, 0.21, clampMat);
    clamp.position.set(lerp(minX, maxX, frac), 0.024, z);
    g.add(clamp);
  }
  return g;
}

/**
 * Beveled anodized monitor enclosure with brushed brass rails, VESA rear mount hub, cooling fins, and visor hood.
 */
export function monitorHousing(w: number, h: number, d = 0.08, accent: THREE.ColorRepresentation = 0xd8a66c) {
  const g = new THREE.Group();
  const body = beveledSlab(w + 0.12, h + 0.12, d, 0.06, mat(0x1a2947, { metalness: 0.36, roughness: 0.54 }));
  const bezel = beveledSlab(w + 0.15, h + 0.15, d * 0.45, 0.07, mat(0x36383b, { metalness: 0.4, roughness: 0.48 }));
  bezel.position.z = d * 0.14;
  const brassMat = mat(0xb2b5b8, { metalness: 0.56, roughness: 0.38 });
  const topTrim = box(w + 0.16, 0.02, d * 0.55, brassMat);
  topTrim.position.set(0, h / 2 + 0.075, d * 0.14);
  const hood = box(w + 0.16, 0.022, 0.11, mat(0x1a2947, { metalness: 0.34, roughness: 0.62 }));
  hood.position.set(0, h / 2 + 0.088, d * 0.45);
  const botTrim = box(w + 0.16, 0.026, d * 0.6, mat(0x36383b, { metalness: 0.44, roughness: 0.46 }));
  botTrim.position.set(0, -h / 2 - 0.072, d * 0.14);
  const vesa = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(0.14, h * 0.15), Math.min(0.16, h * 0.18), 0.06, 16), mat(0x36383b, { metalness: 0.5, roughness: 0.4 }));
  vesa.rotation.x = Math.PI / 2;
  vesa.position.z = -d / 2 - 0.02;
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), glow(accent, 0.95));
  led.position.set(w / 2 - 0.08, -h / 2 - 0.036, d / 2 + 0.005);
  g.add(body, bezel, topTrim, hood, botTrim, vesa, led);

  for (let i = -1; i <= 1; i += 1) {
    const fin = box(w * 0.62, 0.022, 0.024, mat(0x1a2947, { metalness: 0.48, roughness: 0.38 }));
    fin.position.set(0, i * (h * 0.16), -d / 2 - 0.012);
    g.add(fin);
  }
  return g;
}

/**
 * Ergonomic workstation keyboard deck with backlit mechanical key matrix and glass trackpad.
 */
export function keyboardDeck(w: number, d: number, accent: string | number = 0xd8a66c) {
  const g = new THREE.Group();
  const tray = box(w, 0.03, d, mat(0x1a2947, { metalness: 0.5, roughness: 0.38 }));
  const palmLip = box(w + 0.01, 0.016, 0.04, mat(0xb2b5b8, { metalness: 0.64, roughness: 0.32 }));
  palmLip.position.set(0, 0.01, d / 2 - 0.02);
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.06, d - 0.05),
    new THREE.MeshBasicMaterial({
      map: face(w - 0.06, d - 0.05, (ctx, cw, ch) => {
        ctx.fillStyle = "#091122";
        ctx.fillRect(0, 0, cw, ch);
        const keyRows = 4;
        const keyCols = 11;
        const kw = (cw * 0.66) / keyCols;
        const kh = (ch * 0.68) / keyRows;
        ctx.fillStyle = "#3D5478";
        for (let r = 0; r < keyRows; r += 1) {
          for (let c = 0; c < keyCols; c += 1) {
            ctx.fillRect(cw * 0.04 + c * kw, ch * 0.1 + r * kh, kw * 0.8, kh * 0.76);
          }
        }
        fillRR(ctx, cw * 0.18, ch * 0.78, cw * 0.38, ch * 0.12, 4, "#3D5478");
        fillRR(ctx, cw * 0.74, ch * 0.14, cw * 0.22, ch * 0.72, 6, "#1A2947");
        ctx.strokeStyle = typeof accent === "number" ? `#${accent.toString(16).padStart(6, "0")}` : accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(cw * 0.74, ch * 0.14, cw * 0.22, ch * 0.72);
      }),
      toneMapped: false,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.017;
  g.add(tray, palmLip, surface);
  return g;
}

/**
 * Braided conduit cable running smoothly along a 3D CatmullRomCurve3 with brass ferrules.
 */
export function cableBundle(points: THREE.Vector3[], radius = 0.022, color: THREE.ColorRepresentation = 0x1a2947) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, radius, 8),
    mat(color, { metalness: 0.45, roughness: 0.42 }),
  );
  g.add(tube);
  const ferruleGeo = new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.045, 10);
  const ferruleMat = mat(0xb2b5b8, { metalness: 0.74, roughness: 0.28 });
  for (const pt of [points[0], points[points.length - 1]]) {
    const f = new THREE.Mesh(ferruleGeo, ferruleMat);
    f.position.copy(pt);
    g.add(f);
  }
  return g;
}

/**
 * Museum glass vitrine with 4 brushed-metal mullions and upper/lower brass frame collars.
 */
export function glassVitrine(w: number, h: number, d: number, tint: THREE.ColorRepresentation) {
  const g = new THREE.Group();
  const geometry = new THREE.BoxGeometry(w, h, d);
  const glass = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      color: tint,
      transparent: true,
      opacity: 0.1,
      roughness: 0.24,
      metalness: 0,
      clearcoat: 0.26,
      depthWrite: false,
    }),
  );
  const wire = edges(geometry, tint, 0.85);
  g.add(glass, wire);

  const mullionMat = mat(0x1a2947, { metalness: 0.68, roughness: 0.3 });
  const mullionGeo = new THREE.BoxGeometry(0.036, h + 0.02, 0.036);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(mullionGeo, mullionMat);
      m.position.set(sx * (w / 2 - 0.01), 0, sz * (d / 2 - 0.01));
      g.add(m);
    }
  }
  const brassMat = mat(0xb2b5b8, { metalness: 0.72, roughness: 0.28 });
  for (const sy of [-1, 1]) {
    const railF = box(w + 0.02, 0.025, 0.03, brassMat);
    railF.position.set(0, sy * (h / 2), d / 2);
    g.add(railF);
  }
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, Math.min(w, h) * 0.65),
    new THREE.MeshBasicMaterial({ color: 0xf7f8fa, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  sheen.position.set(-w * 0.26, h * 0.14, d / 2 + 0.004);
  sheen.rotation.z = -0.45;
  g.add(sheen);
  return g;
}

/**
 * Brushed-chrome U-handle pull for server blades and sealed artifact cartridges.
 */
export function rackHandle(span = 0.14) {
  const g = new THREE.Group();
  const chrome = mat(0xb2b5b8, { metalness: 0.85, roughness: 0.2 });
  const bar = box(span, 0.022, 0.022, chrome);
  bar.position.z = 0.032;
  g.add(bar);
  for (const sx of [-1, 1]) {
    const leg = box(0.02, 0.022, 0.034, chrome);
    leg.position.set(sx * (span / 2 - 0.01), 0, 0.016);
    g.add(leg);
  }
  return g;
}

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
 * Museum plinth plaque displaying role label ("AKSI" / "HASIL") and short title
 * without any legacy video timer.
 */
export function plaque(title: string, roleTag: string | null, tint: number, side: 1 | -1 = 1) {
  const g = new THREE.Group();
  g.userData.plinth = true;
  const w = 1.95;
  const h = 0.32;
  const cleanTitle = title.replace(/^(?:Yang Anda (?:Lakukan|Dapatkan)|What You (?:Do|Get)):\s*/i, "");
  const shortTag = roleTag
    ? /what you do|action/i.test(roleTag)
      ? "ACTION"
      : /what you get|output/i.test(roleTag)
        ? "OUTPUT"
        : /lakukan|aksi/i.test(roleTag)
          ? "AKSI"
          : /dapatkan|hasil/i.test(roleTag)
            ? "HASIL"
            : roleTag
    : null;
  const plate = new THREE.Group();
  plate.add(box(w, h, 0.03, mat(0x1a2947, { metalness: 0.14, roughness: 0.78 })));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), glow(tint, 1));
  dot.position.set(-w / 2 + 0.11, 0.04, 0.018);
  const titleW = shortTag ? w - 0.72 : w - 0.34;
  const name = label(cleanTitle, titleW, h - 0.08, { size: 0.54, weight: 700, align: "left" });
  name.position.set(-w / 2 + 0.2 + titleW / 2, 0.03, 0.017);
  plate.add(dot, name);
  if (shortTag) {
    const tagColor = shortTag === "AKSI" || shortTag === "ACTION" ? "#D8A66C" : "#6AA8FF";
    const meta = label(shortTag, 0.48, h - 0.1, { size: 0.46, mono: true, color: tagColor, align: "right" });
    meta.position.set(w / 2 - 0.28, 0.03, 0.017);
    plate.add(meta);
  }
  plate.rotation.x = -0.55;
  const legMat = mat(0x1a2947, { metalness: 0.6, roughness: 0.3 });
  for (const x of [-0.66, 0.66]) {
    const leg = box(0.035, 0.44, 0.035, legMat);
    leg.position.set(x, -0.34, 0.06);
    g.add(leg);
  }
  g.add(plate);
  g.position.set(side * 1.55, 0.64, 0.96);
  return g;
}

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
  const steel = mat(0x36383b, { metalness: 0.42, roughness: 0.48 });
  const dark = mat(0x1a2947, { metalness: 0.34, roughness: 0.54 });
  const brass = mat(0xd8a66c, { metalness: 0.58, roughness: 0.36 });
  const paper = mat(0xece6da, { roughness: 0.94 });

  const frame = box(w + 0.09, h + 0.09, 0.045, dark);
  frame.position.set(0, 0.86 + h / 2, -0.012);
  const boardBacking = box(w, h, 0.036, paper);
  boardBacking.position.y = 0.86 + h / 2;
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: face(w, h, draw), roughness: 0.94, metalness: 0 }),
  );
  boardFace.position.set(0, 0.86 + h / 2, 0.019);
  boardFace.userData.noShadowCast = true;
  const clampBar = box(w + 0.11, 0.055, 0.065, brass);
  clampBar.position.set(0, 0.86 + h + 0.04, 0);
  const trim = box(w + 0.07, 0.026, 0.055, glow(tint, 0.85));
  trim.position.set(0, 0.835, 0.012);
  const rearStrut = box(0.045, 0.92, 0.045, steel);
  rearStrut.rotation.x = 0.28;
  rearStrut.position.set(0, 0.45, -0.18);
  g.add(frame, boardBacking, boardFace, clampBar, trim, rearStrut);

  const spanX = Math.max(0.22, w * 0.32);
  for (const lx of [-spanX, spanX]) {
    const post = box(0.045, 0.84, 0.045, steel);
    post.position.set(lx, 0.42, -0.045);
    const foot = box(0.14, 0.028, 0.24, dark);
    foot.position.set(lx, 0.014, -0.045);
    const cornerCap = box(0.08, 0.08, 0.055, brass);
    cornerCap.position.set(Math.sign(lx) * (w / 2 + 0.02), 0.86 + h + 0.01, -0.01);
    g.add(post, foot, cornerCap);
  }
  const brace = box(spanX * 2 + 0.05, 0.036, 0.036, brass);
  brace.position.set(0, 0.28, -0.045);
  g.add(brace);

  g.rotation.x = -0.06;
  g.position.set(side * 3.45, 0, 0.25);
  return g;
}

/**
 * Create floating game icons hovering above clickable exhibit hotspots when `showMarkers` is true.
 * Uses explicit `markerPos` when supplied so animated parts never bounce the waypoint marker erratically.
 */
export function attachMarkers(
  group: THREE.Group,
  hotspots: readonly Hotspot[],
  showMarkers = true,
): FloatingMarker[] {
  if (!showMarkers) return [];
  const assets = createMarkerAssets();
  return hotspots.map((h) => {
    const pos = h.markerPos ? new THREE.Vector3(...h.markerPos) : markerPositionAbove(h.object);
    const marker = createFloatingMarker({ id: h.id, role: h.role, icon: h.icon, position: pos, assets });
    group.add(marker.group);
    return marker;
  });
}
