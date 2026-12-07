/**
 * "Lorong Bukti": a five-station room. The camera walks the corridor on
 * scroll or while Maju is held; banners mark each stage. It turns left/right to
 * face that stage's 3D exhibits (see exhibits/). The last station holds six
 * lecterns, one book per hand-over deliverable; the visitor steps up to one and
 * drags its pages.
 *
 * Coordinates: x right, y up, z toward the viewer (camera walks -z).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createBook } from "./book";
import type { Look } from "./controls";
import { COPY, type Lang } from "./copy";
import { EXHIBITS, type Exhibit } from "./exhibits";
import { BOOKS, chase, exposureFor, LIGHT, lateral, PLAY_RADIUS, playingStage, stationAt, VIDEO_SIDE, warmStage } from "./facts";
import { C, TEMPER } from "./palette";
import {
  EXHIBIT_X,
  FILM,
  GATE_OFFSET,
  HALF_W,
  LECTERNS,
  ROOM_H,
  STATION_Z,
  buildBackdrop,
  buildBanner,
  buildDressing,
  buildLecterns,
  buildPreview,
  buildRoom,
  buildThreshold,
} from "./room";

export { TEMPER, TEMPER_C } from "./palette";

/** State of the "video" the visitor is watching. */
export interface PlayerState {
  /** Seconds into the loop. */
  t: number;
  /** Length of the loop in seconds; 0 when nothing is being watched. */
  duration: number;
  playing: boolean;
}

/** What the visitor is looking at up close: a whole exhibit or one artifact inside it. */
export interface InspectInfo {
  station: number;
  side: -1 | 1;
  /** ARTIFACTS id when the click landed on one item, otherwise the whole exhibit. */
  hotspot: string | null;
  /** Click position in normalised device coords (-1 left … 1 right). */
  x: number;
}

export interface Lorong {
  setProgress(p: number): void;
  setLook(look: Look): void;
  /** Sideways offset from the centre line in metres (A/D), clamped to ±LATERAL_MAX. */
  setStrafe(x: number): void;
  /** The camera heading in radians: 0 faces down the corridor, +pi/2 the right-hand wall. */
  heading(): number;
  /** True while the head is turned all the way round, facing the way the visitor came. */
  onFacing(cb: (back: boolean) => void): void;
  /** Reduced motion: no camera easing, exhibits hold one frame. */
  setStill(still: boolean): void;
  /** Pointer pressed (normalised device coords): "book" when it took hold of a page. */
  press(nx: number, ny: number): "book" | "room";
  /** Travel since press: `dx` a fraction of the canvas width (+ = right), `dy` of its height (+ = down). */
  drag(dx: number, dy: number): void;
  /** End a drag; returns the look the room settled on. */
  release(): Look;
  /** A press that never became a drag. */
  cancel(): void;
  /** Click in normalised device coords; true when the room handled it (book, exhibit, close-up). */
  click(nx: number, ny: number): boolean;
  /** A lectern or its book is under this point (the cursor hint says "open", not "front"). */
  hover(nx: number, ny: number): boolean;
  /** Step up to lectern `index` (BOOKS order), or null to step back. The book left behind closes. */
  read(index: number | null): void;
  onRead(cb: (index: number | null, side: -1 | 1 | null) => void): void;
  /** These act on the book being read; with none, they do nothing. */
  openBook(): void;
  closeBook(): void;
  flipBook(dir: -1 | 1): number;
  onBookChange(cb: (spread: number) => void): void;
  /** Leave the close-up and put the exhibit back the way it was. */
  closeInspect(): void;
  onInspect(cb: (info: InspectInfo | null) => void): void;
  /** Play or pause the exhibit being watched. */
  setPlaying(next: boolean): void;
  /** Jump to a point in the loop, 0..1. */
  seek(fraction: number): void;
  /** Back to the first frame, playing. */
  restartStory(): void;
  onPlayer(cb: (state: PlayerState) => void): void;
  info(): { calls: number; triangles: number; fps: number; frameMs: number };
  resize(): void;
  destroy(): void;
}

