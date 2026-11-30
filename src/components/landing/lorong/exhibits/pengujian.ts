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

/** A codebase city: a laser sweeps it, findings light up as beacons, four scanner drones circle. */
export const pengujianLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  // The label stands just off the deck, in front of the city, so the towers do not cross its text.
  const pl = plaque(title, 13, TINT);
  pl.position.z = 1.05;
  group.add(pl);

  const blocks = Array.from({ length: COLS * ROWS }, (_, i) => {
    const h = 0.25 + (((i * 37) % 11) / 11) * 1.1;
    const m = mat(0x163450, { roughness: 0.35, metalness: 0.3, emissive: 0x000000 });
    const b = box(0.5, h, 0.36, m);
    const x = -2.0 + (i % COLS) * 0.66;
    const z = -0.72 + Math.floor(i / COLS) * 0.48;
    b.position.set(x, 0.24 + h / 2, z);
    group.add(b);
    // Lit "windows": lines of code on each block face.
    const rows = Math.max(1, Math.floor(h / 0.18));
    for (let r = 0; r < rows; r += 1) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3 - (r % 3) * 0.06, 0.025), glow(C.mist, 0.35));
      line.position.set(x - 0.05, 0.36 + r * 0.17, z + 0.181);
      group.add(line);
    }
    return { b, m, x, h, z };
  });

  const laser = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.0), glow(TINT, 0.22));
  sheet.rotation.y = Math.PI / 2;
  sheet.position.y = 1.2;
  const edge = box(0.03, 0.03, 2.2, glow("#e6f0f8", 1));
  edge.position.y = 2.2;
  const emitter = box(0.2, 0.12, 2.3, lit(TINT, 1.5));
  emitter.position.y = 2.28;
  laser.add(sheet, edge, emitter);
  group.add(laser);

  const beacons = SAMPLE_FINDINGS.map((f, i) => {
    const block = blocks[HIT[i]];
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 12, 1, true), glow(SEV[f.severity], 0.75));
    group.add(beam);
    const tag = label(`${f.severity.toUpperCase()} · ${f.title}`, 1.6, 0.18, {
      size: 0.6,
      mono: true,
      weight: 700,
      color: SEV[f.severity],
      bg: "rgba(6,18,33,0.85)",
    });
    group.add(tag);
    return { f, block, beam, tag };
  });

  const drones = SCAN_TOOLS.map((tool) => {
    const d = new THREE.Group();
    const skipped = tool === SKIPPED_TOOL;
    d.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 24), mat(skipped ? 0x3a4654 : 0x2b3f55, { metalness: 0.7, roughness: 0.25 })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 32), glow(skipped ? "#5b6b7b" : TINT, 1));
    ring.rotation.x = Math.PI / 2;
    d.add(ring);
    group.add(d);
    return { d, skipped };
  });

  // Each scanner carries its own name, so the tools are visible, not just four discs.
  const riders = SCAN_TOOLS.map((tool) => {
    const skipped = tool === SKIPPED_TOOL;
    const tag = label(skipped ? `${tool} · ${T.skipped}` : tool, 1.0, 0.15, {
      size: 0.68,
      mono: true,
      weight: 700,
      color: skipped ? "#7d8c9b" : PRINT_INK,
      bg: "rgba(6,18,33,0.82)",
      border: skipped ? undefined : `#${TINT.toString(16).padStart(6, "0")}`,
    });
    group.add(tag);
    return tag;
  });

  return {
    group,
    rest: 9,
    duration: 13,
    update(time) {
      const t = loop(time, 13);
      const sweep = ramp(t, 0.8, 7);
      const lx = lerp(-2.6, 2.6, sweep);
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
          d.position.set(1.4, 3.05, 0.9);
          d.rotation.y = 0;
        } else {
          const a = time * 0.7 + (i / 3) * Math.PI * 2;
          d.position.set(Math.cos(a) * 2.1, 3.35 + Math.sin(time * 2 + i) * 0.06, Math.sin(a) * 0.9);
          d.rotation.y = -a;
        }
        const tag = riders[i];
        tag.position.set(d.position.x, d.position.y - 0.26, d.position.z + 0.32);
        tag.visible = laser.visible || sweep >= 1;
      });
    },
  };
};

