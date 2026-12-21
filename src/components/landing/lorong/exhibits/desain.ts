import * as THREE from "three";
import { UI_ROUTES } from "../facts";
import { C, PRINT_INK, PRINT_PAPER, TEMPER } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import {
  annexPedestal,
  attachMarkers,
  type BuildExhibit,
  beveledSlab,
  box,
  cableBundle,
  coolingFan,
  createKineticAnimator,
  displayBoard,
  easeBack,
  easeInOut,
  edges,
  face,
  fade,
  glow,
  keyboardDeck,
  label,
  lerp,
  lit,
  loop,
  mat,
  monitorHousing,
  plaque,
  plinth,
  pressureGauge,
  rackHandle,
  ramp,
  statusBar,
  umbilicalConduit,
} from "./kit";

const TINT = TEMPER[1];
const GOLD = "#6AA8FF";

/** Clean generic web-portal palette (Obsidian + Cobalt Studio). */
const BRAND = {
  bg: "#F7F8FA",
  ink: "#091122",
  accent: "#3D5478",
  deep: "#111C33",
  gold: "#6AA8FF",
};

interface Part {
  w: number;
  h: number;
  x: number;
  y: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

/** Crisp geometric FUSE portal mark for the hi-fi web screen mockup. */
function paintPortalMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fillStyle = BRAND.deep;
  ctx.fill();
  ctx.strokeStyle = BRAND.gold;
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.stroke();
  ctx.restore();
}