const HERO_Z = 20;
/** Progress 0 is the hero, 0.2 · (i + 1) is station i. */
const camZAt = (p: number) => HERO_Z - 100 * p;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from || 1));
  return t * t * (3 - 2 * t);
};

export function createLorong(canvas: HTMLCanvasElement, lang: Lang = "id"): Lorong {
  const copy = COPY[lang];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LIGHT.exposure;

  const scene = new THREE.Scene();
  // Page ink, not a darker void: the room's far end and the sections below the
  // corridor are the same surface, so the hero does not end in a seam.
  scene.background = new THREE.Color(0x0a1533);
  scene.fog = new THREE.Fog(0x0a1533, 18, 64);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = LIGHT.env;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 140);
  const target = new THREE.Vector3();

  buildRoom(scene, copy.ui.releaseExit);

  // Fill the gaps between stations: framed gate prints, benches, plants, beams.
  buildDressing(
    scene,
    copy.beats.map((beat, i) => ({ tint: TEMPER[i], nist: beat.nist, iso: beat.iso })),
  );
  // One overhead banner per stage: the stage ahead on the front, the one behind on the back.
  const beats = copy.beats;
  const banners = beats.map((beat, i) => {
    const prev = beats[i - 1];
    return buildBanner(scene, i, { kicker: beats[i].kicker, title: beats[i].title }, prev ? { kicker: prev.kicker, title: prev.title } : { kicker: "00 / 05", title: copy.ui.entranceLabel }, TEMPER[i]);
  });
  // Under each banner: wall panels previewing the stage ahead, and its number on the floor.
  const previews = beats.map((beat, i) =>
    buildPreview(
      scene,
      i,
      { label: copy.ui.nextStage, kicker: beat.kicker, title: beat.title, chips: [beat.artifact, beat.left.title, beat.right.title] },
      TEMPER[i],
    ),
  );
  beats.forEach((_, i) => buildThreshold(scene, i, TEMPER[i]));

  // ── Exhibits ─────────────────────────────────────────────────────────────
  interface Placed {
    exhibit: Exhibit;
    side: -1 | 1;
  }
  const exhibits: Placed[][] = EXHIBITS.map((pair, station) => {
    const placed: Placed[] = [];
    pair.forEach((build, i) => {
      const side = i === 0 ? -1 : 1;
      const beat = copy.beats[station];
      buildBackdrop(scene, side, STATION_Z[station], TEMPER[station], station, side < 0 ? beat.left.title : beat.right.title);
      if (!build) return;
      const exhibit = build(copy.scene, side < 0 ? beat.left.title : beat.right.title);
      exhibit.group.position.set(side * EXHIBIT_X, 0, STATION_Z[station]);
      exhibit.group.rotation.y = -side * (Math.PI / 2);
      exhibit.update(exhibit.rest);
      scene.add(exhibit.group);
      placed.push({ exhibit, side });
    });
    return placed;
  });

  // ── Stage films ──────────────────────────────────────────────────────────
  // Each stage's recorded clip hangs over the walkway just before its own
  // station, and plays on its own: walking straight is all the visitor has to do.
  interface Screen {
    object: THREE.Object3D;
    video: HTMLVideoElement;
    texture: THREE.VideoTexture;
    station: number;
    /** True once the film has been asked to play at its station. */
    want: boolean;
    /** True once the film has been told to start downloading. */
    warm: boolean;
  }
  const screens: Screen[] = [];
  VIDEO_SIDE.forEach((hasFilm, station) => {
    if (hasFilm === null) return;
    const video = document.createElement("video");
    video.src = `/videos/lorong/stage-${station + 1}${lang === "en" ? "-en" : ""}.webm`;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "none";
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;

    const object = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(FILM.w, FILM.h),
      new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false }),
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(FILM.w - 0.22, FILM.h - 0.22),
      new THREE.MeshBasicMaterial({ map: texture, color: 0xcfcfcf, toneMapped: true }),
    );
    face.position.z = 0.01;
    object.add(frame, face);
    // Hangs over the walkway: part of the journey, not a wall ornament the visitor must turn to see.
    object.position.set(0, FILM.y, STATION_Z[station] - FILM.gap);
    object.rotation.set(FILM.tilt, 0, 0);
    // Two rods up to the ceiling, so the panel reads as hung rather than floating.
    const rodTop = ROOM_H - (FILM.y + FILM.h / 2);
    const rodMaterial = new THREE.MeshStandardMaterial({ color: 0x3b507d, metalness: 0.55, roughness: 0.38 });
    for (const rodSide of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, rodTop, 6), rodMaterial);
      rod.position.set(rodSide * (FILM.w / 2 - 0.3), FILM.h / 2 + rodTop / 2, 0);
      object.add(rod);
    }
    // The panel is the light in the room: it throws a soft wash across the walkway.
    const glow = new THREE.PointLight(0xf5ead2, LIGHT.glowMax, 14, 1.8);
    glow.position.set(0, -0.4, 1.4);
    object.add(glow);
    scene.add(object);
    screens.push({ object, video, texture, station, want: false, warm: false });
  });

  // Two spotlights and a fill follow the visitor from station to station.

  const spots = ([-1, 1] as const).map((side) => {
    const spot = new THREE.SpotLight(0xfff1dc, 0, 15, LIGHT.spotAngle, LIGHT.spotPenumbra, 1.2);
    spot.position.set(side * 1.4, ROOM_H - 0.25, 0);
    spot.target.position.set(side * EXHIBIT_X, 1.4, 0);
    scene.add(spot, spot.target);
    return spot;
  });
  const fill = new THREE.PointLight(0xebe2d0, 0, 20, 1.6);
  scene.add(fill);

  // ── Hand-over books, one per lectern ─────────────────────────────────────
  const lecterns = buildLecterns(scene, copy.scene.deliverables);
  // Stand each up like a lectern book: the page faces the walkway, leaning back 17°.
  const lean = 0.3;
  const books = BOOKS.map((def, i) => {
    const spot = LECTERNS[i];
    const book = createBook(def);
    const normal = new THREE.Vector3(-spot.side * Math.cos(lean), Math.sin(lean), 0);
    // Seen from the walkway, "right" on the page is world -z on the left wall and +z on the right.
    const right = new THREE.Vector3(0, 0, spot.side);
    const up = new THREE.Vector3().crossVectors(normal, right);
    book.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
    book.group.scale.setScalar(1.15);
    book.group.position.set(spot.x, spot.y, spot.z).addScaledVector(normal, 0.2).addScaledVector(up, 0.72);
    scene.add(book.group);
    return { book, normal, right, up, side: spot.side, lectern: lecterns[i] };
  });

  // Read straight on: the standing page is what the visitor is here to read.
  const bookPivot = new THREE.Vector3();
  /** The book the visitor has stepped up to, if any. */
  let reading: number | null = null;
  let lastRead = 0;
  let readK = 0;
  let bookListener: ((spread: number) => void) | null = null;
  let readListener: ((index: number | null, side: -1 | 1 | null) => void) | null = null;
  const active = () => (reading === null ? null : books[reading].book);
  const notifyBook = () => bookListener?.(active()?.spread() ?? 0);

  // ── Dust ─────────────────────────────────────────────────────────────────
  const dustCount = 260;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 13;
    positions[i * 3 + 1] = 0.3 + Math.random() * 6;
    positions[i * 3 + 2] = 24 - Math.random() * 116;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0xe0c58e, size: 0.025, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  scene.add(dust);

  // Speed lines: light streaks along both walls that only show while the visitor moves,
  // so a Maju/Mundur press reads as travelling down the corridor.
  const streakMaterial = new THREE.MeshBasicMaterial({
    color: 0xe0c58e,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  for (let i = 0; i < 28; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 6 + Math.random() * 10), streakMaterial);
    line.position.set(side * (HALF_W - 0.14), 0.8 + Math.random() * 4.4, 24 - Math.random() * 120);
    scene.add(line);
  }

  // ── State ────────────────────────────────────────────────────────────────
  let progress = 0;
  let shown = 0;
  let exposure: number = LIGHT.exposure;
  let strafeX = 0;
  let look: Look = 0;
  /** Where the head is turned, in radians about the visitor. Free: a full turn is allowed. */
  let yaw = 0;
  let yawTarget = 0;
  /** The visitor's head is fully round, facing the way they came. */
  let facingBack = false;
  let facingCb: ((back: boolean) => void) | null = null;
  let mode: "book" | "room" | null = null;
  /** Total horizontal travel already turned into rotation, so a drag is not applied twice. */
  let dragFrom = 0;
  /** Same for vertical travel: it tilts the head up or down. */
  let dragFromY = 0;
  /** Extra tilt held by a drag, in radians; released back to level. */
  let pitchDrag = 0;
  let pitch = 0;
  let grabbedSide: "left" | "right" = "right";
  let still = false;
  let focusKey = "";
  let storyT = 0;
  /** The "video" that is playing: the exhibit the visitor faces. */
  let playing = true;
  let focused: Exhibit | null = null;
  let playerCb: ((state: PlayerState) => void) | null = null;
  let lastEmit = 0;
  /** 0..1: how hard the visitor is travelling, used for the corridor rush. */
  let rush = 0;
  let lastCamZ = HERO_Z;

  interface InspectTarget {
    station: number;
    side: -1 | 1;
    exhibit: Exhibit;
    hotspot: string | null;
    /** Where the click landed (normalised device x), so the card can sit on the other side. */
    x: number;
  }
  let inspecting: InspectTarget | null = null;
  let lastInspect: InspectTarget | null = null;
  let inspectK = 0;
  /** Degrees the visitor has spun the inspected exhibit, in radians. */
  let spin = 0;
  let inspectCb: ((info: InspectInfo | null) => void) | null = null;
  const posI = new THREE.Vector3();
  const tgtI = new THREE.Vector3();

  const emitInspect = () => {
    inspectCb?.(
      inspecting
        ? { station: inspecting.station, side: inspecting.side, hotspot: inspecting.hotspot, x: inspecting.x }
        : null,
    );
  };
  const endInspect = () => {
    if (!inspecting) return;
    inspecting = null;
    emitInspect();
  };
  let visible = true;
  let disposed = false;
  let frames = 0;
  let fps = 0;
  let fpsWindow = 0;
  let frameMs = 0;
  const t0 = performance.now();
  const elapsed = () => (performance.now() - t0) / 1000;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const playerState = (): PlayerState => ({ t: storyT, duration: focused?.duration ?? 0, playing });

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
  // Nothing to draw while the stage is scrolled away.
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  visibility.observe(canvas);

  const eye = new THREE.Vector3();
  const bookEye = new THREE.Vector3();
  const bookLook = new THREE.Vector3();
  const bookWant = new THREE.Vector3();

  const station = () => stationAt(shown);
  /** Wrap to -π…π so a target always takes the short way round. */
  const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const steer = (from: number, to: number) => {
    let t = to;
    while (t - from > Math.PI) t -= Math.PI * 2;
    while (t - from < -Math.PI) t += Math.PI * 2;
    return t;
  };

  /** How far back each close-up stands: wide exhibits need more room than the lecterns do. */
  const INSPECT_DIST = [5.6, 6.8, 5.8, 6.6, 5.6];
  /** The camera's close-up: a step in from the side view, at reading height. */
  const inspectPose = (it: InspectTarget) => {
    const p = it.exhibit.group.position;
    // Sit the subject opposite the card, so the explanation never covers what it explains.
    const pan = Math.max(-1, Math.min(1, it.x)) * -1.7;
    posI.set(p.x - it.side * INSPECT_DIST[it.station] + pan, 2.45, p.z - 0.1);
    tgtI.set(p.x + pan, 2.3, p.z);
  };
  const baseRot = (side: -1 | 1) => -side * (Math.PI / 2);
  /** Everything in an exhibit except its plinth, so a spin turns the display, not the floor. */
  const turntables = new WeakMap<Exhibit, THREE.Group>();
  const turntableFor = (exhibit: Exhibit) => {
    const built = turntables.get(exhibit);
    if (built) return built;
    const turn = new THREE.Group();
    exhibit.group.add(turn);
    for (const child of [...exhibit.group.children]) {
      if (child !== turn && !child.userData.plinth) turn.add(child);
    }
    turntables.set(exhibit, turn);
    return turn;
  };
  const within = (node: THREE.Object3D, root: THREE.Object3D) => {
    for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
    return false;
  };
  /** What the ray under the cursor lands on: an artifact inside an exhibit, or the exhibit itself. */
  const pick = (nx: number, ny: number) => {
    const s = station();
    if (s < 0) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const placed = exhibits[s].filter(({ exhibit }) => exhibit.group.visible);
    const hits = raycaster.intersectObjects(placed.map(({ exhibit }) => exhibit.group), true);
    for (const hit of hits) {
      for (const { exhibit, side } of placed) {
        if (!within(hit.object, exhibit.group)) continue;
        const spot = exhibit.hotspots?.find((h) => within(hit.object, h.object));
        return { station: s, side, exhibit, hotspot: spot?.id ?? null, x: nx };
      }
    }
    return null;
  };
  const openInspect = (hit: InspectTarget) => {
    const same = inspecting && inspecting.station === hit.station && inspecting.side === hit.side && inspecting.hotspot === hit.hotspot;
    inspecting = hit;
    if (!same) spin = 0;
    look = hit.side;
    yawTarget = steer(yaw, hit.side * (Math.PI / 2));
    emitInspect();
  };

  let lastNow = 0;
  const frame = () => {
    if (disposed || !visible) return;
    const now = elapsed();
    // Easing is per second, not per frame: same feel at 30, 60 or 144 Hz.
    const dt = Math.min(0.25, now - lastNow);
    lastNow = now;
    const ease = (perFrameAt60: number) => 1 - (1 - perFrameAt60) ** (dt * 60);
    frames += 1;
    if (now - fpsWindow >= 1) {
      fps = frames / (now - fpsWindow);
      frames = 0;
      fpsWindow = now;
    }

    shown = still ? progress : shown + chase(progress - shown, dt);

    const camZ = camZAt(shown);
    // Close-up: pull the exposure down, without a jump.
    exposure += (exposureFor(inspecting !== null) - exposure) * ease(0.12);
    renderer.toneMappingExposure = exposure;
    // Corridor rush: how fast the visitor is travelling, in metres per second.
    const speed = Math.abs(camZ - lastCamZ) / Math.max(dt, 1 / 240);
    lastCamZ = camZ;
    // Reduced motion: no speed lines and no FOV punch.
    const wantRush = still ? 0 : Math.min(1, speed / 14);
    rush += (wantRush - rush) * ease(0.2);
    streakMaterial.opacity = 0.5 * rush;
    const fov = 50 + 9 * rush;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const s = station();
    // The entrance always faces down the corridor.
    if (s < 0) yawTarget = 0;
    // Head turn: eased toward the pose the buttons ask for, free while a cursor drags.
    yaw = still ? yawTarget : yaw + (yawTarget - yaw) * ease(0.09);
    // Looking up and down: only the visitor's own drag tilts the head, and the tilt stays put.
    const pitchWant = pitchDrag;
    pitch = still ? pitchWant : pitch + (pitchWant - pitch) * ease(0.08);
    // Tell the HUD when the visitor is looking back, so a click there walks the other way.
    const round = Math.abs(wrapAngle(yaw)) > 2.35;
    if (round !== facingBack) {
      facingBack = round;
      facingCb?.(facingBack);
    }

    // The visitor is "watching" whichever exhibit they turned toward.
    const faceX = Math.sin(yaw);
    const focusSide = faceX < -0.35 ? -1 : faceX > 0.35 ? 1 : 0;
    const focusNext = `${s}:${focusSide}`;
    if (focusNext !== focusKey) {
      focusKey = focusNext;
      storyT = 0;
      playing = true;
      lastEmit = 0;
    }

    // Stand in the walkway and turn: nothing teleports, the room goes round. Facing an exhibit
    // also shifts the visitor across the walkway, so the whole display fits without clipping.
    const enter = smoothstep(0, 0.17, shown);
    const lean = -faceX * 1.9 * Math.abs(faceX);
    eye.set(
      lateral(1.8 * (1 - enter) + lean + strafeX),
      2.65 + 0.8 * (1 - enter) - 0.06 * rush,
      camZ,
    );
    target.set(
      eye.x + faceX * 14 * Math.cos(pitch) - 2.6 * (1 - enter),
      eye.y + Math.sin(pitch) * 14 - 0.12 - 0.55 * Math.abs(faceX) - 1.08 * (1 - enter),
      eye.z - Math.cos(yaw) * 14 * Math.cos(pitch) - 2 * rush,
    );

    // While walking, a small bob: the difference between a camera cut and a step.
    const bob = Math.sin(now * 7.2) * 0.014 * rush;
    eye.y += bob;
    target.y += bob * 0.4;

    // At a lectern the visitor steps in to read, and steps back out when done.
    if (reading !== null) lastRead = reading;
    readK += ((reading !== null ? 1 : 0) - readK) * (still ? 1 : ease(0.1));
    if (readK > 0.001) {
      const r = books[lastRead];
      bookPivot.copy(r.book.group.position).addScaledVector(r.right, r.book.spread() === 0 ? 0.63 : 0);
      // Back off until the book's width fits the screen: an open spread needs ~1.25 m either side
      // of the pivot, a closed cover ~0.7 m. Wide screens keep the usual reading distance.
      const halfWidth = r.book.spread() === 0 ? 0.7 : 1.25;
      const dist = Math.max(2.7, halfWidth / (Math.tan((25 * Math.PI) / 180) * camera.aspect));
      bookWant.copy(bookPivot).addScaledVector(r.normal, dist).addScaledVector(r.up, 0.05);
      // Switching lecterns mid-close-up glides to the next one; only the first step in and the
      // last step out snap the pose.
      const glide = reading === null || readK < 0.01 || still ? 1 : ease(0.09);
      bookEye.lerp(bookWant, glide);
      bookLook.lerp(bookPivot, glide);
      eye.lerp(bookEye, readK);
      target.lerp(bookLook, readK);
      // Aim a little low, so the page foot (and its folio) clears the button row.
      target.addScaledVector(r.up, -0.12 * readK);
    }

    camera.position.copy(eye);
    camera.lookAt(target);

    // Close-up: step in and let the exhibit spin a full turn under the cursor.
    if (inspecting) lastInspect = inspecting;
    inspectK += ((inspecting ? 1 : 0) - inspectK) * (still ? 1 : ease(0.12));
    if (lastInspect && inspectK > 0.002) {
      inspectPose(lastInspect);
      camera.position.lerp(posI, inspectK);
      target.lerp(tgtI, inspectK);
      camera.lookAt(target);
      lastInspect.exhibit.group.rotation.y = baseRot(lastInspect.side);
      turntableFor(lastInspect.exhibit).rotation.y = spin;
    }
    if (!inspecting && Math.abs(spin) > 1e-4) {
      spin += (0 - spin) * ease(0.18);
      if (lastInspect) turntableFor(lastInspect.exhibit).rotation.y = spin;
    }

    // Banners: hem lit once passed, brighter as you approach; a slight sway as you walk under.
    banners.forEach((banner, i) => {
      const ahead = camZ - (STATION_Z[i] + GATE_OFFSET);
      const logged = 1 - smoothstep(-1, 3, ahead);
      const near = 1 - smoothstep(2, 14, Math.abs(ahead));
      const lit = Math.max(logged, near * 0.7);
      banner.edge.opacity = 0.2 + 0.8 * lit;
      previews[i].strips.forEach((m) => {
        m.opacity = 0.2 + 0.8 * lit;
      });
      banner.group.rotation.x = still ? 0 : Math.sin(now * 0.8 + i) * 0.03 * near;
    });

    // Lights travel with the visitor: they glide between stations instead of jumping at the halfway mark.
    const u = Math.min(4, Math.max(0, (shown - 0.2) / 0.2));
    const li = Math.min(3, Math.floor(u));
    const nz = STATION_Z[li] + (STATION_Z[li + 1] - STATION_Z[li]) * (u - li);
    const near = 1 - smoothstep(4, 16, Math.abs(camZ - nz));
    spots.forEach((spot) => {
      spot.position.z = nz;
      spot.target.position.z = nz;
      spot.intensity = LIGHT.spotMax * near;
    });
    fill.position.set(0, ROOM_H - 0.6, nz);
    fill.intensity = LIGHT.fillMax * near;

    // Only nearby exhibits are drawn; the one being watched plays, the rest hold a still.
    focused = null;
    exhibits.forEach((placed, i) => {
      const show = Math.abs(camZ - STATION_Z[i]) < 30;
      for (const { exhibit, side: sd } of placed) {
        exhibit.group.visible = show;
        if (i !== s) continue;
        if (sd === focusSide) focused = exhibit;
        else exhibit.update(exhibit.rest);
      }
    });
    if (focused) {
      const watched: Exhibit = focused;
      if (still) storyT = watched.rest;
      else if (playing) storyT = (storyT + dt) % watched.duration;
      watched.update(storyT);
    }
    // Start fetching the film while it is still far: a download on arrival freezes the camera.
    const warm = warmStage(camZ, STATION_Z);
    for (const screen of screens) {
      if (screen.station !== warm || screen.warm) continue;
      screen.warm = true;
      screen.video.preload = "auto";
      screen.video.load();
    }
    // The stage films: only the closest one plays; a paused film keeps its last frame on the wall.
    const play = playingStage(camZ, STATION_Z, PLAY_RADIUS);
    for (const screen of screens) {
      const object = screen.object;
      object.visible = Math.abs(camZ - STATION_Z[screen.station]) < 34;
      const near = screen.station === play;
      if (near === screen.want) continue;
      screen.want = near;
      if (near) void screen.video.play().catch(() => {});
      else screen.video.pause();
    }
    if (playerCb && (now - lastEmit > 0.1 || !playing)) {
      lastEmit = now;
      playerCb(playerState());
    }

    // A book at rest costs nothing here: its leaves only reshape when their angle moves.
    // Far from station 5 nobody can see the lecterns (fog ends at 64), so they are not drawn.
    const nearHandover = Math.abs(camZ - STATION_Z[4]) < 30;
    for (const b of books) {
      b.lectern.visible = nearHandover;
      b.book.group.visible = nearHandover;
      if (nearHandover) b.book.update(ease(0.12));
    }
    dust.rotation.y = Math.sin(now * 0.05) * 0.01;
    renderer.render(scene, camera);
    // CPU cost of this frame (render submit included), smoothed.
    frameMs += (performance.now() - t0 - now * 1000 - frameMs) * 0.1;
  };
  renderer.setAnimationLoop(frame);
  // Compile every shader and upload every texture and buffer once, right after the first paint.
  // The first draw of a new material blocks the GPU process for up to two seconds on integrated
  // graphics, and those seconds otherwise land mid-walk. Measured over the same walk: 8.1 s of
  // stalls without this, 2.4 s with it.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (disposed) return;
      const restore: [THREE.Object3D, boolean, boolean][] = [];
      scene.traverse((object) => {
        restore.push([object, object.visible, object.frustumCulled]);
        object.visible = true;
        object.frustumCulled = false;
      });
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      for (const [object, visible, frustumCulled] of restore) {
        object.visible = visible;
        object.frustumCulled = frustumCulled;
      }
      // Both passes run in one task, so only this second, restored frame is composited.
      renderer.render(scene, camera);
    }),
  );
  if (process.env.NODE_ENV !== "production")
    Object.assign(window, {
      __lorongDebug: {
        scene,
        renderer,
        camera,
        books,
        THREE,
        state: () => ({ inspecting: Boolean(inspecting), last: Boolean(lastInspect), inspectK, spin, rush, yaw, yawTarget, pitch }),
      },
    });

  const castBook = (nx: number, ny: number) => {
    const book = active();
    if (!book) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    return book.hit(raycaster);
  };
  /** Which lectern (or the book on it) is under the cursor at station 5, or -1. */
  const pickLectern = (nx: number, ny: number) => {
    if (station() !== 4) return -1;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const [first] = raycaster.intersectObjects(
      books.flatMap((b) => [b.lectern, b.book.group]),
      true,
    );
    if (!first) return -1;
    return books.findIndex((b) => within(first.object, b.lectern) || within(first.object, b.book.group));
  };
  /** Step up to a lectern (it turns the head that way) or back off it; the book left behind closes. */
  const read = (next: number | null) => {
    if (next === reading) return;
    if (reading !== null) books[reading].book.close();
    reading = next;
    if (next !== null) {
      endInspect();
      look = books[next].side;
      yawTarget = steer(yaw, look * (Math.PI / 2));
    }
    readListener?.(reading, reading === null ? null : books[reading].side);
    notifyBook();
  };

  return {
    setProgress(p) {
      progress = clamp01(p);
      if (inspecting && stationAt(progress) !== inspecting.station) endInspect();
      if (reading !== null && stationAt(progress) !== 4) read(null);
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
    press(nx, ny) {
      dragFrom = 0;
      dragFromY = 0;
      const hit = castBook(nx, ny);
      if (hit && active()?.grab(hit)) {
        mode = "book";
        grabbedSide = hit;
        return "book";
      }
      mode = "room";
      return "room";
    },
    drag(dx, dy) {
      // `dx`/`dy` are the total travel since the press; the room needs the step since the last event.
      const step = dx - dragFrom;
      dragFrom = dx;
      const stepY = dy - dragFromY;
      dragFromY = dy;
      if (mode === "book") {
        // Pull the right page leftward to turn forward, the left page rightward to go back.
        active()?.pull(grabbedSide === "right" ? -dx * 2.4 : dx * 2.4);
      } else if (mode === "room" && inspecting) {
        // The close-up turns like a turntable: a full 360° is a little over one canvas width.
        spin += step * 4.5;
      } else if (mode === "room" && station() >= 0 && reading === null) {
        // Turn the whole head: a full 360° is a little over one canvas width.
        yaw = yawTarget -= step * 5;
        // And tilt it: pulling down looks up at the ceiling, pushing up looks at the floor.
        pitchDrag = Math.max(-0.55, Math.min(0.55, pitchDrag + stepY * 2.4));
      }
    },
    release() {
      if (mode === "book") {
        active()?.release();
        notifyBook();
      } else if (mode === "room" && station() >= 0 && reading === null) {
        // The head stays exactly where the visitor let go: no snap to the nearest exhibit,
        // so they can stop halfway round and look at the room however they like.
        yaw = wrapAngle(yaw);
        yawTarget = yaw;
        look = Math.abs(yaw) > (3 * Math.PI) / 4 ? 0 : yaw > Math.PI / 4 ? 1 : yaw < -Math.PI / 4 ? -1 : 0;
      }
      mode = null;
      return look;
    },
    cancel() {
      if (mode === "book") active()?.release();
      mode = null;
    },
    click(nx, ny) {
      const book = active();
      if (book) {
        const side = castBook(nx, ny);
        if (!side) return false;
        if (book.spread() === 0) book.open();
        else book.flip(side === "left" ? -1 : 1);
        notifyBook();
        return true;
      }
      const lectern = pickLectern(nx, ny);
      if (lectern >= 0) {
        read(lectern);
        return true;
      }
      const hit = pick(nx, ny);
      if (hit) {
        openInspect(hit);
        return true;
      }
      if (inspecting) {
        endInspect();
        return true;
      }
      return false;
    },
    hover(nx, ny) {
      return pickLectern(nx, ny) >= 0;
    },
    openBook() {
      active()?.open();
      notifyBook();
    },
    closeBook() {
      active()?.close();
      notifyBook();
    },
    flipBook(dir) {
      const spread = active()?.flip(dir) ?? 0;
      notifyBook();
      return spread;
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
    setPlaying(next) {
      playing = next;
      if (playerCb) playerCb(playerState());
    },
    seek(fraction) {
      if (!focused) return;
      storyT = Math.min(0.999, Math.max(0, fraction)) * focused.duration;
      focused.update(storyT);
      if (playerCb) playerCb(playerState());
    },
    restartStory() {
      storyT = 0;
      playing = true;
      focused?.update(0);
      if (playerCb) playerCb(playerState());
    },
    onPlayer(cb) {
      playerCb = cb;
      cb(playerState());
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
      for (const screen of screens) {
        screen.video.pause();
        screen.video.removeAttribute("src");
        screen.video.load();
        screen.texture.dispose();
      }
      resizeObserver.disconnect();
      visibility.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) {
          (material as THREE.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
