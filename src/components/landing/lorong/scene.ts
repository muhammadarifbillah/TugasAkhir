/**
 * "Lorong Bukti" 3D Scene Engine:
 * Grand Heritage Gallery with unrestricted end-to-end free walk, seamless portal loop,
 * game-style floating interactive icons over 30 clickable physical objects,
 * and 360-degree close-up inspection. Zero runtime video decoding.
 */
import * as THREE from "three";
import { batchStaticExhibit, mergeBucketMeshes } from "./batch";
import { createBook } from "./book";
import type { Look } from "./controls";
import { detailOf, type HotspotRole, type MarkerIcon } from "./content";
import { COPY, type Lang } from "./copy";
import { EXHIBITS, type Exhibit } from "./exhibits";
import { attachMarkers } from "./exhibits/kit";
import { BOOKS, chase, CORRIDOR, exposureFor, lateral, LIGHT, zoneAtZ } from "./facts";
import { TEMPER } from "./palette";
import { createHoverBeaconMaterial, createLivingDustMaterial } from "./shaders";
import { createMarkerEffectBatch } from "./markers";
import { createSentinelDrone } from "./sentinel";
import {
  buildBackdrop,
  buildBanner,
  buildDressing,
  buildLecterns,
  buildPreview,
  buildRoom,
  buildThreshold,
  EXHIBIT_X,
  LECTERNS,
  radialTexture,
  ROOM_H,
  STATION_Z,
  type BackdropQuad,
} from "./room";

export { TEMPER, TEMPER_C } from "./palette";

export interface InspectInfo {
  id: string;
  station: number;
  side: -1 | 1;
  role: HotspotRole;
  x: number;
}

export interface HoverTarget {
  id: string;
  kind: "hotspot" | "lectern";
  role: HotspotRole;
}

export interface Lorong {
  setEntered(entered: boolean): void;
  /** World-space Z coordinate along corridor [-95.5 .. +25.5]. Set `instant=true` on seamless portal wraps. */
  setZ(z: number, instant?: boolean): void;
  getZ(): number;
  setLook(look: Look): void;
  setStrafe(x: number): void;
  heading(): number;
  onFacing(cb: (back: boolean) => void): void;
  setStill(still: boolean): void;
  setAnimPaused(paused: boolean): void;
  press(nx: number, ny: number): "book" | "room";
  drag(dx: number, dy: number): void;
  release(): Look;
  cancel(): void;
  click(nx: number, ny: number): boolean;
  hover(nx: number, ny: number): HoverTarget | null;
  inspectById(id: string): void;
  read(index: number | null): void;
  onRead(cb: (index: number | null, side: -1 | 1 | null) => void): void;
  openBook(): void;
  closeBook(): void;
  flipBook(dir: -1 | 1): number;
  onBookChange(cb: (spread: number) => void): void;
  closeInspect(): void;
  onInspect(cb: (info: InspectInfo | null) => void): void;
  triggerSimulation(id: string, tint?: number): boolean;
  setSealedStages(sealed: readonly boolean[]): void;
  getPose(): { z: number; x: number; yaw: number };
  setYaw(yawRadians: number): void;
  info(): { calls: number; triangles: number; fps: number; frameMs: number };
  resize(): void;
  destroy(): void;
}

function createHeritageEnvScene() {
  const env = new THREE.Scene();
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(60, 32, 80),
    new THREE.MeshBasicMaterial({ color: 0x111c33, side: THREE.BackSide }),
  );
  const skyPanelMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fc });
  const ribMat = new THREE.MeshBasicMaterial({ color: 0x111c33 });
  const goldCoveMat = new THREE.MeshBasicMaterial({ color: 0x93c0ff });
  const coolFillMat = new THREE.MeshBasicMaterial({ color: 0x7ba7e8 });
  const floorBounceMat = new THREE.MeshBasicMaterial({ color: 0x1a2947 });
  env.add(shell);
  // Louvered overhead skylight bays + warm gold edge trim reflectors for realistic metallic specular highlights
  for (const pz of [-26, -12, 2, 16, 28]) {
    for (const bladeZ of [-2.2, 2.2]) {
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), skyPanelMat);
      sky.position.set(0, 15.5, pz + bladeZ);
      sky.rotation.x = Math.PI / 2;
      env.add(sky);
    }
    for (const gx of [-4.6, 4.6]) {
      const brassStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 5.2), goldCoveMat);
      brassStrip.position.set(gx, 14.8, pz);
      brassStrip.rotation.x = Math.PI / 2;
      env.add(brassStrip);
    }
  }
  for (const sx of [-1, 1]) {
    const cove = new THREE.Mesh(new THREE.PlaneGeometry(68, 2.4), goldCoveMat);
    cove.position.set(sx * 29.2, 7.2, 0);
    cove.rotation.y = -sx * (Math.PI / 2);
    const corniceHairline = new THREE.Mesh(new THREE.PlaneGeometry(68, 0.85), goldCoveMat);
    corniceHairline.position.set(sx * 29.2, 11.8, 0);
    corniceHairline.rotation.y = -sx * (Math.PI / 2);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(68, 4.4), coolFillMat);
    fill.position.set(sx * 29.2, -2.4, 0);
    fill.rotation.y = -sx * (Math.PI / 2);
    env.add(cove, corniceHairline, fill);
    for (const rz of [-24, -12, 0, 12, 24]) {
      const rib = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 22), ribMat);
      rib.position.set(sx * 29.0, 2.0, rz);
      rib.rotation.y = -sx * (Math.PI / 2);
      env.add(rib);
    }
  }
  const bounce = new THREE.Mesh(new THREE.PlaneGeometry(58, 78), floorBounceMat);
  bounce.position.set(0, -15.5, 0);
  bounce.rotation.x = -Math.PI / 2;
  env.add(bounce);
  return env;
}

