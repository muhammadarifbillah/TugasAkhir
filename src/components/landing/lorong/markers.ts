/**
 * Game-style 3D floating markers for interactive corridor objects.
 * Each marker floats gently above its physical 3D prop (or Stage 5 lectern),
 * distinguishes Action ("Yang Anda Lakukan") vs Output ("Yang Anda Dapatkan"),
 * reacts smoothly on hover, and displays a check badge once inspected.
 */
import * as THREE from "three";
import type { HotspotRole, MarkerIcon } from "./content";

export interface FloatingMarker {
  id: string;
  role: HotspotRole;
  icon: MarkerIcon;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  baseY: number;
  readonly phase: number;
  isHovered(): boolean;
  isDimmed(): boolean;
  detachLocalEffects(): void;
  setHovered(hovered: boolean): void;
  setVisited(visited: boolean): void;
  setDimmed(dimmed: boolean): void;
  update(time: number, dt: number, still: boolean): void;
}

type MarkerState = "idle" | "hover" | "visited" | "visited-hover";

const GOLD = "#D8A66C";
const FOIL = "#E4D7B9";
const EMERALD = "#6AA8FF";
const NAVY = "#091122";
const DEEP = "#111C33";
const IVORY = "#F4F7FC";

function drawOctagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.86, cy - r * 0.56);
  ctx.lineTo(cx + r * 0.78, cy + r * 0.25);
  ctx.lineTo(cx, cy + r * 0.96);
  ctx.lineTo(cx - r * 0.78, cy + r * 0.25);
  ctx.lineTo(cx - r * 0.86, cy - r * 0.56);
  ctx.closePath();
}

