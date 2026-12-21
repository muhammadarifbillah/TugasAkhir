import * as THREE from "three";
import { CODE_FILES, SAMPLE_PROJECT, SCORE_AFTER } from "../facts";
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
  vaultWheel,
} from "./kit";

const TINT = TEMPER[2];
const TOKEN = { k: 0x3b285c, p: 0x1a2947, s: 0x1a2947, f: 0x3d5478, c: 0x1a2947 } as const;

const LINES: [number, [keyof typeof TOKEN, number][], string?][] = [
  [0, [["k", 6], ["p", 6], ["k", 4], ["s", 12]], 'import { hash } from "argon2";'],
  [0, [["k", 6], ["p", 10], ["k", 4], ["s", 18]], 'import { db } from "@/lib/prisma";'],
  [0, []],
  [0, [["k", 21], ["f", 4], ["p", 15]], "export async function POST(req: Request) {"],
  [2, [["p", 27], ["k", 5], ["p", 11]], "const { email, pass } = await req.json();"],
  [2, [["c", 32]], "// PW.5.1 parameterised lookup"],
  [2, [["p", 12], ["k", 5], ["p", 20]], "const user = await db.user.findFirst({"],
  [4, [["p", 17]], "where: { email },"],
  [2, [["p", 3]], "});"],
  [2, [["c", 28]], "// argon2id + HttpOnly session"],
  [2, [["k", 3], ["p", 44]], "if (!user || !(await verify(user.hash, pass)))"],
  [4, [["k", 6], ["p", 34]], "return Response.json({ ok: false }, { status: 401 });"],
  [0, [["p", 1]], "}"],
];

