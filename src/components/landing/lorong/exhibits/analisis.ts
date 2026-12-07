import * as THREE from "three";
import { DATA_CLASS_KEYS, REQUIREMENT_IDS, STACK } from "../facts";
import { C, PRINT_INK, TEMPER } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import {
  type BuildExhibit,
  bounce,
  box,
  displayBoard,
  easeBack,
  easeInOut,
  edges,
  face,
  fade,
  glow,
  label,
  lerp,
  lit,
  loop,
  mat,
  plaque,
  plinth,
  ramp,
} from "./kit";

const TINT = TEMPER[0];
const GOLD = "#d9b45e";

/** Project brief console feeds four requirement cards into a slotted steel index rack, mapping NIST + ISO. */
export const analisisLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));

  const register = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("REQ-SEC · CROSSWALK", w * 0.07, h * 0.105, w * 0.86);
    REQUIREMENT_IDS.forEach((req, i) => {
      const y = h * (0.26 + i * 0.175);
      ctx.fillStyle = "#1b2533";
      ctx.font = `700 ${h * 0.048}px ${MONO}`;
      ctx.fillText(req.id, w * 0.07, y);
      ctx.fillStyle = "rgba(27,37,51,0.58)";
      ctx.font = `600 ${h * 0.036}px ${MONO}`;
      ctx.fillText(`NIST ${req.nist} · ISO ${req.iso}`, w * 0.07, y + h * 0.056, w * 0.74);
      ctx.fillStyle = "#5fbf8f";
      ctx.font = `800 ${h * 0.058}px ${SANS}`;
      ctx.fillText("✓", w * 0.86, y + h * 0.015);
      ctx.fillStyle = "rgba(27,37,51,0.12)";
      ctx.fillRect(w * 0.07, y + h * 0.085, w * 0.86, h * 0.008);
    });
  });
  group.add(register);
  group.add(plaque(title, 12, TINT));

  const steel = mat(0x24384f, { metalness: 0.62, roughness: 0.32 });
  const darkSteel = mat(0x0f1d2c, { metalness: 0.52, roughness: 0.4 });

  // Grounded brief input console on the left of the plinth (replaces floating prompt box).
  const briefConsole = new THREE.Group();
  briefConsole.position.set(-1.68, 0.24, 0.16);
  for (const sx of [-0.46, 0.46]) {
    const post = box(0.06, 1.38, 0.08, steel);
    post.position.set(sx, 0.69, -0.08);
    const pad = box(0.16, 0.03, 0.22, darkSteel);
    pad.position.set(sx, 0.015, -0.08);
    briefConsole.add(post, pad);
  }
  const cross = box(1.02, 0.05, 0.06, steel);
  cross.position.set(0, 0.62, -0.08);
  briefConsole.add(cross);

  const briefHead = new THREE.Group();
  briefHead.position.set(0, 1.48, 0.02);
  briefHead.rotation.x = -0.22;
  briefHead.rotation.y = 0.16;
  briefHead.add(box(1.56, 0.92, 0.07, darkSteel));
  const briefFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.46, 0.82),
    new THREE.MeshBasicMaterial({
      map: face(1.46, 0.82, (ctx, w, h) => {
        ctx.fillStyle = "#12263c";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = GOLD;
        ctx.fillRect(0, 0, w, h * 0.06);
        ctx.fillStyle = C.mist;
        ctx.font = `700 ${h * 0.095}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("BRIEF · ROLES", w * 0.06, h * 0.2);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `700 ${h * 0.12}px ${SANS}`;
        ctx.fillText(`“${T.prompt}”`, w * 0.06, h * 0.46, w * 0.88);
        ["Guest", "Customer", "Admin"].forEach((role, i) => {
          const rx = w * (0.06 + i * 0.3);
          fillRR(ctx, rx, h * 0.64, w * 0.26, h * 0.2, 10, "rgba(217,180,94,0.18)");
          ctx.fillStyle = GOLD;
          ctx.font = `700 ${h * 0.085}px ${MONO}`;
          ctx.textAlign = "center";
          ctx.fillText(role, rx + w * 0.13, h * 0.77);
        });
      }),
      toneMapped: false,
    }),
  );
  briefFace.position.z = 0.038;
  briefHead.add(briefFace);
  briefConsole.add(briefHead);
  group.add(briefConsole);

  // Slotted dual-rail steel index rack anchored on the plinth, where all four REQ-SEC cards seat flush.
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0.88, 0, -0.04);
  for (const rx of [-1.42, 1.42]) {
    const upright = box(0.09, 3.08, 0.26, steel);
    upright.position.set(rx, 1.78, 0);
    const foot = box(0.22, 0.04, 0.42, darkSteel);
    foot.position.set(rx, 0.26, 0);
    rackGroup.add(upright, foot);
  }
  const backplane = box(2.76, 2.74, 0.04, darkSteel);
  backplane.position.set(0, 1.78, -0.1);
  const headerBar = box(2.94, 0.28, 0.28, darkSteel);
  headerBar.position.set(0, 3.34, 0.02);
  const headerTrim = box(2.94, 0.03, 0.29, glow(TINT, 0.85));
  headerTrim.position.set(0, 3.2, 0.02);
  const done = label("✓ 4 × REQ-SEC → NIST · ISO", 2.68, 0.2, { size: 0.64, color: "#5fbf8f", mono: true, weight: 700 });
  done.position.set(0, 3.34, 0.165);
  rackGroup.add(backplane, headerBar, headerTrim, done);

  // Feed conduit from the brief console into the left rack upright.
  const feedPipe = box(0.56, 0.05, 0.05, steel);
  feedPipe.position.set(-1.7, 1.62, 0.04);
  rackGroup.add(feedPipe);

  const lockDots: THREE.MeshStandardMaterial[] = [];
  REQUIREMENT_IDS.forEach((_, i) => {
    const sy = 2.78 - i * 0.62;
    const shelf = box(2.74, 0.035, 0.22, steel);
    shelf.position.set(0, sy - 0.255, 0);
    const pinMat = lit("#33485c", 0.2);
    lockDots.push(pinMat);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), pinMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(1.42, sy, 0.13);
    rackGroup.add(shelf, pin);
  });
  group.add(rackGroup);

  const cards = REQUIREMENT_IDS.map((req, i) => {
    const card = new THREE.Group();
    card.add(box(2.68, 0.46, 0.06, mat(0x14304f, { roughness: 0.35 })));
    const strip = box(0.06, 0.46, 0.07, lit(TINT, 0.2));
    strip.position.x = -1.31;
    card.add(strip);
    const id = label(req.id, 0.86, 0.18, { size: 0.68, color: GOLD, mono: true, align: "left", weight: 700 });
    id.position.set(-0.82, 0.11, 0.035);
    const text = label(T.requirements[i], 2.4, 0.21, { size: 0.6, align: "left" });
    text.position.set(-0.05, -0.1, 0.035);
    const nist = label(`NIST ${req.nist}`, 0.62, 0.15, { size: 0.54, mono: true, color: C.mist, border: "#65798c" });
    nist.userData.badge = "nist";
    nist.position.set(0.34, 0.11, 0.035);
    const iso = label(`ISO ${req.iso}`, 0.58, 0.15, { size: 0.54, mono: true, color: GOLD, border: GOLD });
    iso.userData.badge = "iso";
    iso.position.set(1.0, 0.11, 0.035);
    card.add(id, text, nist, iso);
    rackGroup.add(card);
    return { card, strip: strip.material as THREE.MeshStandardMaterial };
  });

  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.1), glow(TINT, 0.8));
  rackGroup.add(beam);

  return {
    group,
    rest: 9,
    duration: 12,
    hotspots: [{ object: rackGroup, id: "req-rack" }],
    update(time) {
      const t = loop(time, 12);
      const b = easeBack(ramp(t, 0.05, 0.75));
      briefHead.scale.setScalar(Math.max(0.001, b));

      cards.forEach(({ card, strip }, i) => {
        const k = ramp(t, 1.0 + i * 0.85, 2.05 + i * 0.85);
        const e = easeInOut(k);
        const ty = 2.78 - i * 0.62;
        card.position.set(
          lerp(-2.43, 0, e),
          lerp(1.75, ty, e) + Math.sin(e * Math.PI) * 0.36,
          lerp(0.28, 0.02, e) + Math.sin(e * Math.PI) * 0.55,
        );
        card.rotation.set(0, (1 - e) * -0.65, (1 - e) * 0.32);
        card.scale.setScalar(Math.max(0.001, lerp(0.2, 1, e)));
        card.visible = k > 0;
        const locked = ramp(t, 2.05 + i * 0.85, 2.4 + i * 0.85);
        strip.emissiveIntensity = 0.2 + 1.6 * locked;
        lockDots[i].color.set(locked > 0.5 ? "#5fbf8f" : "#33485c");
        lockDots[i].emissive.set(locked > 0.5 ? "#5fbf8f" : "#33485c");
        lockDots[i].emissiveIntensity = 0.25 + 1.3 * locked;
      });

      const sweep = ramp(t, 5.4, 7.2);
      beam.visible = sweep > 0 && sweep < 1;
      beam.position.set(0, lerp(3.05, 0.75, sweep), 0.12);
      fade(done, 0.25 + 0.75 * ramp(t, 7.2, 7.8));
    },
  };
};

/** Data drops into three grounded vault bins; the PII vault lid shuts & locks on top; conduits light the stack console. */
export const analisisRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 11, TINT));

  const specBoard = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.05}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("DATA & STACK", w * 0.08, h * 0.105);
    [
      ["PUBLIC", T.dataItems[0].join(", ")],
      ["SENSITIVE", T.dataItems[1].join(", ")],
      ["PII · LOCK", T.dataItems[2].join(", ")],
    ].forEach(([cls, desc], i) => {
      const y = h * (0.27 + i * 0.14);
      ctx.fillStyle = i === 2 ? "#b4232a" : "#1b2533";
      ctx.font = `700 ${h * 0.045}px ${MONO}`;
      ctx.fillText(cls, w * 0.08, y);
      ctx.fillStyle = "rgba(27,37,51,0.58)";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(desc, w * 0.08, y + h * 0.052, w * 0.84);
    });
    ctx.fillStyle = "rgba(27,37,51,0.14)";
    ctx.fillRect(w * 0.08, h * 0.69, w * 0.84, h * 0.008);
    ctx.fillStyle = "#1b2533";
    ctx.font = `700 ${h * 0.044}px ${MONO}`;
    ctx.fillText(STACK.join(" · "), w * 0.08, h * 0.82, w * 0.84);
  });
  group.add(specBoard);

  const steel = mat(0x24384f, { metalness: 0.62, roughness: 0.32 });
  const darkSteel = mat(0x0f1d2c, { metalness: 0.52, roughness: 0.4 });
  const tones = ["#9aa9b8", GOLD, "#e5484d"];

  const vaultCluster = new THREE.Group();
  group.add(vaultCluster);

  const bins = DATA_CLASS_KEYS.map((key, i) => {
    const x = -1.6 + i * 1.6;
    const tray = box(1.38, 0.08, 1.16, darkSteel);
    tray.position.set(x, 0.28, 0.06);
    const geometry = new THREE.BoxGeometry(1.28, 1.18, 1.06);
    const glass = new THREE.Mesh(
      geometry,
      new THREE.MeshPhysicalMaterial({
        color: tones[i],
        transparent: true,
        opacity: 0.13,
        roughness: 0.12,
        metalness: 0,
        depthWrite: false,
      }),
    );
    glass.position.set(x, 0.91, 0.06);
    const frame = edges(geometry, tones[i], 0.9);
    frame.position.copy(glass.position);

    // Front bezel header mounted directly on the bin rim.
    const rimPlate = box(1.32, 0.22, 0.05, darkSteel);
    rimPlate.position.set(x, 1.4, 0.6);
    const name = label(key.toUpperCase(), 1.24, 0.18, { size: 0.66, color: tones[i], mono: true, weight: 700 });
    name.position.set(x, 1.4, 0.63);
    vaultCluster.add(tray, glass, frame, rimPlate, name);

    const items = T.dataItems[i].map((text, j) => {
      const item = new THREE.Group();
      item.add(box(0.95, 0.32, 0.48, mat(0x1a3d63, { roughness: 0.4 })));
      const l = label(text, 0.9, 0.26, { size: 0.56 });
      l.position.z = 0.25;
      item.add(l);
      vaultCluster.add(item);
      return { item, x, y: 0.48 + j * 0.38 };
    });
    return { items, x };
  });

  // Armored hinged vault doors + top padlock directly sealing the PII bin (x = 1.6).
  const leftLeafPivot = new THREE.Group();
  leftLeafPivot.position.set(1.6 - 0.64, 1.51, 0.06);
  const leftLeaf = box(0.64, 0.045, 1.08, steel);
  leftLeaf.position.x = 0.32;
  leftLeafPivot.add(leftLeaf);

  const rightLeafPivot = new THREE.Group();
  rightLeafPivot.position.set(1.6 + 0.64, 1.51, 0.06);
  const rightLeaf = box(0.64, 0.045, 1.08, steel);
  rightLeaf.position.x = -0.32;
  rightLeafPivot.add(rightLeaf);
  vaultCluster.add(leftLeafPivot, rightLeafPivot);

  const lock = new THREE.Group();
  lock.userData.piiLock = true;
  lock.position.set(1.6, 1.68, 0.28);
  const haspBar = box(0.76, 0.04, 0.14, steel);
  haspBar.position.set(0, -0.12, -0.12);
  const body = box(0.36, 0.3, 0.12, lit("#e5484d", 0.55));
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.03, 8, 24, Math.PI),
    mat(0xcfd8e3, { metalness: 0.9, roughness: 0.2 }),
  );
  shackle.position.y = 0.15;
  lock.add(haspBar, body, shackle);
  vaultCluster.add(lock);

  // Grounded Stack Architecture Console standing behind the bins, fed by three conductor buses.
  const stackConsole = new THREE.Group();
  stackConsole.userData.stackConsole = true;
  for (const sx of [-1.85, 1.85]) {
    const riser = box(0.08, 2.55, 0.08, steel);
    riser.position.set(sx, 1.51, -0.58);
    const pad = box(0.2, 0.04, 0.24, darkSteel);
    pad.position.set(sx, 0.26, -0.58);
    stackConsole.add(riser, pad);
  }
  const boardBack = box(4.56, 0.78, 0.08, darkSteel);
  boardBack.position.set(0, 2.52, -0.52);
  const boardRim = box(4.6, 0.03, 0.1, glow(TINT, 0.8));
  boardRim.position.set(0, 2.92, -0.51);
  const stackTitle = label(T.stack.toUpperCase(), 2.2, 0.18, { size: 0.62, color: C.mist, mono: true, align: "left", weight: 700 });
  stackTitle.position.set(-1.08, 2.75, -0.47);
  stackConsole.add(boardBack, boardRim, stackTitle);

  const busMats = tones.map((tone, i) => {
    const bx = -1.6 + i * 1.6;
    const pipe = box(0.045, 0.95, 0.045, steel);
    pipe.position.set(bx, 1.82, -0.5);
    const traceMat = glow(tone, 0.2);
    const trace = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.92), traceMat);
    trace.position.set(bx, 1.82, -0.472);
    stackConsole.add(pipe, trace);
    return traceMat;
  });

  const chips = STACK.map((name, i) => {
    const cx = -1.65 + i * 1.1;
    const bay = box(1.02, 0.34, 0.04, steel);
    bay.position.set(cx, 2.36, -0.47);
    stackConsole.add(bay);
    const chip = new THREE.Group();
    chip.add(box(0.96, 0.28, 0.09, mat(0x132b46, { roughness: 0.32 })));
    const l = label(name, 0.9, 0.23, { size: 0.56, weight: 700 });
    l.position.z = 0.05;
    chip.add(l);
    chip.position.set(cx, 2.36, -0.42);
    stackConsole.add(chip);
    return chip;
  });
  group.add(stackConsole);

  return {
    group,
    rest: 9,
    duration: 11,
    hotspots: [{ object: vaultCluster, id: "pii-vault" }],
    update(time) {
      const t = loop(time, 11);
      bins.forEach(({ items }, i) => {
        items.forEach(({ item, x, y }, j) => {
          const k = ramp(t, 0.5 + i * 0.85 + j * 0.32, 1.4 + i * 0.85 + j * 0.32);
          item.visible = k > 0;
          item.position.set(x, lerp(3.9, y, bounce(k)), 0.06);
          item.rotation.z = (1 - k) * 0.5;
        });
      });

      const shut = easeInOut(ramp(t, 3.8, 4.55));
      leftLeafPivot.rotation.z = lerp(1.05, 0, shut);
      rightLeafPivot.rotation.z = lerp(-1.05, 0, shut);

      const lockIn = ramp(t, 4.35, 4.9);
      fade(lock, lockIn);
      shackle.position.y = lerp(0.3, 0.14, easeBack(ramp(t, 4.7, 5.25)));

      const busOn = ramp(t, 5.2, 5.8);
      busMats.forEach((m, i) => {
        m.opacity = 0.15 + 0.7 * busOn * (0.75 + 0.25 * Math.sin(time * 4 + i));
      });

      chips.forEach((chip, i) => {
        const k = ramp(t, 5.6 + i * 0.28, 6.25 + i * 0.28);
        chip.visible = k > 0;
        chip.position.z = lerp(0.15, -0.42, easeBack(k));
        chip.rotation.x = (1 - k) * 0.85;
      });
    },
  };
};