function drawGlyph(ctx: CanvasRenderingContext2D, icon: MarkerIcon, cx: number, cy: number, ink: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (icon) {
    case "brief": {
      ctx.strokeRect(-22, -26, 44, 52);
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(12, -10);
      ctx.moveTo(-12, 2);
      ctx.lineTo(12, 2);
      ctx.moveTo(-12, 14);
      ctx.lineTo(4, 14);
      ctx.stroke();
      break;
    }
    case "checklist":
    case "findings": {
      for (let i = -1; i <= 1; i += 1) {
        const y = i * 16;
        ctx.strokeRect(-24, y - 6, 12, 12);
        ctx.beginPath();
        ctx.moveTo(-4, y);
        ctx.lineTo(24, y);
        ctx.stroke();
      }
      break;
    }
    case "spec": {
      ctx.strokeRect(-26, -20, 52, 40);
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.lineTo(26, -6);
      ctx.moveTo(-14, 8);
      ctx.lineTo(14, 8);
      ctx.stroke();
      break;
    }
    case "vault":
    case "seal": {
      ctx.strokeRect(-22, -4, 44, 30);
      ctx.beginPath();
      ctx.arc(0, -6, 14, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 11, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "stack": {
      for (let i = -1; i <= 1; i += 1) {
        const y = i * 15;
        ctx.beginPath();
        ctx.moveTo(0, y - 9);
        ctx.lineTo(26, y);
        ctx.lineTo(0, y + 9);
        ctx.lineTo(-26, y);
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    case "routes":
    case "git": {
      ctx.beginPath();
      ctx.arc(-16, -16, 6, 0, Math.PI * 2);
      ctx.arc(-16, 18, 6, 0, Math.PI * 2);
      ctx.arc(18, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.lineTo(-16, 12);
      ctx.moveTo(-10, -14);
      ctx.lineTo(12, -2);
      ctx.stroke();
      break;
    }
    case "screen":
    case "preview": {
      ctx.strokeRect(-26, -20, 52, 36);
      ctx.beginPath();
      ctx.moveTo(-10, 24);
      ctx.lineTo(10, 24);
      ctx.moveTo(0, 16);
      ctx.lineTo(0, 24);
      ctx.stroke();
      break;
    }
    case "diagram": {
      ctx.strokeRect(-24, -22, 18, 14);
      ctx.strokeRect(6, -22, 18, 14);
      ctx.strokeRect(-9, 10, 18, 14);
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(6, -15);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 10);
      ctx.stroke();
      break;
    }
    case "server":
    case "database": {
      for (let i = -1; i <= 1; i += 1) {
        const y = i * 16;
        ctx.strokeRect(-24, y - 6, 48, 12);
        ctx.beginPath();
        ctx.arc(14, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "shield": {
      drawShield(ctx, 0, 2, 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9, 2);
      ctx.lineTo(-2, 10);
      ctx.lineTo(11, -6);
      ctx.stroke();
      break;
    }
    case "threat": {
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.lineTo(26, 21);
      ctx.lineTo(-26, 21);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 14, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "code": {
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-10, 14);
      ctx.moveTo(10, -14);
      ctx.lineTo(24, 0);
      ctx.lineTo(10, 14);
      ctx.moveTo(4, -18);
      ctx.lineTo(-4, 18);
      ctx.stroke();
      break;
    }
    case "filter": {
      ctx.beginPath();
      ctx.moveTo(-26, -20);
      ctx.lineTo(26, -20);
      ctx.lineTo(7, 2);
      ctx.lineTo(7, 22);
      ctx.lineTo(-7, 22);
      ctx.lineTo(-7, 2);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "radar": {
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, -14);
      ctx.stroke();
      break;
    }
    case "gauge": {
      ctx.beginPath();
      ctx.arc(0, 8, 24, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(15, -7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "formula": {
      ctx.beginPath();
      ctx.moveTo(16, -20);
      ctx.lineTo(-14, -20);
      ctx.lineTo(2, 0);
      ctx.lineTo(-14, 20);
      ctx.lineTo(16, 20);
      ctx.stroke();
      break;
    }
    case "book": {
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(-24, -22);
      ctx.lineTo(-24, 16);
      ctx.lineTo(0, 22);
      ctx.lineTo(24, 16);
      ctx.lineTo(24, -22);
      ctx.closePath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 22);
      ctx.stroke();
      break;
    }
    case "archive": {
      ctx.strokeRect(-24, -18, 48, 38);
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(24, -6);
      ctx.moveTo(-7, 7);
      ctx.lineTo(7, 7);
      ctx.stroke();
      break;
    }
    case "badge": {
      ctx.beginPath();
      ctx.arc(0, -6, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9, 10);
      ctx.lineTo(-12, 26);
      ctx.lineTo(0, 20);
      ctx.lineTo(12, 26);
      ctx.lineTo(9, 10);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

const markerTextureCache = new Map<string, THREE.CanvasTexture>();

function paintMarkerTexture(icon: MarkerIcon, role: HotspotRole, state: MarkerState): THREE.CanvasTexture {
  const cacheKey = `${icon}|${role}|${state}`;
  const cached = markerTextureCache.get(cacheKey);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 192, 192);
    const hovered = state === "hover" || state === "visited-hover";
    const visited = state === "visited" || state === "visited-hover";
    const cx = 96;
    const cy = 84;
    const radius = 64;

    const rimColor = hovered ? (role === "action" ? FOIL : "#93C0FF") : role === "action" ? GOLD : EMERALD;
    const bgFill = hovered ? (role === "action" ? DEEP : "#1A2947") : role === "action" ? NAVY : DEEP;
    const glyphInk = hovered ? IVORY : role === "action" ? FOIL : "#EDF3FC";

    // Outer halo ring on hover
    if (hovered) {
      ctx.save();
      ctx.strokeStyle = rimColor;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 4;
      if (role === "action") drawOctagon(ctx, cx, cy, radius + 12);
      else drawShield(ctx, cx, cy, radius + 12);
      ctx.stroke();
      ctx.restore();
    }

    // Main medallion body
    if (role === "action") drawOctagon(ctx, cx, cy, radius);
    else drawShield(ctx, cx, cy, radius);
    ctx.fillStyle = bgFill;
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = hovered ? 6.5 : 5;
    ctx.stroke();

    // Fine inner keyline
    ctx.save();
    ctx.globalAlpha = hovered ? 0.55 : 0.28;
    if (role === "action") drawOctagon(ctx, cx, cy, radius - 9);
    else drawShield(ctx, cx, cy, radius - 9);
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    drawGlyph(ctx, icon, cx, cy, glyphInk);

    // Downward pointer arrow aiming cleanly at the 3D object beneath
    ctx.beginPath();
    ctx.moveTo(cx - 16, 154);
    ctx.lineTo(cx, 174);
    ctx.lineTo(cx + 16, 154);
    ctx.closePath();
    ctx.fillStyle = rimColor;
    ctx.fill();

    // Small emerald check pip when already inspected
    if (visited) {
      ctx.beginPath();
      ctx.arc(146, 36, 17, 0, Math.PI * 2);
      ctx.fillStyle = EMERALD;
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(138, 36);
      ctx.lineTo(144, 42);
      ctx.lineTo(155, 30);
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { ...tex.userData, shared: true };
  markerTextureCache.set(cacheKey, tex);
  return tex;
}

export function markerPositionAbove(object: THREE.Object3D, extraY = 0.52): THREE.Vector3 {
  object.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(object);
  if (bounds.isEmpty()) return new THREE.Vector3(0, 1.8, 0);
  const center = bounds.getCenter(new THREE.Vector3());
  return new THREE.Vector3(center.x, bounds.max.y + extraY, center.z);
}

let seedCounter = 0;

function tetherTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.28, "rgba(255,255,255,0.85)");
    grad.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MarkerSharedAssets {
  ringGeo: THREE.RingGeometry;
  outerRingGeo: THREE.RingGeometry;
  tetherGeo: THREE.CylinderGeometry;
  hitGeo: THREE.SphereGeometry;
  tetherTex: THREE.CanvasTexture;
  hitMat: THREE.MeshBasicMaterial;
}

let cachedMarkerAssets: MarkerSharedAssets | null = null;

function getSharedMarkerAssets(): MarkerSharedAssets {
  if (!cachedMarkerAssets) {
    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 24);
    const outerRingGeo = new THREE.RingGeometry(0.27, 0.315, 8);
    const tetherGeo = new THREE.CylinderGeometry(0.008, 0.015, 0.52, 6, 1, true);
    const hitGeo = new THREE.SphereGeometry(0.44, 8, 8);
    const tetherTex = tetherTexture();
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    ringGeo.userData = { ...ringGeo.userData, shared: true };
    outerRingGeo.userData = { ...outerRingGeo.userData, shared: true };
    tetherGeo.userData = { ...tetherGeo.userData, shared: true };
    hitGeo.userData = { ...hitGeo.userData, shared: true };
    tetherTex.userData = { ...tetherTex.userData, shared: true };
    hitMat.userData = { ...hitMat.userData, shared: true };
    cachedMarkerAssets = { ringGeo, outerRingGeo, tetherGeo, hitGeo, tetherTex, hitMat };
  }
  return cachedMarkerAssets;
}

export function createMarkerAssets(): MarkerSharedAssets {
  return getSharedMarkerAssets();
}

export function createFloatingMarker(opts: {
  id: string;
  role: HotspotRole;
  icon: MarkerIcon;
  position: THREE.Vector3;
  assets?: MarkerSharedAssets;
}): FloatingMarker {
  const shared = opts.assets ?? getSharedMarkerAssets();
  const phase = (seedCounter++ * 1.17) % (Math.PI * 2);
  const group = new THREE.Group();
  group.position.copy(opts.position);
  group.userData.markerGroup = opts.id;

  const spriteMat = new THREE.SpriteMaterial({
    map: paintMarkerTexture(opts.icon, opts.role, "idle"),
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.68, 0.68, 1);
  group.add(sprite);

  const ringColor = opts.role === "action" ? GOLD : EMERALD;
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Mesh(shared.ringGeo, ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.34;
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const outerHalo = new THREE.Mesh(shared.outerRingGeo, outerRingMat);
  outerHalo.rotation.x = -Math.PI / 2;
  outerHalo.position.y = -0.34;
  const tetherMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    map: shared.tetherTex,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const tether = new THREE.Mesh(shared.tetherGeo, tetherMat);
  tether.position.y = -0.58;
  group.add(halo, outerHalo, tether);

  // Invisible sphere kept visible=true so Raycaster reliably picks clicks on the icon.
  const hitMesh = new THREE.Mesh(shared.hitGeo, shared.hitMat);
  hitMesh.userData.markerId = opts.id;
  group.add(hitMesh);

  let hovered = false;
  let visited = false;
  let dimmed = false;
  let effectsDetached = false;
  let scaleNow = 1;

  const syncMap = () => {
    const state: MarkerState = visited ? (hovered ? "visited-hover" : "visited") : hovered ? "hover" : "idle";
    spriteMat.map = paintMarkerTexture(opts.icon, opts.role, state);
    spriteMat.needsUpdate = true;
  };

  return {
    id: opts.id,
    role: opts.role,
    icon: opts.icon,
    group,
    hitMesh,
    baseY: opts.position.y,
    phase,
    isHovered: () => hovered,
    isDimmed: () => dimmed,
    detachLocalEffects() {
      if (effectsDetached) return;
      effectsDetached = true;
      group.remove(halo, outerHalo, tether);
      ringMat.dispose();
      outerRingMat.dispose();
      tetherMat.dispose();
    },
    setHovered(next) {
      if (hovered === next) return;
      hovered = next;
      syncMap();
    },
    setVisited(next) {
      if (visited === next) return;
      visited = next;
      syncMap();
    },
    setDimmed(next) {
      dimmed = next;
      group.visible = !dimmed;
    },
    update(time, dt, still) {
      if (dimmed) return;
      const targetScale = hovered ? 1.24 : 1;
      const step = dt > 0 ? 1 - Math.exp(-dt * 12) : 1;
      scaleNow += (targetScale - scaleNow) * (still ? 1 : step);
      sprite.scale.set(0.68 * scaleNow, 0.68 * scaleNow, 1);

      const bob = still ? 0 : Math.sin(time * 2.4 + phase) * 0.055;
      sprite.position.y = bob;

      if (effectsDetached) return;
      const pulse = still ? 0.45 : hovered ? 0.9 : 0.35 + 0.25 * Math.sin(time * 3 + phase);
      ringMat.opacity = pulse;
      outerRingMat.opacity = still ? 0.28 : hovered ? 0.85 : 0.22 + 0.18 * Math.cos(time * 3 + phase);
      tetherMat.opacity = hovered ? 0.65 : 0.36;
      const rScale = hovered ? 1.28 : still ? 1 : 1 + 0.14 * Math.sin(time * 3 + phase);
      halo.scale.setScalar(rScale);
      outerHalo.scale.setScalar(hovered ? 1.32 : still ? 1 : 1 + 0.1 * Math.cos(time * 2.4 + phase));
      if (!still) {
        outerHalo.rotation.z = -time * (hovered ? 1.9 : 0.7) + phase;
      }
    },
  };
}

function isEffectivelyVisible(obj: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
    if (!cur.visible) return false;
  }
  return true;
}

/**
 * Instanced batch renderer collapsing per-marker halos and light tethers into 3 shared draw calls.
 */
export function createMarkerEffectBatch(
  scene: THREE.Scene,
  markers: readonly FloatingMarker[],
): { update(time: number, still: boolean): void } {
  if (markers.length === 0) return { update() {} };
  for (const m of markers) m.detachLocalEffects();

  const shared = getSharedMarkerAssets();
  const baseAdditiveMat = (map?: THREE.Texture) =>
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(map ? { map } : {}),
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

  const innerHaloMesh = new THREE.InstancedMesh(shared.ringGeo, baseAdditiveMat(), markers.length);
  innerHaloMesh.frustumCulled = false;
  innerHaloMesh.userData.noShadowCast = true;

  const outerHaloMesh = new THREE.InstancedMesh(shared.outerRingGeo, baseAdditiveMat(), markers.length);
  outerHaloMesh.frustumCulled = false;
  outerHaloMesh.userData.noShadowCast = true;

  const tetherMesh = new THREE.InstancedMesh(shared.tetherGeo, baseAdditiveMat(shared.tetherTex), markers.length);
  tetherMesh.frustumCulled = false;
  tetherMesh.userData.noShadowCast = true;

  scene.add(innerHaloMesh, outerHaloMesh, tetherMesh);

  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const mTmp = new THREE.Matrix4();
  const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const qOuter = new THREE.Quaternion();
  const qId = new THREE.Quaternion();
  const eOuter = new THREE.Euler();
  const pWorld = new THREE.Vector3();
  const pTmp = new THREE.Vector3();
  const sTmp = new THREE.Vector3();
  const cTmp = new THREE.Color();
  let hadVisible = true;

  return {
    update(time, still) {
      let anyVisible = false;
      for (let i = 0; i < markers.length; i += 1) {
        const m = markers[i];
        if (!isEffectivelyVisible(m.group)) {
          if (hadVisible) {
            innerHaloMesh.setMatrixAt(i, zeroMat);
            outerHaloMesh.setMatrixAt(i, zeroMat);
            tetherMesh.setMatrixAt(i, zeroMat);
          }
          continue;
        }
        anyVisible = true;
        m.group.updateWorldMatrix(true, false);
        m.group.getWorldPosition(pWorld);
        const hovered = m.isHovered();
        const phase = m.phase;
        const baseHex = m.role === "action" ? 0x6aa8ff : 0x5fbf8f;

        const rScale = hovered ? 1.28 : still ? 1 : 1 + 0.14 * Math.sin(time * 3 + phase);
        const innerAlpha = still ? 0.45 : hovered ? 0.9 : 0.35 + 0.25 * Math.sin(time * 3 + phase);
        pTmp.set(pWorld.x, pWorld.y - 0.34, pWorld.z);
        sTmp.setScalar(rScale);
        mTmp.compose(pTmp, qFlat, sTmp);
        innerHaloMesh.setMatrixAt(i, mTmp);
        cTmp.setHex(baseHex).multiplyScalar(innerAlpha);
        innerHaloMesh.setColorAt(i, cTmp);

        const oScale = hovered ? 1.32 : still ? 1 : 1 + 0.1 * Math.cos(time * 2.4 + phase);
        const oRotZ = still ? phase : -time * (hovered ? 1.9 : 0.7) + phase;
        const outerAlpha = still ? 0.28 : hovered ? 0.85 : 0.22 + 0.18 * Math.cos(time * 3 + phase);
        eOuter.set(-Math.PI / 2, 0, oRotZ);
        qOuter.setFromEuler(eOuter);
        sTmp.setScalar(oScale);
        mTmp.compose(pTmp, qOuter, sTmp);
        outerHaloMesh.setMatrixAt(i, mTmp);
        cTmp.setHex(baseHex).multiplyScalar(outerAlpha);
        outerHaloMesh.setColorAt(i, cTmp);

        const tetherAlpha = hovered ? 0.65 : 0.36;
        pTmp.set(pWorld.x, pWorld.y - 0.58, pWorld.z);
        sTmp.set(1, 1, 1);
        mTmp.compose(pTmp, qId, sTmp);
        tetherMesh.setMatrixAt(i, mTmp);
        cTmp.setHex(baseHex).multiplyScalar(tetherAlpha);
        tetherMesh.setColorAt(i, cTmp);
      }

      innerHaloMesh.visible = anyVisible;
      outerHaloMesh.visible = anyVisible;
      tetherMesh.visible = anyVisible;
      if (anyVisible || hadVisible) {
        if (anyVisible) {
          innerHaloMesh.instanceMatrix.needsUpdate = true;
          outerHaloMesh.instanceMatrix.needsUpdate = true;
          tetherMesh.instanceMatrix.needsUpdate = true;
          if (innerHaloMesh.instanceColor) innerHaloMesh.instanceColor.needsUpdate = true;
          if (outerHaloMesh.instanceColor) outerHaloMesh.instanceColor.needsUpdate = true;
          if (tetherMesh.instanceColor) tetherMesh.instanceColor.needsUpdate = true;
        }
      }
      hadVisible = anyVisible;
    },
  };
}