export function createLorong(canvas: HTMLCanvasElement, lang: Lang = "id"): Lorong {
  const copy = COPY[lang];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let currentDpr = maxDpr;
  renderer.setPixelRatio(currentDpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHT.exposure;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111c33);
  scene.fog = new THREE.Fog(0x111c33, 42, 130);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envSource = createHeritageEnvScene();
  const envTarget = pmrem.fromScene(envSource, 0.025);
  envSource.traverse((obj) => {
    const m = obj as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) mat.dispose();
  });
  scene.environment = envTarget.texture;
  scene.environmentIntensity = LIGHT.env;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 160);
  const target = new THREE.Vector3();

  const roomAnim = buildRoom(scene, copy.ui.releaseExit, copy.ui.entranceLabel);

  const dressingAnim = buildDressing(
    scene,
    copy.beats.map((beat, i) => ({ tint: TEMPER[i], nist: beat.nist, iso: beat.iso })),
  );
  const sentinel = createSentinelDrone(scene);

  const beats = copy.beats;
  const banners = beats.map((_, i) => {
    const prev = beats[i - 1];
    return buildBanner(
      scene,
      i,
      { kicker: beats[i].kicker, title: beats[i].title },
      prev ? { kicker: prev.kicker, title: prev.title } : { kicker: "00 / 05", title: copy.ui.entranceLabel },
      TEMPER[i],
    );
  });

  const chromeRoot = new THREE.Group();
  scene.add(chromeRoot);
  const chromeTarget = chromeRoot as unknown as THREE.Scene;

  const stationChrome: THREE.Object3D[][] = beats.map(() => []);
  const previews = beats.map((beat, i) => {
    const built = buildPreview(
      chromeTarget,
      i,
      { label: copy.ui.nextStage, kicker: beat.kicker, title: beat.title, chips: [beat.artifact, beat.left.title, beat.right.title] },
      TEMPER[i],
    );
    stationChrome[i].push(...built.cullables);
    return built;
  });
  beats.forEach((_, i) => stationChrome[i].push(...buildThreshold(chromeTarget, i, TEMPER[i])));

  interface Placed {
    exhibit: Exhibit;
    side: -1 | 1;
    station: number;
  }
  const backdropRadial = radialTexture();
  const backdropQuads: BackdropQuad[] = [];
  const exhibits: Placed[][] = EXHIBITS.map((pair, st) => {
    const placed: Placed[] = [];
    pair.forEach((build, i) => {
      const side = i === 0 ? -1 : 1;
      const beat = copy.beats[st];
      const roleTag = side < 0 ? copy.scene.actionTag : copy.scene.outputTag;
      const plateMesh = buildBackdrop(
        chromeTarget,
        side,
        STATION_Z[st],
        TEMPER[st],
        st,
        side < 0 ? beat.left.title : beat.right.title,
        roleTag,
        backdropRadial,
        backdropQuads,
      );
      if (plateMesh) stationChrome[st].push(plateMesh);
      if (!build) return;
      const exhibit = build(copy.scene, side < 0 ? beat.left.title : beat.right.title, { showMarkers: true });
      exhibit.group.position.set(side * EXHIBIT_X, 0, STATION_Z[st]);
      exhibit.group.rotation.y = -side * (Math.PI / 2);
      exhibit.update(exhibit.rest);
      scene.add(exhibit.group);
      batchStaticExhibit(exhibit);
      placed.push({ exhibit, side, station: st });
    });
    return placed;
  });

  if (backdropQuads.length > 0) {
    const backdropWashMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: backdropRadial,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      backdropQuads.length,
    );
    backdropWashMesh.userData.noShadowCast = true;
    backdropWashMesh.frustumCulled = false;
    const bPos = new THREE.Vector3();
    const bQuat = new THREE.Quaternion();
    const bScale = new THREE.Vector3();
    const bMat = new THREE.Matrix4();
    const bCol = new THREE.Color();
    backdropQuads.forEach((q, idx) => {
      bPos.set(q.x, q.y, q.z);
      bQuat.setFromEuler(new THREE.Euler(q.rotX, q.rotY, 0, "YXZ"));
      bScale.set(q.sx, q.sy, 1);
      bMat.compose(bPos, bQuat, bScale);
      backdropWashMesh.setMatrixAt(idx, bMat);
      bCol.setHex(q.hex).multiplyScalar(q.opacity);
      backdropWashMesh.setColorAt(idx, bCol);
    });
    if (backdropWashMesh.instanceColor) backdropWashMesh.instanceColor.needsUpdate = true;
    scene.add(backdropWashMesh);
  }

  const staticChrome: THREE.Mesh[] = [];
  chromeRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material;
    if (
      ((mat instanceof THREE.MeshStandardMaterial && !mat.bumpMap) || mat instanceof THREE.MeshBasicMaterial) &&
      !mat.transparent &&
      !mat.map
    ) {
      staticChrome.push(mesh);
    }
  });
  const mergedChrome = mergeBucketMeshes(chromeRoot, staticChrome, {
    removeEmptyParents: false,
    coalesceByProperties: true,
    coalesceVertexColors: true,
  });
  for (const m of mergedChrome) m.userData.noShadowCast = true;

  // Glare-free multi-source overhead museum lighting + soft fixed bay fills (zero forward camera lights)
  const hemi = new THREE.HemisphereLight(0xf4f2ec, 0x1a2947, LIGHT.hemi);
  const ambient = new THREE.AmbientLight(0xf4f2ec, 0.28);
  scene.add(hemi, ambient);

  const spots = ([-1, 1] as const).map((side) => {
    const spot = new THREE.SpotLight(0xf4f7fc, 0, 22, LIGHT.spotAngle, LIGHT.spotPenumbra, 1.6);
    spot.position.set(side * (EXHIBIT_X - 0.15), ROOM_H - 0.2, 0);
    spot.target.position.set(side * EXHIBIT_X, 0.2, 0);
    scene.add(spot, spot.target);
    return spot;
  });
  const topWashFront = new THREE.DirectionalLight(0xf4f2ec, 0.58);
  topWashFront.position.set(3.8, 6.95, 22);
  topWashFront.target.position.set(0, 0.4, 12);
  topWashFront.castShadow = true;
  topWashFront.shadow.mapSize.set(1024, 1024);
  topWashFront.shadow.camera.near = 0.5;
  topWashFront.shadow.camera.far = 22;
  topWashFront.shadow.camera.left = -9.5;
  topWashFront.shadow.camera.right = 9.5;
  topWashFront.shadow.camera.top = 11;
  topWashFront.shadow.camera.bottom = -11;
  topWashFront.shadow.bias = -0.0005;
  topWashFront.shadow.normalBias = 0.03;
  const topWashBack = new THREE.DirectionalLight(0xf4f2ec, 0.42);
  topWashBack.position.set(-5, 16, -98);
  topWashBack.target.position.set(0, 0, -30);
  scene.add(topWashFront, topWashFront.target, topWashBack, topWashBack.target);

  const BAY_ANCHORS = [16, -4, -28, -52, -76] as const;
  const bayFills = [0, 1].map((idx) => {
    const bayFill = new THREE.PointLight(0xfff3de, LIGHT.fillMax * 0.58, 32, 1.4);
    bayFill.position.set(0, ROOM_H - 1.35, BAY_ANCHORS[idx]);
    scene.add(bayFill);
    return bayFill;
  });

  // Stage 5: 6 Hand-Over Lectern Books + Floating Game Icons above each lectern
  const lecterns = buildLecterns(scene, copy.scene.deliverables);
  const lean = 0.3;
  const lecternMarkersContainer = new THREE.Group();
  scene.add(lecternMarkersContainer);

  const books = BOOKS.map((def, i) => {
    const spot = LECTERNS[i];
    const book = createBook(def);
    const normal = new THREE.Vector3(-spot.side * Math.cos(lean), Math.sin(lean), 0);
    const right = new THREE.Vector3(0, 0, spot.side);
    const up = new THREE.Vector3().crossVectors(normal, right);
    book.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
    book.group.scale.setScalar(1.15);
    book.group.position.set(spot.x, spot.y, spot.z).addScaledVector(normal, 0.2).addScaledVector(up, 0.72);
    scene.add(book.group);
    return { book, normal, right, up, side: spot.side, lectern: lecterns[i], id: def.id };
  });

  const lecternHotspots = books.map((b, i) => {
    const spot = LECTERNS[i];
    const role: HotspotRole = i < 3 ? "action" : "output";
    const icon: MarkerIcon = i < 3 ? "book" : (["archive", "git", "badge"] as const)[i - 3];
    return {
      object: b.book.group,
      id: b.id,
      role,
      icon,
      markerPos: [spot.x - spot.side * 0.12, 3.05, spot.z] as const,
    };
  });
  const lecternMarkers = attachMarkers(lecternMarkersContainer, lecternHotspots, true);

  // Index all 30 interactive markers cleanly for fast hover/click lookups
  interface MarkerEntry {
    id: string;
    station: number;
    side: -1 | 1;
    role: HotspotRole;
    kind: "hotspot" | "lectern";
    marker: ReturnType<typeof attachMarkers>[number];
    exhibit?: Exhibit;
    targetObj: THREE.Object3D;
    lecternIndex?: number;
  }
  const allEntries: MarkerEntry[] = [];
  for (const row of exhibits) {
    for (const placed of row) {
      placed.exhibit.markers.forEach((marker, idx) => {
        const hs = placed.exhibit.hotspots?.[idx];
        allEntries.push({
          id: marker.id,
          station: placed.station,
          side: placed.side,
          role: marker.role,
          kind: "hotspot",
          marker,
          exhibit: placed.exhibit,
          targetObj: hs?.object ?? placed.exhibit.group,
        });
      });
    }
  }
  lecternMarkers.forEach((marker, i) => {
    allEntries.push({
      id: marker.id,
      station: 4,
      side: books[i].side,
      role: marker.role,
      kind: "lectern",
      marker,
      targetObj: books[i].book.group,
      lecternIndex: i,
    });
  });

  const markerEffects = createMarkerEffectBatch(
    scene,
    allEntries.map((e) => e.marker),
  );

  const bookPivot = new THREE.Vector3();
  let reading: number | null = null;
  let lastRead = 0;
  let readK = 0;
  let bookListener: ((spread: number) => void) | null = null;
  let readListener: ((index: number | null, side: -1 | 1 | null) => void) | null = null;
  const activeBook = () => (reading === null ? null : books[reading].book);
  const notifyBook = () => bookListener?.(activeBook()?.spread() ?? 0);

  // GPU-animated twinkling luminous bokeh atmospheric motes
  const dustCount = 360;
  const positions = new Float32Array(dustCount * 3);
  const phases = new Float32Array(dustCount);
  const sizes = new Float32Array(dustCount);
  const colors = new Float32Array(dustCount * 3);
  const goldMote = new THREE.Color(0xf4f7fc);
  const ivoryMote = new THREE.Color(0xf4f7fc);
  const emeraldMote = new THREE.Color(0x93c0ff);
  for (let i = 0; i < dustCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 15;
    positions[i * 3 + 1] = 0.45 + Math.random() * 6.2;
    positions[i * 3 + 2] = CORRIDOR.zFront - 2 - Math.random() * 122;
    phases[i] = Math.random();
    sizes[i] = 0.065 + Math.random() * 0.09;
    const rollTone = i % 10;
    const tone = rollTone === 9 ? emeraldMote : rollTone >= 7 ? ivoryMote : goldMote;
    tone.toArray(colors, i * 3);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  dustGeometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  dustGeometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  dustGeometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  const livingDustMat = createLivingDustMaterial(currentDpr);
  const livingDust = new THREE.Points(dustGeometry, livingDustMat);
  livingDust.frustumCulled = false;
  livingDust.userData.noShadowCast = true;
  scene.add(livingDust);
  const baseSpotColor = new THREE.Color(0xf4f7fc);
  const stageTintColor = new THREE.Color();
  const blendedSpotColor = new THREE.Color();
  const baseBgColor = new THREE.Color(0x1a2947);
  const wantBgColor = new THREE.Color(0x1a2947);
  const moodStageColor = new THREE.Color();

  // Corridor movement state
  let entered = false;
  let targetZ: number = CORRIDOR.heroZ;
  let shownZ: number = CORRIDOR.heroZ;
  let exposure: number = LIGHT.exposure;
  let strafeX = 0;
  let shownStrafeX = 0;
  let prevShownStrafeX = 0;
  let look: Look = 0;
  let yaw = 0;
  let yawTarget = 0;
  let prevYawFrame = 0;
  let roll = 0;
  let facingBack = false;
  let facingCb: ((back: boolean) => void) | null = null;
  let mode: "book" | "room" | null = null;
  let dragFrom = 0;
  let dragFromY = 0;
  let pitchDrag = 0;
  let pitch = 0;
  let grabbedSide: "left" | "right" = "right";
  let still = false;
  let animPaused = false;
  let animClock = 0;
  let rush = 0;
  let lastCamZ: number = CORRIDOR.heroZ;
  let hoveredId: string | null = null;
  let hoveredSide: -1 | 0 | 1 = 0;
  let hoveredRole: HotspotRole = "action";
  let hoveredTargetObj: THREE.Object3D | null = null;
  let spotSideBias = 0;
  const visitedIds = new Set<string>();

  const hoverBeaconMat = createHoverBeaconMaterial();
  const hoverBeacon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hoverBeaconMat);
  hoverBeacon.rotation.x = -Math.PI / 2;
  hoverBeacon.position.y = 0.024;
  hoverBeacon.visible = false;
  hoverBeacon.userData.noShadowCast = true;
  scene.add(hoverBeacon);

  let beaconActive = false;
  let beaconIntensity = 0;
  let beaconScale = 2.0;
  let beaconWantScale = 2.0;
  const beaconWantPos = new THREE.Vector3(0, 0.024, 0);
  const beaconWorldCenter = new THREE.Vector3(0, 1.4, 0);
  const beaconBox = new THREE.Box3();
  const beaconCenter = new THREE.Vector3();
  const beaconSize = new THREE.Vector3();
  const beaconTint = new THREE.Color(0x6aa8ff);
  const stationSimBoost = new Float32Array(5);
  const stationSimClock = new Float32Array(5);
  const simBox = new THREE.Box3();
  const simCenter = new THREE.Vector3();

  const setBeaconTarget = (targetObj: THREE.Object3D | null, role: HotspotRole) => {
    if (!targetObj) {
      beaconActive = false;
      return;
    }
    targetObj.updateMatrixWorld(true);
    beaconBox.setFromObject(targetObj);
    if (beaconBox.isEmpty()) {
      beaconActive = false;
      return;
    }
    beaconBox.getCenter(beaconCenter);
    beaconBox.getSize(beaconSize);
    beaconWantPos.set(beaconCenter.x, 0.024, beaconCenter.z);
    beaconWorldCenter.set(beaconCenter.x, Math.max(0.9, beaconCenter.y), beaconCenter.z);
    beaconWantScale = Math.max(1.55, Math.min(3.3, Math.max(beaconSize.x, beaconSize.z) + 0.62));
    beaconTint.setHex(role === "action" ? 0x6aa8ff : 0x5fbf8f);
    if (!beaconActive) {
      hoverBeacon.position.copy(beaconWantPos);
      beaconScale = beaconWantScale;
    }
    beaconActive = true;
  };

  interface InspectTarget {
    id: string;
    station: number;
    side: -1 | 1;
    role: HotspotRole;
    exhibit: Exhibit;
    targetObj: THREE.Object3D;
    x: number;
  }
  let inspecting: InspectTarget | null = null;
  let lastInspect: InspectTarget | null = null;
  let inspectK = 0;
  let spin = 0;
  let spinTarget = 0;
  let inspectCb: ((info: InspectInfo | null) => void) | null = null;
  const posI = new THREE.Vector3();
  const tgtI = new THREE.Vector3();
  const cachedPosI = new THREE.Vector3();
  const cachedTgtI = new THREE.Vector3();

  const emitInspect = () => {
    inspectCb?.(
      inspecting
        ? { id: inspecting.id, station: inspecting.station, side: inspecting.side, role: inspecting.role, x: inspecting.x }
        : null,
    );
  };
  const endInspect = () => {
    if (!inspecting) return;
    inspecting = null;
    spinTarget = 0;
    setBeaconTarget(hoveredTargetObj, hoveredRole);
    emitInspect();
  };

  let visible = true;
  let disposed = false;
  let frames = 0;
  let totalFrames = 0;
  let dprEvalFrames = 0;
  let fastDprStreak = 0;
  let lastDprChangeAt = 0;
  let fps = 0;
  let fpsWindow = 0;
  let frameMs = 0;
  const t0 = performance.now();
  const elapsed = () => (performance.now() - t0) / 1000;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  visibility.observe(canvas);

  const eye = new THREE.Vector3();
  const bookEye = new THREE.Vector3();
  const bookLook = new THREE.Vector3();
  const bookWant = new THREE.Vector3();

  const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const steer = (from: number, to: number) => {
    let t = to;
    while (t - from > Math.PI) t -= Math.PI * 2;
    while (t - from < -Math.PI) t += Math.PI * 2;
    return t;
  };

  const inspectPose = (it: InspectTarget) => {
    const turn = turntables.get(it.exhibit);
    const savedY = turn ? turn.rotation.y : 0;
    if (turn) turn.rotation.y = 0;
    it.exhibit.group.rotation.y = baseRot(it.side);
    it.targetObj.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(it.targetObj);
    const center = bounds.isEmpty()
      ? it.exhibit.group.position.clone().add(new THREE.Vector3(0, 2, 0))
      : bounds.getCenter(new THREE.Vector3());
    const size = bounds.isEmpty() ? new THREE.Vector3(2.4, 2.4, 2.4) : bounds.getSize(new THREE.Vector3());
    if (turn) turn.rotation.y = savedY;
    const span = Math.max(2.1, size.x, size.y, size.z);
    const dist = Math.min(6.4, Math.max(3.9, span * 1.15));
    // Place subject cleanly opposite the card (if click < 0, card is right, shift camera slightly right so object renders left).
    const cardOnRight = it.x < 0 ? 1 : -1;
    const sideShift = cardOnRight * 0.95;
    posI.set(center.x - it.side * dist, Math.max(1.68, Math.min(3.45, center.y + 0.32)), center.z + it.side * sideShift);
    tgtI.set(center.x, Math.max(1.05, center.y), center.z + it.side * sideShift * 0.85);
  };

  const baseRot = (side: -1 | 1) => -side * (Math.PI / 2);
  const turntables = new WeakMap<Exhibit, THREE.Group>();
  const turntableFor = (exhibit: Exhibit) => {
    const built = turntables.get(exhibit);
    if (built) return built;
    const turn = new THREE.Group();
    exhibit.group.add(turn);
    for (const child of [...exhibit.group.children]) {
      if (child !== turn && !child.userData.plinth && !child.userData.markerGroup) turn.add(child);
    }
    turntables.set(exhibit, turn);
    return turn;
  };

  const within = (node: THREE.Object3D, root: THREE.Object3D) => {
    for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
    return false;
  };

  const nearbyMarkers = () =>
    allEntries.filter((e) => e.marker.group.visible && Math.abs(shownZ - STATION_Z[e.station]) < 32);

  const pickMarker = (nx: number, ny: number): MarkerEntry | null => {
    if (!entered || reading !== null || inspecting !== null) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const candidates = nearbyMarkers();
    const hits = raycaster.intersectObjects(
      candidates.map((e) => e.marker.hitMesh),
      false,
    );
    const first = hits[0];
    if (!first) return null;
    const id = first.object.userData.markerId as string | undefined;
    return candidates.find((e) => e.id === id) ?? null;
  };

  const pickProp = (nx: number, ny: number): MarkerEntry | null => {
    if (!entered) return null;
    const nearby = exhibits.flat().filter((p) => p.exhibit.group.visible && Math.abs(shownZ - STATION_Z[p.station]) < 26);
    if (nearby.length === 0) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(
      nearby.map((p) => p.exhibit.group),
      true,
    );
    for (const hit of hits) {
      if (hit.object.userData.markerId) continue;
      for (const { exhibit, side, station } of nearby) {
        if (!within(hit.object, exhibit.group)) continue;
        const spot = exhibit.hotspots?.find((h) => within(hit.object, h.object)) ?? exhibit.hotspots?.[0];
        if (!spot) continue;
        const found = allEntries.find((e) => e.id === spot.id);
        if (found) return found;
        return {
          id: spot.id,
          station,
          side,
          role: spot.role,
          kind: "hotspot",
          marker: exhibit.markers[0],
          exhibit,
          targetObj: spot.object,
        };
      }
    }
    return null;
  };

  const pickLectern = (nx: number, ny: number) => {
    if (!entered || Math.abs(shownZ - STATION_Z[4]) > 22) return -1;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const [first] = raycaster.intersectObjects(
      books.flatMap((b) => [b.lectern, b.book.group]),
      true,
    );
    if (!first) return -1;
    return books.findIndex((b) => within(first.object, b.lectern) || within(first.object, b.book.group));
  };

  const markVisited = (id: string) => {
    visitedIds.add(id);
    const entry = allEntries.find((e) => e.id === id);
    entry?.marker.setVisited(true);
  };

  const read = (next: number | null) => {
    if (next === reading) return;
    if (reading !== null) books[reading].book.close();
    reading = next;
    if (next !== null) {
      endInspect();
      markVisited(books[next].id);
      look = books[next].side;
      yawTarget = steer(yaw, look * (Math.PI / 2));
    }
    readListener?.(reading, reading === null ? null : books[reading].side);
    notifyBook();
  };

  const openInspectEntry = (entry: MarkerEntry, clickX: number) => {
    if (entry.kind === "lectern" && entry.lecternIndex !== undefined) {
      read(entry.lecternIndex);
      return;
    }
    if (!entry.exhibit) return;
    markVisited(entry.id);
    const same = inspecting && inspecting.id === entry.id;
    inspecting = {
      id: entry.id,
      station: entry.station,
      side: entry.side,
      role: entry.role,
      exhibit: entry.exhibit,
      targetObj: entry.targetObj,
      x: clickX,
    };
    if (!same) {
      spin = 0;
      spinTarget = 0;
    }
    look = entry.side;
    yawTarget = steer(yaw, entry.side * (Math.PI / 2));
    // Walk close enough along Z if clicked from slightly up/down the corridor
    if (Math.abs(shownZ - STATION_Z[entry.station]) > 7) targetZ = STATION_Z[entry.station];
    inspectPose(inspecting);
    cachedPosI.copy(posI);
    cachedTgtI.copy(tgtI);
    setBeaconTarget(entry.targetObj, entry.role);
    emitInspect();
  };

  const shadowScaleVec = new THREE.Vector3();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    const opaqueStd = mats.some(
      (m) => (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) && !m.transparent,
    );
    if (!opaqueStd) return;
    if (mesh.userData.shadowReceiver) mesh.receiveShadow = true;
    if (!mesh.userData.noShadowCast && !(mesh.geometry instanceof THREE.PlaneGeometry)) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const radius = mesh.geometry.boundingSphere?.radius ?? 0;
      mesh.getWorldScale(shadowScaleVec);
      const maxScale = Math.max(Math.abs(shadowScaleVec.x), Math.abs(shadowScaleVec.y), Math.abs(shadowScaleVec.z));
      if (radius * maxScale >= 0.36) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    }
  });

  let lastNow = 0;
  let lastShadowSnapZ = Number.NaN;
  let warmupShadowFrames = 0;
  let shadowTick = 0;
  let prevShadowEntered = entered;
  let prevShadowInspectId: string | null = null;
  let prevShadowReading: number | null = reading;

  const frame = () => {
    if (disposed || !visible) return;
    const renderStart = performance.now();
    const now = elapsed();
    const dt = Math.min(0.05, Math.max(0, now - lastNow));
    lastNow = now;
    const ease = (perFrameAt60: number) => 1 - (1 - perFrameAt60) ** (dt * 60);
    frames += 1;
    if (now - fpsWindow >= 1) {
      fps = frames / (now - fpsWindow);
      frames = 0;
      fpsWindow = now;
    }

    if (!still && !animPaused) animClock += dt;

    shownZ = still ? targetZ : shownZ + chase(targetZ - shownZ, dt);
    const camZ = shownZ;
    shownStrafeX = still ? strafeX : shownStrafeX + (strafeX - shownStrafeX) * ease(0.18);

    exposure += (exposureFor(inspecting !== null) - exposure) * ease(0.12);
    renderer.toneMappingExposure = exposure;

    const speed = Math.abs(camZ - lastCamZ) / Math.max(dt, 1 / 240);
    lastCamZ = camZ;
    const wantRush = still || !entered ? 0 : Math.min(1, speed / 15);
    rush += (wantRush - rush) * ease(0.2);

    const fov = 50 + 4.5 * rush;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    yaw = still ? yawTarget : yaw + (yawTarget - yaw) * ease(mode === "room" ? 0.24 : 0.11);
    pitch = still ? pitchDrag : pitch + (pitchDrag - pitch) * ease(mode === "room" ? 0.22 : 0.09);
    const round = Math.abs(wrapAngle(yaw)) > 2.35;
    if (round !== facingBack) {
      facingBack = round;
      facingCb?.(facingBack);
    }

    const strafeVel = (shownStrafeX - prevShownStrafeX) / Math.max(dt, 1 / 240);
    const yawVel = (yaw - prevYawFrame) / Math.max(dt, 1 / 240);
    prevShownStrafeX = shownStrafeX;
    prevYawFrame = yaw;
    const wantRoll =
      still || !entered || inspecting !== null || reading !== null || animPaused
        ? 0
        : Math.max(-0.011, Math.min(0.011, -strafeVel * 0.0022 - yawVel * 0.0035));
    roll = still ? 0 : roll + (wantRoll - roll) * ease(0.14);

    const faceX = Math.sin(yaw);
    if (!entered) {
      eye.set(1.9, 3.45, camZ);
      target.set(-0.7, 2.25, camZ - 14);
    } else {
      const lean = -faceX * 1.35 * Math.abs(faceX);
      const idleBreathY = still || animPaused || inspecting || reading !== null ? 0 : Math.sin(animClock * 1.45) * 0.016;
      const idleBreathX = still || animPaused || inspecting || reading !== null ? 0 : Math.cos(animClock * 0.72) * 0.008;
      eye.set(lateral(lean + shownStrafeX) + idleBreathX, 2.65 - 0.05 * rush + idleBreathY, camZ);
      const bob = still || animPaused ? 0 : Math.sin(animClock * 7.2) * 0.012 * rush;
      eye.y += bob;
      target.set(
        eye.x + faceX * 14 * Math.cos(pitch),
        eye.y + Math.sin(pitch) * 14 - 0.1 - 0.42 * Math.abs(faceX) + bob * 0.4,
        eye.z - Math.cos(yaw) * 14 * Math.cos(pitch) - 1.5 * rush,
      );
    }

    if (reading !== null) lastRead = reading;
    readK += ((reading !== null ? 1 : 0) - readK) * (still ? 1 : ease(0.1));
    if (readK > 0.001) {
      const r = books[lastRead];
      bookPivot.copy(r.book.group.position).addScaledVector(r.right, r.book.spread() === 0 ? 0.63 : 0);
      const halfWidth = r.book.spread() === 0 ? 0.7 : 1.25;
      const dist = Math.max(2.7, halfWidth / (Math.tan((25 * Math.PI) / 180) * camera.aspect));
      bookWant.copy(bookPivot).addScaledVector(r.normal, dist).addScaledVector(r.up, 0.05);
      const glide = reading === null || readK < 0.01 || still ? 1 : ease(0.09);
      bookEye.lerp(bookWant, glide);
      bookLook.lerp(bookPivot, glide);
      eye.lerp(bookEye, readK);
      target.lerp(bookLook, readK);
      target.addScaledVector(r.up, -0.12 * readK);
    }

    camera.position.copy(eye);
    camera.lookAt(target);

    if (inspecting) lastInspect = inspecting;
    inspectK += ((inspecting ? 1 : 0) - inspectK) * (still ? 1 : ease(0.12));
    if (lastInspect && inspectK > 0.002) {
      camera.position.lerp(cachedPosI, inspectK);
      target.lerp(cachedTgtI, inspectK);
      camera.lookAt(target);
      lastInspect.exhibit.group.rotation.y = baseRot(lastInspect.side);
      spin = still ? spinTarget : spin + (spinTarget - spin) * ease(0.22);
      turntableFor(lastInspect.exhibit).rotation.y = spin;
    }
    if (!inspecting && Math.abs(spin) > 1e-4) {
      spinTarget = 0;
      spin += (0 - spin) * ease(0.18);
      if (lastInspect) turntableFor(lastInspect.exhibit).rotation.y = spin;
    }
    if (Math.abs(roll) > 1e-5 && inspectK < 0.05 && readK < 0.05) {
      camera.rotateZ(roll);
    }

    const lookForward = Math.cos(yaw);
    const directionalCull = Math.abs(lookForward) > 0.72 && inspecting === null && reading === null && readK <= 0.01;
    banners.forEach((banner, i) => {
      const bDz = STATION_Z[i] + 1.5 - camZ;
      const bAhead = lookForward > 0 ? -bDz : bDz;
      const bannerVis = directionalCull ? bAhead > -5 && bAhead < 32 : Math.abs(bDz) < 42;
      banner.group.visible = bannerVis;
      const cDz = STATION_Z[i] - camZ;
      const cAhead = lookForward > 0 ? -cDz : cDz;
      const chromeVis = directionalCull ? cAhead > -11 && cAhead < 26 : Math.abs(cDz) < 32;
      for (const obj of stationChrome[i]) obj.visible = chromeVis;
      if (!bannerVis) return;
      const ahead = camZ - (STATION_Z[i] + 1.5);
      const logged = 1 - smoothstep(-1, 3, ahead);
      const near = 1 - smoothstep(2, 14, Math.abs(ahead));
      const lit = Math.max(logged, near * 0.7);
      banner.edge.opacity = 0.2 + 0.8 * lit;
      previews[i].strips.forEach((m) => {
        m.opacity = 0.2 + 0.8 * lit;
      });
      banner.group.rotation.x = still || animPaused ? 0 : Math.sin(animClock * 0.8 + i) * 0.025 * near;
    });

    const currentStation = zoneAtZ(camZ).station;
    const nearestStationZ = STATION_Z[Math.max(0, currentStation)];
    stageTintColor.setHex(TEMPER[Math.max(0, currentStation)] ?? TEMPER[0]);
    moodStageColor.copy(stageTintColor);
    wantBgColor.copy(baseBgColor).lerp(moodStageColor, 0.025);
    (scene.background as THREE.Color).lerp(wantBgColor, ease(0.05));
    if (scene.fog) scene.fog.color.copy(scene.background as THREE.Color);

    const snapZ = Math.round(camZ);
    topWashFront.position.set(3.8, 6.95, snapZ + 4.5);
    topWashFront.target.position.set(0, 0.4, snapZ - 5.5);
    topWashFront.target.updateMatrixWorld();

    // Assign the 2 pooled bay point lights to the two anchors closest to camZ (silent handoff outside 32m decay)
    let bestA = 0;
    let bestB = 1;
    let distA = Number.POSITIVE_INFINITY;
    let distB = Number.POSITIVE_INFINITY;
    for (let bi = 0; bi < BAY_ANCHORS.length; bi += 1) {
      const d = Math.abs(camZ - BAY_ANCHORS[bi]);
      if (d < distA) {
        distB = distA;
        bestB = bestA;
        distA = d;
        bestA = bi;
      } else if (d < distB) {
        distB = d;
        bestB = bi;
      }
    }
    const loIdx = Math.min(bestA, bestB);
    const hiIdx = Math.max(bestA, bestB);
    bayFills[0].position.z = BAY_ANCHORS[loIdx];
    bayFills[1].position.z = BAY_ANCHORS[hiIdx];

    const focusSide = inspecting?.side ?? hoveredSide;
    spotSideBias += (focusSide - spotSideBias) * (still ? 1 : ease(0.14));
    const spotLevel = LIGHT.spotMax * (inspecting !== null || reading !== null ? 0.46 : 0.68);
    blendedSpotColor.copy(baseSpotColor).lerp(stageTintColor, 0.06);
    spots.forEach((spot, idx) => {
      const sSide = idx === 0 ? -1 : 1;
      const mult = 1 + spotSideBias * sSide * 0.18;
      spot.position.z = nearestStationZ;
      spot.target.position.z = nearestStationZ;
      spot.intensity = spotLevel * mult;
      spot.color.copy(blendedSpotColor);
    });

    const activeMotion = !still && !animPaused;
    for (let st = 0; st < 5; st += 1) {
      if (activeMotion && stationSimBoost[st] > 0) {
        stationSimClock[st] += dt * stationSimBoost[st] * 2.2;
        stationSimBoost[st] = Math.max(0, stationSimBoost[st] - dt * 0.42);
      }
    }

    const soloInspect = inspecting !== null && inspectK > 0.85;
    const hideMarkers = !entered || inspecting !== null || reading !== null;
    exhibits.forEach((placed, i) => {
      const dz = STATION_Z[i] - camZ;
      const dist = Math.abs(dz);
      let inRange: boolean;
      let inAnimRange: boolean;
      if (directionalCull) {
        const ahead = lookForward > 0 ? -dz : dz;
        inRange = ahead > -2.5 && ahead < 22.0;
        inAnimRange = ahead > -2.2 && ahead < 20.5;
      } else {
        inRange = dist < 24.5;
        inAnimRange = dist < 22.5;
      }
      const show = inRange || inspecting?.station === i || (lastInspect?.station === i && inspectK > 0.01);
      const animateNear = inAnimRange || inspecting?.station === i;
      const dimStationMarkers = hideMarkers || dist > 16;
      for (const { exhibit } of placed) {
        const exShow = soloInspect ? exhibit === inspecting!.exhibit : show;
        exhibit.group.visible = exShow;
        if (!exShow) continue;
        if (still || animPaused) exhibit.update(exhibit.rest);
        else if (animateNear) exhibit.update(animClock + stationSimClock[i] + i * 2.1);
        for (const marker of exhibit.markers) {
          marker.setDimmed(dimStationMarkers);
          if (!dimStationMarkers) marker.update(now, dt, still || animPaused);
        }
      }
    });

    const nearHandover = Math.abs(camZ - STATION_Z[4]) < 29;
    const showHandover = nearHandover && !soloInspect;
    lecternMarkersContainer.visible = showHandover && !hideMarkers;
    for (const marker of lecternMarkers) {
      marker.setDimmed(!showHandover || hideMarkers);
      if (showHandover && !hideMarkers) marker.update(now, dt, still || animPaused);
    }
    for (const b of books) {
      b.lectern.visible = showHandover;
      b.book.group.visible = showHandover;
      if (showHandover) b.book.update(ease(0.12));
    }

    markerEffects.update(now, still || animPaused);

    const dirCullPass = directionalCull ? lookForward : 0;
    dressingAnim.update(animClock, camZ, activeMotion, rush, dirCullPass);
    sentinel.update(animClock, dt, {
      entered,
      camPos: eye,
      camYaw: yaw,
      targetPos: entered && reading === null && beaconActive ? beaconWorldCenter : null,
      targetRole: inspecting?.role ?? hoveredRole,
      inspecting: Boolean(inspecting),
      activeMotion,
      still,
      rush,
    });
    roomAnim.update(animClock, camZ, rush, activeMotion, dirCullPass, eye.x);
    livingDustMat.uniforms.uCamZ.value = camZ;
    if (activeMotion) {
      livingDustMat.uniforms.uTime.value = animClock;
    }

    const wantBeacon = entered && reading === null && beaconActive ? 1 : 0;
    beaconIntensity += (wantBeacon - beaconIntensity) * (still ? 1 : ease(0.18));
    hoverBeacon.visible = beaconIntensity > 0.01;
    if (hoverBeacon.visible) {
      hoverBeacon.position.x += (beaconWantPos.x - hoverBeacon.position.x) * (still ? 1 : ease(0.24));
      hoverBeacon.position.z += (beaconWantPos.z - hoverBeacon.position.z) * (still ? 1 : ease(0.24));
      beaconScale += (beaconWantScale - beaconScale) * (still ? 1 : ease(0.22));
      hoverBeacon.scale.set(beaconScale, beaconScale, 1);
      hoverBeaconMat.uniforms.uTime.value = animClock;
      hoverBeaconMat.uniforms.uIntensity.value = beaconIntensity * (inspecting ? 0.58 : 0.88);
      hoverBeaconMat.uniforms.uColor.value.copy(beaconTint);
    }

    const inspectIdNow = inspecting?.id ?? null;
    const stateFlipped =
      entered !== prevShadowEntered || inspectIdNow !== prevShadowInspectId || reading !== prevShadowReading;
    const nearAnyExhibit = Math.abs(camZ - nearestStationZ) < 18;
    if (
      warmupShadowFrames < 6 ||
      snapZ !== lastShadowSnapZ ||
      stateFlipped ||
      (entered && nearAnyExhibit && !still && !animPaused && shadowTick % 24 === 0)
    ) {
      renderer.shadowMap.needsUpdate = true;
    }
    warmupShadowFrames += 1;
    shadowTick += 1;
    lastShadowSnapZ = snapZ;
    prevShadowEntered = entered;
    prevShadowInspectId = inspectIdNow;
    prevShadowReading = reading;

    renderer.render(scene, camera);
    const frameDuration = performance.now() - renderStart;
    frameMs += (frameDuration - frameMs) * 0.1;

    totalFrames += 1;
    dprEvalFrames += 1;
    if (totalFrames >= 30 && dprEvalFrames >= 30) {
      dprEvalFrames = 0;
      const nowSec = elapsed();
      if (frameMs > 24 && currentDpr > 1.0) {
        fastDprStreak = 0;
        currentDpr = Math.max(1.0, currentDpr - 0.25);
        livingDustMat.uniforms.uPixelRatio.value = currentDpr;
        lastDprChangeAt = nowSec;
        renderer.setPixelRatio(currentDpr);
        resize();
      } else if (frameMs < 12 && currentDpr < maxDpr) {
        fastDprStreak += 1;
        if (fastDprStreak >= 2 && nowSec - lastDprChangeAt >= 3.0) {
          fastDprStreak = 0;
          currentDpr = Math.min(maxDpr, currentDpr + 0.25);
          livingDustMat.uniforms.uPixelRatio.value = currentDpr;
          lastDprChangeAt = nowSec;
          renderer.setPixelRatio(currentDpr);
          resize();
        }
      } else {
        fastDprStreak = 0;
      }
    }
  };
  renderer.setAnimationLoop(frame);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (disposed) return;
      const restore: [THREE.Object3D, boolean, boolean][] = [];
      scene.traverse((object) => {
        restore.push([object, object.visible, object.frustumCulled]);
        object.visible = true;
        object.frustumCulled = false;
      });
      renderer.shadowMap.needsUpdate = true;
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      for (const [object, vis, fc] of restore) {
        object.visible = vis;
        object.frustumCulled = fc;
      }
      renderer.render(scene, camera);
    }),
  );

  const castBook = (nx: number, ny: number) => {
    const book = activeBook();
    if (!book) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    return book.hit(raycaster);
  };

  if (process.env.NODE_ENV !== "production")
    Object.assign(window, {
      __lorongDebug: {
        scene,
        renderer,
        camera,
        books,
        THREE,
        info: () => ({
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          fps: Math.round(fps),
          frameMs: Math.round(frameMs * 10) / 10,
        }),
        state: () => ({
          entered,
          shownZ,
          targetZ,
          inspecting: inspecting?.id ?? null,
          visitedCount: visitedIds.size,
          yaw,
          dpr: currentDpr,
        }),
      },
    });

  return {
    setEntered(next) {
      entered = next;
      if (next) {
        targetZ = 0;
        yawTarget = 0;
        look = 0;
      } else {
        read(null);
        endInspect();
        targetZ = CORRIDOR.heroZ;
        shownZ = CORRIDOR.heroZ;
        lastCamZ = CORRIDOR.heroZ;
        strafeX = 0;
        shownStrafeX = 0;
        prevShownStrafeX = 0;
        yaw = 0;
        yawTarget = 0;
        prevYawFrame = 0;
        roll = 0;
        hoveredId = null;
        hoveredSide = 0;
        hoveredTargetObj = null;
        beaconActive = false;
        beaconIntensity = 0;
        hoverBeacon.visible = false;
        spotSideBias = 0;
        pitch = 0;
        pitchDrag = 0;
        look = 0;
        spin = 0;
        spinTarget = 0;
      }
    },
    setZ(z, instant = false) {
      const clamped = Math.max(CORRIDOR.walkBack, Math.min(CORRIDOR.walkFront, z));
      targetZ = clamped;
      if (instant) {
        shownZ = clamped;
        lastCamZ = clamped;
      }
      if (inspecting && Math.abs(clamped - STATION_Z[inspecting.station]) > 11) endInspect();
      if (reading !== null && Math.abs(clamped - STATION_Z[4]) > 14) read(null);
    },
    getZ() {
      return targetZ;
    },
    setLook(next) {
      if (reading !== null && next !== books[reading].side) read(null);
      look = next;
      yawTarget = steer(yaw, next * (Math.PI / 2));
      endInspect();
    },
    setStrafe(x) {
      strafeX = lateral(x);
    },
    heading() {
      return wrapAngle(yaw);
    },
    read,
    onRead(cb) {
      readListener = cb;
      cb(reading, reading === null ? null : books[reading].side);
    },
    onFacing(cb) {
      facingCb = cb;
      cb(facingBack);
    },
    setStill(next) {
      still = next;
    },
    setAnimPaused(next) {
      animPaused = next;
    },
    press(nx, ny) {
      dragFrom = 0;
      dragFromY = 0;
      const hit = castBook(nx, ny);
      if (hit && activeBook()?.grab(hit)) {
        mode = "book";
        grabbedSide = hit;
        return "book";
      }
      mode = "room";
      return "room";
    },
    drag(dx, dy) {
      const step = dx - dragFrom;
      dragFrom = dx;
      const stepY = dy - dragFromY;
      dragFromY = dy;
      if (mode === "book") {
        activeBook()?.pull(grabbedSide === "right" ? -dx * 2.4 : dx * 2.4);
      } else if (mode === "room" && inspecting) {
        spinTarget += step * 4.5;
      } else if (mode === "room" && entered && reading === null) {
        yawTarget -= step * 4.8;
        pitchDrag = Math.max(-0.55, Math.min(0.55, pitchDrag + stepY * 2.4));
      }
    },
    release() {
      if (mode === "book") {
        activeBook()?.release();
        notifyBook();
      } else if (mode === "room" && entered && reading === null) {
        const wrapped = wrapAngle(yawTarget);
        yaw += wrapped - yawTarget;
        yawTarget = wrapped;
        look = Math.abs(yawTarget) > (3 * Math.PI) / 4 ? 0 : yawTarget > Math.PI / 4 ? 1 : yawTarget < -Math.PI / 4 ? -1 : 0;
      }
      mode = null;
      return look;
    },
    cancel() {
      if (mode === "book") activeBook()?.release();
      mode = null;
    },
    click(nx, ny) {
      const book = activeBook();
      if (book) {
        const side = castBook(nx, ny);
        if (!side) return false;
        if (book.spread() === 0) book.open();
        else book.flip(side === "left" ? -1 : 1);
        notifyBook();
        return true;
      }
      const markerHit = pickMarker(nx, ny);
      if (markerHit) {
        openInspectEntry(markerHit, nx);
        return true;
      }
      const lectern = pickLectern(nx, ny);
      if (lectern >= 0) {
        read(lectern);
        return true;
      }
      const propHit = pickProp(nx, ny);
      if (propHit) {
        openInspectEntry(propHit, nx);
        return true;
      }
      if (inspecting) {
        endInspect();
        return true;
      }
      return false;
    },
    hover(nx, ny) {
      const markerHit = pickMarker(nx, ny);
      const lecternIdx = markerHit ? -1 : pickLectern(nx, ny);
      const propHit = markerHit || lecternIdx >= 0 ? null : pickProp(nx, ny);
      const nextId = markerHit?.id ?? (lecternIdx >= 0 ? books[lecternIdx].id : propHit?.id ?? null);

      if (nextId !== hoveredId) {
        hoveredId = nextId;
        for (const e of allEntries) e.marker.setHovered(e.id === hoveredId);
        if (markerHit) {
          hoveredSide = markerHit.side;
          hoveredRole = markerHit.role;
          hoveredTargetObj = markerHit.targetObj;
        } else if (lecternIdx >= 0) {
          hoveredSide = books[lecternIdx].side;
          hoveredRole = lecternIdx < 3 ? "action" : "output";
          hoveredTargetObj = books[lecternIdx].lectern;
        } else if (propHit) {
          hoveredSide = propHit.side;
          hoveredRole = propHit.role;
          hoveredTargetObj = propHit.targetObj;
        } else {
          hoveredSide = 0;
          hoveredTargetObj = null;
        }
        if (!inspecting) setBeaconTarget(hoveredTargetObj, hoveredRole);
      }

      if (markerHit) return { id: markerHit.id, kind: markerHit.kind, role: markerHit.role };
      if (lecternIdx >= 0) return { id: books[lecternIdx].id, kind: "lectern", role: lecternIdx < 3 ? "action" : "output" };
      if (propHit && detailOf(lang, propHit.id)) return { id: propHit.id, kind: "hotspot", role: propHit.role };
      return null;
    },
    inspectById(id) {
      const entry = allEntries.find((e) => e.id === id);
      if (!entry) return;
      targetZ = STATION_Z[entry.station];
      if (Math.abs(shownZ - targetZ) > 24) {
        shownZ = targetZ;
        lastCamZ = targetZ;
      }
      openInspectEntry(entry, -0.35);
    },
    openBook() {
      activeBook()?.open();
      notifyBook();
    },
    closeBook() {
      activeBook()?.close();
      notifyBook();
    },
    flipBook(dir) {
      const sp = activeBook()?.flip(dir) ?? 0;
      notifyBook();
      return sp;
    },
    onBookChange(cb) {
      bookListener = cb;
    },
    closeInspect() {
      endInspect();
    },
    onInspect(cb) {
      inspectCb = cb;
      emitInspect();
    },
    triggerSimulation(id, tint) {
      const entry = allEntries.find((e) => e.id === id);
      if (!entry) return false;
      entry.targetObj.updateMatrixWorld(true);
      simBox.setFromObject(entry.targetObj);
      if (simBox.isEmpty()) simCenter.set(entry.side * EXHIBIT_X, 1.4, STATION_Z[entry.station]);
      else simBox.getCenter(simCenter);
      stationSimBoost[entry.station] = 1.0;
      sentinel.triggerPulse(simCenter, tint ?? (entry.role === "action" ? 0x6aa8ff : 0x5fbf8f));
      roomAnim.triggerStageSurge(entry.station, entry.side);
      return true;
    },
    setSealedStages(sealed) {
      roomAnim.setSealedStages(sealed);
    },
    getPose: () => ({ z: shownZ, x: shownStrafeX, yaw }),
    setYaw(yawRadians) {
      yawTarget = steer(yaw, yawRadians);
    },
    info: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      fps: Math.round(fps),
      frameMs: Math.round(frameMs * 10) / 10,
    }),
    resize,
    destroy() {
      disposed = true;
      resizeObserver.disconnect();
      visibility.disconnect();
      renderer.setAnimationLoop(null);
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      const texs = new Set<THREE.Texture>();
      texs.add(backdropRadial);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of list) mats.add(material);
      });
      for (const material of mats) {
        const std = material as THREE.MeshStandardMaterial;
        if (std.map) texs.add(std.map);
        if (std.bumpMap) texs.add(std.bumpMap);
        if (std.roughnessMap) texs.add(std.roughnessMap);
      }
      for (const g of geos) if (!g.userData?.shared) g.dispose();
      for (const t of texs) if (!t.userData?.shared) t.dispose();
      for (const m of mats) if (!m.userData?.shared) m.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
function smoothstep(from: number, to: number, value: number) {
  const t = clamp01((value - from) / (to - from || 1));
  return t * t * (3 - 2 * t);
}
