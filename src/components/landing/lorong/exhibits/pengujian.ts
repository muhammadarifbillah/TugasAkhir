import * as THREE from "three";
import { SAMPLE_FINDINGS, SCAN_TOOLS, SCAN_WEIGHTS, SCORE_AFTER, SCORE_BEFORE, SKIPPED_TOOL, type Severity } from "../facts";
import { C, PRINT_INK, TEMPER } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import {
  annexPedestal,
  attachMarkers,
  type BuildExhibit,
  beveledSlab,
  bounce,
  box,
  cableBundle,
  createKineticAnimator,
  displayBoard,
  easeInOut,
  edges,
  face,
  fade,
  glow,
  keyboardDeck,
  label,
  lerp,
  lit,
  liveLabel,
  loop,
  mat,
  monitorHousing,
  plaque,
  plinth,
  pressureGauge,
  ramp,
  statusBar,
  umbilicalConduit,
} from "./kit";

const TINT = TEMPER[3];
const SEV: Record<Severity, string> = { critical: C.critical, high: C.high, medium: C.medium, low: C.low };

const COLS = 7;
const ROWS = 4;
const HIT = [9, 3, 16, 24, 12, 20];
const TAG_Y = [1.85, 2.3, 2.75, 2.05, 2.5, 1.85];

