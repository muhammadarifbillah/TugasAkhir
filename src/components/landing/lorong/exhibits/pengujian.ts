import * as THREE from "three";
import { SAMPLE_FINDINGS, SCAN_TOOLS, SCAN_WEIGHTS, SCORE_AFTER, SCORE_BEFORE, SKIPPED_TOOL, type Severity } from "../facts";
import { C, PRINT_INK, TEMPER } from "../palette";
import { MONO, SANS } from "../panels/kit";
import {
  type BuildExhibit,
  bounce,
  box,
  displayBoard,
  easeInOut,
  fade,
  glow,
  label,
  lerp,
  lit,
  liveLabel,
  loop,
  mat,
  plaque,
  plinth,
  ramp,
} from "./kit";

const TINT = TEMPER[3];
const SEV: Record<Severity, string> = { critical: C.critical, high: C.high, medium: C.medium, low: C.low };

const COLS = 7;
const ROWS = 4;
/** Which city block each finding lives in, and how high its tag floats (staggered so none overlap). */
const HIT = [9, 3, 16, 24, 12, 20];
const TAG_Y = [1.85, 2.3, 2.75, 2.05, 2.5, 1.85];

/** A codebase city swept by a rail-mounted laser gantry while three scanner drones orbit and pip-audit rests on its dock. */
export const pengujianLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  const pl = plaque(title, 13, TINT, -1);
  pl.position.z = 1.05;
  group.add(pl);

  const findingsBoard = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("FINDINGS · SARIF", w * 0.08, h * 0.105, w * 0.84);
    SAMPLE_FINDINGS.slice(0, 5).forEach((f, i) => {
      const y = h * (0.26 + i * 0.145);
      ctx.fillStyle = f.severity === "high" ? "#c93b3f" : f.severity === "medium" ? "#9a7420" : "#2f5e9e";
      ctx.font = `700 ${h * 0.038}px ${MONO}`;
      ctx.fillText(f.severity.toUpperCase(), w * 0.08, y);
      ctx.fillStyle = "#1b2533";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(f.title, w * 0.08, y + h * 0.05, w * 0.84);
    });
  });
  group.add(findingsBoard);

  const steel = mat(0x23384d, { metalness: 0.62, roughness: 0.3 });
  const darkSteel = mat(0x0d1825, { metalness: 0.55, roughness: 0.38 });

  const scannerRig = new THREE.Group();
  group.add(scannerRig);

  const blocks = Array.from({ length: COLS * ROWS }, (_, i) => {
    const h = 0.25 + (((i * 37) % 11) / 11) * 1.1;
    const m = mat(0x163450, { roughness: 0.35, metalness: 0.3, emissive: 0x000000 });
    const b = box(0.44, h, 0.34, m);
    b.userData.cityBlock = true;
    const x = -2.18 + (i % COLS) * 0.54;
    const z = -0.72 + Math.floor(i / COLS) * 0.46;
    b.position.set(x, 0.24 + h / 2, z);
    scannerRig.add(b);
    const rows = Math.max(1, Math.floor(h / 0.18));
    for (let r = 0; r < rows; r += 1) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.28 - (r % 3) * 0.05, 0.024), glow(C.mist, 0.35));
      line.position.set(x - 0.04, 0.36 + r * 0.17, z + 0.172);
      scannerRig.add(line);
    }
    return { b, m, x, h, z };
  });

  // Grounded steel gantry bridge rails along front and rear edges so the laser carriage rides on real tracks.
  const gantryRails = new THREE.Group();
  gantryRails.userData.gantryRails = true;
  for (const gz of [-0.96, 0.9]) {
    const railBeam = box(3.96, 0.055, 0.055, steel);
    railBeam.position.set(-0.48, 2.28, gz);
    gantryRails.add(railBeam);
    for (const gx of [-2.42, 1.46]) {
      const post = box(0.065, 2.06, 0.065, darkSteel);
      post.position.set(gx, 1.27, gz);
      const foot = box(0.16, 0.035, 0.16, steel);
      foot.position.set(gx, 0.255, gz);
      gantryRails.add(post, foot);
    }
  }
  scannerRig.add(gantryRails);

  const laser = new THREE.Group();
  laser.userData.laserCarriage = true;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.0), glow(TINT, 0.22));
  sheet.rotation.y = Math.PI / 2;
  sheet.position.set(0, 1.24, -0.03);
  const edge = box(0.03, 0.03, 1.86, glow("#e6f0f8", 1));
  edge.position.set(0, 2.22, -0.03);
  const emitter = box(0.18, 0.11, 1.94, lit(TINT, 1.5));
  emitter.position.set(0, 2.28, -0.03);
  for (const gz of [-0.96, 0.9]) {
    const truck = box(0.24, 0.14, 0.14, darkSteel);
    truck.position.set(0, 2.28, gz);
    laser.add(truck);
  }
  laser.add(sheet, edge, emitter);
  scannerRig.add(laser);

  const beacons = SAMPLE_FINDINGS.map((f, i) => {
    const block = blocks[HIT[i]];
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12, 1, true), glow(SEV[f.severity], 0.75));
    scannerRig.add(beam);
    const tag = label(`${f.severity.toUpperCase()} · ${f.title}`, 1.58, 0.18, {
      size: 0.6,
      mono: true,
      weight: 700,
      color: SEV[f.severity],
      bg: "rgba(6,18,33,0.88)",
    });
    scannerRig.add(tag);
    return { f, block, beam, tag };
  });

  // Physical Standby Docking Pad on the open right apron of the plinth for skipped pip-audit.
  const dockX = 2.02;
  const dockZ = 0.22;
  const dockPad = new THREE.Group();
  dockPad.userData.dockPad = true;
  dockPad.position.set(dockX, 0.24, dockZ);
  const dockStem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.42, 16), darkSteel);
  dockStem.position.y = 0.21;
  const dockPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 24), steel);
  dockPlate.position.y = 0.44;
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.014, 6, 32), glow("#65798c", 0.75));
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 0.47;
  const dockSign = box(0.92, 0.18, 0.04, darkSteel);
  dockSign.position.set(0, 0.24, 0.32);
  const dockLabel = label(`${SKIPPED_TOOL} · ${T.skipped}`, 0.86, 0.14, {
    size: 0.64,
    mono: true,
    weight: 700,
    color: "#8ea0b2",
  });
  dockLabel.position.set(0, 0.24, 0.345);
  dockPad.add(dockStem, dockPlate, dockRing, dockSign, dockLabel);
  scannerRig.add(dockPad);

  const drones = SCAN_TOOLS.map((tool) => {
    const d = new THREE.Group();
    const skipped = tool === SKIPPED_TOOL;
    if (skipped) d.userData.skippedDrone = true;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.06, 20),
      mat(skipped ? 0x3a4654 : 0x2b3f55, { metalness: 0.7, roughness: 0.25 }),
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.013, 6, 32), glow(skipped ? "#5b6b7b" : TINT, 1));
    ring.rotation.x = Math.PI / 2;
    d.add(hub, ring);
    for (let a = 0; a < 4; a += 1) {
      const ang = (a / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = box(0.26, 0.02, 0.03, darkSteel);
      arm.rotation.y = ang;
      arm.position.set(Math.cos(ang) * 0.12, 0.01, Math.sin(ang) * 0.12);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), steel);
      pod.position.set(Math.cos(ang) * 0.24, 0.02, Math.sin(ang) * 0.24);
      d.add(arm, pod);
    }
    if (!skipped) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 16, 1, true), glow(TINT, 0.14));
      cone.position.y = -0.5;
      d.add(cone);
    }
    scannerRig.add(d);
    return { d, skipped };
  });

  const riders = SCAN_TOOLS.map((tool) => {
    const skipped = tool === SKIPPED_TOOL;
    const tag = label(tool, 0.88, 0.15, {
      size: 0.68,
      mono: true,
      weight: 700,
      color: PRINT_INK,
      bg: "rgba(6,18,33,0.85)",
      border: `#${TINT.toString(16).padStart(6, "0")}`,
    });
    tag.visible = !skipped;
    scannerRig.add(tag);
    return tag;
  });

  return {
    group,
    rest: 9,
    duration: 13,
    hotspots: [{ object: scannerRig, id: "code-scanner" }],
    update(time) {
      const t = loop(time, 13);
      const sweep = ramp(t, 0.8, 7);
      const lx = lerp(-2.36, 1.48, sweep);
      laser.position.x = lx;
      laser.visible = sweep > 0 && sweep < 1;

      blocks.forEach(({ m, x }) => {
        const near = Math.max(0, 1 - Math.abs(lx - x) / 0.35) * (laser.visible ? 1 : 0);
        m.emissive.set(TINT);
        m.emissiveIntensity = near * 0.9;
      });

      beacons.forEach(({ f, block, beam, tag }, i) => {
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
        tag.position.set(block.x, top + height + 0.12, block.z + 0.1);
        fade(tag, ramp(found, 0.6, 1));
      });

      drones.forEach(({ d, skipped }, i) => {
        if (skipped) {
          // Physically parked on the corner docking pad instead of frozen mid-air.
          d.position.set(dockX, 0.72, dockZ);
          d.rotation.y = 0.35;
          riders[i].visible = false;
        } else {
          const a = time * 0.7 + (i / 3) * Math.PI * 2;
          d.position.set(-0.15 + Math.cos(a) * 1.95, 3.32 + Math.sin(time * 2 + i) * 0.06, Math.sin(a) * 0.82);
          d.rotation.y = -a;
          const tag = riders[i];
          tag.position.set(d.position.x, d.position.y + 0.24, d.position.z + 0.2);
          tag.visible = laser.visible || sweep >= 1;
        }
      });
    },
  };
};

