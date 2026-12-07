import * as THREE from "three";
import { CODE_FILES, SAMPLE_PROJECT, SCORE_AFTER } from "../facts";
import { C, PRINT_INK, TEMPER } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import {
  type BuildExhibit,
  bounce,
  box,
  displayBoard,
  easeBack,
  easeInOut,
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

const TINT = TEMPER[2];
const TOKEN = { k: 0x3b285c, p: 0x19314a, s: 0x1e4736, f: 0x1f3d63, c: 0x132638 } as const;

/** route.ts, as token runs: [kind, width in characters]. Indent is a leading gap. */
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

/** IDE workstation writes readable secure code while six files stack into a cassette clamped by run.json;
 *  a live sandbox preview slides out beside the code. */
export const pengembanganLeft: BuildExhibit = (_T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 14, TINT));

  const manifest = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.05}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(".securesdlc/run.json", w * 0.08, h * 0.105, w * 0.84);
    [
      ["project", "toko-kopi-senja"],
      ["gate", "develop"],
      ["files", String(CODE_FILES.length)],
      ["score", String(SCORE_AFTER)],
    ].forEach(([k, v], i) => {
      const y = h * (0.28 + i * 0.14);
      ctx.fillStyle = "rgba(27,37,51,0.5)";
      ctx.font = `600 ${h * 0.045}px ${MONO}`;
      ctx.fillText(k, w * 0.08, y);
      ctx.fillStyle = "#1b2533";
      ctx.font = `700 ${h * 0.05}px ${MONO}`;
      ctx.fillText(v, w * 0.08, y + h * 0.055, w * 0.84);
    });
    ctx.fillStyle = "#5fbf8f";
    ctx.font = `800 ${h * 0.075}px ${SANS}`;
    ctx.fillText("✓", w * 0.84, h * 0.9);
  });
  group.add(manifest);

  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.32 });
  const darkSteel = mat(0x0b1624, { metalness: 0.52, roughness: 0.38 });

  // Workstation stand anchoring the IDE monitor on the plinth.
  const editorStand = new THREE.Group();
  editorStand.position.set(0.56, 0.24, -0.22);
  const foot = box(1.28, 0.045, 0.56, darkSteel);
  foot.position.y = 0.022;
  for (const sx of [-0.36, 0.36]) {
    const leg = box(0.12, 0.64, 0.1, steel);
    leg.position.set(sx, 0.34, -0.06);
    editorStand.add(leg);
  }
  group.add(editorStand);

  const editor = new THREE.Group();
  editor.position.set(0.56, 2.02, -0.22);
  editor.rotation.y = -0.18;
  const EW = 2.95;
  const EH = 2.38;
  editor.add(box(EW + 0.1, EH + 0.1, 0.08, darkSteel));
  const editorBg = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), mat(0x081424, { roughness: 0.5 }));
  editorBg.position.z = 0.042;
  editor.add(editorBg);
  const tab = label("src/app/api/login/route.ts", 1.95, 0.16, { size: 0.65, mono: true, color: C.mist, align: "left" });
  tab.position.set(-0.42, EH / 2 - 0.14, 0.052);
  editor.add(tab);
  group.add(editor);

  const code = new THREE.Group();
  code.userData.codeSurface = true;
  editor.add(code);

  const CH = 0.048;
  const runs: { mesh: THREE.Mesh; at: number }[] = [];
  const lineTexts: { mesh: THREE.Mesh; startAt: number; endAt: number }[] = [];
  let chars = 0;
  LINES.forEach(([indent, tokens, snippet], line) => {
    const startAt = chars;
    const xStart = -EW / 2 + 0.3 + indent * CH;
    let x = xStart;
    const y = EH / 2 - 0.42 - line * 0.148;
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.045), new THREE.MeshBasicMaterial({ color: 0x2c4560 }));
    num.position.set(-EW / 2 + 0.14, y, 0.048);
    code.add(num);
    for (const [kind, len] of tokens) {
      const w = len * CH;
      const geometry = new THREE.BoxGeometry(w, 0.062, 0.036);
      geometry.translate(w / 2, 0, 0.018);
      const mesh = new THREE.Mesh(geometry, lit(TOKEN[kind], kind === "c" ? 0.12 : 0.26));
      mesh.position.set(x, y, 0.046);
      code.add(mesh);
      runs.push({ mesh, at: chars });
      chars += len;
      x += w + CH;
    }
    if (snippet) {
      const lw = EW / 2 - 0.12 - xStart;
      const lineLabel = label(snippet, lw, 0.115, {
        size: 0.66,
        mono: true,
        align: "left",
        pad: 0.01,
        color: snippet.startsWith("//") ? "#7da1c4" : PRINT_INK,
      });
      lineLabel.position.set(xStart + lw / 2 - lw * 0.01, y, 0.088);
      code.add(lineLabel);
      lineTexts.push({ mesh: lineLabel, startAt, endAt: Math.max(startAt + 4, chars) });
    }
    chars += 4;
  });
  const caret = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.05), lit(TINT, 2));
  code.add(caret);

  // Live sandbox preview window mounted on an articulated L-bracket bridging editor housing to appFrame.
  const AW = 1.72;
  const AH = 1.36;
  const app = new THREE.Group();
  app.position.set(0.72, -0.34, 0.32);
  const appBracket = new THREE.Group();
  appBracket.userData.appBracket = true;
  const armDepth = box(0.06, 0.06, 0.3, steel);
  armDepth.position.set(-0.62, 0, -0.155);
  const armBar = box(0.52, 0.06, 0.04, steel);
  armBar.position.set(-0.42, 0, -0.03);
  appBracket.add(armDepth, armBar);
  const appFrame = box(AW + 0.08, AH + 0.08, 0.05, darkSteel);
  const appPage = new THREE.Mesh(
    new THREE.PlaneGeometry(AW, AH),
    new THREE.MeshBasicMaterial({
      map: face(AW, AH, (ctx, w, h) => {
        ctx.fillStyle = "#f4efe4";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#101820";
        ctx.fillRect(0, 0, w, h * 0.12);
        ctx.fillStyle = "#9aa9b8";
        ctx.font = `600 ${h * 0.048}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("/login · sandbox", w * 0.04, h * 0.08);
        ctx.fillStyle = "#101820";
        ctx.fillRect(0, h * 0.12, w * 0.36, h * 0.88);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `800 ${h * 0.064}px ${SANS}`;
        ctx.fillText(SAMPLE_PROJECT.name, w * 0.04, h * 0.3, w * 0.28);
        ctx.fillStyle = "rgba(243,245,248,0.55)";
        ctx.font = `500 ${h * 0.04}px ${SANS}`;
        ctx.fillText("admin · login", w * 0.04, h * 0.38);
        const fx = w * 0.42;
        ["email", "password"].forEach((field, i) => {
          const y = h * (0.26 + i * 0.2);
          ctx.fillStyle = "rgba(16,24,32,0.08)";
          ctx.fillRect(fx, y, w * 0.5, h * 0.12);
          ctx.fillStyle = "rgba(16,24,32,0.5)";
          ctx.font = `600 ${h * 0.038}px ${MONO}`;
          ctx.fillText(field, fx + w * 0.02, y - h * 0.022);
          ctx.fillStyle = "#1b2533";
          ctx.font = `600 ${h * 0.046}px ${MONO}`;
          ctx.fillText(i === 0 ? "admin@kopisenja.id" : "••••••••", fx + w * 0.02, y + h * 0.078, w * 0.46);
        });
        fillRR(ctx, fx, h * 0.68, w * 0.5, h * 0.12, 8, "#2f6f5e");
        ctx.fillStyle = PRINT_INK;
        ctx.textAlign = "center";
        ctx.font = `700 ${h * 0.05}px ${SANS}`;
        ctx.fillText("POST /api/login → 200", fx + w * 0.25, h * 0.76, w * 0.46);
        ctx.fillStyle = "#2b7a57";
        ctx.textAlign = "left";
        ctx.font = `700 ${h * 0.048}px ${MONO}`;
        ctx.fillText("✓ signed in", fx, h * 0.91);
      }),
      toneMapped: false,
    }),
  );
  appPage.position.z = 0.028;
  app.add(appBracket, appFrame, appPage);
  editor.add(app);

  // Slotted steel artifact cassette frame enclosing the six required files + descending top seal clamp.
  const cassetteGroup = new THREE.Group();
  cassetteGroup.position.set(-1.76, 0, 0.1);
  const cTray = box(1.32, 0.06, 0.86, darkSteel);
  cTray.position.y = 0.27;
  cassetteGroup.add(cTray);
  for (const sx of [-0.62, 0.62]) {
    const rail = box(0.06, 2.38, 0.16, steel);
    rail.position.set(sx, 1.46, 0);
    cassetteGroup.add(rail);
  }
  const cBack = box(1.2, 2.24, 0.04, darkSteel);
  cBack.position.set(0, 1.42, -0.38);
  cassetteGroup.add(cBack);

  const tower = CODE_FILES.map((file, i) => {
    const block = new THREE.Group();
    block.add(box(1.08, 0.28, 0.68, mat(i === CODE_FILES.length - 1 ? 0x3a2a5c : 0x1a3d63, { roughness: 0.4 })));
    const l = label(file, 1.0, 0.22, { size: 0.56, mono: true });
    l.position.z = 0.35;
    block.add(l);
    cassetteGroup.add(block);
    return block;
  });

  const sealClamp = new THREE.Group();
  sealClamp.userData.sealClamp = true;
  const clampBeam = box(1.34, 0.14, 0.82, steel);
  const clampLip = box(1.36, 0.03, 0.84, glow(TINT, 0.95));
  clampLip.position.y = -0.075;
  const sealedPlate = box(1.32, 0.22, 0.06, darkSteel);
  sealedPlate.position.set(0, 0.18, 0.38);
  const sealed = label("✓ .securesdlc/run.json", 1.26, 0.17, { size: 0.6, mono: true, color: "#5fbf8f", weight: 700 });
  sealed.position.set(0, 0.18, 0.415);
  sealClamp.add(clampBeam, clampLip, sealedPlate, sealed);
  cassetteGroup.add(sealClamp);
  group.add(cassetteGroup);

  return {
    group,
    rest: 12,
    duration: 14,
    hotspots: [{ object: cassetteGroup, id: "run-manifest" }],
    update(time) {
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

      tower.forEach((block, i) => {
        const k = ramp(t, 0.6 + i * 1.2, 1.4 + i * 1.2);
        block.visible = k > 0;
        block.position.set(0, lerp(3.8, 0.45 + i * 0.31, bounce(k)), 0);
        block.rotation.y = (1 - k) * 0.9;
      });

      const s = ramp(t, 8.5, 9.45);
      fade(sealClamp, 0.25 + 0.75 * s);
      sealClamp.position.set(0, lerp(2.74, 2.22, easeBack(s)), 0);
      fade(sealed, ramp(t, 9.3, 9.9));

      // Keep the editor code visible and slide the live sandbox preview out beside it.
      code.visible = true;
      const previewIn = easeOutSlide(ramp(t, 9.7, 10.6));
      fade(app, previewIn);
      app.position.x = lerp(0.25, 0.72, previewIn);
      app.scale.setScalar(Math.max(0.001, lerp(0.82, 1, previewIn)));
    },
  };
};

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
function easeOutSlide(t: number) {
  return 1 - (1 - t) ** 3;
}

/** Malicious SQL shatters at a grounded parameterisation gate into a quarantine tray; bound values reach PostgreSQL. */
export const pengembanganRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 10, TINT));

  const pwBoard = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.052}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("NIST PW.5.1 · SQL", w * 0.08, h * 0.105, w * 0.84);
    fillRR(ctx, w * 0.08, h * 0.22, w * 0.84, h * 0.28, 8, "rgba(229,72,77,0.12)");
    ctx.fillStyle = "#b4232a";
    ctx.font = `700 ${h * 0.045}px ${MONO}`;
    ctx.fillText("✕ RAW CONCAT", w * 0.12, h * 0.31);
    ctx.fillStyle = "#1b2533";
    ctx.font = `600 ${h * 0.04}px ${MONO}`;
    ctx.fillText(`"email='" + input`, w * 0.12, h * 0.42, w * 0.76);

    fillRR(ctx, w * 0.08, h * 0.56, w * 0.84, h * 0.32, 8, "rgba(95,191,143,0.16)");
    ctx.fillStyle = "#226b4b";
    ctx.font = `700 ${h * 0.045}px ${MONO}`;
    ctx.fillText("✓ PARAMETERISED", w * 0.12, h * 0.66);
    ctx.fillStyle = "#1b2533";
    ctx.font = `600 ${h * 0.04}px ${MONO}`;
    ctx.fillText("where email = $1", w * 0.12, h * 0.77, w * 0.76);
    ctx.fillText("values: [email]", w * 0.12, h * 0.84, w * 0.76);
  });
  group.add(pwBoard);

  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });
  const darkSteel = mat(0x0d1825, { metalness: 0.55, roughness: 0.38 });

  const terminal = new THREE.Group();
  terminal.position.set(-1.92, 1.35, 0.06);
  terminal.add(box(0.95, 0.7, 0.08, darkSteel));
  const cmd = label("POST /api/login", 0.85, 0.16, { size: 0.6, mono: true, color: C.mist });
  cmd.position.set(0, 0.16, 0.05);
  const safe = label(T.safe, 0.82, 0.18, { size: 0.62, mono: true, weight: 700, color: "#5fbf8f", bg: "rgba(16,24,32,0.9)" });
  safe.position.set(0, -0.14, 0.05);
  const stem = box(0.09, 1.08, 0.09, steel);
  stem.position.y = -0.82;
  const termFoot = box(0.38, 0.04, 0.32, darkSteel);
  termFoot.position.y = -1.09;
  terminal.add(cmd, safe, stem, termFoot);
  group.add(terminal);

  // Grounded Parameterisation Filter Gate + input/output conduits + quarantine shard tray.
  const paramGate = new THREE.Group();
  paramGate.userData.paramGate = true;
  paramGate.position.set(0.02, 0, 0.02);

  for (const gz of [-0.66, 0.66]) {
    const stanchion = box(0.09, 1.96, 0.09, steel);
    stanchion.position.set(0, 1.22, gz);
    const pad = box(0.22, 0.04, 0.22, darkSteel);
    pad.position.set(0, 0.26, gz);
    paramGate.add(stanchion, pad);
  }
  const topHousing = box(0.28, 0.38, 1.48, darkSteel);
  topHousing.position.set(0, 2.24, 0);
  const statusPlate = box(1.72, 0.42, 0.06, darkSteel);
  statusPlate.position.set(0, 2.28, 0.74);
  const gateName = label("prisma · $1", 1.56, 0.16, { size: 0.62, mono: true, color: C.mist, weight: 700 });
  gateName.position.set(0, 2.38, 0.78);
  const rejected = label(T.rejected, 1.52, 0.17, { size: 0.64, mono: true, weight: 700, color: "#e5484d" });
  rejected.position.set(0, 2.18, 0.78);
  const used = label(T.used, 1.56, 0.17, { size: 0.62, mono: true, weight: 700, color: "#5fbf8f" });
  used.position.set(0, 2.18, 0.78);
  paramGate.add(topHousing, statusPlate, gateName, rejected, used);

  const ringPivot = new THREE.Group();
  ringPivot.position.set(0, 1.35, 0);
  ringPivot.rotation.y = Math.PI / 2;
  const ringMat = lit(TINT, 0.8);
  ringPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 12, 56), ringMat));
  const filmMat = glow(TINT, 0.15);
  ringPivot.add(new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), filmMat));
  const slot = box(0.26, 0.26, 0.04, glow("#5fbf8f", 0.55));
  ringPivot.add(slot);
  paramGate.add(ringPivot);

  // Input & output guide rails + stanchion cross-bar linking terminal -> gate -> PostgreSQL.
  const gateCross = box(0.06, 0.05, 1.32, steel);
  gateCross.position.set(0, 0.92, 0);
  const inRail = box(1.94, 0.035, 0.035, steel);
  inRail.position.set(-0.97, 0.92, 0.04);
  const outRail = box(1.6, 0.035, 0.035, steel);
  outRail.position.set(0.8, 0.92, -0.06);
  paramGate.add(gateCross, inRail, outRail);

  // Quarantine tray on the plinth floor directly under the gate to catch shattered SQL fragments.
  const shardTray = new THREE.Group();
  shardTray.userData.shardTray = true;
  shardTray.position.set(-0.24, 0.27, 0.06);
  const trayBed = box(0.92, 0.05, 0.82, darkSteel);
  const trayRim = box(0.96, 0.025, 0.86, lit("#e5484d", 0.45));
  trayRim.position.y = 0.03;
  shardTray.add(trayBed, trayRim);
  paramGate.add(shardTray);
  group.add(paramGate);

  const db = new THREE.Group();
  db.position.set(1.9, 0.25, -0.08);
  const dbPad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.05, 28), darkSteel);
  dbPad.position.y = 0.025;
  db.add(dbPad);
  const rims: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 32), steel);
    disk.position.y = 0.19 + i * 0.32;
    db.add(disk);
    const rimMat = glow(C.mist, 0.4);
    rims.push(rimMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 6, 40), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.33 + i * 0.32;
    db.add(rim);
  }
  group.add(db);

  // Hostile SQL payload capsule + attached tag plate.
  const bad = new THREE.Group();
  bad.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lit("#e5484d", 1.05)));
  const badPlate = box(1.06, 0.2, 0.03, darkSteel);
  badPlate.position.set(0, 0.28, 0.12);
  const badText = label("' OR 1=1 --", 1.0, 0.16, { size: 0.64, mono: true, color: "#f0888b", weight: 700 });
  badText.position.set(0, 0.28, 0.14);
  bad.add(badPlate, badText);
  group.add(bad);

  const shards = Array.from({ length: 10 }, (_, i) => {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.055), lit("#e5484d", 1));
    group.add(s);
    const a = (i / 10) * Math.PI * 2;
    return { s, dx: Math.cos(a) * 0.32 - 0.14, dz: Math.sin(a) * 0.28 };
  });

  const good = new THREE.Group();
  good.add(box(0.24, 0.24, 0.24, lit("#5fbf8f", 0.9)));
  const goodPlate = box(0.86, 0.19, 0.03, darkSteel);
  goodPlate.position.set(0, 0.27, 0.12);
  const goodText = label("{ email }", 0.8, 0.15, { size: 0.64, mono: true, color: "#9fe3bd", weight: 700 });
  goodText.position.set(0, 0.27, 0.14);
  good.add(goodPlate, goodText);
  group.add(good);

  const from = new THREE.Vector3(-1.42, 1.35, 0.06);
  const at = new THREE.Vector3(-0.1, 1.35, 0.04);
  const to = new THREE.Vector3(1.88, 0.92, -0.04);

  return {
    group,
    rest: 8,
    duration: 10,
    hotspots: [{ object: paramGate, id: "param-gate" }],
    update(time) {
      const t = loop(time, 10);
      ringPivot.rotation.z = time * 0.35;

      const go = ramp(t, 0.8, 2.2);
      const burst = ramp(t, 2.2, 3.3);
      bad.visible = go > 0 && go < 1;
      bad.position.lerpVectors(from, at, easeInOut(go));

      // Shards drop down into the quarantine tray on the plinth floor.
      shards.forEach(({ s, dx, dz }, i) => {
        s.visible = burst > 0 && burst < 1;
        const e = easeInOut(burst);
        s.position.set(at.x + dx * e, lerp(at.y, 0.34, bounce(burst)), at.z + dz * e);
        s.rotation.set(burst * 7 + i, burst * 5, 0);
        fade(s, 1 - ramp(t, 2.95, 3.3));
      });
      fade(rejected, ramp(t, 2.2, 2.5) * (1 - ramp(t, 4.1, 4.45)));
      const hitRed = 1 - ramp(t, 2.2, 3.0);
      ringMat.emissive.set(t > 2.2 && hitRed > 0 ? "#e5484d" : TINT);
      filmMat.opacity = 0.15 + (t > 2.2 ? hitRed * 0.5 : 0);

      const g = ramp(t, 4.4, 6.6);
      good.visible = g > 0 && g < 1;
      const p =
        g < 0.5
          ? new THREE.Vector3().lerpVectors(from, at, easeInOut(g * 2))
          : new THREE.Vector3().lerpVectors(at, to, easeInOut((g - 0.5) * 2));
      good.position.copy(p);
      fade(used, ramp(t, 4.8, 5.3));
      const stored = ramp(t, 6.6, 7.0);
      rims.forEach((r, i) => {
        r.color.set(stored > 0 ? "#5fbf8f" : C.mist);
        r.opacity = 0.4 + stored * 0.6 * (0.6 + 0.4 * Math.sin(time * 5 + i));
      });
      fade(safe, ramp(t, 7.0, 7.4));
    },
  };
};
