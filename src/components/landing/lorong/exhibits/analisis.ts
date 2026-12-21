import * as THREE from "three";
import { DATA_CLASS_KEYS, REQUIREMENT_IDS, STACK } from "../facts";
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
  coolingFan,
  createKineticAnimator,
  displayBoard,
  easeBack,
  easeInOut,
  edges,
  face,
  fade,
  glassVitrine,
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
  rackHandle,
  ramp,
  statusBar,
  umbilicalConduit,
  vaultWheel,
} from "./kit";

const TINT = TEMPER[0];
const GOLD = "#d9b45e";

const STEP_LABELS = ["01 Scope", "02 Stack", "03 Keamanan", "04 Data", "05 Rekomendasi (≥3)"] as const;

/** Stage 01 Left (Action): Brief & Role Console + 5 Sequential Sub-Step Gate Tower. */
export const analisisLeft: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));

  const actionBoard = displayBoard(0.96, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("TAHAP 01 · AKSI ANDA", w * 0.07, h * 0.105, w * 0.86);
    STEP_LABELS.forEach((stepName, i) => {
      const y = h * (0.25 + i * 0.145);
      ctx.fillStyle = "#1A2947";
      ctx.font = `700 ${h * 0.044}px ${MONO}`;
      ctx.fillText(stepName, w * 0.07, y, w * 0.72);
      ctx.fillStyle = "#5fbf8f";
      ctx.font = `800 ${h * 0.052}px ${SANS}`;
      ctx.fillText("✓", w * 0.86, y);
      ctx.fillStyle = "rgba(26,41,71,0.12)";
      ctx.fillRect(w * 0.07, y + h * 0.055, w * 0.86, h * 0.008);
    });
  });
  actionBoard.position.set(4.88, 0, 0.25);
  actionBoard.rotation.y = -0.22;
  group.add(actionBoard);
  group.add(plaque(title, T.actionTag, TINT));

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const ceramic = mat(0xe2dcd0, { roughness: 0.62, metalness: 0.06 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Project Brief & Role Console (User defines scope & user roles)
  const briefConsole = new THREE.Group();
  briefConsole.userData.briefConsole = true;
  briefConsole.position.set(-1.58, 0.24, 0.14);
  for (const sx of [-0.46, 0.46]) {
    const post = box(0.065, 1.4, 0.085, steel);
    post.position.set(sx, 0.7, -0.08);
    post.rotation.x = -0.08;
    const pad = beveledSlab(0.18, 0.24, 0.035, 0.04, darkSteel);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(sx, 0.018, -0.06);
    briefConsole.add(post, pad);
  }
  const cross = box(1.04, 0.05, 0.06, brassMat);
  cross.position.set(0, 0.62, -0.08);
  const deskSlab = beveledSlab(1.54, 0.56, 0.045, 0.06, darkSteel);
  deskSlab.rotation.x = Math.PI / 2;
  deskSlab.position.set(0, 0.88, 0.14);
  const deckMat = beveledSlab(1.26, 0.38, 0.012, 0.04, ceramic);
  deckMat.rotation.x = Math.PI / 2;
  deckMat.position.set(-0.08, 0.906, 0.14);
  const kb = keyboardDeck(1.1, 0.34, TINT);
  kb.position.set(-0.1, 0.92, 0.16);
  kb.rotation.x = 0.08;
  const statusStrip = statusBar(5, 0.065, ["#5fbf8f", "#5fbf8f", TINT, "#93C0FF", "#5fbf8f"]);
  statusStrip.position.set(0.56, 0.92, 0.06);
  statusStrip.rotation.x = -0.4;
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.044, 20), brassMat);
  dial.position.set(0.58, 0.924, 0.2);
  // Perforated modesty panel, brass console toggles, document scanner pad & floating 3D RBAC role pyramid
  const modesty = box(0.86, 0.26, 0.03, darkSteel);
  modesty.position.set(0, 0.62, -0.06);
  const scanPad = box(0.24, 0.016, 0.28, darkSteel);
  scanPad.position.set(-0.68, 0.912, 0.22);
  const docSheet = box(0.16, 0.008, 0.2, ceramic);
  docSheet.position.set(-0.68, 0.922, 0.22);
  const docScanBar = box(0.2, 0.01, 0.016, glow("#5fbf8f", 0.92));
  docScanBar.position.set(-0.68, 0.93, 0.22);
  const rbacHolo = new THREE.Group();
  rbacHolo.position.set(0.58, 1.2, 0.2);
  const rbacOrbit = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 24), brassMat);
  rbacOrbit.rotation.x = Math.PI / 2;
  rbacHolo.add(rbacOrbit);
  for (let ri = 0; ri < 3; ri += 1) {
    const a = (ri / 3) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glow(ri === 2 ? "#6AA8FF" : "#5fbf8f", 0.9));
    node.position.set(Math.cos(a) * 0.075, 0.05 + ri * 0.03, Math.sin(a) * 0.075);
    rbacHolo.add(node);
  }
  for (let sw = 0; sw < 4; sw += 1) {
    const toggle = box(0.022, 0.028, 0.022, brassMat);
    toggle.position.set(0.36 + sw * 0.075, 0.916, 0.36);
    briefConsole.add(toggle);
  }
  briefConsole.add(cross, deskSlab, deckMat, kb, statusStrip, dial, modesty, scanPad, docSheet, docScanBar, rbacHolo);

  // 3 sculpted illuminated Role Keycard Totems docked in brass reader slots along front rail
  const briefDockMats: THREE.MeshBasicMaterial[] = [];
  (["Guest", "User", "Admin"] as const).forEach((roleName, i) => {
    const slot = new THREE.Group();
    slot.position.set(-0.46 + i * 0.32, 0.96, 0.36);
    const housing = box(0.24, 0.04, 0.08, brassMat);
    housing.position.y = -0.06;
    slot.add(housing, beveledSlab(0.22, 0.14, 0.04, 0.02, mat(i === 2 ? 0x5a76a3 : 0x3d5478, { roughness: 0.38 })));
    const rl = label(roleName, 0.2, 0.09, { size: 0.54, mono: true, color: "#93C0FF", weight: 700 });
    rl.position.z = 0.026;
    const dockMat = glow(i === 2 ? "#6AA8FF" : TINT, 0.9);
    briefDockMats.push(dockMat);
    const dockLip = box(0.24, 0.025, 0.06, dockMat);
    dockLip.position.y = -0.08;
    slot.add(rl, dockLip);
    briefConsole.add(slot);
  });

  // Flanking wing displays ("AKTOR & PERAN" on left, "SCOPE" on right) articulated via curved tubular arms
  const makeWing = (xOff: number, rotY: number, headerTxt: string, linesTxt: readonly string[]) => {
    const wg = new THREE.Group();
    wg.position.set(xOff, 1.44, 0.12);
    wg.rotation.y = rotY;
    wg.add(monitorHousing(0.76, 0.64, 0.055, TINT));
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-Math.sign(xOff) * 0.68, -0.06, -0.08), new THREE.Vector3(-Math.sign(xOff) * 0.32, -0.02, -0.06), new THREE.Vector3(0, 0, -0.05)]), 14, 0.022, 8),
      steel,
    );
    wg.add(arm);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.62),
      new THREE.MeshBasicMaterial({
        map: face(0.74, 0.62, (ctx, cw, ch) => {
          ctx.fillStyle = "#111C33";
          ctx.fillRect(0, 0, cw, ch);
          ctx.fillStyle = "#6AA8FF";
          ctx.font = `700 ${ch * 0.1}px ${MONO}`;
          ctx.fillText(headerTxt, cw * 0.08, ch * 0.18, cw * 0.84);
          linesTxt.forEach((ln, idx) => {
            fillRR(ctx, cw * 0.08, ch * (0.28 + idx * 0.2), cw * 0.84, ch * 0.14, 4, "rgba(106,168,255,0.14)");
            ctx.fillStyle = PRINT_INK;
            ctx.font = `600 ${ch * 0.085}px ${MONO}`;
            ctx.fillText(ln, cw * 0.12, ch * (0.37 + idx * 0.2), cw * 0.76);
          });
        }),
        toneMapped: false,
      }),
    );
    scr.position.z = 0.032;
    const wingLed = statusBar(4, 0.09, ["#5fbf8f", TINT, "#6AA8FF", "#5fbf8f"]);
    wingLed.position.set(0, -0.355, 0.045);
    wg.add(scr, wingLed);
    return wg;
  };
  briefConsole.add(
    makeWing(-1.12, 0.34, "RBAC · PERAN", ["Guest: read", "User: project", "Admin: policy"]),
    makeWing(1.12, -0.22, "CAKUPAN SCOPE", ["Auth Session", "CRUD + Audit", "Deploy Ready"]),
  );

  const briefHead = new THREE.Group();
  briefHead.position.set(0, 1.48, 0.02);
  briefHead.rotation.x = -0.22;
  briefHead.rotation.y = 0.16;
  briefHead.add(monitorHousing(1.48, 0.86, 0.07, TINT));
  const briefFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 0.86),
    new THREE.MeshBasicMaterial({
      map: face(1.48, 0.86, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = GOLD;
        ctx.fillRect(0, 0, w, h * 0.06);
        ctx.fillStyle = C.mist;
        ctx.font = `700 ${h * 0.092}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("BRIEF · SCOPE & ROLES", w * 0.06, h * 0.2);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `700 ${h * 0.115}px ${SANS}`;
        ctx.fillText(`“${T.prompt}”`, w * 0.06, h * 0.46, w * 0.88);
        ["Guest", "User", "Admin"].forEach((role, i) => {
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
  const briefHalo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 28), brassMat);
  briefHalo.position.set(0, 0.56, 0.04);
  briefHead.add(briefFace, briefHalo);
  briefConsole.add(briefHead);
  group.add(briefConsole);

  // 2. 5-Step Sequential Sub-Step Gate Tower
  const stepTower = new THREE.Group();
  stepTower.userData.substepTower = true;
  stepTower.position.set(0.92, 0, -0.04);
  for (const rx of [-1.42, 1.42]) {
    const upright = box(0.09, 3.16, 0.26, steel);
    upright.position.set(rx, 1.82, 0);
    const foot = box(0.22, 0.04, 0.42, darkSteel);
    foot.position.set(rx, 0.26, 0);
    stepTower.add(upright, foot);
  }
  const backplane = box(2.76, 2.86, 0.04, darkSteel);
  backplane.position.set(0, 1.82, -0.1);
  const headerBar = beveledSlab(2.98, 0.3, 0.28, 0.05, darkSteel);
  headerBar.position.set(0, 3.44, 0.02);
  const capVent = box(2.6, 0.08, 0.2, brassMat);
  capVent.position.set(0, 3.62, 0.02);
  const headerTrim = box(2.94, 0.03, 0.29, glow(TINT, 0.85));
  headerTrim.position.set(0, 3.3, 0.02);
  const towerHeader = label("5 × SUB-LANGKAH BERURUTAN", 2.68, 0.2, { size: 0.6, color: "#6AA8FF", mono: true, weight: 700 });
  towerHeader.position.set(0, 3.44, 0.165);
  stepTower.add(backplane, headerBar, capVent, headerTrim, towerHeader);

  // Inner rotating brass lead-screws + twin shrouded top turbine cooling fans + sculpted optical interlock carriage
  const leadScrews: THREE.Mesh[] = [];
  for (const lx of [-1.34, 1.34]) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.86, 8), brassMat);
    screw.position.set(lx, 1.82, 0.06);
    leadScrews.push(screw);
    const fan = coolingFan(0.14, darkSteel, brassMat);
    fan.position.set(lx * 0.65, 3.67, -0.02);
    const gusset = box(0.12, 0.44, 0.36, steel);
    gusset.position.set(lx * 1.06, 0.48, 0);
    stepTower.add(screw, fan, gusset);
  }
  const scanCarriage = new THREE.Group();
  scanCarriage.add(beveledSlab(0.16, 0.2, 0.18, 0.03, darkSteel));
  const scLens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.18, 14), brassMat);
  scLens.rotation.z = Math.PI / 2;
  const scDot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), glow("#5fbf8f", 0.95));
  scDot.position.x = -0.095;
  const laserFan = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.24), glow("#5fbf8f", 0.2));
  laserFan.position.set(-1.36, 0, 0.03);
  scanCarriage.add(scLens, scDot, laserFan);
  scanCarriage.position.set(1.36, 1.8, 0.1);
  stepTower.add(scanCarriage);

  const feedPipe = box(0.56, 0.05, 0.05, steel);
  feedPipe.position.set(-1.7, 1.62, 0.04);
  stepTower.add(feedPipe);
  const briefCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.58, 0.3, -0.02),
    new THREE.Vector3(-1.05, 0.42, -0.06),
    new THREE.Vector3(-0.48, 0.85, -0.04),
  ]);
  const briefOrbs = [0, 1].map(() => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glow("#6AA8FF", 0.95));
    group.add(orb);
    return orb;
  });
  for (const cx of [-1.52, 1.52]) {
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.75, 8), mat(0x3d5478, { metalness: 0.55, roughness: 0.35 }));
    conduit.position.set(cx, 1.72, -0.04);
    stepTower.add(conduit);
  }
  group.add(cableBundle(briefCurve.getPoints(12), 0.024, 0x3d5478));

  const lockDots: THREE.MeshStandardMaterial[] = [];
  const lockPins: THREE.Mesh[] = [];
  const cards = STEP_LABELS.map((stepText, i) => {
    const sy = 2.92 - i * 0.54;
    const shelf = box(2.74, 0.03, 0.22, steel);
    shelf.position.set(0, sy - 0.215, 0);
    const pinMat = lit("#3D5478", 0.25);
    lockDots.push(pinMat);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), pinMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(1.42, sy, 0.13);
    lockPins.push(pin);
    stepTower.add(shelf, pin);

    const card = new THREE.Group();
    card.add(box(2.68, 0.39, 0.06, mat(0x1a2947, { roughness: 0.35 })));
    const handle = rackHandle(0.18);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-1.22, 0, 0.03);
    const strip = box(0.06, 0.39, 0.07, lit(TINT, 0.25));
    strip.position.x = -1.31;
    const stepLabel = label(stepText, 2.02, 0.18, { size: 0.66, color: PRINT_INK, mono: true, align: "left", weight: 700 });
    stepLabel.position.set(-0.14, 0, 0.035);
    const doneTag = label("✓ SIAP", 0.56, 0.14, { size: 0.56, mono: true, color: "#5fbf8f", border: "#5fbf8f" });
    doneTag.position.set(1.0, 0, 0.035);
    card.add(handle, strip, stepLabel, doneTag);
    stepTower.add(card);
    return { card, strip: strip.material as THREE.MeshStandardMaterial, sy };
  });

  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.1), glow(TINT, 0.8));
  stepTower.add(beam);
  group.add(stepTower);

  // 3. NIST & ISO Compliance Mapping Prism (Annex Pedestal on left wing, clear of briefConsole wing at -3.15)
  const compliancePrism = new THREE.Group();
  compliancePrism.userData.compliancePrism = true;
  compliancePrism.position.set(-3.96, 0, 0.08);
  compliancePrism.add(annexPedestal(1.02, 1.12, TINT));

  const prismCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.18, 12), darkSteel);
  prismCradle.position.y = 0.45;
  const prismRingBase = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 32), brassMat);
  prismRingBase.rotation.x = Math.PI / 2;
  prismRingBase.position.y = 0.55;
  compliancePrism.add(prismCradle, prismRingBase);

  for (const sx of [-0.41, 0.41]) {
    const col = box(0.052, 1.62, 0.062, steel);
    col.position.set(sx, 1.18, 0);
    const cap = box(0.085, 0.05, 0.085, brassMat);
    cap.position.set(sx, 2.02, 0);
    compliancePrism.add(col, cap);
  }
  const canopy = beveledSlab(0.92, 0.56, 0.11, 0.05, darkSteel);
  canopy.rotation.x = Math.PI / 2;
  canopy.position.set(0, 2.08, 0);
  const canopyGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 16, 1, true), glow(TINT, 0.09));
  canopyGlow.position.set(0, 1.48, 0);
  canopyGlow.userData.noShadowCast = true;
  compliancePrism.add(canopy, canopyGlow);

  const prismCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x93c0ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.18,
      metalness: 0.1,
      clearcoat: 0.25,
      depthWrite: false,
    }),
  );
  prismCrystal.position.y = 1.42;
  prismCrystal.add(edges(new THREE.OctahedronGeometry(0.36, 0), 0x9fb3d4, 0.9));
  const prismCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glow("#5fbf8f", 0.92));
  prismCore.position.y = 1.42;
  const prismRingA = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 8, 32), brassMat);
  prismRingA.position.y = 1.42;
  const prismRingB = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 8, 28), glow(TINT, 0.88));
  prismRingB.position.y = 1.42;
  compliancePrism.add(prismCrystal, prismCore, prismRingA, prismRingB);

  const prismPlates = ["NIST PO.1", "ISO A.5.8", "PW.1 · DATA", "ISO A.8.26"].map((tag, pi) => {
    const p = new THREE.Group();
    const slate = box(0.38, 0.13, 0.02, darkSteel);
    const txt = label(tag, 0.35, 0.11, { size: 0.56, mono: true, color: "#93C0FF", weight: 700 });
    txt.position.z = 0.014;
    p.add(slate, txt);
    const a = (pi / 4) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.44, 0.96, Math.sin(a) * 0.38);
    compliancePrism.add(p);
    return { p, baseA: a };
  });

  const prismPlateFace = face(0.76, 0.28, (ctx, w, h) => {
    ctx.fillStyle = "#1A2947";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#93C0FF";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = "#93C0FF";
    ctx.font = `800 ${h * 0.25}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillText("NIST + ISO PRISM", w * 0.5, h * 0.44, w * 0.86);
    ctx.fillStyle = "#5fbf8f";
    ctx.font = `700 ${h * 0.21}px ${MONO}`;
    ctx.fillText("COMPLIANCE MAP OK", w * 0.5, h * 0.78, w * 0.86);
  });
  const prismSlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.28), new THREE.MeshBasicMaterial({ map: prismPlateFace, toneMapped: false }));
  prismSlate.position.set(0, 0.74, 0.42);
  prismSlate.rotation.x = -0.22;
  compliancePrism.add(prismSlate);
  group.add(compliancePrism, umbilicalConduit(-3.45, -2.85, 0.08, TINT));

  // 4. Risk Priority & Early Recommendations Console (Symmetric right wing annex)
  const riskConsole = new THREE.Group();
  riskConsole.userData.riskConsole = true;
  riskConsole.position.set(3.58, 0, 0.08);
  riskConsole.add(annexPedestal(1.02, 1.1, TINT));

  const riskDeck = beveledSlab(0.88, 0.72, 0.14, 0.05, darkSteel);
  riskDeck.rotation.x = Math.PI / 2;
  riskDeck.position.set(0, 0.44, 0);
  const riskTrim = box(0.92, 0.03, 0.76, brassMat);
  riskTrim.position.set(0, 0.52, 0);
  riskConsole.add(riskDeck, riskTrim);

  for (const sx of [-0.4, 0.4]) {
    const col = box(0.055, 1.48, 0.065, steel);
    col.position.set(sx, 1.24, -0.04);
    const cap = box(0.09, 0.05, 0.09, brassMat);
    cap.position.set(sx, 2.0, -0.04);
    riskConsole.add(col, cap);
  }
  const riskBridge = beveledSlab(0.92, 0.44, 0.1, 0.04, darkSteel);
  riskBridge.rotation.x = Math.PI / 2;
  riskBridge.position.set(0, 2.02, -0.02);
  const riskLeds = statusBar(4, 0.06, ["#e5484d", "#93C0FF", "#5fbf8f", TINT]);
  riskLeds.position.set(0, 2.02, 0.21);
  const riskGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c0ff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.24,
    clearcoat: 0.26,
    depthWrite: false,
  });
  const riskTubeGeo = new THREE.CylinderGeometry(0.072, 0.072, 1.08, 16, 1, true);
  const riskBarGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.96, 12);
  const riskColors = ["#e5484d", "#93C0FF", "#5fbf8f"] as const;
  const riskBars = riskColors.map((colHex, ri) => {
    const rx = -0.22 + ri * 0.22;
    const sleeve = new THREE.Mesh(riskTubeGeo, riskGlassMat);
    sleeve.position.set(rx, 1.22, -0.02);
    sleeve.userData.noShadowCast = true;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.05, 14), brassMat);
    capBot.position.set(rx, 0.68, -0.02);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 14), brassMat);
    capTop.position.set(rx, 1.76, -0.02);
    const bar = new THREE.Mesh(riskBarGeo, glow(colHex, 0.9));
    bar.position.set(rx, 1.2, -0.02);
    bar.userData.noShadowCast = true;
    riskConsole.add(sleeve, capBot, capTop, bar);
    return bar;
  });

  const riskCrownRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 28), brassMat);
  riskCrownRing.position.set(0, 2.34, -0.02);
  const riskCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), glow("#93C0FF", 0.94));
  riskCore.position.set(0, 2.34, -0.02);
  const riskPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.74, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("RISK MATRIX · >=3 REC", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("PO.4.1 · A.6.3 READY", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  riskPlate.position.set(0, 0.56, 0.41);
  riskPlate.rotation.x = -0.28;
  riskConsole.add(riskBridge, riskLeds, riskCrownRing, riskCore, riskPlate);
  group.add(riskConsole, umbilicalConduit(2.85, 3.06, 0.08, TINT));

  const hotspots = [
    {
      object: briefConsole,
      id: "s1-brief-console",
      role: "action" as const,
      icon: "brief" as const,
      markerPos: [-1.58, 2.52, 0.16] as const,
    },
    {
      object: stepTower,
      id: "s1-substep-tower",
      role: "action" as const,
      icon: "checklist" as const,
      markerPos: [0.92, 4.02, -0.02] as const,
    },
    {
      object: compliancePrism,
      id: "s1-compliance-prism",
      role: "action" as const,
      icon: "shield" as const,
      markerPos: [-3.96, 2.86, 0.08] as const,
    },
    {
      object: riskConsole,
      id: "s1-risk-console",
      role: "action" as const,
      icon: "threat" as const,
      markerPos: [3.58, 2.88, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticL = createKineticAnimator(group);

  return {
    group,
    rest: 9,
    duration: 12,
    hotspots,
    markers,
    update(time) {
      kineticL(time);
      briefHalo.rotation.y = time * 1.4;
      briefHalo.position.y = 0.56 + Math.sin(time * 2.4) * 0.035;
      rbacHolo.rotation.y = time * 1.1;
      rbacHolo.position.y = 1.2 + Math.sin(time * 2.2) * 0.025;
      docScanBar.position.z = 0.22 + Math.sin(time * 2.6) * 0.085;
      briefDockMats.forEach((m, i) => {
        m.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.6 - i * 1.1));
      });
      briefOrbs.forEach((orb, i) => {
        orb.position.copy(briefCurve.getPointAt(((time * 0.42 + i * 0.5) % 1 + 1) % 1));
      });
      const t = loop(time, 12);
      const b = easeBack(ramp(t, 0.05, 0.75));
      briefHead.scale.setScalar(Math.max(0.001, b));

      cards.forEach(({ card, strip, sy }, i) => {
        const k = ramp(t, 0.9 + i * 0.75, 1.85 + i * 0.75);
        const e = easeInOut(k);
        card.position.set(
          lerp(-2.4, 0, e),
          lerp(1.75, sy, e) + Math.sin(e * Math.PI) * 0.3,
          lerp(0.28, 0.02, e) + Math.sin(e * Math.PI) * 0.48,
        );
        card.rotation.set(0, (1 - e) * -0.55, (1 - e) * 0.26);
        card.scale.setScalar(Math.max(0.001, lerp(0.2, 1, e)));
        card.visible = k > 0;
        const locked = ramp(t, 1.85 + i * 0.75, 2.2 + i * 0.75);
        strip.emissiveIntensity = 0.25 + 1.5 * locked;
        lockDots[i].color.set(locked > 0.5 ? "#5fbf8f" : "#3D5478");
        lockDots[i].emissive.set(locked > 0.5 ? "#5fbf8f" : "#3D5478");
        lockDots[i].emissiveIntensity = 0.25 + 1.3 * locked;
        lockPins[i].position.z = lerp(0.16, 0.12, locked);
      });

      const sweep = ramp(t, 5.8, 7.6);
      beam.visible = sweep > 0 && sweep < 1;
      laserFan.visible = beam.visible;
      leadScrews.forEach((sw, si) => {
        sw.rotation.y = time * (beam.visible ? 6.5 : 0.8) + si;
      });
      beam.position.set(0, lerp(3.15, 0.65, sweep), 0.12);
      scanCarriage.position.y = sweep > 0 && sweep < 1 ? beam.position.y : 2.92;
      prismCrystal.rotation.y = time * 0.72;
      prismCore.rotation.y = -time * 1.25;
      prismCore.rotation.x = time * 0.55;
      prismRingA.rotation.x = time * 0.9;
      prismRingA.rotation.y = time * 0.45;
      prismRingB.rotation.y = -time * 1.1;
      prismRingB.rotation.z = time * 0.65;
      prismPlates.forEach(({ p, baseA }, pi) => {
        const angle = baseA + time * 0.42;
        p.position.set(Math.cos(angle) * 0.42, 0.96 + Math.sin(time * 2.1 + pi) * 0.035, Math.sin(angle) * 0.36);
        p.rotation.y = -angle + Math.PI / 2;
      });
      riskBars.forEach((bar, ri) => {
        const s = 0.44 + 0.48 * (0.5 + 0.5 * Math.sin(time * 2.2 - ri * 0.95));
        bar.scale.y = s;
        bar.position.y = 0.72 + s * 0.48;
      });
      riskCrownRing.rotation.y = time * 0.85;
      riskCrownRing.rotation.x = Math.sin(time * 1.4) * 0.24;
      riskCore.rotation.y = -time * 1.4;
      riskCore.rotation.x = time * 0.55;
    },
  };
};

/** Stage 01 Right (Output): Indexed REQ-SEC Cards + Locked PII Data Vault + Stack Architecture Console. */
export const analisisRight: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, T.outputTag, TINT));

  const specBoard = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.048}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("REQ-SEC · DATA & STACK", w * 0.06, h * 0.105, w * 0.88);
    REQUIREMENT_IDS.slice(0, 3).forEach((r, i) => {
      const y = h * (0.24 + i * 0.09);
      ctx.fillStyle = "#1A2947";
      ctx.font = `700 ${h * 0.036}px ${MONO}`;
      ctx.fillText(`${r.id} · ISO ${r.iso}`, w * 0.06, y, w * 0.86);
    });
    ctx.fillStyle = "#1A2947";
    ctx.font = `700 ${h * 0.034}px ${MONO}`;
    ctx.fillText(`ISO ${REQUIREMENT_IDS[3].iso}`, w * 0.06, h * 0.51, w * 0.86);
    [
      ["PUBLIC", T.dataItems[0].join(", ")],
      ["PII · LOCK", T.dataItems[2].join(", ")],
    ].forEach(([cls, desc], i) => {
      const y = h * (0.61 + i * 0.12);
      ctx.fillStyle = i === 1 ? "#b4232a" : "#1A2947";
      ctx.font = `700 ${h * 0.038}px ${MONO}`;
      ctx.fillText(`${cls}: ${desc}`, w * 0.06, y, w * 0.86);
    });
    ctx.fillStyle = "#1A2947";
    ctx.font = `700 ${h * 0.04}px ${MONO}`;
    ctx.fillText(STACK.join(" · "), w * 0.06, h * 0.88, w * 0.86);
  });
  group.add(specBoard);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const tones = ["#9aa9b8", GOLD, "#e5484d"];
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Front Data Vault Cluster (Public / Sensitive / Locked PII + Stepped Octagonal Pedestals + Bank Vault Handwheel)
  const vaultCluster = new THREE.Group();
  vaultCluster.userData.vaultCluster = true;
  group.add(vaultCluster);

  const vaultSparks: { mesh: THREE.Mesh; x: number; z: number; phase: number; mat: THREE.MeshBasicMaterial }[] = [];
  const bins = DATA_CLASS_KEYS.map((key, i) => {
    const x = -1.6 + i * 1.6;
    const octPed = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.055, 8), steel);
    octPed.position.set(x, 0.268, 0.32);
    const tray = beveledSlab(1.36, 1.02, 0.075, 0.06, darkSteel);
    tray.rotation.x = Math.PI / 2;
    tray.position.set(x, 0.31, 0.32);
    for (const cx of [-0.62, 0.62]) {
      const collar = box(0.08, 0.055, 0.14, brassMat);
      collar.position.set(x + cx, 0.33, 0.32);
      vaultCluster.add(collar);
    }
    const padGlow = box(1.14, 0.014, 0.82, glow(tones[i], 0.24));
    padGlow.position.set(x, 0.352, 0.32);
    const vitrine = glassVitrine(1.24, 1.06, 0.92, tones[i]);
    vitrine.position.set(x, 0.88, 0.32);
    for (let sp = 0; sp < 2; sp += 1) {
      const spMat = glow(tones[i], 0.8);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), spMat);
      const sx = x + (sp === 0 ? -0.44 : 0.44);
      const sz = 0.32 + (sp === 0 ? 0.24 : -0.22);
      spark.position.set(sx, 0.48, sz);
      vaultCluster.add(spark);
      vaultSparks.push({ mesh: spark, x: sx, z: sz, phase: i * 0.33 + sp * 0.5, mat: spMat });
    }

    const rimPlate = box(1.28, 0.2, 0.05, darkSteel);
    rimPlate.position.set(x, 1.3, 0.8);
    const name = label(key.toUpperCase(), 1.2, 0.16, { size: 0.64, color: tones[i], mono: true, weight: 700 });
    name.position.set(x, 1.3, 0.83);
    vaultCluster.add(octPed, tray, padGlow, vitrine, rimPlate, name);

    const items = T.dataItems[i].map((text, j) => {
      const item = new THREE.Group();
      item.add(beveledSlab(0.92, 0.28, 0.44, 0.03, mat(0x3d5478, { roughness: 0.36, metalness: 0.28 })));
      for (const lx of [-0.45, 0.45]) {
        const latch = box(0.04, 0.22, 0.42, brassMat);
        latch.position.x = lx;
        item.add(latch);
      }
      const fin = box(0.68, 0.025, 0.36, darkSteel);
      fin.position.y = 0.145;
      const pip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glow(tones[i], 0.92));
      pip.position.set(-0.38, 0.08, 0.23);
      const l = label(text, 0.88, 0.24, { size: 0.56 });
      l.position.z = 0.23;
      item.add(fin, pip, l);
      vaultCluster.add(item);
      return { item, x, y: 0.48 + j * 0.34 };
    });
    return { items, x };
  });

  const hingeGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.18, 12);
  const dampers: { mesh: THREE.Mesh; sign: number }[] = [];
  for (const hx of [1.6 - 0.62, 1.6 + 0.62]) {
    const hinge = new THREE.Mesh(hingeGeo, brassMat);
    hinge.rotation.x = Math.PI / 2;
    hinge.position.set(hx, 1.42, 0.32);
    const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 10), mat(0xcfd8e3, { metalness: 0.78 }));
    damper.position.set(hx * 0.98 + 0.03, 1.2, 0.74);
    const sign = Math.sign(hx - 1.6);
    damper.rotation.z = -sign * 0.12;
    dampers.push({ mesh: damper, sign });
    vaultCluster.add(hinge, damper);
  }
  const laserGridMats: THREE.MeshBasicMaterial[] = [];
  for (let lg = 0; lg < 4; lg += 1) {
    const lgMat = glow("#e5484d", 0.55);
    laserGridMats.push(lgMat);
    const beam = box(lg < 2 ? 1.06 : 0.014, lg < 2 ? 0.014 : 0.82, 0.014, lgMat);
    beam.position.set(lg < 2 ? 1.6 : 1.32 + (lg - 2) * 0.56, lg < 2 ? 0.68 + lg * 0.4 : 0.88, 0.74);
    vaultCluster.add(beam);
  }
  const lockBolts: { mesh: THREE.Mesh; baseX: number; sign: number }[] = [];
  for (const bxSign of [-1, 1]) {
    for (const by of [0.72, 1.02]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), mat(0xcfd8e3, { metalness: 0.85, roughness: 0.2 }));
      bolt.rotation.z = Math.PI / 2;
      const baseX = 1.6 + bxSign * 0.36;
      bolt.position.set(baseX, by, 0.79);
      vaultCluster.add(bolt);
      lockBolts.push({ mesh: bolt, baseX, sign: bxSign });
    }
  }
  const piiCore = new THREE.Group();
  piiCore.position.set(1.6, 1.14, 0.32);
  const coreGeo = new THREE.IcosahedronGeometry(0.14, 0);
  piiCore.add(new THREE.Mesh(coreGeo, glow("#e5484d", 0.25)), edges(coreGeo, "#93C0FF", 0.95));
  vaultCluster.add(piiCore);
  const vaultHandwheel = vaultWheel(0.18, brassMat);
  vaultHandwheel.position.set(1.6, 0.84, 0.81);
  vaultCluster.add(vaultHandwheel);
  const leftLeafPivot = new THREE.Group();
  leftLeafPivot.position.set(1.6 - 0.62, 1.42, 0.32);
  const leftLeaf = box(0.62, 0.045, 0.94, steel);
  leftLeaf.position.x = 0.31;
  leftLeafPivot.add(leftLeaf);

  const rightLeafPivot = new THREE.Group();
  rightLeafPivot.position.set(1.6 + 0.62, 1.42, 0.32);
  const rightLeaf = box(0.62, 0.045, 0.94, steel);
  rightLeaf.position.x = -0.31;
  rightLeafPivot.add(rightLeaf);
  vaultCluster.add(leftLeafPivot, rightLeafPivot);

  const lock = new THREE.Group();
  lock.userData.piiLock = true;
  lock.position.set(1.6, 1.6, 0.5);
  const lockSteel = mat(0x5a76a3, { metalness: 0.52, roughness: 0.32 });
  const lockDark = mat(0x3d5478, { metalness: 0.44, roughness: 0.4 });
  const lockBrass = mat(0x9fb3d4, { metalness: 0.62, roughness: 0.34 });
  const haspBar = box(0.72, 0.04, 0.14, lockSteel);
  haspBar.position.set(0, -0.12, -0.12);
  const body = beveledSlab(0.38, 0.3, 0.14, 0.04, lit("#e5484d", 0.55));
  const bumper = box(0.4, 0.16, 0.14, lockDark);
  const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 14), lockBrass);
  escutcheon.rotation.x = Math.PI / 2;
  escutcheon.position.set(0, -0.02, 0.078);
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.03, 8, 24, Math.PI),
    mat(0xcfd8e3, { metalness: 0.9, roughness: 0.2 }),
  );
  shackle.position.y = 0.14;
  lock.add(haspBar, body, bumper, escutcheon, shackle);
  // Contoured biometric keypad scanner kiosk with optical dome docked beside PII Vault
  const bioPed = new THREE.Group();
  bioPed.position.set(2.44, 0.24, 0.56);
  bioPed.rotation.y = -0.35;
  const bioFoot = beveledSlab(0.32, 0.32, 0.05, 0.06, darkSteel);
  bioFoot.rotation.x = Math.PI / 2;
  bioFoot.position.y = 0.025;
  const bioStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.84, 14), steel);
  bioStem.position.y = 0.44;
  const bioHead = beveledSlab(0.36, 0.32, 0.07, 0.04, darkSteel);
  bioHead.position.set(0, 0.9, 0.04);
  bioHead.rotation.x = -0.58;
  const bioDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), lit("#e5484d", 0.78));
  bioDome.scale.set(1.2, 0.85, 0.5);
  bioDome.position.set(0, 0.92, 0.08);
  bioDome.rotation.x = -0.58;
  const bioRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 20), brassMat);
  bioRing.position.set(0, 0.92, 0.076);
  bioRing.rotation.x = -0.58;
  const bioScanBar = box(0.24, 0.012, 0.012, glow("#6AA8FF", 0.92));
  bioScanBar.position.set(0, 0.92, 0.092);
  bioScanBar.rotation.x = -0.58;
  bioPed.add(bioFoot, bioStem, bioHead, bioDome, bioRing, bioScanBar);
  vaultCluster.add(bioPed);

  // 2. Rear-Left Slotted REQ-SEC Requirement Rack (NIST + ISO badges non-overlapping)
  const reqRack = new THREE.Group();
  reqRack.userData.reqRack = true;
  reqRack.position.set(-1.28, 0, -0.58);
  for (const rx of [-1.06, 1.06]) {
    const post = box(0.08, 3.05, 0.1, steel);
    post.position.set(rx, 1.76, 0);
    const pad = box(0.2, 0.04, 0.24, darkSteel);
    pad.position.set(rx, 0.26, 0);
    reqRack.add(post, pad);
  }
  const reqBack = box(2.14, 1.66, 0.08, darkSteel);
  reqBack.position.set(0, 2.54, -0.02);
  const reqRim = box(2.18, 0.03, 0.1, glow(TINT, 0.85));
  reqRim.position.set(0, 3.38, 0);
  const reqHeader = label("REQ-SEC · NIST & ISO", 1.9, 0.16, { size: 0.6, color: GOLD, mono: true, weight: 700, align: "left" });
  reqHeader.position.set(-0.08, 3.22, 0.05);
  reqRack.add(reqBack, reqRim, reqHeader);

  const reqCards = REQUIREMENT_IDS.map((req, i) => {
    const cy = 2.94 - i * 0.34;
    const card = new THREE.Group();
    card.add(box(2.02, 0.27, 0.05, mat(0x1a2947, { roughness: 0.35 })));
    const handle = rackHandle(0.12);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-0.96, 0, 0.025);
    const id = label(req.id, 0.72, 0.14, { size: 0.62, color: GOLD, mono: true, align: "left", weight: 700 });
    id.position.set(-0.56, 0, 0.032);
    const nist = label(`NIST ${req.nist}`, 0.52, 0.13, { size: 0.5, mono: true, color: C.mist, border: "#5A76A3" });
    nist.userData.badge = "nist";
    nist.position.set(0.14, 0, 0.032);
    const iso = label(`ISO ${req.iso}`, 0.5, 0.13, { size: 0.5, mono: true, color: GOLD, border: GOLD });
    iso.userData.badge = "iso";
    iso.position.set(0.72, 0, 0.032);
    card.add(handle, id, nist, iso);
    card.position.set(0, cy, 0.05);
    reqRack.add(card);
    return card;
  });
  const rearCurveL = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.28, 1.72, -0.5), new THREE.Vector3(-1.28, 0.85, -0.22), new THREE.Vector3(-1.55, 0.3, 0.08)]);
  const rearCurveR = new THREE.CatmullRomCurve3([new THREE.Vector3(1.28, 1.72, -0.5), new THREE.Vector3(1.42, 0.85, -0.22), new THREE.Vector3(1.6, 0.3, 0.08)]);
  const vaultOrbs = [rearCurveL, rearCurveR].map((curve, idx) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glow(idx === 1 ? "#e5484d" : "#6AA8FF", 0.95));
    group.add(orb);
    return { orb, curve };
  });
  group.add(
    reqRack,
    cableBundle(rearCurveL.getPoints(12), 0.022, 0x3d5478),
    cableBundle(rearCurveR.getPoints(12), 0.022, 0x3d5478),
  );

  // 3. Rear-Right Stack Architecture Console
  const stackConsole = new THREE.Group();
  stackConsole.userData.stackConsole = true;
  stackConsole.position.set(1.28, 0, -0.58);
  for (const sx of [-1.02, 1.02]) {
    const riser = box(0.08, 2.95, 0.08, steel);
    riser.position.set(sx, 1.71, 0);
    const pad = box(0.2, 0.04, 0.24, darkSteel);
    pad.position.set(sx, 0.26, 0);
    stackConsole.add(riser, pad);
  }
  const boardBack = box(2.14, 1.24, 0.08, darkSteel);
  boardBack.position.set(0, 2.74, -0.02);
  const boardRim = box(2.18, 0.03, 0.1, glow(TINT, 0.8));
  boardRim.position.set(0, 3.37, 0);
  const stackTitle = label(T.stack.toUpperCase(), 1.9, 0.16, { size: 0.58, color: C.mist, mono: true, align: "left", weight: 700 });
  stackTitle.position.set(-0.08, 3.2, 0.05);
  stackConsole.add(boardBack, boardRim, stackTitle);

  const busMats = tones.map((tone, i) => {
    const bx = -0.68 + i * 0.68;
    const pipe = box(0.04, 0.72, 0.04, steel);
    pipe.position.set(bx, 1.82, 0);
    const traceMat = glow(tone, 0.25);
    const trace = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.7), traceMat);
    trace.position.set(bx, 1.82, 0.025);
    stackConsole.add(pipe, trace);
    return traceMat;
  });

  const lockAdd = lock;
  vaultCluster.add(lockAdd);

  // Rear perforated cabinet flanges, overhead brass gantry bridge, cooling fans & PDU LEDs on stackConsole
  const bridgeBeam = box(1.2, 0.06, 0.14, brassMat);
  bridgeBeam.position.set(-1.28, 3.41, 0);
  const bridgeCore = box(1.16, 0.024, 0.05, glow(TINT, 0.68));
  bridgeCore.position.set(-1.28, 3.38, 0.05);
  const fanHousing = box(0.38, 0.09, 0.24, darkSteel);
  fanHousing.position.set(0, 3.42, 0);
  const topFan = coolingFan(0.16, darkSteel, brassMat);
  topFan.position.set(0, 3.48, 0);
  const pduStrip = statusBar(6, 0.12, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f", "#9FB3D4", "#5fbf8f"]);
  pduStrip.position.set(0, 2.02, 0.12);
  stackConsole.add(bridgeBeam, bridgeCore, fanHousing, topFan, pduStrip);

  const copperFinMat = mat(0x5a76a3, { metalness: 0.72, roughness: 0.28 });
  const chips = STACK.map((name, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = -0.5 + col * 1.0;
    const cy = 2.86 - row * 0.42;
    const chip = new THREE.Group();
    chip.add(beveledSlab(0.92, 0.3, 0.22, 0.03, mat(0x3d5478, { roughness: 0.4, metalness: 0.32 })));
    const heatRib = box(0.94, 0.04, 0.24, brassMat);
    heatRib.position.y = 0.14;
    const copperFin = box(0.84, 0.018, 0.2, copperFinMat);
    copperFin.position.y = 0.17;
    const chipHandle = rackHandle(0.12);
    chipHandle.position.set(-0.34, 0, 0.11);
    const l = label(name, 0.74, 0.2, { size: 0.54, weight: 700, align: "right" });
    l.position.set(0.06, 0, 0.115);
    chip.add(heatRib, copperFin, chipHandle, l);
    chip.position.set(cx, cy, 0.08);
    stackConsole.add(chip);
    return chip;
  });
  stackConsole.add(
    cableBundle([new THREE.Vector3(-0.78, 2.86, 0.16), new THREE.Vector3(-0.92, 2.65, 0.24), new THREE.Vector3(-0.78, 2.44, 0.16)], 0.014, 0x5fbf8f),
    cableBundle([new THREE.Vector3(0.78, 2.86, 0.16), new THREE.Vector3(0.92, 2.65, 0.24), new THREE.Vector3(0.78, 2.44, 0.16)], 0.014, 0x6aa8ff),
  );
  for (const px of [-0.94, 0.94]) {
    const finRail = box(0.04, 1.38, 0.2, steel);
    finRail.position.set(px, 2.6, 0.04);
    stackConsole.add(finRail);
  }
  group.add(stackConsole);

  // 4. Specification & Data Retention Ledger Machine (Annex Pedestal on left wing)
  const specLedger = new THREE.Group();
  specLedger.userData.specLedger = true;
  specLedger.position.set(-3.62, 0, 0.08);
  specLedger.add(annexPedestal(1.12, 1.18, TINT));

  const ledgerCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.12, 8), darkSteel);
  ledgerCradle.position.y = 0.42;
  const ledgerBrassRim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 28), brassMat);
  ledgerBrassRim.rotation.x = Math.PI / 2;
  ledgerBrassRim.position.y = 0.49;
  const ledgerSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.08, 12), brassMat);
  ledgerSpindle.position.y = 1.08;
  const ledgerGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.18, 24, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.14, roughness: 0.28, clearcoat: 0.18, depthWrite: false }),
  );
  ledgerGlass.position.y = 1.08;
  ledgerGlass.userData.noShadowCast = true;
  specLedger.add(ledgerCradle, ledgerBrassRim, ledgerSpindle, ledgerGlass);

  for (let mi = 0; mi < 4; mi += 1) {
    const ma = (mi / 4) * Math.PI * 2 + Math.PI / 4;
    const mullion = box(0.032, 1.24, 0.032, brassMat);
    mullion.position.set(Math.cos(ma) * 0.34, 1.08, Math.sin(ma) * 0.34);
    specLedger.add(mullion);
  }
  const ledgerCanopy = beveledSlab(0.84, 0.84, 0.12, 0.08, darkSteel);
  ledgerCanopy.rotation.x = Math.PI / 2;
  ledgerCanopy.position.y = 1.76;
  const ledgerCapRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 28), brassMat);
  ledgerCapRing.rotation.x = Math.PI / 2;
  ledgerCapRing.position.y = 1.69;
  const ledgerPiston = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.18, 12), brassMat);
  ledgerPiston.position.y = 1.6;
  const verifyRingMat = glow("#5fbf8f", 0.72);
  const verifyRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 24), verifyRingMat);
  verifyRing.rotation.x = -Math.PI / 2;
  verifyRing.position.y = 0.51;
  specLedger.add(ledgerCanopy, ledgerCapRing, ledgerPiston, verifyRing);

  const ledgerRingTints = [TINT, "#93C0FF", "#9FB3D4", "#5fbf8f"] as const;
  const ledgerRings = ledgerRingTints.map((hex, ri) => {
    const rGroup = new THREE.Group();
    rGroup.position.y = 0.68 + ri * 0.24;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 24), glow(hex, 0.88));
    ring.rotation.x = Math.PI / 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), brassMat);
    node.position.x = 0.22;
    rGroup.add(ring, node);
    specLedger.add(rGroup);
    return rGroup;
  });

  const ledgerPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.72, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#93C0FF";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("SPEC LEDGER · SEALED", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("ANALYSIS.JSON OK", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  ledgerPlate.position.set(0, 0.5, 0.43);
  ledgerPlate.rotation.x = -0.26;
  specLedger.add(ledgerPlate);
  group.add(specLedger, umbilicalConduit(-3.06, -2.85, 0.08, TINT));

  const hotspots = [
    {
      object: reqRack,
      id: "s1-req-rack",
      role: "output" as const,
      icon: "spec" as const,
      markerPos: [-1.28, 3.85, -0.56] as const,
    },
    {
      object: vaultCluster,
      id: "s1-pii-vault",
      role: "output" as const,
      icon: "vault" as const,
      markerPos: [1.6, 2.28, 0.45] as const,
    },
    {
      object: stackConsole,
      id: "s1-stack-console",
      role: "output" as const,
      icon: "stack" as const,
      markerPos: [1.28, 3.85, -0.56] as const,
    },
    {
      object: specLedger,
      id: "s1-spec-ledger",
      role: "output" as const,
      icon: "spec" as const,
      markerPos: [-3.62, 2.78, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticR = createKineticAnimator(group);

  return {
    group,
    rest: 9,
    duration: 11,
    hotspots,
    markers,
    update(time) {
      kineticR(time);
      bioRing.rotation.z = time * 0.9;
      piiCore.rotation.y = time * 0.9;
      piiCore.rotation.x = Math.sin(time * 1.1) * 0.35;
      (bioDome.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.2));
      bioScanBar.position.y = 0.92 + Math.sin(time * 2.8) * 0.08;
      vaultSparks.forEach((sp) => {
        const cy = ((time * 0.48 + sp.phase) % 1 + 1) % 1;
        sp.mesh.position.y = 0.4 + cy * 0.92;
        sp.mat.opacity = 0.85 * Math.sin(cy * Math.PI);
      });
      vaultOrbs.forEach(({ orb, curve }, i) => {
        orb.position.copy(curve.getPointAt(((time * 0.38 + i * 0.5) % 1 + 1) % 1));
      });
      const t = loop(time, 11);
      reqCards.forEach((card, i) => {
        const k = ramp(t, 0.4 + i * 0.35, 1.0 + i * 0.35);
        card.visible = k > 0;
        card.scale.setScalar(Math.max(0.001, easeBack(k)));
      });

      bins.forEach(({ items }, i) => {
        items.forEach(({ item, x, y }, j) => {
          const k = ramp(t, 1.2 + i * 0.75 + j * 0.3, 2.0 + i * 0.75 + j * 0.3);
          item.visible = k > 0;
          item.position.set(x, lerp(3.4, y, bounce(k)), 0.32);
          item.rotation.z = (1 - k) * 0.45;
        });
      });

      const shut = easeInOut(ramp(t, 4.1, 4.85));
      leftLeafPivot.rotation.z = lerp(1.05, 0, shut);
      rightLeafPivot.rotation.z = lerp(-1.05, 0, shut);
      dampers.forEach((dp) => {
        dp.mesh.rotation.z = -dp.sign * lerp(0.28, 0.1, shut);
      });

      const lockIn = ramp(t, 4.65, 5.2);
      vaultHandwheel.rotation.z = -lockIn * Math.PI * 1.5;
      lockBolts.forEach((lb) => {
        lb.mesh.position.x = lb.baseX + lb.sign * lockIn * 0.14;
      });
      laserGridMats.forEach((m, li) => {
        m.opacity = lockIn * (0.38 + 0.32 * (0.5 + 0.5 * Math.sin(time * 5.2 + li)));
      });
      fade(lock, lockIn);
      shackle.position.y = lerp(0.28, 0.13, easeBack(ramp(t, 4.95, 5.5)));

      const busOn = ramp(t, 5.5, 6.1);
      busMats.forEach((m, i) => {
        m.opacity = 0.2 + 0.7 * busOn * (0.75 + 0.25 * Math.sin(time * 4 + i));
      });

      chips.forEach((chip, i) => {
        const k = ramp(t, 5.8 + i * 0.28, 6.45 + i * 0.28);
        chip.visible = k > 0;
        chip.position.z = lerp(0.45, 0.05, easeBack(k));
      });
      ledgerRings.forEach((rg, ri) => {
        rg.rotation.y = time * (ri % 2 === 0 ? 1.1 : -1.1) + ri * 0.8;
      });
      const stampBeat = 0.5 + 0.5 * Math.sin(time * 2.6);
      ledgerPiston.position.y = lerp(1.62, 1.5, stampBeat);
      verifyRing.scale.setScalar(0.85 + stampBeat * 0.42);
      verifyRingMat.opacity = 0.82 * (1 - stampBeat * 0.65);
    },
  };
};
