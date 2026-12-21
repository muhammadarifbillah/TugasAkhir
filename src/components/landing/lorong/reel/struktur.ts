/**
 * Stage 02 film scene: the parts from struktur-plan, built once, posed per
 * frame by `renderAt(t)`. No clock and no animation loop: the reel page drives it.
 */
import * as THREE from "three";
import { COPY, type Lang } from "../copy";
import { PRINT_INK } from "../palette";
import { canvasTexture } from "../room";
import { C } from "./kit";
import { COLUMN_X, LAYER_Y, PARTS, strukturAt } from "./struktur-plan";

export interface StrukturFilm {
  canvas: HTMLCanvasElement;
  renderAt(t: number): void;
  dispose(): void;
}

const textPlate = (
  w: number,
  h: number,
  cw: number,
  ch: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: canvasTexture(cw, ch, draw), transparent: true, toneMapped: false }),
  );

const edges = (geometry: THREE.BufferGeometry, material: THREE.LineBasicMaterial) =>
  new THREE.LineSegments(new THREE.EdgesGeometry(geometry), material);

export function createStruktur(width: number, height: number, lang: Lang): StrukturFilm | null {
  const canvas = document.createElement("canvas");
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x000000, 0);

  const text = COPY[lang].scene;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xf4f7fc, 0x111c33, 1.15));
  const sun = new THREE.DirectionalLight(0xf4f7fc, 0.9);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  // Parts: slabs and chips, each with its outline; chips carry their label plate.
  const meshes = PARTS.map((p) => {
    const slab = p.id.startsWith("layer-");
    const geometry =
      p.shape === "cyl"
        ? new THREE.CylinderGeometry(p.size[0], p.size[0], p.size[1], 24)
        : new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: slab ? C.surface : p.shape === "cyl" ? 0x1a2947 : 0x3d5478,
        roughness: 0.58,
        metalness: p.shape === "cyl" ? 0.28 : 0.12,
        toneMapped: true,
      }),
    );
    mesh.add(edges(geometry, new THREE.LineBasicMaterial({ color: p.shape === "cyl" ? 0xd08a4e : C.slate, transparent: true, opacity: slab ? 0.55 : 0.55 })));
    if (p.shape === "cyl") {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(p.size[0], 0.014, 6, 32),
        new THREE.MeshBasicMaterial({ color: 0xd08a4e, transparent: true, opacity: 0.75, toneMapped: false }),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = p.size[1] / 2;
      mesh.add(band);
    }
    if (p.label) {
      const word = text.structure.parts[p.label.layer][p.label.index];
      const plate = textPlate(1.38, 0.26, 512, 96, (ctx) => {
        ctx.fillStyle = PRINT_INK;
        ctx.font = "600 46px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(word, 256, 48);
      });
      plate.position.z = p.shape === "cyl" ? p.size[0] + 0.04 : p.size[2] / 2 + 0.01;
      mesh.add(plate);
    }
    scene.add(mesh);
    return mesh;
  });

  // Layer names, left of the stack, facing the camera.
  text.structure.layers.forEach((name, i) => {
    const plate = textPlate(2.0, 0.46, 512, 118, (ctx) => {
      ctx.fillStyle = C.slate;
      ctx.fillRect(8, 57, 40, 4);
      ctx.fillStyle = PRINT_INK;
      ctx.font = "700 44px ui-monospace, monospace";
      ctx.textBaseline = "middle";
      ctx.fillText(name, 64, 60);
    });
    plate.position.set(-3.45, LAYER_Y[i] + 0.02, 0.95);
    scene.add(plate);
  });

  // Trust boundary between the browser and server layers.
  const planeGeometry = new THREE.PlaneGeometry(6.4, 3.6);
  const planeMaterial = new THREE.MeshBasicMaterial({
    color: 0x5a76a3,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  const rimMaterial = new THREE.LineBasicMaterial({ color: 0xa50018, transparent: true, opacity: 0 });
  const rim = edges(planeGeometry, rimMaterial);
  for (const o of [plane, rim]) {
    o.position.set(0, 0.95, 0);
    o.rotation.x = -Math.PI / 2;
    scene.add(o);
  }
  const boundaryLabel = textPlate(3.2, 0.34, 768, 82, (ctx) => {
    ctx.fillStyle = PRINT_INK;
    ctx.font = "600 40px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text.boundary.toUpperCase(), 384, 41);
  });
  boundaryLabel.position.set(0, 1.02, 1.82);
  scene.add(boundaryLabel);
  const boundaryLabelMaterial = boundaryLabel.material;

  // Two columns outside the slab edges, one segment per gap, growing downward from their anchors.
  const columnMaterial = new THREE.MeshBasicMaterial({ color: C.slate, toneMapped: false });
  const segments = COLUMN_X.flatMap((x) =>
    [1.55, 0].map((anchorY) => {
      const segment = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.55, 0.07), columnMaterial);
      segment.position.set(x, anchorY, -0.85);
      scene.add(segment);
      return { segment, anchorY };
    }),
  );

  // Short stubs tying each layer slab edge into its column.
  const stubs = COLUMN_X.flatMap((x) => {
    const side = Math.sign(x);
    return LAYER_Y.map((y) => {
      const stub = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055, 0.055), columnMaterial);
      stub.position.set(side * 2.425, y, -0.85); // grown state, so the warm-up render matches a real frame
      scene.add(stub);
      return { stub, side };
    });
  });

  // Packets running down the columns.
  const packets = [0, 1, 2, 3].map(() => {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshBasicMaterial({ color: C.mist, transparent: true, opacity: 0, toneMapped: false }),
    );
    ball.position.set(0, 1.55, -0.85);
    scene.add(ball);
    return ball;
  });

  // Shell around the finished structure.
  const shellMaterial = new THREE.LineBasicMaterial({ color: C.slate, transparent: true, opacity: 0, toneMapped: false });
  const shellBox = new THREE.BoxGeometry(6.4, 3.9, 3.1);
  const shell = edges(shellBox, shellMaterial);
  shellBox.dispose();
  shell.position.set(0, -0.15, 0);
  scene.add(shell);

  // Stage floor: a soft additive pool of light.
  const radial = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 6.5),
    new THREE.MeshBasicMaterial({
      map: radial,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  floor.position.set(0, -2.6, 0);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Faint layer rules behind the stack.
  const ruleMaterial = new THREE.MeshBasicMaterial({ color: C.slate, transparent: true, opacity: 0.22, toneMapped: false });
  LAYER_Y.forEach((y) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.012, 0.012), ruleMaterial);
    line.position.set(0, y - 0.2, -1.3);
    scene.add(line);
  });

  // Pay the first render now, not inside the recorder loop: a compile there freezes the clip head.
  camera.position.set(0, 3.2, 16.8);
  camera.lookAt(0, -0.1, 0);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  return {
    canvas,
    renderAt(t) {
      const state = strukturAt(t);
      state.parts.forEach((s, i) => {
        meshes[i].position.set(...s.position);
        meshes[i].rotation.set(...s.rotation);
      });
      planeMaterial.opacity = 0.16 * state.boundary;
      rimMaterial.opacity = state.boundary;
      boundaryLabelMaterial.opacity = state.boundary;
      for (const { segment, anchorY } of segments) {
        segment.scale.y = state.beams;
        segment.position.y = anchorY - 0.775 * state.beams;
      }
      for (const { stub, side } of stubs) {
        stub.scale.x = state.stubs;
        stub.position.x = side * (2.3 + 0.125 * state.stubs);
      }
      state.packets.forEach((p, i) => {
        packets[i].position.x = p.x;
        packets[i].position.y = p.y;
        packets[i].material.opacity = p.alpha;
      });
      shellMaterial.opacity = 0.5 * state.shell;
      camera.position.set(state.camera.x, state.camera.y, state.camera.z);
      camera.lookAt(0, -0.1, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          geometries.add(o.geometry);
          materials.add(o.material as THREE.Material);
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => {
        if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      });
      renderer.dispose();
    },
  };
}