/** An LED gauge loses segments as findings drop into the tray; fixes dissolve and the score climbs to 91. */
export const pengujianRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, null, TINT, -1));

  // The printed audit report: which tools ran and the score they left behind.
  const report = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("AUDIT", w * 0.08, h * 0.105);
    ctx.fillStyle = "rgba(27,37,51,0.45)";
    ctx.font = `600 ${h * 0.05}px ${MONO}`;
    ctx.fillText(String(SCORE_BEFORE), w * 0.08, h * 0.28);
    ctx.fillStyle = "#1b2533";
    ctx.font = `800 ${h * 0.14}px ${SANS}`;
    ctx.fillText(`→ ${SCORE_AFTER}`, w * 0.3, h * 0.32);
    SCAN_TOOLS.forEach((tool, i) => {
      const y = h * (0.45 + i * 0.11);
      const skipped = tool === SKIPPED_TOOL;
      ctx.fillStyle = skipped ? "#7d8c9b" : "#1b2533";
      ctx.font = `700 ${h * 0.045}px ${MONO}`;
      ctx.fillText(tool, w * 0.08, y);
      ctx.fillStyle = skipped ? "#7d8c9b" : "#5fbf8f";
      ctx.textAlign = "right";
      ctx.fillText(skipped ? "—" : "✓", w * 0.92, y);
      ctx.textAlign = "left";
    });
  });
  group.add(report);

  const SEGMENTS = 60;
  const arc = Math.PI * 1.5;
  const center = new THREE.Vector3(-0.9, 2.05, 0);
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
  group.add(leds);
  const back = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64), mat(0x0b1622, { metalness: 0.4, roughness: 0.35 }));
  back.position.set(center.x, center.y, -0.06);
  group.add(back);
  const number = liveLabel(1.4, 0.75, { size: 0.9, weight: 800 });
  number.mesh.position.set(center.x, center.y + 0.05, 0.05);
  const caption = label(T.score, 1.3, 0.16, { size: 0.65, mono: true, color: C.mist });
  caption.position.set(center.x, center.y - 0.5, 0.05);
  group.add(number.mesh, caption);

  // Penalty tokens: one per finding, with its weight.
  const tray = box(2.3, 0.08, 0.7, mat(0x122131, { metalness: 0.5 }));
  tray.position.set(1.3, 0.3, 0.2);
  group.add(tray);
  const start = label("100", 0.6, 0.24, { size: 0.75, mono: true, weight: 700 });
  start.position.set(1.3, 3.5, 0.2);
  group.add(start);
  const tokens = SAMPLE_FINDINGS.map((f, i) => {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), lit(SEV[f.severity], 0.7)));
    const w = label(`−${SCAN_WEIGHTS[f.severity]}`, 0.45, 0.18, { size: 0.75, mono: true, weight: 800, color: SEV[f.severity] });
    w.position.y = 0.3;
    t.add(w);
    group.add(t);
    const fixRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 32), glow("#5fbf8f", 1));
    group.add(fixRing);
    return { t, f, x: 0.4 + i * 0.38, z: 0.2, fixRing };
  });
  const fixedTag = label(`✓ ${T.fixed} → ${SCORE_AFTER}`, 1.6, 0.22, { size: 0.65, mono: true, weight: 700, color: "#5fbf8f" });
  fixedTag.position.set(1.3, 1.25, 0.4);
  group.add(fixedTag);

  const color = new THREE.Color();
  return {
    group,
    rest: 9,
    duration: 12,
    update(time) {
      const t = loop(time, 12);
      let score = 100;
      tokens.forEach(({ t: token, f, x, z, fixRing }, i) => {
        const drop = ramp(t, 0.8 + i * 0.5, 1.4 + i * 0.5);
        const fixAt = 5.4 + i * 0.35;
        const gone = f.fixed ? ramp(t, fixAt, fixAt + 0.6) : 0;
        token.visible = drop > 0 && gone < 1;
        token.position.set(x, lerp(3.4, 0.5, bounce(drop)), z);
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
      fade(fixedTag, ramp(t, 7.6, 8));
      fade(start, 1 - ramp(t, 4, 4.5));
    },
  };
};