/** Stage 03 Left (Action): Secure Code Editor Workstation + Live Container Sandbox Preview Monitor. */
export const pengembanganLeft: BuildExhibit = (_T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, _T.actionTag, TINT));

  const guideBoard = displayBoard(0.96, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.05}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("EDITOR & SANDBOX", w * 0.08, h * 0.105, w * 0.84);
    [
      ["1. Frontend", "UI sesuai desain"],
      ["2. Scaffold", "run.json & CI"],
      ["3. Auth & Hash", "argon2id + HttpOnly"],
      ["4. Sandbox", "uji live endpoint"],
    ].forEach(([k, v], i) => {
      const y = h * (0.28 + i * 0.145);
      ctx.fillStyle = "#1A2947";
      ctx.font = `700 ${h * 0.044}px ${MONO}`;
      ctx.fillText(k, w * 0.08, y);
      ctx.fillStyle = "rgba(26,41,71,0.58)";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(v, w * 0.08, y + h * 0.05, w * 0.84);
    });
  });
  guideBoard.position.set(4.88, 0, 0.25);
  guideBoard.rotation.y = -0.22;
  group.add(guideBoard);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const ceramic = mat(0xe2dcd0, { roughness: 0.62, metalness: 0.06 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Grounded Studio Engineering Desk + Sculpted Lamp + Glass Liquid-Cooled Tower
  const studioDesk = new THREE.Group();
  studioDesk.position.set(0.16, 0.24, 0.04);
  const deskTop = beveledSlab(5.06, 1.3, 0.048, 0.08, darkSteel);
  deskTop.rotation.x = Math.PI / 2;
  deskTop.position.y = 0.62;
  const deskMat = beveledSlab(1.86, 0.54, 0.012, 0.04, ceramic);
  deskMat.rotation.x = Math.PI / 2;
  deskMat.position.set(-0.62, 0.648, 0.3);
  const deskBrassEdge = box(5.06, 0.022, 0.032, brassMat);
  deskBrassEdge.position.set(0, 0.62, 0.65);
  const kb = keyboardDeck(1.22, 0.34, TINT);
  kb.position.set(-0.98, 0.666, 0.3);
  const mouseBody = beveledSlab(0.075, 0.125, 0.036, 0.03, steel);
  mouseBody.rotation.x = Math.PI / 2;
  mouseBody.position.set(-0.14, 0.668, 0.3);
  const macroPad = statusBar(5, 0.065, [TINT, "#5fbf8f", "#93C0FF", "#9FB3D4", "#5fbf8f"]);
  macroPad.position.set(0.18, 0.664, 0.38);
  macroPad.rotation.x = -0.35;
  const buildDial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.04, 18), brassMat);
  buildDial.position.set(0.24, 0.664, 0.26);
  // Coiled hardware security key (YubiKey) docked cleanly beside keyboard
  const yubiDock = box(0.08, 0.025, 0.08, brassMat);
  yubiDock.position.set(0.04, 0.66, 0.24);
  const yubiBody = box(0.045, 0.095, 0.022, darkSteel);
  yubiBody.position.set(0.04, 0.72, 0.24);
  const yubiRing = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 6, 14), glow("#5fbf8f", 0.95));
  yubiRing.userData.statusLed = 0;
  yubiRing.position.set(0.04, 0.735, 0.254);
  studioDesk.add(yubiDock, yubiBody, yubiRing);

  // Articulated swing-arm architect task lamp arcing high over left workstation edge (clear of code monitor)
  const lampPost = box(0.045, 2.38, 0.045, steel);
  lampPost.position.set(-2.38, 1.82, -0.36);
  const lampNeck = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-2.38, 3.0, -0.36), new THREE.Vector3(-2.22, 3.28, -0.18), new THREE.Vector3(-1.98, 3.16, 0.02)]), 16, 0.022, 8),
    brassMat,
  );
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.15, 16), darkSteel);
  lampShade.position.set(-1.96, 3.12, 0.02);
  lampShade.rotation.z = -0.25;
  const lampBulb = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), glow("#F4F7FC", 0.72));
  lampBulb.rotation.x = Math.PI / 2;
  lampBulb.rotation.y = 0.25;
  lampBulb.position.set(-1.94, 3.04, 0.02);
  const deskLampCone = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.85, 18, 1, true), glow("#F4F7FC", 0.07));
  deskLampCone.position.set(-1.82, 2.15, 0.02);
  deskLampCone.rotation.z = 0.14;

  // Liquid-Cooled Glass Compute Workstation Tower under desk with twin cooling fans + copper loop
  const towerCase = new THREE.Group();
  towerCase.position.set(1.62, 0.3, 0.02);
  towerCase.add(beveledSlab(0.44, 0.56, 0.74, 0.04, darkSteel));
  const gpuBar = box(0.04, 0.05, 0.44, glow("#5fbf8f", 0.9));
  gpuBar.position.set(0.18, 0.04, 0);
  const copperMat = mat(0xd8a66c, { metalness: 0.7, roughness: 0.28 });
  const coolingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.18, -0.12, 0.18),
    new THREE.Vector3(0.23, 0.1, 0),
    new THREE.Vector3(0.18, 0.16, -0.18),
  ]);
  const coolingLoop = new THREE.Mesh(
    new THREE.TubeGeometry(coolingCurve, 16, 0.016, 8),
    copperMat,
  );
  const coolOrbs = [0, 1].map(() => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), glow("#6AA8FF", 0.96));
    towerCase.add(orb);
    return orb;
  });
  const towerFan1 = coolingFan(0.11, darkSteel, brassMat);
  towerFan1.rotation.x = Math.PI / 2;
  towerFan1.position.set(0, 0.08, 0.375);
  const towerFan2 = coolingFan(0.11, darkSteel, brassMat);
  towerFan2.rotation.x = Math.PI / 2;
  towerFan2.position.set(0, -0.14, 0.375);
  for (let fi = 0; fi < 5; fi += 1) {
    const fin = box(0.32, 0.025, 0.06, brassMat);
    fin.position.set(0, 0.295, -0.22 + fi * 0.11);
    towerCase.add(fin);
  }
  const deskUnderglow = box(4.65, 0.016, 0.028, glow("#93C0FF", 0.52));
  deskUnderglow.position.set(0, 0.59, 0.62);
  studioDesk.add(deskUnderglow);
  towerCase.add(gpuBar, coolingLoop, towerFan1, towerFan2);

  studioDesk.add(deskTop, deskMat, deskBrassEdge, kb, mouseBody, macroPad, buildDial, lampPost, lampNeck, lampShade, lampBulb, deskLampCone, towerCase);
  for (const lx of [-2.22, 2.22]) {
    const leg = box(0.08, 0.6, 0.82, steel);
    leg.position.set(lx, 0.3, 0);
    const pad = box(0.16, 0.03, 0.94, darkSteel);
    pad.position.set(lx, 0.015, 0);
    studioDesk.add(leg, pad);
  }
  const termClampArm = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-2.1, 0.88, 0), new THREE.Vector3(-2.32, 1.24, 0.08), new THREE.Vector3(-2.36, 1.54, 0.12)]), 16, 0.026, 8),
    steel,
  );
  group.add(
    studioDesk,
    termClampArm,
    cableBundle([new THREE.Vector3(-0.74, 1.0, -0.18), new THREE.Vector3(0.42, 0.64, -0.06), new THREE.Vector3(1.48, 0.94, 0.2)], 0.022, 0x3d5478),
    cableBundle([new THREE.Vector3(1.78, 0.78, 0.06), new THREE.Vector3(1.78, 0.92, -0.08), new THREE.Vector3(1.48, 1.0, 0.14)], 0.02, 0x5fbf8f),
  );

  // Secondary vertical Git / Docker Terminal monitor mounted left of editor
  const devTerm = new THREE.Group();
  devTerm.position.set(-2.36, 1.66, 0.16);
  devTerm.rotation.y = 0.28;
  devTerm.add(monitorHousing(0.74, 1.08, 0.055, "#5fbf8f"));
  const devTermFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 1.06),
    new THREE.MeshBasicMaterial({
      map: face(0.72, 1.06, (ctx, cw, ch) => {
        ctx.fillStyle = "#111C33";
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${ch * 0.065}px ${MONO}`;
        ctx.fillText("DEVSECOPS LOG", cw * 0.08, ch * 0.12);
        [
          "✓ docker up :3000",
          "✓ prisma migrate ok",
          "✓ argon2id session",
          "✓ vitest 101 pass",
          "✓ run.json signed",
        ].forEach((ln, idx) => {
          ctx.fillStyle = idx === 4 ? "#6AA8FF" : PRINT_INK;
          ctx.font = `600 ${ch * 0.058}px ${MONO}`;
          ctx.fillText(ln, cw * 0.08, ch * (0.26 + idx * 0.14), cw * 0.84);
        });
      }),
      toneMapped: false,
    }),
  );
  devTermFace.position.z = 0.032;
  const termScan = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.075), glow("#5fbf8f", 0.24));
  termScan.position.set(0, 0.24, 0.038);
  devTerm.add(devTermFace, termScan);
  group.add(devTerm);

  // 1. Secure Code Workstation Editor on left half of plinth
  const editorUnit = new THREE.Group();
  editorUnit.position.set(-0.74, 0, -0.18);
  group.add(editorUnit);

  const editorStand = new THREE.Group();
  editorStand.position.set(0, 0.24, 0);
  const foot = box(1.28, 0.045, 0.56, darkSteel);
  foot.position.y = 0.022;
  for (const sx of [-0.36, 0.36]) {
    const leg = box(0.12, 0.64, 0.1, steel);
    leg.position.set(sx, 0.34, -0.06);
    editorStand.add(leg);
  }
  editorUnit.add(editorStand);

  const editor = new THREE.Group();
  editor.position.set(0, 2.02, 0);
  editor.rotation.y = 0.12;
  const EW = 2.86;
  const EH = 2.34;
  editor.add(monitorHousing(EW, EH, 0.08, TINT));
  const biasGlow = new THREE.Mesh(new THREE.PlaneGeometry(EW + 0.45, EH + 0.35), glow(TINT, 0.09));
  biasGlow.position.z = -0.11;
  const soundBar = beveledSlab(EW * 0.76, 0.075, 0.09, 0.03, darkSteel);
  soundBar.position.set(0, -EH / 2 - 0.14, 0.04);
  editor.add(biasGlow, soundBar);
  const editorBg = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), mat(0x111c33, { roughness: 0.5 }));
  editorBg.position.z = 0.042;
  editor.add(editorBg);
  const tab = label("src/app/api/login/route.ts", 1.95, 0.16, { size: 0.65, mono: true, color: C.mist, align: "left" });
  tab.position.set(-0.38, EH / 2 - 0.14, 0.052);
  editor.add(tab);
  editorUnit.add(editor);

  const code = new THREE.Group();
  code.userData.codeSurface = true;
  editor.add(code);

  const CH = 0.046;
  const runs: { mesh: THREE.Mesh; at: number }[] = [];
  const lineTexts: { mesh: THREE.Mesh; startAt: number; endAt: number }[] = [];
  let chars = 0;
  LINES.forEach(([indent, tokens, snippet], line) => {
    const startAt = chars;
    const xStart = -EW / 2 + 0.28 + indent * CH;
    let x = xStart;
    const y = EH / 2 - 0.4 - line * 0.146;
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.042), new THREE.MeshBasicMaterial({ color: 0x3d5478 }));
    num.position.set(-EW / 2 + 0.13, y, 0.048);
    code.add(num);
    for (const [kind, len] of tokens) {
      const w = len * CH;
      const geometry = new THREE.BoxGeometry(w, 0.06, 0.036);
      geometry.translate(w / 2, 0, 0.018);
      const mesh = new THREE.Mesh(geometry, lit(TOKEN[kind], kind === "c" ? 0.12 : 0.26));
      mesh.position.set(x, y, 0.046);
      code.add(mesh);
      runs.push({ mesh, at: chars });
      chars += len;
      x += w + CH;
    }
    if (snippet) {
      const lw = EW / 2 - 0.1 - xStart;
      const lineLabel = label(snippet, lw, 0.112, {
        size: 0.64,
        mono: true,
        align: "left",
        pad: 0.01,
        color: snippet.startsWith("//") ? "#9FB3D4" : PRINT_INK,
      });
      lineLabel.position.set(xStart + lw / 2 - lw * 0.01, y, 0.088);
      code.add(lineLabel);
      lineTexts.push({ mesh: lineLabel, startAt, endAt: Math.max(startAt + 4, chars) });
    }
    chars += 4;
  });
  const caret = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.05), lit(TINT, 2));
  code.add(caret);

  // 2. Live Container Sandbox Preview Monitor articulated beside the editor
  const AW = 1.72;
  const AH = 1.36;
  const appStand = new THREE.Group();
  appStand.position.set(1.48, 0.24, 0.2);
  const aFoot = box(0.78, 0.04, 0.42, darkSteel);
  aFoot.position.y = 0.02;
  const aPost = box(0.1, 0.82, 0.08, steel);
  aPost.position.y = 0.44;
  appStand.add(aFoot, aPost);

  // 3-Cube Docker Container Pod Dock seated atop base beside the preview monitor
  const podRack = box(0.76, 0.04, 0.28, darkSteel);
  podRack.position.set(0, 0.06, 0.28);
  appStand.add(podRack);
  const podLedMats: THREE.MeshBasicMaterial[] = [];
  const podHalos: THREE.Mesh[] = [];
  const podCores: THREE.Mesh[] = [];
  const podGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.2, roughness: 0.32, clearcoat: 0.16, depthWrite: false });
  for (let pi = 0; pi < 3; pi += 1) {
    const px = -0.24 + pi * 0.24;
    const podCube = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), podGlassMat);
    podCube.position.set(px, 0.16, 0.28);
    const podCapT = box(0.19, 0.02, 0.19, brassMat);
    podCapT.position.set(px, 0.245, 0.28);
    const podCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glow("#5fbf8f", 0.92));
    podCore.position.set(px, 0.16, 0.28);
    podCores.push(podCore);
    const podLedMat = glow("#5fbf8f", 0.92);
    podLedMats.push(podLedMat);
    const podLed = box(0.12, 0.018, 0.02, podLedMat);
    podLed.position.set(px, 0.16, 0.375);
    const podHalo = new THREE.Mesh(new THREE.RingGeometry(0.068, 0.088, 16), glow("#5fbf8f", 0.72));
    podHalo.rotation.x = -Math.PI / 2;
    podHalo.position.set(px, 0.28, 0.28);
    podHalos.push(podHalo);
    appStand.add(podCube, podCapT, podCore, podLed, podHalo);
  }

  const app = new THREE.Group();
  app.position.set(0, 1.32, 0.02);
  app.rotation.y = -0.18;
  const appSteel = mat(0x5a76a3, { metalness: 0.52, roughness: 0.32 });
  const appBracket = new THREE.Group();
  appBracket.userData.appBracket = true;
  const armDepth = box(0.06, 0.06, 0.26, appSteel);
  armDepth.position.set(-0.62, 0, -0.14);
  const armBar = box(0.68, 0.06, 0.04, appSteel);
  armBar.position.set(-0.56, 0, -0.04);
  appBracket.add(armDepth, armBar);
  const appFrame = monitorHousing(AW, AH, 0.055, "#5fbf8f");
  const appPage = new THREE.Mesh(
    new THREE.PlaneGeometry(AW, AH),
    new THREE.MeshBasicMaterial({
      map: face(AW, AH, (ctx, w, h) => {
        ctx.fillStyle = "#f4efe4";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#111C33";
        ctx.fillRect(0, 0, w, h * 0.12);
        ctx.fillStyle = "#9aa9b8";
        ctx.font = `600 ${h * 0.048}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("/login · sandbox", w * 0.04, h * 0.08);
        ctx.fillStyle = "#111C33";
        ctx.fillRect(0, h * 0.12, w * 0.36, h * 0.88);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `800 ${h * 0.062}px ${SANS}`;
        ctx.fillText(SAMPLE_PROJECT.name, w * 0.04, h * 0.3, w * 0.28);
        ctx.fillStyle = "rgba(243,245,248,0.55)";
        ctx.font = `500 ${h * 0.04}px ${SANS}`;
        ctx.fillText("admin · login", w * 0.04, h * 0.38);
        const fx = w * 0.42;
        ["email", "password"].forEach((field, i) => {
          const y = h * (0.26 + i * 0.2);
          ctx.fillStyle = "rgba(17,28,51,0.08)";
          ctx.fillRect(fx, y, w * 0.5, h * 0.12);
          ctx.fillStyle = "rgba(17,28,51,0.5)";
          ctx.font = `600 ${h * 0.038}px ${MONO}`;
          ctx.fillText(field, fx + w * 0.02, y - h * 0.022);
          ctx.fillStyle = "#1A2947";
          ctx.font = `600 ${h * 0.045}px ${MONO}`;
          ctx.fillText(i === 0 ? "admin@project.local" : "••••••••", fx + w * 0.02, y + h * 0.078, w * 0.46);
        });
        fillRR(ctx, fx, h * 0.68, w * 0.5, h * 0.12, 8, "#284A85");
        ctx.fillStyle = PRINT_INK;
        ctx.textAlign = "center";
        ctx.font = `700 ${h * 0.048}px ${SANS}`;
        ctx.fillText("POST /api/login → 200", fx + w * 0.25, h * 0.76, w * 0.46);
        ctx.fillStyle = "#1D4ED8";
        ctx.textAlign = "left";
        ctx.font = `700 ${h * 0.048}px ${MONO}`;
        ctx.fillText("✓ signed in", fx, h * 0.91);
      }),
      toneMapped: false,
    }),
  );
  appPage.position.z = 0.028;
  app.add(appBracket, appFrame, appPage);
  appStand.add(app);
  group.add(appStand);

  // 3. Env Secrets & CSRF Guard Vault (Annex Pedestal on left wing)
  const secretsVault = new THREE.Group();
  secretsVault.userData.secretsVault = true;
  secretsVault.position.set(-3.55, 0, 0.08);
  secretsVault.add(annexPedestal(1.18, 1.22, TINT));

  const vaultHull = beveledSlab(0.92, 1.28, 0.72, 0.06, darkSteel);
  vaultHull.position.y = 1.02;
  const vaultBezel = box(0.96, 1.32, 0.06, brassMat);
  vaultBezel.position.set(0, 1.02, 0.35);
  const vaultDoor = box(0.76, 1.08, 0.06, steel);
  vaultDoor.position.set(0, 1.02, 0.38);
  const envWheel = vaultWheel(0.22, brassMat);
  envWheel.position.set(-0.08, 0.94, 0.44);
  const envGauge = pressureGauge(0.11, TINT);
  envGauge.position.set(0.26, 1.32, 0.43);
  const envWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.24),
    new THREE.MeshPhysicalMaterial({ color: 0x5fbf8f, transparent: true, opacity: 0.18, roughness: 0.25, depthWrite: false }),
  );
  envWindow.position.set(0, 1.42, 0.415);
  secretsVault.add(vaultHull, vaultBezel, vaultDoor, envWheel, envGauge, envWindow);

  const keyBlades = [0, 1, 2].map((ki) => {
    const matGlow = glow(ki === 1 ? "#93C0FF" : "#5fbf8f", 0.85);
    const blade = box(0.1, 0.16, 0.04, matGlow);
    blade.position.set(-0.14 + ki * 0.14, 1.42, 0.39);
    secretsVault.add(blade);
    return matGlow;
  });

  const csrfCrown = box(0.84, 0.2, 0.22, darkSteel);
  csrfCrown.position.set(0, 1.78, 0.08);
  const csrfScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.16),
    new THREE.MeshBasicMaterial({
      map: face(0.76, 0.16, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `800 ${h * 0.36}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("ENV · CSRF GUARD · SEALED", w * 0.5, h * 0.66, w * 0.88);
      }),
      toneMapped: false,
    }),
  );
  csrfScreen.position.set(0, 1.78, 0.2);
  secretsVault.add(csrfCrown, csrfScreen);
  group.add(secretsVault, umbilicalConduit(-2.96, -2.85, 0.08, TINT));

  // 4. Argon2id Cryptographic Hashing & HttpOnly Session Forge (Symmetric right wing annex)
  const authForge = new THREE.Group();
  authForge.userData.authForge = true;
  authForge.position.set(3.58, 0, 0.08);
  authForge.add(annexPedestal(1.02, 1.1, TINT));

  const authManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 12), darkSteel);
  authManifold.position.y = 0.44;
  const authCondenser = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.12, 12), brassMat);
  authCondenser.position.y = 1.88;
  const authFan = coolingFan(0.12, darkSteel, brassMat);
  authFan.position.y = 1.98;
  authForge.add(authManifold, authCondenser, authFan);

  for (const sx of [-0.34, 0.34]) {
    for (const sz of [-0.26, 0.26]) {
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.36, 8), brassMat);
      tie.position.set(sx, 1.16, sz);
      authForge.add(tie);
    }
  }
  const authGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 1.24, 24, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: 0xc9dcf8,
      transparent: true,
      opacity: 0.14,
      roughness: 0.24,
      clearcoat: 0.26,
      depthWrite: false,
    }),
  );
  authGlass.position.y = 1.16;
  authGlass.userData.noShadowCast = true;
  const authCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glow("#5fbf8f", 0.94));
  authCore.position.y = 1.16;
  const authRings = [0.92, 1.16, 1.4].map((ry) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 28), brassMat);
    ring.position.y = ry;
    authForge.add(ring);
    return ring;
  });
  const authSealMats = [-0.24, 0.24].map((cx) => {
    const mod = box(0.18, 0.16, 0.12, darkSteel);
    mod.position.set(cx, 0.62, 0.32);
    const ledMat = glow("#5fbf8f", 0.9);
    const strip = box(0.14, 0.036, 0.02, ledMat);
    strip.position.set(cx, 0.65, 0.385);
    authForge.add(mod, strip);
    return ledMat;
  });
  const authPlate = new THREE.Mesh(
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
        ctx.fillText("ARGON2ID · HTTPONLY", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("PS.1.1 · A.8.28 SEALED", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  authPlate.position.set(0, 0.48, 0.42);
  authPlate.rotation.x = -0.26;
  authForge.add(authGlass, authCore, authPlate);
  group.add(authForge, umbilicalConduit(2.85, 3.06, 0.08, TINT));

  const hotspots = [
    {
      object: editorUnit,
      id: "s3-code-editor",
      role: "action" as const,
      icon: "code" as const,
      markerPos: [-0.74, 3.68, -0.18] as const,
    },
    {
      object: appStand,
      id: "s3-sandbox-preview",
      role: "action" as const,
      icon: "preview" as const,
      markerPos: [1.48, 2.74, 0.22] as const,
    },
    {
      object: secretsVault,
      id: "s3-secrets-csrf",
      role: "action" as const,
      icon: "vault" as const,
      markerPos: [-3.55, 2.66, 0.08] as const,
    },
    {
      object: authForge,
      id: "s3-auth-forge",
      role: "action" as const,
      icon: "shield" as const,
      markerPos: [3.58, 2.86, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticL = createKineticAnimator(group);

  return {
    group,
    rest: 12,
    duration: 14,
    hotspots,
    markers,
    update(time) {
      kineticL(time);
      coolOrbs.forEach((orb, i) => {
        orb.position.copy(coolingCurve.getPointAt(((time * 0.55 + i * 0.5) % 1 + 1) % 1));
      });
      (gpuBar.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 3.4));
      termScan.position.y = lerp(0.24, -0.34, ((time * 0.45) % 1 + 1) % 1);
      podLedMats.forEach((m, i) => {
        m.opacity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 4.5 - i * 1.1));
      });
      podHalos.forEach((halo, hi) => {
        halo.position.y = 0.29 + Math.sin(time * 2.6 + hi * 1.2) * 0.025;
        halo.rotation.z = time * 1.6 + hi;
        podCores[hi].rotation.y = time * 1.8 + hi;
        podCores[hi].rotation.x = time * 0.9;
      });
      const t = loop(time, 14);
      const typed = ramp(t, 0.8, 9) * chars;
      let caretRun = runs[0];
      runs.forEach((run) => {
        const geometry = run.mesh.geometry as THREE.BoxGeometry;
        const len = geometry.parameters.width / CH;
        const k = Math.min(1, Math.max(0, (typed - run.at) / len));
        run.mesh.visible = k > 0;
        run.mesh.scale.set(Math.max(0.001, k), 1, 0.3 + 0.7 * easeBack(Math.min(1, k * 1.5)));
        if (k > 0) caretRun = run;
      });
      lineTexts.forEach(({ mesh, startAt, endAt }) => {
        fade(mesh, clamp01((typed - startAt) / Math.max(1, endAt - startAt)));
      });
      const g = caretRun.mesh.geometry as THREE.BoxGeometry;
      caret.position.set(caretRun.mesh.position.x + g.parameters.width * caretRun.mesh.scale.x + 0.04, caretRun.mesh.position.y, 0.06);
      caret.visible = t < 9.2 && Math.sin(time * 10) > -0.3;

      code.visible = true;
      const previewIn = easeOutSlide(ramp(t, 9.2, 10.2));
      fade(app, 0.25 + 0.75 * previewIn);
      app.position.x = lerp(-0.28, 0, previewIn);
      app.scale.setScalar(Math.max(0.001, lerp(0.86, 1, previewIn)));
      envWheel.rotation.z = Math.sin(time * 0.85) * 0.45 + time * 0.25;
      keyBlades.forEach((kbMat, ki) => {
        kbMat.opacity = 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(time * 3.8 - ki * 1.1));
      });
      authCore.rotation.y = time * 1.3;
      authCore.rotation.x = time * 0.7;
      authRings.forEach((rg, ri) => {
        rg.rotation.z = time * (ri % 2 === 0 ? 1.1 : -1.1) + ri;
        rg.rotation.x = Math.PI / 2 + Math.sin(time * 1.6 + ri * 1.1) * 0.45;
      });
      authSealMats.forEach((sm, si) => {
        sm.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.6 - si * 1.3));
      });
    },
  };
};

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
function easeOutSlide(t: number) {
  return 1 - (1 - t) ** 3;
}

/** Stage 03 Right (Output): Sealed run.json Cassette + Parameterisation Filter Gate + Protected PostgreSQL Storage. */
export const pengembanganRight: BuildExhibit = (T, title, options) => {
  const group = new THREE.Group();
  group.add(plinth(5.8, 2.45, TINT));
  group.add(plaque(title, T.outputTag, TINT));

  const pwBoard = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#111C33";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.05}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("NIST PW.5.1 · RUN.JSON", w * 0.07, h * 0.105, w * 0.86);
    fillRR(ctx, w * 0.08, h * 0.22, w * 0.84, h * 0.28, 8, "rgba(229,72,77,0.12)");
    ctx.fillStyle = "#b4232a";
    ctx.font = `700 ${h * 0.045}px ${MONO}`;
    ctx.fillText("✕ RAW CONCAT", w * 0.12, h * 0.31);
    ctx.fillStyle = "#1A2947";
    ctx.font = `600 ${h * 0.04}px ${MONO}`;
    ctx.fillText(`"email='" + input`, w * 0.12, h * 0.42, w * 0.76);

    fillRR(ctx, w * 0.08, h * 0.56, w * 0.84, h * 0.32, 8, "rgba(95,191,143,0.16)");
    ctx.fillStyle = "#163A82";
    ctx.font = `700 ${h * 0.045}px ${MONO}`;
    ctx.fillText(`✓ ${CODE_FILES[5]} · ${SCORE_AFTER}`, w * 0.12, h * 0.66);
    ctx.fillStyle = "#1A2947";
    ctx.font = `600 ${h * 0.04}px ${MONO}`;
    ctx.fillText("where email = $1", w * 0.12, h * 0.77, w * 0.76);
    ctx.fillText("values: [email]", w * 0.12, h * 0.84, w * 0.76);
  });
  group.add(pwBoard);

  const steel = mat(0x36383b, { metalness: 0.52, roughness: 0.32 });
  const darkSteel = mat(0x1a2947, { metalness: 0.44, roughness: 0.4 });
  const brassMat = mat(0xd8a66c, { metalness: 0.62, roughness: 0.34 });

  // 1. Slotted Steel Artifact Cassette (.securesdlc/run.json + required files) on Left
  const cassetteGroup = new THREE.Group();
  cassetteGroup.userData.runCassette = true;
  cassetteGroup.position.set(-1.76, 0, -0.04);
  const cTray = box(1.24, 0.06, 0.82, darkSteel);
  cTray.position.y = 0.27;
  cassetteGroup.add(cTray);
  for (const sx of [-0.58, 0.58]) {
    const rail = box(0.06, 2.34, 0.14, steel);
    rail.position.set(sx, 1.44, 0);
    const gusset = box(0.14, 0.42, 0.38, darkSteel);
    gusset.position.set(sx, 0.5, -0.06);
    cassetteGroup.add(rail, gusset);
  }
  const cBack = box(1.12, 2.2, 0.04, darkSteel);
  cBack.position.set(0, 1.4, -0.36);
  cassetteGroup.add(cBack);

  const tower = CODE_FILES.map((file, i) => {
    const block = new THREE.Group();
    block.add(box(1.02, 0.26, 0.64, mat(i === CODE_FILES.length - 1 ? 0x4b3878 : 0x3d5478, { roughness: 0.4 })));
    const handle = rackHandle(0.16);
    handle.position.set(0.36, 0, 0.32);
    const l = label(file, 0.82, 0.2, { size: 0.56, mono: true, align: "left" });
    l.position.set(-0.08, 0, 0.33);
    block.add(handle, l);
    cassetteGroup.add(block);
    return block;
  });

  const hydraulicMat = mat(0xcfd8e3, { metalness: 0.78, roughness: 0.22 });
  for (const hx of [-0.58, 0.58]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), hydraulicMat);
    piston.position.set(hx, 2.52, 0);
    const pCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.06, 12), brassMat);
    pCollar.position.set(hx, 2.38, 0);
    cassetteGroup.add(piston, pCollar);
  }
  // Overhead hydraulic press bridge + detailed analog 3D pressure dial + seal status bar
  const pressBridge = beveledSlab(1.4, 0.14, 0.3, 0.04, darkSteel);
  pressBridge.position.set(0, 2.74, 0);
  const pressGauge = pressureGauge(0.18, "#5fbf8f");
  pressGauge.position.set(0, 2.74, 0.165);
  const sealStatus = statusBar(4, 0.075, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f"]);
  sealStatus.position.set(-0.42, 2.74, 0.165);
  const copperPipe = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.42, 2.74, 0.08), new THREE.Vector3(0.32, 2.88, 0.12), new THREE.Vector3(0.14, 2.74, 0.16)]), 16, 0.014, 8),
    mat(0xd8a66c, { metalness: 0.72, roughness: 0.28 }),
  );
  const crossHairX = box(0.95, 0.012, 0.012, glow("#5fbf8f", 0.82));
  crossHairX.position.set(0, 2.04, 0.34);
  const crossHairZ = box(0.012, 0.012, 0.56, glow("#5fbf8f", 0.82));
  crossHairZ.position.set(0, 2.04, 0.06);
  const pistons = [-0.42, 0.42].map((px) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 10), mat(0xcfd8e3, { metalness: 0.85, roughness: 0.2 }));
    rod.position.set(px, 2.5, 0);
    cassetteGroup.add(rod);
    return rod;
  });
  const stampRingMat = glow("#6AA8FF", 0);
  const stampRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 24), stampRingMat);
  stampRing.rotation.x = -Math.PI / 2;
  stampRing.position.set(0, 2.08, 0);
  cassetteGroup.add(pressBridge, pressGauge, sealStatus, copperPipe, crossHairX, crossHairZ, stampRing);
  const clampSteel = mat(0x5a76a3, { metalness: 0.52, roughness: 0.32 });
  const clampDark = mat(0x3d5478, { metalness: 0.44, roughness: 0.4 });
  const clampBrass = mat(0x9fb3d4, { metalness: 0.62, roughness: 0.34 });
  const sealClamp = new THREE.Group();
  sealClamp.userData.sealClamp = true;
  const clampBeam = box(1.26, 0.14, 0.78, clampSteel);
  const clampLip = box(1.28, 0.03, 0.8, glow(TINT, 0.95));
  clampLip.position.y = -0.075;
  const sealStamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 16), clampBrass);
  sealStamp.position.set(0, -0.09, 0.05);
  const sealedPlate = box(1.24, 0.2, 0.06, clampDark);
  sealedPlate.position.set(0, 0.18, 0.36);
  const sealed = label("✓ .securesdlc/run.json", 1.18, 0.16, { size: 0.56, mono: true, color: "#5fbf8f", weight: 700 });
  sealed.position.set(0, 0.18, 0.395);
  sealClamp.add(clampBeam, clampLip, sealStamp, sealedPlate, sealed);
  cassetteGroup.add(sealClamp);
  group.add(cassetteGroup);

  // 2. Center Parameterisation Filter Gate + Shard Quarantine Tray
  const paramGate = new THREE.Group();
  paramGate.userData.paramGate = true;
  paramGate.position.set(0.06, 0, 0.04);

  for (const gz of [-0.66, 0.66]) {
    const stanchion = box(0.09, 1.96, 0.09, steel);
    stanchion.position.set(0, 1.22, gz);
    const pad = beveledSlab(0.24, 0.24, 0.045, 0.04, darkSteel);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(0, 0.26, gz);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 18), brassMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0, 1.35, gz);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), lit(TINT, 1.05));
    beacon.position.set(0, 2.48, gz);
    paramGate.add(stanchion, pad, coil, beacon);
  }
  const topHousing = beveledSlab(0.3, 0.38, 1.48, 0.05, darkSteel);
  topHousing.position.set(0, 2.24, 0);
  const statusPlate = box(1.66, 0.42, 0.06, darkSteel);
  statusPlate.position.set(0, 2.28, 0.74);
  const gateName = label("prisma · $1", 1.5, 0.16, { size: 0.62, mono: true, color: C.mist, weight: 700 });
  gateName.position.set(0, 2.38, 0.78);
  const rejected = label(T.rejected, 1.46, 0.17, { size: 0.64, mono: true, weight: 700, color: "#e5484d" });
  rejected.position.set(0, 2.18, 0.78);
  const used = label(T.used, 1.5, 0.17, { size: 0.62, mono: true, weight: 700, color: "#5fbf8f" });
  used.position.set(0, 2.18, 0.78);
  paramGate.add(topHousing, statusPlate, gateName, rejected, used);

  const ringPivot = new THREE.Group();
  ringPivot.position.set(0, 1.35, 0);
  ringPivot.rotation.y = Math.PI / 2;
  const ringMat = lit(TINT, 0.8);
  ringPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 12, 56), ringMat));
  ringPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.026, 8, 48), brassMat));
  const irisFins: { fin: THREE.Mesh; fa: number }[] = [];
  for (let f = 0; f < 12; f += 1) {
    const fa = (f / 12) * Math.PI * 2;
    const fin = box(0.095, 0.032, 0.045, steel);
    fin.position.set(Math.cos(fa) * 0.62, Math.sin(fa) * 0.62, 0);
    fin.rotation.z = fa + 0.48;
    irisFins.push({ fin, fa });
    ringPivot.add(fin);
  }
  const coilInner = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 8, 36), brassMat);
  const coilFore = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.012, 8, 32), brassMat);
  coilFore.position.z = 0.12;
  const coilAft = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.012, 8, 32), brassMat);
  coilAft.position.z = -0.12;
  ringPivot.add(coilInner, coilFore, coilAft);
  const fieldCopper = mat(0xd8a66c, { metalness: 0.72, roughness: 0.26 });
  for (let mc = 0; mc < 4; mc += 1) {
    const a = (mc / 4) * Math.PI * 2;
    const magnet = box(0.085, 0.11, 0.12, fieldCopper);
    magnet.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
    magnet.rotation.z = a;
    ringPivot.add(magnet);
  }
  const transferBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.54, 8), glow("#5fbf8f", 0.55));
  transferBeam.rotation.z = Math.PI / 2;
  transferBeam.position.set(0.84, 1.35, 0);
  paramGate.add(transferBeam);
  const filmMat = glow(TINT, 0.15);
  ringPivot.add(new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), filmMat));
  const shatterMat = glow("#e5484d", 0);
  const shatterRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 20), shatterMat);
  shatterRing.rotation.y = Math.PI / 2;
  shatterRing.position.set(-0.08, 1.35, 0);
  paramGate.add(shatterRing);
  const slot = box(0.26, 0.26, 0.04, glow("#5fbf8f", 0.55));
  ringPivot.add(slot);
  paramGate.add(ringPivot);

  const gateCross = box(0.06, 0.05, 1.32, steel);
  gateCross.position.set(0, 0.92, 0);
  const inRail = box(1.2, 0.035, 0.035, steel);
  inRail.position.set(-0.6, 0.92, 0.08);
  const outRail = box(1.56, 0.035, 0.035, steel);
  outRail.position.set(0.78, 0.92, -0.06);
  paramGate.add(gateCross, inRail, outRail);

  const shardTray = new THREE.Group();
  shardTray.userData.shardTray = true;
  shardTray.position.set(-0.22, 0.27, 0.1);
  const trayBed = beveledSlab(0.9, 0.8, 0.05, 0.05, darkSteel);
  trayBed.rotation.x = Math.PI / 2;
  const trayRim = box(0.92, 0.025, 0.82, lit("#e5484d", 0.45));
  trayRim.position.y = 0.03;
  const trayWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.24, 0.76),
    new THREE.MeshPhysicalMaterial({ color: "#e5484d", transparent: true, opacity: 0.09, roughness: 0.4, depthWrite: false }),
  );
  trayWall.position.y = 0.15;
  shardTray.add(trayBed, trayRim, trayWall);
  paramGate.add(shardTray);
  group.add(paramGate);

  // 3. Hardened PostgreSQL & Auth Storage Unit with Glass Cooling Jacket & 3D Top VaultWheel on Right
  const protectedDb = new THREE.Group();
  protectedDb.userData.protectedDb = true;
  protectedDb.position.set(1.88, 0.25, -0.04);
  const dbPad = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.05, 28), darkSteel);
  dbPad.position.y = 0.025;
  const jacket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.92, 32, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.08, roughness: 0.36, clearcoat: 0.14, depthWrite: false }),
  );
  jacket.position.y = 0.5;
  protectedDb.add(dbPad, jacket);
  const rims: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 32), steel);
    disk.position.y = 0.19 + i * 0.32;
    protectedDb.add(disk);
    const rimMat = glow(C.mist, 0.45);
    rims.push(rimMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 6, 40), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.33 + i * 0.32;
    protectedDb.add(rim);
  }
  const dbBadge = box(0.96, 0.3, 0.06, darkSteel);
  dbBadge.position.set(0, 1.48, 0.22);
  const safe = label(T.safe, 0.86, 0.18, { size: 0.62, mono: true, weight: 700, color: "#5fbf8f" });
  safe.position.set(0, 1.48, 0.255);
  const dbCap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.07, 24), brassMat);
  dbCap.position.y = 0.98;
  const topWheel = vaultWheel(0.24, brassMat);
  topWheel.rotation.x = -Math.PI / 2;
  topWheel.position.y = 1.07;
  const dbStatus = statusBar(5, 0.065, ["#5fbf8f", "#5fbf8f", TINT, "#5fbf8f", "#93C0FF"]);
  dbStatus.position.set(0, 0.52, 0.45);
  const coolantRings = [0, 1, 2].map((ci) => {
    const cMat = glow("#6AA8FF", 0.48);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.008, 6, 28), cMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25 + ci * 0.25;
    protectedDb.add(ring);
    return { ring, mat: cMat, phase: ci * 0.33 };
  });
  protectedDb.add(dbBadge, safe, dbCap, topWheel, dbStatus);
  for (let r = 0; r < 6; r += 1) {
    const ang = (r / 6) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.94, 8), brassMat);
    rod.position.set(Math.cos(ang) * 0.44, 0.5, Math.sin(ang) * 0.44);
    protectedDb.add(rod);
  }
  group.add(
    protectedDb,
    cableBundle([new THREE.Vector3(-1.2, 0.32, 0.04), new THREE.Vector3(0.06, 0.28, 0.22), new THREE.Vector3(1.5, 0.34, 0.02)], 0.024, 0x3d5478),
  );

  // Incoming payloads along the gate rail
  const bad = new THREE.Group();
  bad.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), lit("#e5484d", 1.05)));
  const badPlate = box(1.0, 0.18, 0.03, darkSteel);
  badPlate.position.set(0, 0.26, 0.12);
  const badText = label("' OR 1=1 --", 0.94, 0.15, { size: 0.62, mono: true, color: "#f0888b", weight: 700 });
  badText.position.set(0, 0.26, 0.14);
  bad.add(badPlate, badText);
  group.add(bad);

  const shards = Array.from({ length: 10 }, (_, i) => {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.055), lit("#e5484d", 1));
    group.add(s);
    const a = (i / 10) * Math.PI * 2;
    return { s, dx: Math.cos(a) * 0.3 - 0.12, dz: Math.sin(a) * 0.26 };
  });

  const good = new THREE.Group();
  good.add(box(0.22, 0.22, 0.22, lit("#5fbf8f", 0.9)));
  const goodPlate = box(0.84, 0.18, 0.03, darkSteel);
  goodPlate.position.set(0, 0.25, 0.12);
  const goodText = label("{ email }", 0.78, 0.14, { size: 0.62, mono: true, color: "#C9DCF8", weight: 700 });
  goodText.position.set(0, 0.25, 0.14);
  good.add(goodPlate, goodText);
  group.add(good);

  const from = new THREE.Vector3(-1.05, 1.35, 0.12);
  const at = new THREE.Vector3(-0.04, 1.35, 0.04);
  const to = new THREE.Vector3(1.86, 0.92, -0.02);

  // 4. HTTP Security Headers & Cookie Guard Tower (Annex Pedestal on left wing)
  const headersShield = new THREE.Group();
  headersShield.userData.headersShield = true;
  headersShield.position.set(-3.62, 0, 0.08);
  headersShield.add(annexPedestal(1.12, 1.18, TINT));

  for (const sx of [-0.42, 0.42]) {
    const pylon = box(0.065, 1.62, 0.085, steel);
    pylon.position.set(sx, 1.18, 0);
    const foot = box(0.14, 0.04, 0.16, brassMat);
    foot.position.set(sx, 0.37, 0);
    const cap = box(0.11, 0.05, 0.12, brassMat);
    cap.position.set(sx, 2.0, 0);
    headersShield.add(pylon, foot, cap);
  }
  const shieldCrown = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 24), brassMat);
  shieldCrown.position.y = 2.02;
  const shieldCoreRod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.38, 12), darkSteel);
  shieldCoreRod.position.y = 1.12;
  const headerPulseMat = glow("#5fbf8f", 0.9);
  const headerPulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 8, 28), headerPulseMat);
  headerPulseRing.rotation.x = Math.PI / 2;
  headerPulseRing.position.y = 0.72;
  headersShield.add(shieldCrown, shieldCoreRod, headerPulseRing);

  const tierNames = ["CSP NONCE", "HSTS PRELOAD", "HTTPONLY", "ARGON2ID"] as const;
  const tierGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x5fbf8f, transparent: true, opacity: 0.18, roughness: 0.26, clearcoat: 0.16, depthWrite: false });
  const tierMats = tierNames.map((tName, ti) => {
    const ty = 0.72 + ti * 0.3;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.032, 0.44), tierGlassMat);
    plate.position.y = ty;
    const rim = box(0.72, 0.02, 0.48, glow(ti % 2 === 0 ? TINT : "#5fbf8f", 0.72));
    rim.position.y = ty;
    const tag = label(tName, 0.62, 0.11, { size: 0.56, mono: true, color: "#93C0FF", weight: 700 });
    tag.position.set(0, ty + 0.06, 0.25);
    headersShield.add(plate, rim, tag);
    return rim.material as THREE.MeshBasicMaterial;
  });

  const headersPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.26),
    new THREE.MeshBasicMaterial({
      map: face(0.72, 0.26, (ctx, w, h) => {
        ctx.fillStyle = "#1A2947";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#5fbf8f";
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#93C0FF";
        ctx.font = `800 ${h * 0.24}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("HTTP HEADER GUARD", w * 0.5, h * 0.44, w * 0.86);
        ctx.fillStyle = "#5fbf8f";
        ctx.font = `700 ${h * 0.21}px ${MONO}`;
        ctx.fillText("CSP · HSTS · HTTPONLY", w * 0.5, h * 0.78, w * 0.86);
      }),
      toneMapped: false,
    }),
  );
  headersPlate.position.set(0, 0.48, 0.43);
  headersPlate.rotation.x = -0.26;
  headersShield.add(headersPlate);
  group.add(headersShield, umbilicalConduit(-3.06, -2.85, 0.08, TINT));

  const hotspots = [
    {
      object: cassetteGroup,
      id: "s3-run-cassette",
      role: "output" as const,
      icon: "seal" as const,
      markerPos: [-1.76, 3.1, -0.02] as const,
    },
    {
      object: paramGate,
      id: "s3-param-gate",
      role: "output" as const,
      icon: "filter" as const,
      markerPos: [0.06, 3.05, 0.04] as const,
    },
    {
      object: protectedDb,
      id: "s3-protected-db",
      role: "output" as const,
      icon: "database" as const,
      markerPos: [1.88, 2.24, -0.02] as const,
    },
    {
      object: headersShield,
      id: "s3-headers-shield",
      role: "output" as const,
      icon: "shield" as const,
      markerPos: [-3.62, 2.84, 0.08] as const,
    },
  ];
  const markers = attachMarkers(group, hotspots, options?.showMarkers ?? true);
  const kineticR = createKineticAnimator(group);

  return {
    group,
    rest: 8,
    duration: 10,
    hotspots,
    markers,
    update(time) {
      kineticR(time);
      const t = loop(time, 10);
      tower.forEach((block, i) => {
        const k = ramp(t, 0.5 + i * 0.85, 1.15 + i * 0.85);
        block.visible = k > 0;
        block.position.set(0, lerp(3.4, 0.45 + i * 0.29, bounce(k)), 0);
        block.rotation.y = (1 - k) * 0.7;
      });

      const s = ramp(t, 6.2, 7.1);
      crossHairX.visible = s > 0.15;
      crossHairZ.visible = s > 0.15;
      fade(sealClamp, 0.25 + 0.75 * s);
      const clampY = lerp(2.68, 2.16, easeBack(s));
      sealClamp.position.set(0, clampY, 0);
      const pSpan = Math.max(0.04, 2.74 - clampY);
      pistons.forEach((rod) => {
        rod.scale.y = pSpan;
        rod.position.y = clampY + pSpan / 2;
      });
      const stampFlash = s > 0.72 && s < 1 ? 1 - (s - 0.72) / 0.28 : 0;
      stampRing.visible = stampFlash > 0.02;
      stampRingMat.opacity = stampFlash * 0.85;
      stampRing.scale.setScalar(1 + (1 - stampFlash) * 1.4);
      fade(sealed, ramp(t, 7.0, 7.5));

      ringPivot.rotation.z = time * 0.35;
      coilInner.rotation.z = -time * 1.1;
      coilFore.rotation.z = time * 0.65;
      coilAft.rotation.z = -time * 0.65;
      shieldCrown.rotation.y = time * 1.25;
      const hdrSweep = ((time * 0.45) % 1 + 1) % 1;
      headerPulseRing.position.y = lerp(0.62, 1.72, hdrSweep);
      headerPulseMat.opacity = 0.9 * Math.sin(hdrSweep * Math.PI);
      tierMats.forEach((tm, ti) => {
        tm.opacity = 0.45 + 0.48 * (0.5 + 0.5 * Math.sin(time * 3.5 - ti * 1.1));
      });
      const go = ramp(t, 0.8, 2.2);
      const burst = ramp(t, 2.2, 3.3);
      bad.visible = go > 0 && go < 1;
      bad.position.lerpVectors(from, at, easeInOut(go));
      shatterRing.visible = burst > 0 && burst < 0.7;
      shatterMat.opacity = shatterRing.visible ? 0.85 * (1 - burst / 0.7) : 0;
      shatterRing.scale.setScalar(1 + burst * 2.4);

      shards.forEach(({ s: sh, dx, dz }, i) => {
        sh.visible = burst > 0 && burst < 1;
        const e = easeInOut(burst);
        sh.position.set(at.x + dx * e, lerp(at.y, 0.34, bounce(burst)), at.z + dz * e);
        sh.rotation.set(burst * 7 + i, burst * 5, 0);
        fade(sh, 1 - ramp(t, 2.95, 3.3));
      });
      fade(rejected, ramp(t, 2.2, 2.5) * (1 - ramp(t, 4.1, 4.45)));
      const hitRed = 1 - ramp(t, 2.2, 3.0);
      ringMat.emissive.set(t > 2.2 && hitRed > 0 ? "#e5484d" : TINT);
      filmMat.opacity = 0.15 + (t > 2.2 ? hitRed * 0.5 : 0);

      const g = ramp(t, 4.4, 6.6);
      const irisOpen = 0.62 + 0.06 * Math.sin(time * 3.0) + (g > 0 && g < 1 ? 0.05 : -0.04 * (burst > 0 && burst < 1 ? 1 : 0));
      irisFins.forEach(({ fin, fa }) => {
        fin.position.set(Math.cos(fa) * irisOpen, Math.sin(fa) * irisOpen, 0);
      });
      good.visible = g > 0 && g < 1;
      const p =
        g < 0.5
          ? new THREE.Vector3().lerpVectors(from, at, easeInOut(g * 2))
          : new THREE.Vector3().lerpVectors(at, to, easeInOut((g - 0.5) * 2));
      good.position.copy(p);
      fade(used, ramp(t, 4.8, 5.3));
      const stored = ramp(t, 6.6, 7.0);
      topWheel.rotation.z = time * 0.8 + stored * 2.5;
      coolantRings.forEach((cr) => {
        const cy = ((time * 0.45 + cr.phase) % 1 + 1) % 1;
        cr.ring.position.y = 0.14 + cy * 0.82;
        cr.mat.opacity = (0.38 + stored * 0.42) * Math.sin(cy * Math.PI);
      });
      rims.forEach((r, i) => {
        r.color.set(stored > 0 ? "#5fbf8f" : C.mist);
        r.opacity = 0.4 + stored * 0.6 * (0.6 + 0.4 * Math.sin(time * 5 + i));
      });
      fade(safe, 0.25 + 0.75 * ramp(t, 6.9, 7.3));
    },
  };
};