/** Stage 04 Left (Action): Laser Gantry & Code Scanner Fleet + SARIF Findings Review Terminal. */
export const pengujianLeft: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  const pl = plaque(title, T.actionTag, TINT, -1);
  pl.position.z = 1.05;
  group.add(pl);

  const findingsBoard = displayBoard(0.96, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("FINDINGS · SARIF", w * 0.08, h * 0.105, w * 0.84);
    SAMPLE_FINDINGS.slice(0, 5).forEach((f, i) => {
      const y = h * (0.26 + i * 0.145);
      ctx.fillStyle = f.severity === "high" ? "#c93b3f" : f.severity === "medium" ? "#9a7420" : "#3D5478";
      ctx.font = `700 ${h * 0.038}px ${MONO}`;
      ctx.fillText(f.severity.toUpperCase(), w * 0.08, y);
      ctx.fillStyle = "#1A2947";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(f.title, w * 0.08, y + h * 0.05, w * 0.84);
    });
  });
  findingsBoard.position.set(4.88, 0, 0.25);
  findingsBoard.rotation.y = -0.22;
  group.add(findingsBoard);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Code City + Industrial Lattice Gantry + Scanner Fleet
  const scannerRig = new THREE.Group();
  group.add(scannerRig);

  const spireBeacons: THREE.MeshBasicMaterial[] = [];
  const facadeMap = face(0.5, 1.0, (ctx, cw, ch) => {
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#111C33";
    for (let x = 0; x < cw; x += Math.max(8, Math.floor(cw / 6))) {
      ctx.fillRect(x, 0, 2, ch);
    }
    const cols = 4;
    const rows = 8;
    const wx = cw / cols;
    const wy = ch / rows;
    for (let r = 0; r < rows; r += 1) {
      ctx.fillStyle = "#111C33";
      ctx.fillRect(0, r * wy, cw, 3);
      for (let c = 0; c < cols; c += 1) {
        const litRoll = (r * 7 + c * 11) % 5;
        ctx.fillStyle = litRoll === 0 ? "#e4d7b9" : litRoll === 1 ? "#93C0FF" : litRoll === 2 ? "#36383b" : "#1A2947";
        ctx.fillRect(c * wx + 4, r * wy + 5, wx - 8, wy - 9);
      }
    }
  });
  const cityStaticMat = mat(0x1a2947, { map: facadeMap, roughness: 0.34, metalness: 0.3 });
  const hitSet = new Set<number>(HIT);
  const blocks = Array.from({ length: COLS * ROWS }, (_, i) => {
    const h = 0.25 + (((i * 37) % 11) / 11) * 1.1;
    const isHit = hitSet.has(i);
    const m = isHit ? mat(0x1a2947, { map: facadeMap, roughness: 0.34, metalness: 0.3, emissive: 0x000000 }) : cityStaticMat;
    const b = box(0.44, h, 0.34, m);
    b.userData.cityBlock = true;
    const x = -2.18 + (i % COLS) * 0.54;
    const z = -0.72 + Math.floor(i / COLS) * 0.46;
    b.position.set(x, 0.24 + h / 2, z);
    scannerRig.add(b);
    if (h > 0.72) {
      const roofCap = box(0.46, 0.022, 0.36, steel);
      roofCap.position.set(x, 0.252 + h, z);
      const hvacBox = box(0.14, 0.055, 0.14, mat(0xe2dcd0, { roughness: 0.62 }));
      hvacBox.position.set(x - 0.1, 0.29 + h, z + 0.05);
      scannerRig.add(roofCap, hvacBox);
      if (h > 1.0) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.2, 8), brassMat);
        spire.position.set(x + 0.14, 0.36 + h, z - 0.08);
        const beaconMat = glow("#6AA8FF", 0.9);
        spireBeacons.push(beaconMat);
        const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), beaconMat);
        beaconOrb.position.set(x + 0.14, 0.47 + h, z - 0.08);
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.018, 0.03, 10), brassMat);
        dish.rotation.x = 0.55;
        dish.position.set(x - 0.08, 0.33 + h, z - 0.08);
        scannerRig.add(spire, beaconOrb, dish);
      }
    }
    const rows = Math.max(1, Math.floor(h / 0.18));
    for (let r = 0; r < rows; r += 1) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.28 - (r % 3) * 0.05, 0.024), glow(C.mist, 0.42));
      line.position.set(x - 0.04, 0.36 + r * 0.17, z + 0.172);
      scannerRig.add(line);
    }
    return { b, m, x, h, z, isHit };
  });

  const gantryRails = new THREE.Group();
  gantryRails.userData.gantryRails = true;
  const gantryBeacons: THREE.MeshBasicMaterial[] = [];
  const driveDrums: THREE.Mesh[] = [];
  for (const gz of [-0.96, 0.9]) {
    const railBeam = box(3.96, 0.055, 0.055, steel);
    railBeam.position.set(-0.48, 2.28, gz);
    const upperChord = box(3.96, 0.035, 0.04, brassMat);
    upperChord.position.set(-0.48, 2.48, gz);
    gantryRails.add(railBeam, upperChord);
    for (let sx = -2.1; sx <= 1.25; sx += 0.66) {
      const diag = box(0.028, 0.28, 0.028, steel);
      diag.rotation.z = Math.PI / 4;
      diag.position.set(sx, 2.38, gz);
      gantryRails.add(diag);
    }
    for (const gx of [-2.42, 1.46]) {
      const post = box(0.075, 2.24, 0.075, darkSteel);
      post.position.set(gx, 1.36, gz);
      const foot = beveledSlab(0.18, 0.18, 0.04, 0.03, steel);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(gx, 0.255, gz);
      const gusset = box(0.095, 0.18, 0.095, brassMat);
      gusset.position.set(gx, 2.36, gz);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), brassMat);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(gx, 2.38, gz + (gz < 0 ? -0.07 : 0.07));
      driveDrums.push(drum);
      const gBeaconMat = glow("#6AA8FF", 0.95);
      gantryBeacons.push(gBeaconMat);
      const gBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), gBeaconMat);
      gBeacon.position.set(gx, 2.55, gz);
      gantryRails.add(post, foot, gusset, drum, gBeacon);
    }
  }
  for (const tx of [-2.05, 1.08]) {
    const truss = box(0.05, 0.045, 1.88, steel);
    truss.position.set(tx, 2.28, -0.03);
    gantryRails.add(truss);
  }
  const dragChain = box(3.96, 0.035, 0.08, brassMat);
  dragChain.position.set(-0.48, 2.52, -0.96);
  const gantryOrbs = [-0.96, 0.9].map((gz, gi) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), glow(gi === 0 ? "#6AA8FF" : "#5fbf8f", 0.96));
    orb.position.set(-2.42, 2.51, gz);
    gantryRails.add(orb);
    return orb;
  });
  const pcbPad = new THREE.Mesh(
    new THREE.PlaneGeometry(3.86, 1.88),
    new THREE.MeshBasicMaterial({
      map: face(3.86, 1.88, (ctx, cw, ch) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = "rgba(106,168,255,0.22)";
        ctx.lineWidth = 2;
        for (let r = 1; r <= 4; r += 1) {
          ctx.beginPath();
          ctx.moveTo(0, (ch * r) / 5);
          ctx.lineTo(cw, (ch * r) / 5);
          ctx.stroke();
        }
      }),
      toneMapped: false,
    }),
  );
  pcbPad.rotation.x = -Math.PI / 2;
  pcbPad.position.set(-0.56, 0.252, -0.02);
  gantryRails.add(dragChain, pcbPad);
  scannerRig.add(gantryRails);

  const laser = new THREE.Group();
  laser.userData.laserCarriage = true;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.0), glow(TINT, 0.22));
  sheet.rotation.y = Math.PI / 2;
  sheet.position.set(0, 1.24, -0.03);
  const volSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.98), glow(TINT, 0.14));
  volSheet.position.set(0, 1.24, 0.88);
  const coreBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.12), glow("#5fbf8f", 0.48));
  coreBeam.rotation.y = Math.PI / 2;
  coreBeam.position.set(0.04, 1.24, -0.03);
  const floorBar = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.86), glow("#e6f0f8", 0.58));
  floorBar.rotation.x = -Math.PI / 2;
  floorBar.position.set(0, 0.258, -0.03);
  const edge = box(0.03, 0.03, 1.86, glow("#e6f0f8", 1));
  edge.position.set(0, 2.22, -0.03);
  const emitter = box(0.18, 0.11, 1.94, lit(TINT, 1.5));
  emitter.position.set(0, 2.28, -0.03);
  for (const gz of [-0.96, 0.9]) {
    const truck = box(0.24, 0.14, 0.14, darkSteel);
    truck.position.set(0, 2.28, gz);
    laser.add(truck);
  }
  laser.add(sheet, volSheet, coreBeam, floorBar, edge, emitter);
  scannerRig.add(laser);

  const beacons = SAMPLE_FINDINGS.map((f, i) => {
    const block = blocks[HIT[i]];
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12, 1, true), glow(SEV[f.severity], 0.75));
    const pulseMat = glow(SEV[f.severity], 0.85);
    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 18), pulseMat);
    pulseRing.rotation.x = Math.PI / 2;
    scannerRig.add(beam, pulseRing);
    const tag = label(`${f.severity.toUpperCase()} · ${f.title}`, 1.58, 0.18, {
      size: 0.6,
      mono: true,
      weight: 700,
      color: SEV[f.severity],
      bg: "rgba(17,28,51,0.88)",
    });
    scannerRig.add(tag);
    return { f, block, beam, pulseRing, pulseMat, tag };
  });

  // 2. Right Side: Standby Docking Pad for pip-audit + Upright SARIF Review & Patch Console
  const reviewUnit = new THREE.Group();
  reviewUnit.userData.findingsReview = true;
  group.add(reviewUnit);

  const dockX = 2.02;
  const dockZ = 0.22;
  const dockPad = new THREE.Group();
  dockPad.userData.dockPad = true;
  dockPad.position.set(dockX, 0.24, dockZ);
  const dockStem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.4, 8), darkSteel);
  dockStem.position.y = 0.2;
  const dockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.05, 24), steel);
  dockPlate.position.y = 0.44;
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.014, 6, 32), glow("#9FB3D4", 0.8));
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 0.47;
  const chargeRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 6, 24), brassMat);
  chargeRing.rotation.x = Math.PI / 2;
  chargeRing.position.y = 0.472;
  for (let df = 0; df < 4; df += 1) {
    const a = (df / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = box(0.04, 0.18, 0.12, steel);
    fin.rotation.y = a;
    fin.position.set(Math.cos(a) * 0.24, 0.32, Math.sin(a) * 0.24);
    dockPad.add(fin);
  }
  const dockSign = box(0.92, 0.18, 0.04, darkSteel);
  dockSign.position.set(0, 0.24, 0.32);
  const dockLabel = label(`${SKIPPED_TOOL} · ${T.skipped}`, 0.86, 0.14, {
    size: 0.64,
    mono: true,
    weight: 700,
    color: "#9FB3D4",
  });
  dockLabel.position.set(0, 0.24, 0.345);
  dockPad.add(dockStem, dockPlate, dockRing, chargeRing, dockSign, dockLabel);
  reviewUnit.add(
    dockPad,
    cableBundle([new THREE.Vector3(dockX, 0.26, dockZ - 0.1), new THREE.Vector3(dockX, 0.26, -0.45)], 0.02, 0x3d5478),
  );

  // Upright SARIF Findings & Patch Review Console placed behind the dock pad, clear of city blocks
  const sarifConsole = new THREE.Group();
  sarifConsole.position.set(2.02, 0.24, -0.52);
  const cPost = box(0.09, 1.38, 0.09, steel);
  cPost.position.y = 0.69;
  const cFoot = box(0.36, 0.04, 0.32, darkSteel);
  cFoot.position.y = 0.02;
  const cShelf = box(0.88, 0.03, 0.34, darkSteel);
  cShelf.position.set(0, 0.9, 0.16);
  const cKb = keyboardDeck(0.82, 0.26, "#5fbf8f");
  cKb.position.set(0, 0.925, 0.17);
  cKb.rotation.x = 0.14;
  const cBar = statusBar(4, 0.07, ["#e5484d", "#d9b45e", "#5fbf8f", "#5fbf8f"]);
  cBar.position.set(0.24, 0.94, 0.28);
  cBar.rotation.x = -0.35;
  const cHead = new THREE.Group();
  cHead.position.set(0, 1.56, 0.04);
  cHead.rotation.y = -0.22;
  cHead.add(monitorHousing(0.98, 0.86, 0.06, "#5fbf8f"));
  const cFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.86),
    new THREE.MeshBasicMaterial({
      map: face(0.98, 0.86, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.09}px ${MONO}`;
        ctx.fillText("PATCH REVIEW", w * 0.08, h * 0.16);
        SAMPLE_FINDINGS.slice(0, 3).forEach((f, idx) => {
          const y = h * (0.3 + idx * 0.22);
          fillRR(ctx, w * 0.08, y - h * 0.06, w * 0.84, h * 0.16, 6, "rgba(255,255,255,0.06)");
          ctx.fillStyle = PRINT_INK;
          ctx.font = `600 ${h * 0.07}px ${SANS}`;
          ctx.fillText(f.title, w * 0.12, y + h * 0.03, w * 0.56);
          ctx.fillStyle = f.fixed ? "#5fbf8f" : "#d9b45e";
          ctx.font = `700 ${h * 0.07}px ${MONO}`;
          ctx.fillText(f.fixed ? "✓ FIX" : "OPEN", w * 0.72, y + h * 0.03);
        });
      }),
      toneMapped: false,
    }),
  );
  cFace.position.z = 0.035;
  cHead.add(cFace);
  sarifConsole.add(cFoot, cPost, cShelf, cKb, cBar, cHead);
  reviewUnit.add(sarifConsole);

  const drones = SCAN_TOOLS.map((tool) => {
    const d = new THREE.Group();
    const skipped = tool === SKIPPED_TOOL;
    if (skipped) d.userData.skippedDrone = true;
    const rotors: THREE.Group[] = [];
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.065, 8),
      mat(skipped ? 0x5a76a3 : 0x5a76a3, { metalness: 0.58, roughness: 0.3 }),
    );
    const gimbal = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      skipped ? mat(0x3d5478, { roughness: 0.4 }) : brassMat,
    );
    gimbal.position.y = -0.05;
    const lensEye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), glow(skipped ? "#5A76A3" : "#5fbf8f", 0.95));
    lensEye.position.set(0, -0.075, 0.036);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.013, 6, 32), glow(skipped ? "#5A76A3" : TINT, 1));
    ring.rotation.x = Math.PI / 2;
    d.add(hub, gimbal, lensEye, ring);
    for (let a = 0; a < 4; a += 1) {
      const ang = (a / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = box(0.26, 0.02, 0.03, darkSteel);
      arm.rotation.y = ang;
      arm.position.set(Math.cos(ang) * 0.12, 0.01, Math.sin(ang) * 0.12);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), steel);
      pod.position.set(Math.cos(ang) * 0.24, 0.02, Math.sin(ang) * 0.24);
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 6, 16), darkSteel);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.copy(pod.position);
      const rotorPivot = new THREE.Group();
      rotorPivot.position.set(pod.position.x, 0.034, pod.position.z);
      const rotorDisk = new THREE.Mesh(
        new THREE.CircleGeometry(0.068, 12),
        glow(skipped ? "#5A76A3" : 0x6aa8ff, skipped ? 0.1 : 0.28),
      );
      rotorDisk.rotation.x = -Math.PI / 2;
      const blade = box(0.12, 0.004, 0.014, skipped ? darkSteel : brassMat);
      rotorPivot.add(rotorDisk, blade);
      rotors.push(rotorPivot);
      d.add(arm, pod, shroud, rotorPivot);
    }
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.14, 6), mat(0x9fb3d4, { metalness: 0.6, roughness: 0.35 }));
    ant.position.set(-0.08, 0.09, -0.08);
    d.add(ant);
    let coneMat: THREE.MeshBasicMaterial | null = null;
    let radarRing: THREE.Mesh | null = null;
    let radarMat: THREE.MeshBasicMaterial | null = null;
    const navStrobes: THREE.MeshBasicMaterial[] = [];
    if (!skipped) {
      coneMat = glow(TINT, 0.14);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 16, 1, true), coneMat);
      cone.position.y = -0.5;
      radarMat = glow(TINT, 0.45);
      radarRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.3, 24), radarMat);
      radarRing.rotation.x = -Math.PI / 2;
      for (const nx of [-1, 1] as const) {
        const stMat = glow(nx < 0 ? "#e5484d" : "#5fbf8f", 0.95);
        navStrobes.push(stMat);
        const stBulb = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), stMat);
        stBulb.position.set(nx * 0.28, 0.015, 0);
        d.add(stBulb);
      }
      scannerRig.add(radarRing);
      d.add(cone);
    }
    if (skipped) reviewUnit.add(d);
    else scannerRig.add(d);
    return { d, skipped, rotors, coneMat, radarRing, radarMat, navStrobes };
  });

  const riders = SCAN_TOOLS.map((tool) => {
    const skipped = tool === SKIPPED_TOOL;
    const tag = label(tool, 0.88, 0.15, {
      size: 0.68,
      mono: true,
      weight: 700,
      color: PRINT_INK,
      bg: "rgba(17,28,51,0.85)",
      border: `#${TINT.toString(16).padStart(6, "0")}`,
    });
    tag.visible = !skipped;
    scannerRig.add(tag);
    return tag;
  });

  // 3. SBOM & Dependency Centrifuge X-Ray Station (Annex Pedestal on left wing)
  const sbomScanner = new THREE.Group();
  sbomScanner.userData.sbomScanner = true;
  sbomScanner.position.set(-3.62, 0, 0.08);
  sbomScanner.add(annexPedestal(1.14, 1.18, TINT));

  const sbomManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 12), darkSteel);
  sbomManifold.position.y = 0.44;
  const sbomChamber = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.24, 24, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.13, roughness: 0.26, clearcoat: 0.16, depthWrite: false }),
  );
  sbomChamber.position.y = 1.14;
  sbomChamber.userData.noShadowCast = true;
  const sbomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.38, 0.1, 12), brassMat);
  sbomCap.position.y = 1.8;
  sbomScanner.add(sbomManifold, sbomChamber, sbomCap);
  for (const ax of [-0.18, 0.18]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.28, 6), brassMat);
    ant.position.set(ax, 1.98, 0);
    sbomScanner.add(ant);
  }

  const sbomGraph = new THREE.Group();
  sbomGraph.position.y = 1.14;
  const sbomCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glow("#93C0FF", 0.92));
  sbomGraph.add(sbomCore);
  const cveNodes = Array.from({ length: 6 }, (_, ni) => {
    const a = (ni / 6) * Math.PI * 2;
    const ny = (ni % 3 - 1) * 0.24;
    const strut = box(0.24, 0.016, 0.016, brassMat);
    strut.position.set(Math.cos(a) * 0.12, ny * 0.5, Math.sin(a) * 0.12);
    strut.rotation.y = -a;
    const isHitPkg = ni === 1 || ni === 4;
    const nodeMat = glow(isHitPkg ? "#d9b45e" : "#5fbf8f", 0.92);
    const nodeMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), nodeMat);
    nodeMesh.position.set(Math.cos(a) * 0.24, ny, Math.sin(a) * 0.24);
    sbomGraph.add(strut, nodeMesh);
    return { nodeMat, isHitPkg };
  });
  const sbomLaserMat = glow(TINT, 0.88);
  const sbomLaserRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 8, 28), sbomLaserMat);
  sbomLaserRing.rotation.x = Math.PI / 2;
  sbomLaserRing.position.y = 1.14;
  sbomScanner.add(sbomGraph, sbomLaserRing);

  const sbomPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.72, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.23}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("SBOM + TRIVY AUDIT", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("LOCKFILE · 0 CRIT CVE", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  sbomPlate.position.set(0, 0.48, 0.43);
  sbomPlate.rotation.x = -0.26;
  sbomScanner.add(sbomPlate);
  group.add(sbomScanner, umbilicalConduit(-3.05, -2.85, 0.08, TINT));

  // 4. OWASP Top 10 Audit Inspector Tower (Symmetric right wing annex)
  const owaspInspector = new THREE.Group();
  owaspInspector.userData.owaspInspector = true;
  owaspInspector.position.set(3.58, 0, 0.08);
  owaspInspector.add(annexPedestal(1.02, 1.1, TINT));

  for (const sx of [-0.41, 0.41]) {
    const upright = box(0.06, 1.56, 0.075, steel);
    upright.position.set(sx, 1.24, 0);
    const rail = box(0.025, 1.48, 0.09, brassMat);
    rail.position.set(sx, 1.24, 0);
    owaspInspector.add(upright, rail);
  }
  const owaspBack = box(0.78, 1.28, 0.08, darkSteel);
  owaspBack.position.set(0, 1.28, -0.02);
  const owaspScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 1.16),
    new THREE.MeshBasicMaterial({
      map: face(0.7, 1.16, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.058}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("OWASP TOP 10 CHECKS", w * 0.08, h * 0.11, w * 0.84);
        [
          ["A01", "Broken Access Ctrl", "#5fbf8f"],
          ["A03", "Injection + XSS", "#e5484d"],
          ["A05", "Sec Misconfig", "#93C0FF"],
          ["A07", "Auth & Session", "#5fbf8f"],
          ["A10", "SSRF Guard", "#5fbf8f"],
        ].forEach(([code, desc, col], oi) => {
          const ry = h * (0.22 + oi * 0.155);
          fillRR(ctx, w * 0.07, ry - h * 0.05, w * 0.86, h * 0.115, 6, "rgba(255,255,255,0.06)");
          ctx.fillStyle = col;
          ctx.font = `800 ${h * 0.048}px ${MONO}`;
          ctx.fillText(code, w * 0.11, ry + h * 0.02);
          ctx.fillStyle = PRINT_INK;
          ctx.font = `600 ${h * 0.044}px ${SANS}`;
          ctx.fillText(desc, w * 0.28, ry + h * 0.02, w * 0.6);
        });
      }),
      toneMapped: false,
    }),
  );
  owaspScreen.position.set(0, 1.28, 0.032);
  const owaspScanBar = box(0.74, 0.022, 0.03, glow(TINT, 0.94));
  owaspScanBar.position.set(0, 1.28, 0.055);
  const owaspHood = beveledSlab(0.92, 0.42, 0.1, 0.04, darkSteel);
  owaspHood.rotation.x = Math.PI / 2;
  owaspHood.position.set(0, 2.02, 0);
  const owaspBar = statusBar(5, 0.055, ["#5fbf8f", "#e5484d", "#93C0FF", "#5fbf8f", "#5fbf8f"]);
  owaspBar.position.set(0, 2.02, 0.22);
  const owaspCrown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 22), brassMat);
  owaspCrown.position.set(0, 2.24, 0);
  const owaspPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.24),
    new THREE.MeshBasicMaterial({
      map: face(0.72, 0.24, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("OWASP TOP 10 AUDIT", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("RV.1.1 · A.8.8 LIVE", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  owaspPlate.position.set(0, 0.48, 0.42);
  owaspPlate.rotation.x = -0.26;
  owaspInspector.add(owaspBack, owaspScreen, owaspScanBar, owaspHood, owaspBar, owaspCrown, owaspPlate);
  group.add(owaspInspector, umbilicalConduit(2.85, 3.06, 0.08, TINT));

  const hotspots = [
    {
      object: scannerRig,
      id: "s4-scanner-gantry",
      role: "action" as const,
      icon: "radar" as const,
      markerPos: [-0.48, 4.1, 0] as const,
    },
    {
      object: reviewUnit,
      id: "s4-findings-board",
      role: "action" as const,
      icon: "findings" as const,
      markerPos: [2.02, 2.75, -0.35] as const,
    },
    {
      object: sbomScanner,
      id: "s4-sbom-scanner",
      role: "action" as const,
      icon: "radar" as const,
      markerPos: [-3.62, 2.88, 0.08] as const,
    },
    {
      object: owaspInspector,
      id: "s4-owasp-inspector",
      role: "action" as const,
      icon: "findings" as const,
      markerPos: [3.58, 2.9, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticL = createKineticAnimator(group);

  return {
    group,
    rest: 9,
    duration: 13,
    hotspots,
    markers,
    update(time) {
      kineticL(time);
      spireBeacons.forEach((m, i) => {
        m.opacity = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 5.2 + i * 1.3));
      });
      gantryOrbs.forEach((orb, i) => {
        const u = ((time * 0.38 + i * 0.5) % 1 + 1) % 1;
        orb.position.x = lerp(-2.42, 1.46, u);
      });
      gantryBeacons.forEach((bm, bi) => {
        bm.opacity = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 6.0 + bi * 1.4));
      });
      const t = loop(time, 13);
      const sweep = ramp(t, 0.8, 7);
      const lx = lerp(-2.36, 1.48, sweep);
      laser.position.x = lx;
      laser.visible = sweep > 0 && sweep < 1;
      driveDrums.forEach((dm, di) => {
        dm.rotation.z = time * (laser.visible ? 7.5 : 1.2) + di;
      });

      blocks.forEach(({ m, x, isHit }) => {
        if (!isHit) return;
        const near = Math.max(0, 1 - Math.abs(lx - x) / 0.35) * (laser.visible ? 1 : 0);
        m.emissive.set(TINT);
        m.emissiveIntensity = near * 0.9;
      });
      sbomGraph.rotation.y = time * 0.95;
      sbomCore.rotation.y = -time * 1.4;
      const sbomWave = 0.5 + 0.5 * Math.sin(time * 2.2);
      sbomLaserRing.position.y = lerp(0.68, 1.58, sbomWave);
      cveNodes.forEach(({ nodeMat, isHitPkg }) => {
        if (isHitPkg) nodeMat.color.setHex(sbomWave > 0.65 ? 0x5fbf8f : 0xd9b45e);
      });
      owaspScanBar.position.y = lerp(0.8, 1.84, 0.5 + 0.5 * Math.sin(time * 2.1));
      owaspCrown.rotation.y = time * 1.35;

      beacons.forEach(({ f, block, beam, pulseRing, pulseMat, tag }, i) => {
        const found = laser.visible || sweep >= 1 ? ramp(lx, block.x, block.x + 0.4) : 0;
        if (found > 0) {
          block.m.emissive.set(SEV[f.severity]);
          block.m.emissiveIntensity = Math.max(block.m.emissiveIntensity, 0.55 + 0.25 * Math.sin(time * 5));
        }
        const top = 0.24 + block.h;
        const height = lerp(0, Math.max(0.2, TAG_Y[i] - top - 0.12), easeInOut(found));
        beam.visible = found > 0;
        beam.scale.set(1, Math.max(0.001, height), 1);
        beam.position.set(block.x, top + height / 2, block.z);
        pulseRing.visible = found > 0.25;
        if (pulseRing.visible) {
          const cy = ((time * 1.1 + i * 0.22) % 1 + 1) % 1;
          pulseRing.position.set(block.x, top + cy * height, block.z);
          pulseMat.opacity = 0.85 * Math.sin(cy * Math.PI);
          pulseRing.scale.setScalar(0.85 + cy * 0.45);
        }
        tag.position.set(block.x, top + height + 0.12, block.z + 0.1);
        fade(tag, ramp(found, 0.6, 1));
      });

      drones.forEach(({ d, skipped, rotors, coneMat, radarRing, radarMat, navStrobes }, i) => {
        if (skipped) {
          d.position.set(dockX, 0.72, dockZ);
          d.rotation.y = 0.35;
          riders[i].visible = false;
        } else {
          const a = time * 0.7 + (i / 3) * Math.PI * 2;
          d.position.set(-0.15 + Math.cos(a) * 1.95, 3.32 + Math.sin(time * 2 + i) * 0.06, Math.sin(a) * 0.82);
          d.rotation.y = -a;
          d.rotation.x = Math.sin(time * 2.4 + i) * 0.08;
          d.rotation.z = -Math.cos(a) * 0.1;
          rotors.forEach((r) => {
            r.rotation.y = time * 18;
          });
          if (coneMat) {
            coneMat.opacity = 0.09 + 0.1 * (0.5 + 0.5 * Math.sin(time * 5 + i));
          }
          navStrobes.forEach((ns, ni) => {
            ns.opacity = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 8 + i + ni * Math.PI));
          });
          if (radarRing && radarMat) {
            const rw = ((time * 0.85 + i * 0.33) % 1 + 1) % 1;
            radarRing.position.set(d.position.x, 1.62, d.position.z);
            radarRing.scale.setScalar(0.9 + rw * 0.75);
            radarMat.opacity = 0.46 * (1 - rw);
          }
          const tag = riders[i];
          tag.position.set(d.position.x, d.position.y + 0.24, d.position.z + 0.2);
          tag.visible = laser.visible || sweep >= 1;
        }
      });
    },
  };
};

/** Stage 04 Right (Output): 60-Segment Score Gauge + Transparent Formula Plate & Remediation Chute. */
export const pengujianRight: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, T.outputTag, TINT, -1));

  const report = displayBoard(0.96, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("AUDIT · SCORE", w * 0.08, h * 0.105);
    ctx.fillStyle = "rgba(26,41,71,0.5)";
    ctx.font = `600 ${h * 0.05}px ${MONO}`;
    ctx.fillText(String(SCORE_BEFORE), w * 0.08, h * 0.27);
    ctx.fillStyle = "#1A2947";
    ctx.font = `800 ${h * 0.13}px ${SANS}`;
    ctx.fillText(`→ ${SCORE_AFTER}`, w * 0.28, h * 0.31);
    ctx.fillStyle = "rgba(26,41,71,0.65)";
    ctx.font = `700 ${h * 0.036}px ${MONO}`;
    ctx.fillText("100 - (20C+10H+4M+1L)", w * 0.08, h * 0.4, w * 0.84);
    SCAN_TOOLS.forEach((tool, i) => {
      const y = h * (0.52 + i * 0.105);
      const skipped = tool === SKIPPED_TOOL;
      ctx.fillStyle = skipped ? "#7d8c9b" : "#1A2947";
      ctx.font = `700 ${h * 0.043}px ${MONO}`;
      ctx.fillText(tool, w * 0.08, y);
      ctx.fillStyle = skipped ? "#7c7f82" : "#6AA8FF";
      ctx.textAlign = "right";
      ctx.fillText(skipped ? "skip" : "✓", w * 0.92, y);
      ctx.textAlign = "left";
    });
  });
  report.position.set(4.88, 0, 0.25);
  report.rotation.y = -0.22;
  group.add(report);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.3 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.38 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Score Dial Unit (Museum Precision Horological Chronometer + Curved Cradle)
  const center = new THREE.Vector3(-1.06, 2.08, 0);
  const dialAssembly = new THREE.Group();
  group.add(dialAssembly);

  const gaugePedestal = new THREE.Group();
  gaugePedestal.userData.gaugePedestal = true;
  const pedBase = beveledSlab(1.62, 0.6, 0.06, 0.08, darkSteel);
  pedBase.rotation.x = Math.PI / 2;
  pedBase.position.set(center.x, 0.27, -0.04);
  gaugePedestal.add(pedBase);
  for (const sx of [-0.62, 0.62]) {
    const cradle = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(center.x + sx * 0.85, 0.3, -0.06), new THREE.Vector3(center.x + sx * 1.15, 1.0, -0.06), new THREE.Vector3(center.x + sx * 2.15, 2.08, -0.14)]), 16, 0.055, 10),
      steel,
    );
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 14), brassMat);
    trunnion.rotation.z = Math.PI / 2;
    trunnion.position.set(center.x + sx * 2.18, 2.08, -0.14);
    gaugePedestal.add(cradle, trunnion);
  }
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.048, 12, 64), steel);
  bezel.userData.dialBezel = true;
  bezel.position.set(center.x, center.y, -0.03);
  const brassChronoRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.018, 8, 64), brassMat);
  brassChronoRing.position.set(center.x, center.y, 0.025);
  const rearDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.22, 0.34, 48), darkSteel);
  rearDrum.rotation.x = Math.PI / 2;
  rearDrum.position.set(center.x, center.y, -0.22);
  const drumBand = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.02, 8, 48), brassMat);
  drumBand.position.set(center.x, center.y, -0.22);
  const topCrest = box(0.32, 0.08, 0.18, brassMat);
  topCrest.position.set(center.x, center.y + 1.4, -0.08);
  const laurelArc = new THREE.Mesh(new THREE.TorusGeometry(1.41, 0.022, 8, 28, Math.PI * 0.52), brassMat);
  laurelArc.rotation.z = Math.PI * 0.24;
  laurelArc.position.set(center.x, center.y, -0.03);
  const crossTie = box(1.22, 0.045, 0.06, brassMat);
  crossTie.position.set(center.x, 0.56, -0.06);
  for (let tk = 0; tk < 12; tk += 1) {
    const a = (tk / 12) * Math.PI * 2;
    const tick = box(0.02, 0.075, 0.02, brassMat);
    tick.position.set(center.x + Math.cos(a) * 1.26, center.y + Math.sin(a) * 1.26, 0.015);
    tick.rotation.z = a + Math.PI / 2;
    gaugePedestal.add(tick);
  }
  gaugePedestal.add(bezel, brassChronoRing, laurelArc, rearDrum, drumBand, topCrest, crossTie);
  dialAssembly.add(gaugePedestal);

  const SEGMENTS = 60;
  const arc = Math.PI * 1.5;
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.22, 0.08), new THREE.MeshBasicMaterial({ toneMapped: false }), SEGMENTS);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < SEGMENTS; i += 1) {
    const a = Math.PI * 1.25 - (i / (SEGMENTS - 1)) * arc;
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - Math.PI / 2);
    m.compose(new THREE.Vector3(center.x + Math.cos(a) * 1.15, center.y + Math.sin(a) * 1.15, 0), q, new THREE.Vector3(1, 1, 1));
    leds.setMatrixAt(i, m);
    leds.setColorAt(i, new THREE.Color(0x1a2947));
  }
  dialAssembly.add(leds);
  const back = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 64),
    new THREE.MeshBasicMaterial({
      map: face(2.0, 2.0, (ctx, cw, ch) => {
        const cx = cw / 2;
        const cy = ch / 2;
        const rad = cw * 0.48;
        const bg = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
        bg.addColorStop(0, "#3D5478");
        bg.addColorStop(0.7, "#1A2947");
        bg.addColorStop(1, "#111C33");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = "rgba(106,168,255,0.28)";
        ctx.lineWidth = 2;
        for (const r of [0.32, 0.58, 0.74, 0.9]) {
          ctx.beginPath();
          ctx.arc(cx, cy, rad * r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(106,168,255,0.45)";
        ctx.lineWidth = 2;
        for (let k = 0; k < 100; k += 1) {
          const a = (k / 100) * Math.PI * 2;
          const inner = k % 5 === 0 ? 0.82 : 0.86;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rad * inner, cy + Math.sin(a) * rad * inner);
          ctx.lineTo(cx + Math.cos(a) * rad * 0.91, cy + Math.sin(a) * rad * 0.91);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(106,168,255,0.68)";
        ctx.font = `700 ${cw * 0.038}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("FUSE · CHRONOMETER · SSDF", cx, cy + rad * 0.74);
      }),
      toneMapped: false,
    }),
  );
  back.position.set(center.x, center.y, -0.04);
  const glassLens = new THREE.Mesh(
    new THREE.CircleGeometry(1.31, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xe8dfd0, transparent: true, opacity: 0.05, roughness: 0.42, clearcoat: 0.1, depthWrite: false }),
  );
  glassLens.position.set(center.x, center.y, 0.032);
  dialAssembly.add(back, glassLens);
  const number = liveLabel(1.4, 0.75, { size: 0.9, weight: 800 });
  number.mesh.position.set(center.x, center.y + 0.05, 0.05);
  const caption = label(T.score, 1.3, 0.16, { size: 0.65, mono: true, color: C.mist });
  caption.position.set(center.x, center.y - 0.48, 0.05);
  const scoreHandPivot = new THREE.Group();
  scoreHandPivot.position.set(center.x, center.y, 0.024);
  const handShaft = box(0.92, 0.026, 0.014, brassMat);
  handShaft.position.x = 0.38;
  const handTip = box(0.18, 0.032, 0.018, glow("#6AA8FF", 0.95));
  handTip.position.x = 0.86;
  const handHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.024, 14), brassMat);
  handHub.rotation.x = Math.PI / 2;
  scoreHandPivot.add(handShaft, handTip, handHub);

  // Twin exposed counter-rotating brass escapement gears + celebratory outer emerald aura inside dialAssembly (z <= 0.018, r < 1.32)
  const buildGear = (rad: number, teeth: number) => {
    const gg = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.018, 6, 20), brassMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), steel);
    hub.rotation.x = Math.PI / 2;
    gg.add(wheel, hub);
    for (let t = 0; t < teeth; t += 1) {
      const a = (t / teeth) * Math.PI * 2;
      const tooth = box(0.024, 0.04, 0.016, brassMat);
      tooth.position.set(Math.cos(a) * (rad + 0.02), Math.sin(a) * (rad + 0.02), 0);
      tooth.rotation.z = a + Math.PI / 2;
      gg.add(tooth);
    }
    return gg;
  };
  const gearMain = buildGear(0.18, 12);
  gearMain.position.set(center.x - 0.66, center.y - 0.58, 0.012);
  const gearPinion = buildGear(0.135, 10);
  gearPinion.position.set(center.x + 0.68, center.y - 0.55, 0.012);
  const balanceWheel = buildGear(0.15, 8);
  balanceWheel.position.set(center.x, center.y + 0.72, 0.014);
  const balanceJewel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), lit("#e5484d", 1.1));
  balanceJewel.position.z = 0.016;
  balanceWheel.add(balanceJewel);
  // Left winding crown & twin chronograph pushers clear of right bezel bounds
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 14), brassMat);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(center.x - 1.44, center.y, -0.03);
  for (const py of [-0.42, 0.42]) {
    const pusher = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.12, 10), brassMat);
    pusher.rotation.z = Math.PI / 2;
    pusher.position.set(center.x - 1.41, center.y + py, -0.03);
    dialAssembly.add(pusher);
  }
  const scoreAuraMat = glow("#5fbf8f", 0);
  const scoreAura = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.3, 48), scoreAuraMat);
  scoreAura.position.set(center.x, center.y, 0.018);

  dialAssembly.add(gearMain, gearPinion, balanceWheel, crown, scoreAura, scoreHandPivot);
  dialAssembly.add(number.mesh, caption);

  // 2. Formula Plate & Penalty Chute Remediation Assembly
  const formulaUnit = new THREE.Group();
  group.add(formulaUnit);

  const formulaStand = new THREE.Group();
  formulaStand.userData.formulaStand = true;
  formulaStand.position.set(1.38, 0, 0.76);
  for (const fx of [-0.78, 0.78]) {
    const leg = box(0.045, 0.24, 0.045, steel);
    leg.position.set(fx, 0.36, -0.02);
    const pad = box(0.12, 0.025, 0.14, darkSteel);
    pad.position.set(fx, 0.252, -0.02);
    formulaStand.add(leg, pad);
  }
  const formulaPlate = new THREE.Group();
  formulaPlate.position.set(0, 0.48, 0);
  formulaPlate.rotation.x = -0.42;
  formulaPlate.add(box(2.16, 0.24, 0.04, darkSteel));
  const formulaLabel = label("100 − (20·C + 10·H + 4·M + 1·L)", 2.08, 0.18, {
    size: 0.62,
    mono: true,
    weight: 700,
    color: PRINT_INK,
  });
  formulaLabel.position.z = 0.025;
  formulaPlate.add(formulaLabel);
  formulaStand.add(formulaPlate);
  formulaUnit.add(formulaStand);

  const tray = box(2.04, 0.08, 0.72, mat(0x1a2947, { metalness: 0.5 }));
  tray.position.set(1.44, 0.3, 0.16);
  const liner = box(1.94, 0.02, 0.62, mat(0x091122, { roughness: 0.85 }));
  liner.position.set(1.44, 0.35, 0.16);
  for (let ez = 0; ez < 4; ez += 1) {
    const emitterDot = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.02, 10), glow("#5fbf8f", 0.88));
    emitterDot.position.set(0.84 + ez * 0.4, 0.362, 0.16);
    formulaUnit.add(emitterDot);
  }
  const baffle = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 2.0),
    new THREE.MeshPhysicalMaterial({ color: TINT, transparent: true, opacity: 0.07, roughness: 0.42, clearcoat: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  );
  baffle.position.set(1.44, 2.1, 0.38);
  const funnelHood = new THREE.Group();
  funnelHood.position.set(1.44, 3.4, 0.16);
  const hopperBody = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.72, 0.34, 4), steel);
  hopperBody.rotation.y = Math.PI / 4;
  hopperBody.scale.set(1.35, 1, 0.48);
  const hopperRim = box(2.26, 0.04, 0.68, brassMat);
  hopperRim.position.y = 0.16;
  const hopperPipeL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 10), brassMat);
  hopperPipeL.position.set(-0.56, 0.34, 0);
  const hopperPipeR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 10), brassMat);
  hopperPipeR.position.set(0.56, 0.34, 0);
  const hopperOrbs = [-0.56, 0.56].map((hx, hi) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glow(hi === 0 ? "#6AA8FF" : "#5fbf8f", 0.96));
    orb.position.set(hx, 0.34, 0.055);
    funnelHood.add(orb);
    return orb;
  });
  funnelHood.add(hopperBody, hopperRim, hopperPipeL, hopperPipeR);

  const chuteGauge = pressureGauge(0.11, TINT);
  chuteGauge.rotation.y = -Math.PI / 2;
  chuteGauge.position.set(2.44, 2.25, 0.16);
  const chuteLed = statusBar(4, 0.06, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f"]);
  chuteLed.rotation.y = -Math.PI / 2;
  chuteLed.position.set(2.44, 1.92, 0.16);

  formulaUnit.add(
    tray,
    liner,
    baffle,
    funnelHood,
    chuteGauge,
    chuteLed,
    cableBundle([new THREE.Vector3(0.32, 0.28, 0.04), new THREE.Vector3(0.48, 0.28, 0.16)], 0.022, 0x3d5478),
    cableBundle([new THREE.Vector3(-0.28, 0.32, -0.06), new THREE.Vector3(0.48, 0.32, 0.16)], 0.022, 0x5fbf8f),
  );

  for (const [idx, tx] of [0.48, 2.4].entries()) {
    const post = box(0.055, 2.95, 0.055, steel);
    if (idx === 0) post.userData.chuteLeftPost = true;
    post.position.set(tx, 1.74, 0.16);
    const guide = box(0.02, 2.6, 0.07, brassMat);
    guide.position.set(tx, 1.74, 0.16);
    formulaUnit.add(post, guide);
  }
  const chuteTop = box(1.98, 0.24, 0.12, darkSteel);
  chuteTop.position.set(1.44, 3.24, 0.16);
  const start = label("BASE · 100", 1.1, 0.18, { size: 0.68, mono: true, weight: 700 });
  start.position.set(1.44, 3.24, 0.23);
  const fixedBar = box(1.88, 0.24, 0.06, darkSteel);
  fixedBar.position.set(1.44, 1.26, 0.22);
  const fixedTag = label(`✓ ${T.fixed} → ${SCORE_AFTER}`, 1.78, 0.18, { size: 0.64, mono: true, weight: 700, color: "#5fbf8f" });
  fixedTag.position.set(1.44, 1.26, 0.26);
  formulaUnit.add(chuteTop, start, fixedBar, fixedTag);

  const tokens = SAMPLE_FINDINGS.map((f, i) => {
    const tk = new THREE.Group();
    tk.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), lit(SEV[f.severity], 0.7)));
    const w = label(`−${SCAN_WEIGHTS[f.severity]}`, 0.42, 0.18, { size: 0.75, mono: true, weight: 800, color: SEV[f.severity] });
    w.position.y = 0.27;
    tk.add(w);
    formulaUnit.add(tk);
    const fixRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 32), glow("#5fbf8f", 1));
    const trayRippleMat = glow("#5fbf8f", 0);
    const trayRipple = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.18, 20), trayRippleMat);
    trayRipple.rotation.x = -Math.PI / 2;
    formulaUnit.add(fixRing, trayRipple);
    return { t: tk, f, x: 0.72 + i * 0.29, z: 0.16, fixRing, trayRipple, trayRippleMat };
  });

  // 3. Deterministic Patch & Re-Scan Forge (Annex Pedestal on left wing, clear of dial crown at -2.50)
  const patchForge = new THREE.Group();
  patchForge.userData.patchForge = true;
  patchForge.position.set(-3.65, 0, 0.08);
  patchForge.add(annexPedestal(1.16, 1.22, TINT));

  const forgeAnvil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 12), darkSteel);
  forgeAnvil.position.y = 0.48;
  patchForge.add(forgeAnvil);
  for (const sx of [-0.46, 0.46]) {
    const pillar = box(0.07, 1.56, 0.075, steel);
    pillar.position.set(sx, 1.18, 0);
    const strut = box(0.11, 0.06, 0.11, brassMat);
    strut.position.set(sx, 1.98, 0);
    patchForge.add(pillar, strut);
  }
  const forgeBridge = beveledSlab(1.04, 0.48, 0.12, 0.05, darkSteel);
  forgeBridge.rotation.x = Math.PI / 2;
  forgeBridge.position.set(0, 2.04, 0);
  const forgeGauge = pressureGauge(0.11, "#5fbf8f");
  forgeGauge.position.set(0, 2.04, 0.26);
  patchForge.add(forgeBridge, forgeGauge);

  const patchCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), glow("#5fbf8f", 0.9));
  patchCore.position.y = 1.18;
  patchCore.add(edges(new THREE.IcosahedronGeometry(0.24, 0), 0x9fb3d4, 0.85));
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 32), glow("#5fbf8f", 0.92));
  scanRing.rotation.x = Math.PI / 2;
  scanRing.position.y = 1.18;
  const verifyRippleMat = glow("#5fbf8f", 0.55);
  const verifyRipple = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 24), verifyRippleMat);
  verifyRipple.rotation.x = -Math.PI / 2;
  verifyRipple.position.y = 0.61;
  patchForge.add(patchCore, scanRing, verifyRipple);

  const forgePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.74, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#5fbf8f";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.23}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("PATCH + RE-SCAN FORGE", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("CRIT 0 · HIGH 0 · PASS", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  forgePlate.position.set(0, 0.48, 0.41);
  forgePlate.rotation.x = -0.26;
  patchForge.add(forgePlate);
  group.add(patchForge, umbilicalConduit(-3.07, -2.85, 0.08, TINT));

  // 4. Gate 04 Handover Release Seal Vault (Symmetric right wing annex)
  const gateSeal = new THREE.Group();
  gateSeal.userData.gateSeal = true;
  gateSeal.position.set(3.58, 0, 0.08);
  gateSeal.add(annexPedestal(1.02, 1.1, TINT));

  const sealAnvil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.14, 8), darkSteel);
  sealAnvil.position.y = 0.43;
  gateSeal.add(sealAnvil);
  for (const sx of [-0.41, 0.41]) {
    const col = box(0.065, 1.48, 0.075, steel);
    col.position.set(sx, 1.22, 0);
    const collar = box(0.1, 0.055, 0.1, brassMat);
    collar.position.set(sx, 1.98, 0);
    gateSeal.add(col, collar);
  }
  const sealYoke = beveledSlab(0.94, 0.44, 0.1, 0.04, darkSteel);
  sealYoke.rotation.x = Math.PI / 2;
  sealYoke.position.set(0, 2.02, 0);
  const sealGauge = pressureGauge(0.09, "#5fbf8f");
  sealGauge.position.set(0, 2.02, 0.23);
  gateSeal.add(sealYoke, sealGauge);

  const sealOuter = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 32), brassMat);
  sealOuter.position.y = 1.24;
  const sealInner = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 28), glow("#5fbf8f", 0.92));
  sealInner.position.y = 1.24;
  const sealCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glow("#93C0FF", 0.94));
  sealCrest.position.y = 1.24;
  sealCrest.add(edges(new THREE.OctahedronGeometry(0.145, 0), 0x5fbf8f, 0.9));
  const sealDeckMat = glow("#5fbf8f", 0.55);
  const sealDeckRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 24), sealDeckMat);
  sealDeckRing.rotation.x = -Math.PI / 2;
  sealDeckRing.position.y = 0.52;
  gateSeal.add(sealOuter, sealInner, sealCrest, sealDeckRing);

  const sealPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.74, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#5fbf8f";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("GATE 04 SEAL · PASS", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText(`SCORE ${SCORE_AFTER} -> HANDOVER`, w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  sealPlate.position.set(0, 0.48, 0.42);
  sealPlate.rotation.x = -0.26;
  gateSeal.add(sealPlate);
  group.add(gateSeal, umbilicalConduit(2.85, 3.06, 0.08, TINT));

  const hotspots = [
    {
      object: dialAssembly,
      id: "s4-score-dial",
      role: "output" as const,
      icon: "gauge" as const,
      markerPos: [-1.06, 3.92, 0] as const,
    },
    {
      object: formulaUnit,
      id: "s4-formula-tray",
      role: "output" as const,
      icon: "formula" as const,
      markerPos: [1.44, 3.92, 0.16] as const,
    },
    {
      object: patchForge,
      id: "s4-patch-forge",
      role: "output" as const,
      icon: "seal" as const,
      markerPos: [-3.65, 2.86, 0.08] as const,
    },
    {
      object: gateSeal,
      id: "s4-gate-seal",
      role: "output" as const,
      icon: "badge" as const,
      markerPos: [3.58, 2.86, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);

  const color = new THREE.Color();
  const kineticR = createKineticAnimator(group);
  return {
    group,
    rest: 9,
    duration: 12,
    hotspots,
    markers,
    update(time) {
      kineticR(time);
      hopperOrbs.forEach((orb, i) => {
        orb.position.y = lerp(0.54, 0.16, ((time * 0.95 + i * 0.5) % 1 + 1) % 1);
      });
      const t = loop(time, 12);
      let score = 100;
      tokens.forEach(({ t: token, f, x, z, fixRing, trayRipple, trayRippleMat }, i) => {
        const drop = ramp(t, 0.8 + i * 0.5, 1.4 + i * 0.5);
        const fixAt = 5.4 + i * 0.35;
        const gone = f.fixed ? ramp(t, fixAt, fixAt + 0.6) : 0;
        token.visible = drop > 0 && gone < 1;
        token.position.set(x, lerp(3.05, 0.5, bounce(drop)), z);
        token.scale.setScalar(Math.max(0.001, 1 - gone));
        fixRing.visible = f.fixed && gone > 0 && gone < 1;
        fixRing.position.set(x, 0.52 + gone * 0.6, z);
        fixRing.rotation.x = Math.PI / 2;
        fixRing.scale.setScalar(1 + gone);
        trayRipple.visible = f.fixed && gone > 0 && gone < 1;
        if (trayRipple.visible) {
          trayRipple.position.set(x, 0.37, z);
          trayRipple.scale.setScalar(0.8 + gone * 1.9);
          trayRippleMat.opacity = 0.85 * (1 - gone);
        }
        if (drop >= 1) score -= SCAN_WEIGHTS[f.severity] * (1 - gone);
      });
      const shown = Math.round(score);
      scoreHandPivot.rotation.z = Math.PI * 1.25 - (shown / 100) * Math.PI * 1.5;
      gearMain.rotation.z = time * 0.55;
      gearPinion.rotation.z = -time * 0.72;
      balanceWheel.rotation.z = Math.sin(time * 4.8) * 0.7;
      scoreAura.visible = shown >= 90;
      if (scoreAura.visible) {
        scoreAuraMat.opacity = 0.18 + 0.18 * (0.5 + 0.5 * Math.sin(time * 3.4));
      }
      const on = Math.round((shown / 100) * SEGMENTS);
      const tone = shown >= 90 ? "#5fbf8f" : shown >= 80 ? C.medium : C.high;
      for (let i = 0; i < SEGMENTS; i += 1) leds.setColorAt(i, color.set(i < on ? tone : "#1A2947"));
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
      number.set(String(shown), shown === SCORE_BEFORE ? C.high : shown >= 90 ? PRINT_INK : undefined);
      fade(fixedTag, 0.2 + 0.8 * ramp(t, 7.6, 8));
      fade(start, 1 - 0.65 * ramp(t, 4, 4.5));
      patchCore.rotation.y = time * 1.1;
      patchCore.rotation.x = time * 0.65;
      scanRing.position.y = 1.18 + Math.sin(time * 2.4) * 0.42;
      const rw = ((time * 0.7) % 1 + 1) % 1;
      verifyRipple.scale.setScalar(0.85 + rw * 0.9);
      verifyRippleMat.opacity = 0.62 * (1 - rw);
      sealOuter.rotation.z = time * 0.65;
      sealOuter.rotation.y = Math.sin(time * 0.9) * 0.28;
      sealInner.rotation.z = -time * 1.15;
      sealInner.rotation.x = Math.cos(time * 1.1) * 0.35;
      sealCrest.rotation.y = time * 1.4;
      sealCrest.position.y = 1.24 + Math.sin(time * 2.2) * 0.035;
      const gsw = ((time * 0.6) % 1 + 1) % 1;
      sealDeckRing.scale.setScalar(0.85 + gsw * 0.65);
      sealDeckMat.opacity = 0.56 * (1 - gsw);
    },
  };
};