/** Stage 02 Left (Action): uiPlan Console + Generic Design Studio Hi-Fi Monitor + Blueprint Diagram Desk. */
export const desainLeft: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, T.actionTag, TINT));

  const guide = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = PRINT_PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("STYLE", w * 0.08, h * 0.105);
    [BRAND.bg, BRAND.gold, BRAND.accent, BRAND.deep].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(w * (0.08 + i * 0.22), h * 0.24, w * 0.18, h * 0.16);
    });
    ctx.fillStyle = BRAND.ink;
    ctx.font = `800 ${h * 0.24}px ${SANS}`;
    ctx.fillText("Aa", w * 0.08, h * 0.62);
    ctx.fillStyle = BRAND.accent;
    ctx.font = `500 ${h * 0.24}px ${SANS}`;
    ctx.fillText("Aa", w * 0.4, h * 0.62);
    ctx.fillStyle = "rgba(17,28,51,0.6)";
    ctx.font = `600 ${h * 0.045}px ${MONO}`;
    ctx.fillText("800 / 700", w * 0.08, h * 0.78);
    ctx.fillText("500 / 400", w * 0.08, h * 0.87);
  });
  group.add(guide);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.34 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.42 });
  const ceramic = mat(0xe2dcd0, { roughness: 0.62, metalness: 0.06 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. uiPlan Role & Route Console
  const uiConsole = new THREE.Group();
  uiConsole.userData.uiConsole = true;
  uiConsole.position.set(-1.76, 0.24, -0.35);
  for (const sx of [-0.46, 0.46]) {
    const leg = box(0.06, 1.54, 0.08, steel);
    leg.position.set(sx, 0.77, -0.06);
    const pad = box(0.16, 0.03, 0.22, darkSteel);
    pad.position.set(sx, 0.015, -0.06);
    uiConsole.add(leg, pad);
  }
  const consoleCross = box(1.0, 0.05, 0.06, steel);
  consoleCross.position.set(0, 0.7, -0.06);
  const crownArch = box(1.12, 0.06, 0.14, brassMat);
  crownArch.position.set(0, 1.55, -0.06);
  const planShelf = beveledSlab(1.32, 0.48, 0.04, 0.05, darkSteel);
  planShelf.rotation.x = Math.PI / 2;
  planShelf.position.set(0, 0.92, 0.14);
  const planKb = keyboardDeck(1.08, 0.32, TINT);
  planKb.position.set(0, 0.95, 0.15);
  planKb.rotation.x = 0.08;
  const tokenBay = box(0.16, 0.42, 0.12, ceramic);
  tokenBay.position.set(0.56, 1.18, -0.04);
  uiConsole.add(consoleCross, crownArch, planShelf, planKb, tokenBay);
  for (let ti = 0; ti < 3; ti += 1) {
    const cart = box(0.12, 0.08, 0.08, lit(ti === 0 ? TINT : ti === 1 ? "#6AA8FF" : "#5FBF8F", 0.75));
    cart.position.set(0.58, 1.06 + ti * 0.12, -0.01);
    uiConsole.add(cart);
  }

  const planHead = new THREE.Group();
  planHead.position.set(0, 1.72, 0.02);
  planHead.rotation.x = -0.14;
  planHead.rotation.y = 0.2;
  planHead.add(monitorHousing(1.42, 1.08, 0.07, TINT));
  const planFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.08),
    new THREE.MeshBasicMaterial({
      map: face(1.42, 1.08, (ctx, w, h) => {
        ctx.fillStyle = "#111C33";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = GOLD;
        ctx.fillRect(0, 0, w, h * 0.055);
        ctx.fillStyle = C.mist;
        ctx.font = `700 ${h * 0.078}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("UI PLAN · ROLES & ROUTES", w * 0.06, h * 0.16, w * 0.88);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `700 ${h * 0.086}px ${SANS}`;
        ctx.fillText(`“${T.prompt}”`, w * 0.06, h * 0.31, w * 0.88);
        fillRR(ctx, w * 0.06, h * 0.4, w * 0.88, h * 0.22, 8, "rgba(106,168,255,0.14)");
        ctx.fillStyle = GOLD;
        ctx.font = `700 ${h * 0.072}px ${MONO}`;
        ctx.fillText("Guest", w * 0.1, h * 0.5);
        ctx.fillStyle = PRINT_INK;
        ctx.fillText(UI_ROUTES.slice(0, 2).join("  "), w * 0.36, h * 0.5, w * 0.54);
        fillRR(ctx, w * 0.06, h * 0.67, w * 0.88, h * 0.22, 8, "rgba(159,179,212,0.14)");
        ctx.fillStyle = "#9FB3D4";
        ctx.fillText("Admin", w * 0.1, h * 0.77);
        ctx.fillStyle = PRINT_INK;
        ctx.fillText(UI_ROUTES.slice(2, 4).join("  "), w * 0.36, h * 0.77, w * 0.54);
      }),
      toneMapped: false,
    }),
  );
  planFace.position.z = 0.038;
  const writing = label(T.aiWriting, 1.38, 0.16, { size: 0.58, mono: true, color: "#6AA8FF", bg: "rgba(9,17,34,0.92)" });
  writing.position.set(0, -0.68, 0.06);
  const pulseRim = box(1.56, 0.03, 0.08, lit(TINT, 0.8));
  pulseRim.position.set(0, 0.6, 0);
  planHead.add(planFace, writing, pulseRim);

  // Secondary vertical route-tree screen articulated via curved tubular arm left of planHead
  const routeSide = new THREE.Group();
  routeSide.position.set(-1.02, 0.05, 0.14);
  routeSide.rotation.y = 0.35;
  routeSide.add(monitorHousing(0.62, 0.92, 0.055, "#9FB3D4"));
  const routeArm = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(-0.68, 0, -0.08), new THREE.Vector3(-0.88, 0.03, 0.04), new THREE.Vector3(-1.0, 0.05, 0.1)]),
      16,
      0.022,
      8,
    ),
    steel,
  );
  planHead.add(routeArm);
  const routeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.9),
    new THREE.MeshBasicMaterial({
      map: face(0.6, 0.9, (ctx, cw, ch) => {
        ctx.fillStyle = "#091122";
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = "#6AA8FF";
        ctx.font = `700 ${ch * 0.075}px ${MONO}`;
        ctx.fillText("PETA RUTE", cw * 0.1, ch * 0.14);
        UI_ROUTES.forEach((rt, idx) => {
          fillRR(ctx, cw * 0.1, ch * (0.22 + idx * 0.15), cw * 0.8, ch * 0.1, 4, "rgba(159,179,212,0.16)");
          ctx.fillStyle = PRINT_INK;
          ctx.font = `600 ${ch * 0.07}px ${MONO}`;
          ctx.fillText(rt, cw * 0.14, ch * (0.29 + idx * 0.15));
        });
      }),
      toneMapped: false,
    }),
  );
  routeFace.position.z = 0.032;
  routeSide.add(routeFace);
  planHead.add(routeSide);
  uiConsole.add(planHead);
  group.add(uiConsole);

  // 2. Grounded Blueprint Diagram Drafting Desk (Mermaid Architecture / ERD / BPMN)
  const diagramTable = new THREE.Group();
  diagramTable.userData.diagramTable = true;
  diagramTable.position.set(-1.68, 0.24, 0.56);
  for (const dx of [-0.46, 0.46]) {
    const leg = box(0.055, 0.54, 0.06, steel);
    leg.position.set(dx, 0.27, 0);
    const foot = box(0.14, 0.025, 0.24, darkSteel);
    foot.position.set(dx, 0.012, 0);
    diagramTable.add(leg, foot);
  }
  const slopeDesk = new THREE.Group();
  slopeDesk.position.set(0, 0.58, 0.04);
  slopeDesk.rotation.x = -0.68;
  slopeDesk.add(box(1.26, 0.82, 0.05, darkSteel));
  const deskRim = box(1.3, 0.03, 0.065, mat(0x9fb3d4, { metalness: 0.72, roughness: 0.28 }));
  deskRim.position.set(0, -0.4, 0.015);
  const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.34, 10), brassMat);
  stylus.rotation.z = Math.PI / 2;
  stylus.position.set(0.32, -0.36, 0.045);
  const compassA = box(0.016, 0.18, 0.012, brassMat);
  compassA.position.set(-0.42, -0.32, 0.045);
  compassA.rotation.z = 0.22;
  const compassB = box(0.016, 0.18, 0.012, brassMat);
  compassB.position.set(-0.36, -0.32, 0.045);
  compassB.rotation.z = -0.22;
  slopeDesk.add(deskRim, stylus, compassA, compassB);
  for (const ax of [-0.52, 0.52]) {
    const quadrant = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 6, 16, Math.PI * 0.45), brassMat);
    quadrant.rotation.y = Math.PI / 2;
    quadrant.position.set(ax, 0.48, 0.02);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.44, 8), mat(0xcfd8e3, { metalness: 0.78, roughness: 0.24 }));
    strut.rotation.x = 0.42;
    strut.position.set(ax * 0.85, 0.42, -0.14);
    diagramTable.add(quadrant, strut);
  }
  const brassCompass = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 8), brassMat);
  brassCompass.rotation.z = -0.3;
  brassCompass.position.set(0.44, -0.26, 0.05);
  slopeDesk.add(brassCompass);

  // Rolled architectural scroll cylinders stored under the drafting light-table
  const scrollMat = ceramic;
  const tubeBrass = brassMat;
  for (const rz of [-0.08, 0.06]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 14), scrollMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.22, rz);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 14), tubeBrass);
    band.rotation.z = Math.PI / 2;
    band.position.set(0, 0.22, rz);
    diagramTable.add(roll, band);
  }
  const diagramPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.68),
    new THREE.MeshBasicMaterial({
      map: face(1.12, 0.68, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = GOLD;
        ctx.font = `700 ${h * 0.095}px ${MONO}`;
        ctx.fillText("ERD · MERMAID · BPMN", w * 0.06, h * 0.16, w * 0.88);
        // Simple entity boxes + cardinality connectors
        ctx.strokeStyle = "#9FB3D4";
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.08, h * 0.28, w * 0.34, h * 0.24);
        ctx.strokeRect(w * 0.58, h * 0.28, w * 0.34, h * 0.24);
        ctx.beginPath();
        ctx.moveTo(w * 0.42, h * 0.4);
        ctx.lineTo(w * 0.58, h * 0.4);
        ctx.stroke();
        ctx.fillStyle = PRINT_INK;
        ctx.font = `700 ${h * 0.08}px ${MONO}`;
        ctx.fillText("USER", w * 0.16, h * 0.44);
        ctx.fillText("PROJECT", w * 0.63, h * 0.44, w * 0.26);
        fillRR(ctx, w * 0.08, h * 0.64, w * 0.84, h * 0.22, 6, "rgba(95,191,143,0.16)");
        ctx.fillStyle = "#6AA8FF";
        ctx.font = `700 ${h * 0.08}px ${MONO}`;
        ctx.fillText("||--o{  authFlow -> verified", w * 0.14, h * 0.79, w * 0.74);
      }),
      toneMapped: false,
    }),
  );
  diagramPlate.position.z = 0.03;
  slopeDesk.add(diagramPlate);

  // Anodized T-square sliding bar with micrometer knobs + 3D chamfered crystal ERD prisms with curved cardinality arcs
  const tSquare = box(0.055, 0.84, 0.025, brassMat);
  tSquare.position.set(-0.28, 0, 0.05);
  const tScan = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.82), glow("#5fbf8f", 0.55));
  tScan.position.set(0.035, 0, 0.016);
  tSquare.add(tScan);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12), brassMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(-0.28, -0.36, 0.06);
  slopeDesk.add(tSquare, knob);
  const crystalMat = new THREE.MeshPhysicalMaterial({ color: 0x6aa8ff, transparent: true, opacity: 0.28, roughness: 0.3, clearcoat: 0.2 });
  const crystals: { crystal: THREE.Mesh; holo: THREE.LineSegments; coneMat: THREE.MeshBasicMaterial; dbPip: THREE.Mesh; baseY: number; phase: number }[] = [];
  for (const [idx, [nx, ny]] of ([
    [-0.32, 0.12],
    [0.04, 0.24],
    [0.36, 0.06],
  ] as const).entries()) {
    const holoGeo = new THREE.OctahedronGeometry(0.11, 0);
    const crystal = new THREE.Mesh(holoGeo, crystalMat);
    crystal.scale.set(1.2, 0.8, 0.9);
    crystal.position.set(nx, ny, 0.22);
    const holoNode = edges(holoGeo, "#93C0FF", 0.95);
    holoNode.scale.set(1.2, 0.8, 0.9);
    holoNode.position.set(nx, ny, 0.22);
    const dbPip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 10), glow(idx === 1 ? "#5fbf8f" : "#6AA8FF", 0.85));
    dbPip.position.set(nx, ny - 0.11, 0.17);
    const coneMat = glow("#6AA8FF", 0.16);
    const holoCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12, 1, true), coneMat);
    holoCone.rotation.x = -Math.PI / 2;
    holoCone.position.set(nx, ny, 0.11);
    crystals.push({ crystal, holo: holoNode, coneMat, dbPip, baseY: ny, phase: idx * 1.6 });
    slopeDesk.add(crystal, holoNode, dbPip, holoCone);
  }
  const erdCurve1 = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.32, 0.12, 0.22), new THREE.Vector3(-0.14, 0.26, 0.32), new THREE.Vector3(0.04, 0.24, 0.22)]);
  const erdArc1 = new THREE.Mesh(
    new THREE.TubeGeometry(erdCurve1, 20, 0.012, 8),
    glow("#5fbf8f", 0.9),
  );
  const erdCurve2 = new THREE.CatmullRomCurve3([new THREE.Vector3(0.04, 0.24, 0.22), new THREE.Vector3(0.22, 0.22, 0.32), new THREE.Vector3(0.36, 0.06, 0.22)]);
  const erdArc2 = new THREE.Mesh(
    new THREE.TubeGeometry(erdCurve2, 20, 0.012, 8),
    glow("#9FB3D4", 0.9),
  );
  const erdOrbs = [erdCurve1, erdCurve2].map((curve, idx) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), glow(idx === 0 ? "#5fbf8f" : "#6AA8FF", 0.98));
    slopeDesk.add(orb);
    return { orb, curve };
  });
  slopeDesk.add(erdArc1, erdArc2);
  diagramTable.add(slopeDesk);
  group.add(diagramTable);

  const spawnPort = new THREE.Object3D();
  spawnPort.position.set(0.55, 0.1, 0.18);
  planHead.add(spawnPort);

  // 3. Interactive Design Studio Desktop Monitor
  const monitorGroup = new THREE.Group();
  monitorGroup.userData.designMonitor = true;
  group.add(monitorGroup);

  const monitorStand = new THREE.Group();
  monitorStand.userData.monitorStand = true;
  monitorStand.position.set(0.86, 0.24, -0.1);
  const standFoot = beveledSlab(1.44, 0.72, 0.06, 0.14, darkSteel);
  standFoot.rotation.x = Math.PI / 2;
  standFoot.position.set(0, 0.03, 0.02);
  const standNeck = box(0.24, 0.72, 0.14, steel);
  standNeck.position.set(0, 0.38, -0.08);
  const neckSpine = box(0.08, 0.76, 0.05, brassMat);
  neckSpine.position.set(0, 0.38, -0.14);
  for (const hx of [-0.18, 0.18]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.56, 12), mat(0xcfd8e3, { metalness: 0.78, roughness: 0.24 }));
    piston.position.set(hx, 0.34, -0.06);
    monitorStand.add(piston);
  }
  const savedDock = box(2.14, 0.22, 0.08, darkSteel);
  savedDock.position.set(0, 0.16, 0.32);
  const saved = label(T.savedHtml, 2.04, 0.18, { size: 0.58, mono: true, color: "#5fbf8f" });
  saved.position.set(0, 0.16, 0.365);
  monitorStand.add(standFoot, standNeck, neckSpine, savedDock, saved);
  monitorGroup.add(
    monitorStand,
    cableBundle([new THREE.Vector3(-1.76, 0.28, -0.35), new THREE.Vector3(-0.45, 0.3, -0.25), new THREE.Vector3(0.86, 0.28, -0.16)], 0.024, 0x3d5478),
  );

  // Sculpted Ceramic Color-Token Calibrator & 4-Fader Studio Mixer Deck + Rotary Wheel beside monitor base
  const swatchRack = new THREE.Group();
  swatchRack.position.set(2.38, 0.24, 0.42);
  swatchRack.rotation.y = -0.32;
  const rackBase = beveledSlab(0.84, 0.3, 0.06, 0.05, ceramic);
  rackBase.rotation.x = Math.PI / 2;
  rackBase.position.y = 0.03;
  const calBar = statusBar(4, 0.1, [BRAND.gold, "#5fbf8f", "#9FB3D4", BRAND.gold]);
  calBar.position.set(0, 0.072, 0.11);
  calBar.rotation.x = -0.5;
  swatchRack.add(rackBase, calBar);
  const faderKnobs: THREE.Mesh[] = [];
  const levelBars: THREE.Mesh[] = [];
  [BRAND.bg, BRAND.gold, BRAND.accent, BRAND.deep].forEach((hexColor, idx) => {
    const xPos = -0.27 + idx * 0.18;
    const chip = box(0.14, 0.28, 0.04, mat(hexColor, { roughness: 0.48, metalness: 0.22 }));
    chip.position.set(xPos, 0.19, -0.02);
    chip.rotation.x = -0.15;
    const faderTrack = box(0.02, 0.02, 0.12, darkSteel);
    faderTrack.position.set(xPos, 0.065, 0.05);
    const knobCap = box(0.045, 0.025, 0.032, brassMat);
    knobCap.position.set(xPos, 0.08, 0.03 + (idx % 3) * 0.025);
    const meterMat = glow(idx === 1 ? "#5fbf8f" : "#6AA8FF", 0.88);
    const levelBar = box(0.016, 0.1, 0.014, meterMat);
    levelBar.position.set(xPos + 0.038, 0.11, 0.045);
    faderKnobs.push(knobCap);
    levelBars.push(levelBar);
    swatchRack.add(chip, faderTrack, knobCap, levelBar);
  });
  const rotaryWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.055, 24),
    brassMat,
  );
  rotaryWheel.position.set(-0.56, 0.04, 0.06);
  swatchRack.add(rotaryWheel);
  monitorGroup.add(swatchRack);

  const screen = new THREE.Group();
  screen.position.set(0.86, 2.02, -0.08);
  screen.rotation.y = -0.18;
  const SW = 3.16;
  const SH = 2.12;
  const monBody = monitorHousing(SW, SH + 0.18, 0.09, "#5fbf8f");
  monBody.position.y = -0.01;
  screen.add(monBody);
  const camPod = box(0.42, 0.055, 0.09, darkSteel);
  camPod.position.set(0, SH / 2 + 0.19, 0.02);
  const camLens = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), lit("#5fbf8f", 1.2));
  camLens.position.set(0, SH / 2 + 0.19, 0.068);
  const studioBar = box(SW * 0.72, 0.032, 0.14, brassMat);
  studioBar.position.set(0, SH / 2 + 0.25, 0.06);
  const studioStrip = box(SW * 0.66, 0.014, 0.028, glow("#93C0FF", 0.78));
  studioStrip.position.set(0, SH / 2 + 0.23, 0.11);
  screen.add(camPod, camLens, studioBar, studioStrip);
  const bgMap = face(SW, SH, (ctx, w, h) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(106,168,255,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 22, w - 40, h * 0.14);
    ctx.strokeRect(20, h * 0.21, w * 0.46, h * 0.38);
    ctx.strokeRect(w * 0.51, h * 0.21, w * 0.45, h * 0.38);
    for (let c = 0; c < 3; c += 1) {
      ctx.strokeRect(20 + c * (w * 0.315), h * 0.65, w * 0.29, h * 0.26);
    }
    ctx.fillStyle = "rgba(106,168,255,0.34)";
    ctx.font = `600 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("WIREFRAME · DESIGN STUDIO PREVIEW", 34, h * 0.11);
  });
  const bgMat = new THREE.MeshStandardMaterial({
    map: bgMap,
    emissive: 0xffffff,
    emissiveMap: bgMap,
    emissiveIntensity: 0.55,
    roughness: 0.65,
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), bgMat);
  bg.position.set(0, -0.08, 0.048);
  screen.add(bg);
  ["#e5484d", "#d9b45e", "#5fbf8f"].forEach((c, i) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: c }));
    dot.position.set(-SW / 2 + 0.1 + i * 0.1, SH / 2 + 0.05, 0.049);
    screen.add(dot);
  });
  const url = label("/  ·  design studio", 1.25, 0.12, { size: 0.62, mono: true, color: C.mist, bg: "rgba(154,169,184,0.12)" });
  url.position.set(-0.55, SH / 2 + 0.05, 0.05);
  screen.add(url);
  monitorGroup.add(screen);

  const parts: Part[] = [
    {
      w: 2.96,
      h: 0.2,
      x: 0,
      y: 0.85,
      draw: (ctx, w, h) => {
        ctx.fillStyle = BRAND.bg;
        ctx.fillRect(0, 0, w, h);
        paintPortalMark(ctx, 28, h * 0.5, h * 0.28);
        ctx.fillStyle = BRAND.ink;
        ctx.font = `800 ${h * 0.44}px ${SANS}`;
        ctx.textBaseline = "middle";
        ctx.fillText("Portal FUSE", 28 + h * 0.46, h / 2);
        ctx.font = `600 ${h * 0.36}px ${SANS}`;
        ["Beranda", "Login", "Dasbor"].forEach((s, i) => ctx.fillText(s, w - 290 + i * 94, h / 2));
      },
    },
    {
      w: 1.44,
      h: 0.76,
      x: -0.71,
      y: 0.27,
      draw: (ctx, w, h) => {
        ctx.fillStyle = BRAND.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.font = `800 ${h * 0.19}px ${SANS}`;
        ctx.fillStyle = BRAND.ink;
        ctx.fillText(T.hero[0], 8, h * 0.3);
        ctx.fillStyle = BRAND.accent;
        ctx.fillText(T.hero[1], 8, h * 0.56);
        ctx.font = `500 ${h * 0.085}px ${SANS}`;
        ctx.fillStyle = BRAND.deep;
        ctx.fillText(T.heroSub, 8, h * 0.82);
      },
    },
    {
      w: 0.68,
      h: 0.2,
      x: -1.04,
      y: -0.24,
      draw: (ctx, w, h) => {
        fillRR(ctx, 0, 0, w, h, h / 2, BRAND.deep);
        ctx.fillStyle = "#F7F8FA";
        ctx.font = `700 ${h * 0.4}px ${SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(T.cta, w / 2, h / 2);
      },
    },
    {
      w: 1.28,
      h: 0.88,
      x: 0.77,
      y: 0.23,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#1A2947");
        g.addColorStop(1, BRAND.deep);
        fillRR(ctx, 0, 0, w, h, 20, "transparent");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = BRAND.gold;
        ctx.lineWidth = 6;
        ctx.strokeRect(w * 0.16, h * 0.18, w * 0.68, h * 0.64);
        paintPortalMark(ctx, w * 0.5, h * 0.44, h * 0.14);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `700 ${h * 0.09}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("NIST · ISO", w * 0.5, h * 0.72);
      },
    },
    ...T.products.map((name, i) => ({
      w: 0.91,
      h: 0.58,
      x: -1.01 + i * 1.01,
      y: -0.65,
      draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        fillRR(ctx, 0, 0, w, h, 14, PRINT_PAPER);
        fillRR(ctx, 10, 10, w - 20, h * 0.36, 10, [BRAND.deep, BRAND.accent, "#1A2947"][i]);
        ctx.fillStyle = BRAND.ink;
        ctx.font = `700 ${h * 0.135}px ${SANS}`;
        ctx.fillText(name, 14, h * 0.65, w - 28);
        ctx.fillStyle = BRAND.accent;
        ctx.font = `700 ${h * 0.105}px ${MONO}`;
        ctx.fillText(["A.8.5 · MFA", "A.5.31 · PII", "A.8.15 · Log"][i], 14, h * 0.86, w - 28);
      },
    })),
  ];

  const sideShell = mat(0x1a2947, { roughness: 0.45, metalness: 0.25 });
  const pieces = parts.map((p, i) => {
    const geometry = new THREE.BoxGeometry(p.w, p.h, 0.05);
    const skin = new THREE.Group();
    const blockBody = new THREE.Mesh(geometry, sideShell);
    const frontFace = new THREE.Mesh(
      new THREE.PlaneGeometry(p.w, p.h),
      new THREE.MeshStandardMaterial({ map: face(p.w, p.h, p.draw), roughness: 0.5 }),
    );
    frontFace.position.z = 0.026;
    frontFace.userData.noShadowCast = true;
    skin.add(blockBody, frontFace);
    const wire = edges(geometry, "#6AA8FF", 1);
    const piece = new THREE.Group();
    piece.add(skin, wire);
    screen.add(piece);
    const angle = (i / parts.length) * Math.PI * 2;
    return {
      piece,
      skin,
      wire,
      final: new THREE.Vector3(p.x, p.y - 0.08, 0.095),
      spread: new THREE.Vector3(p.x * 1.15 + Math.cos(angle) * 0.3, p.y * 1.2 + Math.sin(angle) * 0.25, 0.55 + (i % 3) * 0.3),
      spin: new THREE.Euler((i % 2 ? 1 : -1) * 0.5, (i % 3) * 0.4 - 0.4, (i % 2 ? -1 : 1) * 0.25),
    };
  });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow("#93C0FF", 0.9));
  screen.add(flash);

  // Cursor opens one UI module card interactively
  const cursor = new THREE.Group();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 3), new THREE.MeshBasicMaterial({ color: 0x091122, toneMapped: false }));
  arrow.rotation.z = -1.95;
  cursor.add(arrow);
  cursor.position.set(1.0, 0.5, 0.3);
  const tap = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.01, 6, 26),
    new THREE.MeshBasicMaterial({ color: 0x091122, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
  );
  tap.position.z = 0.28;
  screen.add(cursor, tap);

  const card = new THREE.Group();
  const CW = 1.95;
  const CH2 = 1.12;
  card.position.set(0.15, -0.04, 0.24);
  card.add(box(CW, CH2, 0.03, mat(0xe4ded2, { roughness: 0.6 })));
  const cardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(CW, CH2),
    new THREE.MeshBasicMaterial({
      map: face(CW, CH2, (ctx, w, h) => {
        ctx.fillStyle = PRINT_PAPER;
        ctx.fillRect(0, 0, w, h);
        const g = ctx.createLinearGradient(0, 0, w * 0.45, h);
        g.addColorStop(0, "#1A2947");
        g.addColorStop(1, BRAND.deep);
        ctx.fillStyle = g;
        ctx.fillRect(w * 0.06, h * 0.1, w * 0.34, h * 0.8);
        paintPortalMark(ctx, w * 0.23, h * 0.5, h * 0.16);
        ctx.fillStyle = BRAND.ink;
        ctx.textAlign = "left";
        ctx.font = `800 ${h * 0.145}px ${SANS}`;
        ctx.fillText(T.products[0], w * 0.46, h * 0.3, w * 0.48);
        ctx.font = `600 ${h * 0.1}px ${MONO}`;
        ctx.fillStyle = BRAND.accent;
        ctx.fillText("HTML · ROLE: ADMIN", w * 0.46, h * 0.45);
        ctx.fillStyle = "rgba(9,17,34,0.58)";
        ctx.font = `500 ${h * 0.08}px ${SANS}`;
        ctx.fillText(T.heroSub, w * 0.46, h * 0.56, w * 0.46);
        fillRR(ctx, w * 0.46, h * 0.68, w * 0.36, h * 0.18, 12, BRAND.deep);
        ctx.fillStyle = "#F7F8FA";
        ctx.textAlign = "center";
        ctx.font = `700 ${h * 0.09}px ${SANS}`;
        ctx.fillText("✓ Disetujui", w * 0.64, h * 0.79);
      }),
      toneMapped: false,
    }),
  );
  cardFace.position.z = 0.017;
  card.add(cardFace);
  card.scale.setScalar(0.001);
  screen.add(card);

  const port0 = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const bgFrom = new THREE.Color(0x9fb3d4);
  const bgTo = new THREE.Color(BRAND.bg);

  // 4. Design Token & WCAG Contrast Calibration Rig (Annex Pedestal on left wing)
  const tokenFoundry = new THREE.Group();
  tokenFoundry.userData.tokenFoundry = true;
  tokenFoundry.position.set(-4.02, 0, 0.08);
  tokenFoundry.add(annexPedestal(0.98, 1.14, TINT));

  const foundryHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 16), darkSteel);
  foundryHub.position.y = 0.43;
  const foundryMast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.48, 12), steel);
  foundryMast.position.y = 1.18;
  const foundryGauge = pressureGauge(0.12, "#5fbf8f");
  foundryGauge.position.set(0, 1.08, 0.11);
  const calRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 8, 28), brassMat);
  calRing.rotation.x = Math.PI / 2;
  calRing.position.y = 1.38;
  tokenFoundry.add(foundryHub, foundryMast, foundryGauge, calRing);

  const tokenVials = [BRAND.ink, BRAND.gold, BRAND.bg, "#5FBF8F"] as const;
  tokenVials.forEach((vHex, vi) => {
    const a = (vi / 4) * Math.PI * 2 + Math.PI / 4;
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 10), lit(vHex, vi === 0 ? 0.25 : 0.72));
    vial.position.set(Math.cos(a) * 0.25, 0.62, Math.sin(a) * 0.25);
    const vialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10), brassMat);
    vialCap.position.set(Math.cos(a) * 0.25, 0.74, Math.sin(a) * 0.25);
    tokenFoundry.add(vial, vialCap);
  });

  const viewportOrbit = new THREE.Group();
  viewportOrbit.position.y = 1.72;
  const viewFrames = (
    [
      ["DESKTOP", 0.38, 0.24],
      ["TABLET", 0.26, 0.3],
      ["MOBILE", 0.18, 0.32],
    ] as const
  ).map(([tag, fw, fh], fi) => {
    const fg = new THREE.Group();
    const a = (fi / 3) * Math.PI * 2;
    fg.position.set(Math.cos(a) * 0.3, (fi - 1) * 0.08, Math.sin(a) * 0.3);
    fg.rotation.y = -a + Math.PI / 2;
    const rim = box(fw + 0.03, fh + 0.03, 0.02, brassMat);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), glow(fi === 2 ? "#5fbf8f" : TINT, 0.34));
    pane.position.z = 0.014;
    const tagMesh = label(tag, fw * 0.92, 0.085, { size: 0.56, mono: true, color: "#93C0FF", weight: 700 });
    tagMesh.position.z = 0.02;
    fg.add(rim, pane, tagMesh);
    viewportOrbit.add(fg);
    return fg;
  });
  tokenFoundry.add(viewportOrbit);

  const foundryPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.24),
    new THREE.MeshBasicMaterial({
      map: face(0.68, 0.24, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("TOKEN + WCAG RIG", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#6AA8FF";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("CONTRAST AA+ 7.4:1", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  foundryPlate.position.set(0, 0.48, 0.42);
  foundryPlate.rotation.x = -0.26;
  tokenFoundry.add(foundryPlate);
  group.add(tokenFoundry, umbilicalConduit(-3.53, -2.85, 0.08, TINT));

  const hotspots = [
    {
      object: uiConsole,
      id: "s2-ui-plan",
      role: "action" as const,
      icon: "routes" as const,
      markerPos: [-1.76, 2.95, -0.35] as const,
    },
    {
      object: monitorGroup,
      id: "s2-design-monitor",
      role: "action" as const,
      icon: "screen" as const,
      markerPos: [0.86, 3.66, -0.08] as const,
    },
    {
      object: diagramTable,
      id: "s2-diagram-table",
      role: "action" as const,
      icon: "diagram" as const,
      markerPos: [-1.68, 1.4, 0.6] as const,
    },
    {
      object: tokenFoundry,
      id: "s2-token-foundry",
      role: "action" as const,
      icon: "screen" as const,
      markerPos: [-4.02, 2.74, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticL = createKineticAnimator(group);

  return {
    group,
    rest: 12.5,
    duration: 16,
    hotspots,
    markers,
    update(time) {
      kineticL(time);
      rotaryWheel.rotation.y = time * 0.9;
      const tSquareX = Math.sin(time * 0.75) * 0.36;
      tSquare.position.x = tSquareX;
      knob.position.x = tSquareX;
      faderKnobs.forEach((fk, fi) => {
        const level = 0.5 + 0.5 * Math.sin(time * 1.9 + fi * 1.3);
        fk.position.z = 0.015 + 0.07 * level;
        const lv = levelBars[fi];
        lv.scale.y = 0.25 + level * 0.95;
        lv.position.y = 0.06 + (lv.scale.y * 0.1) / 2;
      });
      crystals.forEach(({ crystal, holo, coneMat, dbPip, baseY, phase }) => {
        const wave = Math.sin(time * 2.1 + phase);
        const py = baseY + wave * 0.025;
        const ry = time * 0.85 + phase;
        crystal.position.y = py;
        holo.position.y = py;
        crystal.rotation.y = ry;
        holo.rotation.y = ry;
        dbPip.rotation.y = -time * 1.4;
        coneMat.opacity = 0.12 + 0.1 * (0.5 + 0.5 * wave);
      });
      erdOrbs.forEach(({ orb, curve }, i) => {
        orb.position.copy(curve.getPointAt(((time * 0.48 + i * 0.35) % 1 + 1) % 1));
      });
      const t = loop(time, 16);
      const thinking = ramp(t, 1, 1.4) * (1 - ramp(t, 9.5, 10.5));
      (pulseRim.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + thinking * (1.2 + Math.sin(time * 9) * 0.45);
      fade(writing, ramp(t, 1.1, 1.6) * (1 - ramp(t, 9.6, 10.2)));

      screen.worldToLocal(spawnPort.getWorldPosition(port0));

      pieces.forEach((p, i) => {
        const born = ramp(t, 0.3 + i * 0.14, 1.1 + i * 0.14);
        const place = ramp(t, 1.8 + i * 0.45, 2.5 + i * 0.45);
        const e = easeBack(place);
        const rotLeft = Math.max(0, 1 - place * 1.18);
        tmp.lerpVectors(port0, p.spread, easeInOut(born));
        tmp.y += Math.sin(time * 1.3 + i) * 0.03 * (1 - place);
        p.piece.position.lerpVectors(tmp, p.final, e);
        p.piece.rotation.set(p.spin.x * rotLeft, p.spin.y * rotLeft + Math.sin(time * 0.6 + i) * 0.1 * rotLeft, p.spin.z * rotLeft);
        p.piece.scale.setScalar(Math.max(0.001, lerp(0.1, 1, easeInOut(born))));
        p.piece.visible = born > 0;
        fade(p.skin, ramp(t, 2.0 + i * 0.45, 2.55 + i * 0.45));
        fade(p.wire, 1 - ramp(t, 2.35 + i * 0.45, 2.75 + i * 0.45));
      });

      const landed = pieces.findLastIndex((_, i) => t >= 2.5 + i * 0.45);
      const since = landed >= 0 ? t - (2.5 + landed * 0.45) : 9;
      flash.visible = since < 0.35;
      if (flash.visible) {
        const p = parts[landed];
        flash.position.set(p.x, p.y - 0.08, 0.13);
        flash.scale.set(p.w + 0.2, p.h + 0.2, 1);
        (flash.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - since / 0.35);
      }

      const phaseBg = ramp(t, 6.2, 7.2);
      bgMat.color.lerpColors(bgFrom, bgTo, phaseBg);
      bgMat.emissiveIntensity = lerp(0.55, 0.08, phaseBg);
      screen.rotation.y = -0.18 + Math.sin(ramp(t, 7.4, 13.8) * Math.PI) * 0.22;
      fade(saved, 0.2 + 0.8 * ramp(t, 7.0, 7.6));

      const reach = easeInOut(ramp(t, 8.5, 9.3));
      cursor.visible = t > 8.5 && t < 11.2;
      cursor.position.set(lerp(1.0, -1.01, reach), lerp(0.5, -0.6, reach), 0.3);
      const click = ramp(t, 9.4, 9.8);
      tap.visible = click > 0 && click < 1;
      tap.position.set(cursor.position.x, cursor.position.y, 0.28);
      tap.scale.setScalar(lerp(0.4, 1.7, click));
      (tap.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - click);
      const open = easeBack(ramp(t, 9.6, 10.3));
      card.scale.setScalar(Math.max(0.001, open));
      card.visible = open > 0.01;
      fade(card, 1 - ramp(t, 14.8, 15.8));
      viewportOrbit.rotation.y = time * 0.72;
      calRing.rotation.z = time * 0.4;
      viewFrames.forEach((vf, vi) => {
        vf.position.y = (vi - 1) * 0.06 + Math.sin(time * 2.4 + vi * 1.4) * 0.04;
      });
    },
  };
};

/** Stage 02 Right (Output): 3-Tier Architecture + Physical Trust Gate + STRIDE Telemetry Matrix Board. */
export const desainRight: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, T.outputTag, TINT));

  const strideSheet = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("STRIDE", w * 0.08, h * 0.105);
    T.stride.forEach((threat, i) => {
      const y = h * (0.27 + i * 0.175);
      ctx.fillStyle = "#b4232a";
      ctx.font = `700 ${h * 0.044}px ${MONO}`;
      ctx.fillText(threat, w * 0.08, y, w * 0.76);
      ctx.fillStyle = "#1A2947";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(T.mitigations[i], w * 0.08, y + h * 0.055, w * 0.72);
      ctx.fillStyle = "#6AA8FF";
      ctx.font = `800 ${h * 0.058}px ${SANS}`;
      ctx.fillText("✓", w * 0.86, y + h * 0.02);
      ctx.fillStyle = "rgba(26,41,71,0.12)";
      ctx.fillRect(w * 0.08, y + h * 0.082, w * 0.84, h * 0.008);
    });
  });
  group.add(strideSheet);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const brassRibMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.32 });

  // 1. 3-Tier Architecture Nodes (Browser -> Next.js -> PostgreSQL)
  const archNodes = new THREE.Group();
  archNodes.userData.archNodes = true;
  group.add(archNodes);

  const browser = new THREE.Group();
  browser.position.set(-1.88, 0.25, 0.18);
  const bFoot = beveledSlab(0.54, 0.38, 0.045, 0.08, darkSteel);
  bFoot.rotation.x = Math.PI / 2;
  bFoot.position.y = 0.022;
  const monitor = monitorHousing(0.95, 0.62, 0.065, 0xb2b5b8);
  monitor.position.y = 1.05;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.52),
    new THREE.MeshBasicMaterial({
      map: face(0.85, 0.52, (ctx, cw, ch) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, cw, ch * 0.16);
        ["#e5484d", "#6AA8FF", "#5fbf8f"].forEach((dc, di) => {
          ctx.fillStyle = dc;
          ctx.beginPath();
          ctx.arc(cw * (0.06 + di * 0.05), ch * 0.08, ch * 0.026, 0, Math.PI * 2);
          ctx.fill();
        });
        fillRR(ctx, cw * 0.24, ch * 0.03, cw * 0.52, ch * 0.1, 4, "#091122");
        ctx.fillStyle = "#93C0FF";
        ctx.font = `600 ${ch * 0.068}px ${MONO}`;
        ctx.fillText("https://app.fuse.dev", cw * 0.27, ch * 0.1, cw * 0.46);
        ctx.fillStyle = "#111C33";
        ctx.fillRect(cw * 0.04, ch * 0.22, cw * 0.2, ch * 0.72);
        [0, 1, 2].forEach((ci) => {
          fillRR(ctx, cw * (0.28 + ci * 0.23), ch * 0.24, cw * 0.2, ch * 0.28, 4, "rgba(106,168,255,0.18)");
        });
        fillRR(ctx, cw * 0.28, ch * 0.6, cw * 0.66, ch * 0.28, 6, "rgba(95,191,143,0.18)");
        ctx.fillStyle = "#6AA8FF";
        ctx.font = `700 ${ch * 0.08}px ${MONO}`;
        ctx.fillText("✓ TLS 1.3 · AUTH", cw * 0.34, ch * 0.77, cw * 0.56);
      }),
      toneMapped: false,
    }),
  );
  glass.position.set(0, 1.05, 0.042);
  const stand = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.04, -0.06), new THREE.Vector3(0, 0.46, -0.14), new THREE.Vector3(0, 0.92, -0.04)]), 16, 0.042, 10),
    brassRibMat,
  );
  const bKb = keyboardDeck(0.86, 0.3, 0x9fb3d4);
  bKb.position.set(0, 0.28, 0.24);
  const bTag = box(0.95, 0.2, 0.05, darkSteel);
  bTag.position.set(0, 1.48, 0.01);
  const bName = label("Browser", 0.9, 0.16, { size: 0.68, weight: 700 });
  bName.position.set(0, 1.48, 0.04);
  browser.add(bFoot, monitor, glass, stand, bKb, bTag, bName);
  archNodes.add(browser);

  const server = new THREE.Group();
  server.position.set(0.38, 0.25, -0.06);
  const sChassis = beveledSlab(0.86, 1.24, 0.72, 0.06, darkSteel);
  sChassis.position.y = 0.62;
  server.add(sChassis);
  const leds: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const unit = box(0.76, 0.32, 0.68, steel);
    unit.position.y = 0.24 + i * 0.38;
    const hLeft = rackHandle(0.11);
    hLeft.rotation.z = Math.PI / 2;
    hLeft.position.set(-0.31, 0.24 + i * 0.38, 0.34);
    const vent = box(0.38, 0.08, 0.02, darkSteel);
    vent.position.set(0, 0.24 + i * 0.38, 0.345);
    server.add(unit, hLeft, vent);
    const led = lit("#5fbf8f", 1.5);
    leds.push(led);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), led);
    dot.position.set(0.28, 0.24 + i * 0.38, 0.35);
    server.add(dot);
  }
  const sStatus = statusBar(6, 0.08, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f", "#9FB3D4", "#5fbf8f"]);
  sStatus.position.set(0, 1.21, 0.365);
  for (const rx of [-0.4, 0.4]) {
    const rackRail = box(0.025, 1.18, 0.025, brassRibMat);
    rackRail.position.set(rx, 0.62, 0.36);
    server.add(rackRail);
  }
  const bladeDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.12, 0.014),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.14, roughness: 0.3, clearcoat: 0.15, depthWrite: false }),
  );
  bladeDoor.position.set(0, 0.62, 0.368);
  const sTag = box(0.84, 0.2, 0.06, darkSteel);
  sTag.position.set(0, 1.38, 0.33);
  const sName = label("Next.js", 0.8, 0.16, { size: 0.68, weight: 700 });
  sName.position.set(0, 1.38, 0.365);
  server.add(bladeDoor, sStatus, sTag, sName);
  archNodes.add(server);

  const db = new THREE.Group();
  db.position.set(1.88, 0.25, -0.06);
  const dbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 28), darkSteel);
  dbBase.position.y = 0.03;
  const dbDome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.06, 24), brassRibMat);
  dbDome.position.y = 0.9;
  db.add(dbBase, dbDome);
  const dbRimMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 32), steel);
    disk.position.y = 0.18 + i * 0.28;
    db.add(disk);
    const rimMat = glow(TINT, 0.85);
    dbRimMats.push(rimMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 40), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.3 + i * 0.28;
    db.add(rim);
  }
  for (let r = 0; r < 6; r += 1) {
    const ang = (r / 6) * Math.PI * 2 + 0.25;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), brassRibMat);
    rod.position.set(Math.cos(ang) * 0.38, 0.46, Math.sin(ang) * 0.38);
    db.add(rod);
  }
  const dbSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 0.88, 28, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.1, roughness: 0.32, clearcoat: 0.16, depthWrite: false }),
  );
  dbSleeve.position.y = 0.46;
  const actuatorPivot = new THREE.Group();
  actuatorPivot.position.set(0.28, 0.62, 0);
  const actuatorArm = box(0.26, 0.022, 0.025, brassRibMat);
  actuatorArm.position.x = -0.14;
  actuatorPivot.add(actuatorArm);
  db.add(dbSleeve, actuatorPivot);
  const dbTag = box(0.98, 0.2, 0.05, darkSteel);
  dbTag.position.set(0, 1.16, 0.34);
  const dbName = label("PostgreSQL", 0.94, 0.16, { size: 0.64, weight: 700 });
  dbName.position.set(0, 1.16, 0.37);
  db.add(dbTag, dbName);

  // Twin cooling fan turbine shrouds atop Next.js blade tower + UPS backup battery pack with 3D pressure dial beside PostgreSQL
  for (const fx of [-0.2, 0.2]) {
    const fan = coolingFan(0.14, darkSteel, brassRibMat);
    fan.position.set(fx, 1.26, -0.04);
    server.add(fan);
  }
  const upsBox = box(0.46, 0.58, 0.42, darkSteel);
  upsBox.position.set(0.64, 0.29, -0.18);
  const upsGauge = pressureGauge(0.11, "#5fbf8f");
  upsGauge.position.set(0.64, 0.42, 0.036);
  const upsStatus = statusBar(4, 0.08, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f"]);
  upsStatus.position.set(0.64, 0.2, 0.036);
  db.add(upsBox, upsGauge, upsStatus);
  archNodes.add(db);

  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.42, 1.2, 0.18),
    new THREE.Vector3(-0.52, 1.0, 0.05),
    new THREE.Vector3(0.38, 0.88, -0.02),
    new THREE.Vector3(1.52, 0.78, -0.06),
  ]);
  archNodes.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.022, 8), glow(C.mist, 0.62)));
  // Bridge pylon stanchions + brass insulator rings supporting optical data pipe
  for (const [px, ph, pz] of [
    [-0.98, 0.85, 0.11],
    [0.95, 0.62, -0.04],
  ] as const) {
    const pylon = box(0.06, ph, 0.06, steel);
    pylon.position.set(px, 0.24 + ph / 2, pz);
    const insRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16), brassRibMat);
    insRing.rotation.x = Math.PI / 2;
    insRing.position.set(px, 0.24 + ph, pz);
    archNodes.add(pylon, insRing);
  }
  const packets = [0, 1, 2].map(() => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), glow("#e6f0f8", 1));
    archNodes.add(p);
    return p;
  });
  const tlsRings = [0, 1].map(() => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 18), glow("#5fbf8f", 0.92));
    archNodes.add(r);
    return r;
  });

  // 2. Physical Trust-Boundary Security Gate with Chamfered Bastions & Articulated Optical Turrets
  const trustGate = new THREE.Group();
  trustGate.userData.trustGate = true;
  trustGate.position.set(-0.52, 0.24, -0.02);
  const turretPivots: THREE.Group[] = [];
  const turretBeams: { mat: THREE.MeshBasicMaterial }[] = [];
  for (const gz of [-0.74, 0.74]) {
    const pillar = box(0.09, 1.98, 0.09, steel);
    pillar.position.set(0, 0.99, gz);
    const foot = beveledSlab(0.28, 0.28, 0.07, 0.05, darkSteel);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, 0.035, gz);
    const buttress = box(0.18, 0.45, 0.18, steel);
    buttress.position.set(0, 0.24, gz);
    const armorCollar = box(0.13, 0.1, 0.13, brassRibMat);
    armorCollar.position.set(0, 1.15, gz);
    const turretPivot = new THREE.Group();
    turretPivot.position.set(0, 2.22, gz * 0.72);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 12), brassRibMat);
    const lensOrb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), lit("#e5484d", 0.95));
    lensOrb.position.set(0, 0.06, 0);
    const beamMat = glow("#e5484d", 0.35);
    turretBeams.push({ mat: beamMat });
    const scanBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.024, 1.25, 8, 1, true), beamMat);
    scanBeam.rotation.z = 0.72;
    scanBeam.position.set(-0.42, -0.35, 0);
    turretPivot.add(turret, lensOrb, scanBeam);
    turretPivots.push(turretPivot);
    trustGate.add(pillar, foot, buttress, armorCollar, turretPivot);
  }
  const threshold = box(0.14, 0.025, 1.58, lit("#e5484d", 0.65));
  threshold.position.set(0, 0.014, 0);
  const gateHeader = box(0.16, 0.24, 1.62, darkSteel);
  gateHeader.position.set(0, 2.04, 0);
  const bLabelFront = label(T.boundary.toUpperCase(), 1.38, 0.17, { size: 0.64, mono: true, color: "#f0888b", weight: 700 });
  bLabelFront.position.set(0, 2.04, 0.82);
  const gateCross = box(1.42, 0.22, 0.06, darkSteel);
  gateCross.position.set(0, 2.04, 0.78);
  const shieldMat = new THREE.MeshBasicMaterial({
    map: face(1.44, 1.88, (ctx, cw, ch) => {
      ctx.fillStyle = "rgba(229,72,77,0.22)";
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = "rgba(240,136,139,0.72)";
      ctx.lineWidth = 2.5;
      const rad = cw * 0.12;
      const dx = rad * 1.5;
      const dy = rad * 1.732;
      for (let gx = -1; gx <= Math.ceil(cw / dx) + 1; gx += 1) {
        for (let gy = -1; gy <= Math.ceil(ch / dy) + 1; gy += 1) {
          const cx = gx * dx;
          const cy = gy * dy + (gx % 2 === 0 ? 0 : dy / 2);
          ctx.beginPath();
          for (let h = 0; h < 6; h += 1) {
            const a = (h / 6) * Math.PI * 2;
            const hx = cx + Math.cos(a) * rad * 0.88;
            const hy = cy + Math.sin(a) * rad * 0.88;
            if (h === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    }),
    color: "#ffffff",
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.88), shieldMat);
  shield.rotation.y = Math.PI / 2;
  const shieldRippleMat = glow("#6AA8FF", 0);
  const shieldRipple = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 6), shieldRippleMat);
  shieldRipple.rotation.y = Math.PI / 2;
  shieldRipple.position.set(-0.04, 0.98, 0);
  trustGate.add(shieldRipple);
  const impactSparks = Array.from({ length: 8 }, (_, si) => {
    const a = (si / 8) * Math.PI * 2;
    const spMat = glow(si % 2 === 0 ? "#6AA8FF" : "#f0888b", 0);
    const sp = new THREE.Mesh(new THREE.TetrahedronGeometry(0.042), spMat);
    sp.position.set(-0.06, 0.98, 0);
    trustGate.add(sp);
    return { sp, mat: spMat, dy: Math.cos(a), dz: Math.sin(a) };
  });
  shield.position.set(0, 0.96, 0);
  trustGate.add(threshold, gateHeader, gateCross, bLabelFront, shield);
  group.add(trustGate);

  // 3. Framed STRIDE Telemetry Matrix Board
  const strideBoard = new THREE.Group();
  strideBoard.userData.strideBoard = true;
  strideBoard.position.set(0.25, 0, -0.36);
  for (const sx of [-1.6, 1.6]) {
    const post = box(0.07, 2.95, 0.07, steel);
    post.position.set(sx, 1.72, -0.06);
    const pad = box(0.18, 0.04, 0.2, darkSteel);
    pad.position.set(sx, 0.26, -0.06);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), lit(TINT, 1.1));
    dome.position.set(sx * 1.36, 3.68, 0);
    strideBoard.add(post, pad, dome);
  }
  const matrixPanel = beveledSlab(4.44, 0.94, 0.07, 0.05, darkSteel);
  matrixPanel.position.set(0, 3.16, 0);
  const matrixTrim = box(4.46, 0.03, 0.09, glow(TINT, 0.85));
  matrixTrim.position.set(0, 3.63, 0.01);
  const topTruss = box(4.44, 0.04, 0.06, brassRibMat);
  topTruss.position.set(0, 3.68, -0.02);
  strideBoard.add(matrixPanel, matrixTrim, topTruss);
  group.add(strideBoard);

  const attacks = T.stride.map((name, i) => {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 12), lit("#e5484d", 1.2));
    dart.rotation.z = -Math.PI / 2;
    trustGate.add(dart);

    const col = i % 2;
    const r = Math.floor(i / 2);
    const cellX = -1.08 + col * 2.16;
    const cellY = 3.36 - r * 0.38;
    const cellSlot = box(2.04, 0.3, 0.03, steel);
    cellSlot.position.set(cellX, cellY, 0.035);
    const statusMat = lit("#3D5478", 0.25);
    const statusDot = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), statusMat);
    statusDot.position.set(cellX - 0.92, cellY, 0.056);
    strideBoard.add(cellSlot, statusDot);

    const row = new THREE.Group();
    const threat = label(name, 0.84, 0.17, { size: 0.6, color: "#f0888b", mono: true, align: "left", weight: 700 });
    const fix = label(`✓ ${T.mitigations[i]}`, 1.06, 0.17, { size: 0.56, color: "#5fbf8f", align: "left" });
    threat.position.x = -0.42;
    fix.position.x = 0.46;
    row.add(threat, fix);
    row.position.set(cellX + 0.04, cellY, 0.058);
    strideBoard.add(row);
    return { dart, row, statusMat, y: 0.48 + i * 0.32 };
  });

  // 4. RBAC & Session Auth Relay Column (Annex Pedestal on left wing)
  const authRelay = new THREE.Group();
  authRelay.userData.authRelay = true;
  authRelay.position.set(-3.55, 0, 0.08);
  authRelay.add(annexPedestal(1.12, 1.18, TINT));

  const relayCorePed = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.14, 8), darkSteel);
  relayCorePed.position.y = 0.43;
  const relaySpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.54, 16), steel);
  relaySpindle.position.y = 1.24;
  authRelay.add(relayCorePed, relaySpindle);

  const tierColors = ["#9FB3D4", "#93C0FF", "#5fbf8f"] as const;
  const relayTiers = ["GUEST", "USER", "ADMIN"].map((roleLabel, ri) => {
    const ty = 0.72 + ri * 0.44;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.32 - ri * 0.03, 0.34 - ri * 0.03, 0.07, 16), darkSteel);
    deck.position.y = ty;
    const waveMat = glow(tierColors[ri], 0.85);
    const wave = new THREE.Mesh(new THREE.TorusGeometry(0.34 - ri * 0.03, 0.015, 8, 28), waveMat);
    wave.rotation.x = Math.PI / 2;
    wave.position.y = ty + 0.04;
    const tag = label(roleLabel, 0.44, 0.12, { size: 0.56, mono: true, color: tierColors[ri], weight: 700 });
    tag.position.set(0, ty + 0.01, 0.36 - ri * 0.03);
    authRelay.add(deck, wave, tag);
    return { waveMat, ty };
  });

  const relayComms = new THREE.Group();
  relayComms.position.y = 2.04;
  relayComms.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24), brassRibMat));
  const commCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.12, 8), brassRibMat);
  relayComms.add(commCrown);
  authRelay.add(relayComms);

  const authPackets = [0, 1, 2].map((pi) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), glow(tierColors[pi], 0.96));
    authRelay.add(orb);
    return orb;
  });

  const authPlate = face(0.72, 0.26, (ctx, w, h) => {
    ctx.fillStyle = "#1A2947";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#93C0FF";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = "#93C0FF";
    ctx.font = `800 ${h * 0.25}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillText("RBAC · AUTH RELAY", w * 0.5, h * 0.44, w * 0.86);
    ctx.fillStyle = "#5fbf8f";
    ctx.font = `700 ${h * 0.21}px ${MONO}`;
    ctx.fillText("HTTPONLY · POLICY OK", w * 0.5, h * 0.78, w * 0.86);
  });
  const authSign = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.26), new THREE.MeshBasicMaterial({ map: authPlate, toneMapped: false }));
  authSign.position.set(0, 0.48, 0.42);
  authSign.rotation.x = -0.26;
  authRelay.add(authSign);
  group.add(authRelay, umbilicalConduit(-2.99, -2.85, 0.08, TINT));

  const hotspots = [
    {
      object: archNodes,
      id: "s2-arch-nodes",
      role: "output" as const,
      icon: "server" as const,
      markerPos: [1.58, 2.08, 0.02] as const,
    },
    {
      object: trustGate,
      id: "s2-trust-gate",
      role: "output" as const,
      icon: "shield" as const,
      markerPos: [-0.52, 2.86, 0.02] as const,
    },
    {
      object: strideBoard,
      id: "s2-stride-board",
      role: "output" as const,
      icon: "threat" as const,
      markerPos: [0.25, 4.18, -0.34] as const,
    },
    {
      object: authRelay,
      id: "s2-auth-relay",
      role: "output" as const,
      icon: "server" as const,
      markerPos: [-3.55, 2.74, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticR = createKineticAnimator(group);

  return {
    group,
    rest: 10.5,
    duration: 12,
    hotspots,
    markers,
    update(time) {
      kineticR(time);
      actuatorPivot.rotation.y = Math.sin(time * 2.8) * 0.48;
      dbRimMats.forEach((m, i) => {
        m.opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(time * 4.2 - i * 1.0));
      });
      turretPivots.forEach((tp, i) => {
        tp.rotation.y = Math.sin(time * 2.2 + i * 0.8) * 0.45;
      });
      const t = loop(time, 12);
      packets.forEach((p, i) => {
        p.position.copy(path.getPointAt(((time * 0.35 + i / 3) % 1 + 1) % 1));
      });
      tlsRings.forEach((r, ri) => {
        const u = ((time * 0.35 + ri * 0.5) % 1 + 1) % 1;
        r.position.copy(path.getPointAt(u));
        r.rotation.y = time * 2.5 + ri;
      });
      leds.forEach((led, i) => {
        led.emissiveIntensity = 0.8 + Math.max(0, Math.sin(time * 6 + i * 2)) * 1.4;
      });

      let hit = 0;
      let activeDart = false;
      attacks.forEach((a, i) => {
        const start = 1.6 + i * 1.8;
        const go = ramp(t, start, start + 0.7);
        const back = ramp(t, start + 0.7, start + 1.4);
        a.dart.visible = go > 0 && back < 1;
        if (a.dart.visible) activeDart = true;
        // Relative to trustGate origin (x = -0.52)
        const x = go < 1 ? lerp(-2.25, -0.06, easeInOut(go)) : lerp(-0.06, -1.2, back);
        a.dart.position.set(x, a.y + (go >= 1 ? back * 0.55 : 0), lerp(0.7, 0, go));
        a.dart.rotation.z = go < 1 ? -Math.PI / 2 : Math.PI / 2 + back * 2;
        fade(a.dart, 1 - back);
        if (t >= start + 0.7 && t < start + 1.1) hit = Math.max(hit, 1 - (t - start - 0.7) / 0.4);
        const mitigated = ramp(t, start + 0.7, start + 1.05);
        fade(a.row, 0.22 + 0.78 * mitigated);
        a.statusMat.color.set(mitigated > 0.5 ? "#5fbf8f" : go > 0 ? "#e5484d" : "#3D5478");
        a.statusMat.emissive.set(mitigated > 0.5 ? "#5fbf8f" : go > 0 ? "#e5484d" : "#3D5478");
        a.statusMat.emissiveIntensity = 0.3 + 1.3 * Math.max(go * (1 - mitigated), mitigated);
      });
      turretBeams.forEach((tb, bi) => {
        tb.mat.opacity = (activeDart ? 0.45 : 0.14) * (0.75 + 0.25 * Math.sin(time * 6 + bi));
      });
      shieldRipple.visible = hit > 0.02;
      shieldRippleMat.opacity = hit * 0.85;
      shieldRipple.scale.setScalar(1 + (1 - hit) * 2.8);
      impactSparks.forEach((is, si) => {
        is.sp.visible = hit > 0.02;
        is.mat.opacity = hit * 0.92;
        const spread = (1 - hit) * 0.58;
        is.sp.position.set(-0.08 - (1 - hit) * 0.35, 0.98 + is.dy * spread, is.dz * spread);
        is.sp.rotation.set(time * 8 + si, time * 6, 0);
      });
      shieldMat.opacity = 0.1 + hit * 0.55;
      fade(bLabelFront, 0.35 + 0.65 * ramp(t, 0.4, 1.1));
      relayComms.rotation.y = time * 1.15;
      relayTiers.forEach(({ waveMat }, ri) => {
        waveMat.opacity = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(time * 3.2 - ri * 1.1));
      });
      authPackets.forEach((orb, pi) => {
        const phase = ((time * 0.55 + pi * 0.33) % 1 + 1) % 1;
        const angle = phase * Math.PI * 4 + pi;
        orb.position.set(Math.cos(angle) * 0.22, lerp(0.58, 1.88, phase), Math.sin(angle) * 0.22);
      });
    },
  };
};