/** Pedestal-mounted 60-segment score gauge + explicit penalty formula plate; score drops to 76 then climbs to 91. */
export const pengujianRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 12, TINT, -1));

  const report = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("AUDIT · SCORE", w * 0.08, h * 0.105);
    ctx.fillStyle = "rgba(27,37,51,0.5)";
    ctx.font = `600 ${h * 0.05}px ${MONO}`;
    ctx.fillText(String(SCORE_BEFORE), w * 0.08, h * 0.27);
    ctx.fillStyle = "#1b2533";
    ctx.font = `800 ${h * 0.13}px ${SANS}`;
    ctx.fillText(`→ ${SCORE_AFTER}`, w * 0.28, h * 0.31);
    ctx.fillStyle = "rgba(27,37,51,0.65)";
    ctx.font = `700 ${h * 0.036}px ${MONO}`;
    ctx.fillText("100 - (20C+10H+4M+1L)", w * 0.08, h * 0.4, w * 0.84);
    SCAN_TOOLS.forEach((tool, i) => {
      const y = h * (0.52 + i * 0.105);
      const skipped = tool === SKIPPED_TOOL;
      ctx.fillStyle = skipped ? "#7d8c9b" : "#1b2533";
      ctx.font = `700 ${h * 0.043}px ${MONO}`;
      ctx.fillText(tool, w * 0.08, y);
      ctx.fillStyle = skipped ? "#7d8c9b" : "#5fbf8f";
      ctx.textAlign = "right";
      ctx.fillText(skipped ? "skip" : "✓", w * 0.92, y);
      ctx.textAlign = "left";
    });
  });
  group.add(report);

  const steel = mat(0x23384d, { metalness: 0.62, roughness: 0.3 });
  const darkSteel = mat(0x0b1622, { metalness: 0.48, roughness: 0.36 });

  const center = new THREE.Vector3(-1.06, 2.08, 0);
  const dialAssembly = new THREE.Group();
  group.add(dialAssembly);

  // Pedestal legs + outer bezel anchoring the score gauge onto the plinth.
  const gaugePedestal = new THREE.Group();
  gaugePedestal.userData.gaugePedestal = true;
  const pedBase = box(1.56, 0.055, 0.56, darkSteel);
  pedBase.position.set(center.x, 0.268, -0.04);
  gaugePedestal.add(pedBase);
  for (const sx of [-0.52, 0.52]) {
    const leg = box(0.11, 0.84, 0.12, steel);
    leg.position.set(center.x + sx, 0.66, -0.06);
    leg.rotation.z = -sx * 0.22;
    gaugePedestal.add(leg);
  }
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.048, 12, 64), steel);
  bezel.userData.dialBezel = true;
  bezel.position.set(center.x, center.y, -0.03);
  gaugePedestal.add(bezel);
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
    leds.setColorAt(i, new THREE.Color(0x1d2c3c));
  }
  dialAssembly.add(leds);
  const back = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64), darkSteel);
  back.position.set(center.x, center.y, -0.06);
  dialAssembly.add(back);
  const number = liveLabel(1.4, 0.75, { size: 0.9, weight: 800 });
  number.mesh.position.set(center.x, center.y + 0.05, 0.05);
  const caption = label(T.score, 1.3, 0.16, { size: 0.65, mono: true, color: C.mist });
  caption.position.set(center.x, center.y - 0.48, 0.05);
  dialAssembly.add(number.mesh, caption);

  // Grounded formula stand mounted in front of the penalty tray, clear of the left plaque.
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
  dialAssembly.add(formulaStand);

  // Penalty tray + overhead chute arch shifted clear of the 60-LED dial bezel.
  const tray = box(2.04, 0.08, 0.72, mat(0x122131, { metalness: 0.5 }));
  tray.position.set(1.44, 0.3, 0.16);
  dialAssembly.add(tray);

  for (const [idx, tx] of [0.48, 2.4].entries()) {
    const post = box(0.055, 2.95, 0.055, steel);
    if (idx === 0) post.userData.chuteLeftPost = true;
    post.position.set(tx, 1.74, 0.16);
    dialAssembly.add(post);
  }
  const chuteTop = box(1.98, 0.24, 0.12, darkSteel);
  chuteTop.position.set(1.44, 3.24, 0.16);
  const start = label("BASE · 100", 1.1, 0.18, { size: 0.68, mono: true, weight: 700 });
  start.position.set(1.44, 3.24, 0.23);
  const fixedBar = box(1.88, 0.24, 0.06, darkSteel);
  fixedBar.position.set(1.44, 1.26, 0.22);
  const fixedTag = label(`✓ ${T.fixed} → ${SCORE_AFTER}`, 1.78, 0.18, { size: 0.64, mono: true, weight: 700, color: "#5fbf8f" });
  fixedTag.position.set(1.44, 1.26, 0.26);
  dialAssembly.add(chuteTop, start, fixedBar, fixedTag);

  const tokens = SAMPLE_FINDINGS.map((f, i) => {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), lit(SEV[f.severity], 0.7)));
    const w = label(`−${SCAN_WEIGHTS[f.severity]}`, 0.42, 0.18, { size: 0.75, mono: true, weight: 800, color: SEV[f.severity] });
    w.position.y = 0.27;
    t.add(w);
    dialAssembly.add(t);
    const fixRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 32), glow("#5fbf8f", 1));
    dialAssembly.add(fixRing);
    return { t, f, x: 0.72 + i * 0.29, z: 0.16, fixRing };
  });

  const color = new THREE.Color();
  return {
    group,
    rest: 9,
    duration: 12,
    hotspots: [{ object: dialAssembly, id: "score-gauge" }],
    update(time) {
      const t = loop(time, 12);
      let score = 100;
      tokens.forEach(({ t: token, f, x, z, fixRing }, i) => {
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
        if (drop >= 1) score -= SCAN_WEIGHTS[f.severity] * (1 - gone);
      });
      const shown = Math.round(score);
      const on = Math.round((shown / 100) * SEGMENTS);
      const tone = shown >= 90 ? "#5fbf8f" : shown >= 80 ? C.medium : C.high;
      for (let i = 0; i < SEGMENTS; i += 1) leds.setColorAt(i, color.set(i < on ? tone : "#1d2c3c"));
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
      number.set(String(shown), shown === SCORE_BEFORE ? C.high : shown >= 90 ? PRINT_INK : undefined);
      fade(fixedTag, 0.2 + 0.8 * ramp(t, 7.6, 8));
      fade(start, 1 - 0.65 * ramp(t, 4, 4.5));
    },
  };
};
