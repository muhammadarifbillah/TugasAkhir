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
const TOKEN = { k: 0xc4a7ef, p: 0xe6eef6, s: 0x9fd6a8, f: 0x86ace0, c: 0x4d6a86 } as const;

/** route.ts, as token runs: [kind, width in characters]. Indent is a leading gap. */
const LINES: [number, [keyof typeof TOKEN, number][]][] = [
  [0, [["k", 6], ["p", 6], ["k", 4], ["s", 12]]],
  [0, [["k", 6], ["p", 10], ["k", 4], ["s", 18]]],
  [0, []],
  [0, [["k", 21], ["f", 4], ["p", 15]]],
  [2, [["p", 27], ["k", 5], ["p", 11]]],
  [2, [["c", 32]]],
  [2, [["p", 12], ["k", 5], ["p", 20]]],
  [4, [["p", 17]]],
  [2, [["p", 3]]],
  [2, [["c", 28]]],
  [2, [["k", 3], ["p", 44]]],
  [4, [["k", 6], ["p", 34]]],
  [0, [["p", 1]]],
];

/** The editor extrudes code line by line while required files stack into a tower that gets sealed;
 *  then the editor turns into the running app. */
export const pengembanganLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 14, TINT));

  // The sealed manifest, printed on a board beside the plinth.
  const manifest = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.05}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(".securesdlc/run.json", w * 0.08, h * 0.105, w * 0.84);
    [["project", "toko-kopi-senja"], ["gate", "develop"], ["files", String(CODE_FILES.length)], ["score", String(SCORE_AFTER)]].forEach(([k, v], i) => {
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

  const editor = new THREE.Group();
  editor.position.set(0.7, 2.0, -0.2);
  editor.rotation.y = -0.22;
  const EW = 3.0;
  const EH = 2.4;
  editor.add(box(EW, EH, 0.08, mat(0x081424, { metalness: 0.4, roughness: 0.35 })));
  const tab = label("src/app/api/login/route.ts", 1.9, 0.16, { size: 0.65, mono: true, color: C.mist, align: "left" });
  tab.position.set(-0.5, EH / 2 - 0.15, 0.05);
  editor.add(tab);
  group.add(editor);

  const code = new THREE.Group();
  editor.add(code);

  const CH = 0.052;
  const runs: { mesh: THREE.Mesh; at: number }[] = [];
  let chars = 0;
  LINES.forEach(([indent, tokens], line) => {
    let x = -EW / 2 + 0.32 + indent * CH;
    const y = EH / 2 - 0.42 - line * 0.15;
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x2c4560 }));
    num.position.set(-EW / 2 + 0.14, y, 0.045);
    code.add(num);
    for (const [kind, len] of tokens) {
      const w = len * CH;
      const geometry = new THREE.BoxGeometry(w, 0.07, 0.05);
      geometry.translate(w / 2, 0, 0.025);
      const mesh = new THREE.Mesh(geometry, lit(TOKEN[kind], kind === "c" ? 0.2 : 0.55));
      mesh.position.set(x, y, 0.04);
      code.add(mesh);
      runs.push({ mesh, at: chars });
      chars += len;
      x += w + CH;
    }
    chars += 4;
  });
  const caret = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.06), lit(TINT, 2));
  code.add(caret);

  // The same editor once the build finishes: the app it became, with a successful sign-in.
  const AW = EW - 0.14;
  const AH = EH - 0.2;
  const app = new THREE.Group();
  app.position.z = 0.07;
  const appPage = new THREE.Mesh(
    new THREE.PlaneGeometry(AW, AH),
    new THREE.MeshBasicMaterial({ map: face(AW, AH, (ctx, w, h) => {
      ctx.fillStyle = "#f4efe4";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#101820";
      ctx.fillRect(0, 0, w, h * 0.1);
      ctx.fillStyle = "#9aa9b8";
      ctx.font = `600 ${h * 0.04}px ${MONO}`;
      ctx.textAlign = "left";
      ctx.fillText("/login · toko-kopi-senja", w * 0.04, h * 0.065);
      ctx.fillStyle = "#101820";
      ctx.fillRect(0, h * 0.1, w * 0.38, h * 0.9);
      ctx.fillStyle = PRINT_INK;
      ctx.font = `800 ${h * 0.06}px ${SANS}`;
      ctx.fillText(SAMPLE_PROJECT.name, w * 0.05, h * 0.28, w * 0.3);
      ctx.fillStyle = "rgba(243,245,248,0.5)";
      ctx.font = `500 ${h * 0.035}px ${SANS}`;
      ctx.fillText("admin · login", w * 0.05, h * 0.35);
      const fx = w * 0.44;
      ["email", "password"].forEach((field, i) => {
        const y = h * (0.24 + i * 0.2);
        ctx.fillStyle = "rgba(16,24,32,0.08)";
        ctx.fillRect(fx, y, w * 0.46, h * 0.12);
        ctx.fillStyle = "rgba(16,24,32,0.45)";
        ctx.font = `600 ${h * 0.035}px ${MONO}`;
        ctx.fillText(field, fx + w * 0.02, y - h * 0.025);
        ctx.fillStyle = "#1b2533";
        ctx.font = `600 ${h * 0.045}px ${MONO}`;
        ctx.fillText(i === 0 ? "admin@kopisenja.id" : "••••••••", fx + w * 0.02, y + h * 0.075, w * 0.42);
      });
      fillRR(ctx, fx, h * 0.68, w * 0.46, h * 0.11, 8, "#2f6f5e");
      ctx.fillStyle = PRINT_INK;
      ctx.textAlign = "center";
      ctx.font = `700 ${h * 0.05}px ${SANS}`;
      ctx.fillText("POST /api/login → 200", fx + w * 0.23, h * 0.75);
      ctx.fillStyle = "#5fbf8f";
      ctx.textAlign = "left";
      ctx.font = `700 ${h * 0.045}px ${MONO}`;
      ctx.fillText("✓ signed in", fx, h * 0.9);
    }), toneMapped: false }),
  );
  app.add(appPage);
  editor.add(app);

  // Required files stack into a tower; run.json seals it.
  const tower = CODE_FILES.map((file, i) => {
    const block = new THREE.Group();
    block.add(box(1.05, 0.3, 0.7, mat(i === CODE_FILES.length - 1 ? 0x3a2a5c : 0x1a3d63, { roughness: 0.4 })));
    const l = label(file, 1.0, 0.24, { size: 0.55, mono: true });
    l.position.z = 0.36;
    block.add(l);
    group.add(block);
    return block;
  });
  // A stamp that lands on the manifest's face.
  const seal = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 40), glow(TINT, 1));
  group.add(seal);
  const sealed = label("✓ .securesdlc/run.json", 1.7, 0.2, { size: 0.6, mono: true, color: "#5fbf8f" });
  sealed.position.set(-1.75, 2.55, 0.4);
  group.add(sealed);

  return {
    group,
    rest: 12,
    duration: 14,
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
      const g = caretRun.mesh.geometry as THREE.BoxGeometry;
      caret.position.set(caretRun.mesh.position.x + g.parameters.width * caretRun.mesh.scale.x + 0.04, caretRun.mesh.position.y, 0.06);
      caret.visible = t < 9.2 && Math.sin(time * 10) > -0.3;

      tower.forEach((block, i) => {
        const k = ramp(t, 0.6 + i * 1.2, 1.4 + i * 1.2);
        block.visible = k > 0;
        block.position.set(-1.75, lerp(4.2, 0.39 + i * 0.32, bounce(k)), 0.1);
        block.rotation.y = (1 - k) * 1.4;
      });
      const s = ramp(t, 8.6, 9.6);
      fade(seal, s);
      seal.position.set(-1.75, 1.99, lerp(1.4, 0.5, easeInOut(s)));
      seal.scale.setScalar(lerp(2.4, 1, easeInOut(s)) - Math.sin(time * 4) * 0.03 * s);
      seal.rotation.z = (1 - s) * 6;
      fade(sealed, ramp(t, 9.6, 10.1));

      // Once the manifest is sealed the build is done: the editor becomes the running app.
      code.visible = t < 10.2;
      fade(app, ramp(t, 9.7, 10.5));
      fade(tab, 1 - ramp(t, 9.5, 10.1));
    },
  };
};

/** Malicious input shatters on the parameter shield; the parameterised value reaches the database. */
export const pengembanganRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, null, TINT));
  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });

  const terminal = new THREE.Group();
  terminal.position.set(-1.9, 1.35, 0.1);
  terminal.add(box(0.95, 0.7, 0.08, steel));
  const cmd = label("POST /api/login", 0.85, 0.16, { size: 0.6, mono: true, color: C.mist });
  cmd.position.set(0, 0.18, 0.05);
  terminal.add(cmd);
  const stem = box(0.08, 1.1, 0.08, steel);
  stem.position.y = -0.85;
  terminal.add(stem);
  group.add(terminal);

  // The shield: a ring gate the request must pass through.
  const gate = new THREE.Group();
  gate.position.set(0.05, 1.35, 0);
  gate.rotation.y = 0.75;
  const ringMat = lit(TINT, 0.8);
  gate.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 12, 64), ringMat));
  const filmMat = glow(TINT, 0.15);
  gate.add(new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), filmMat));
  const slot = box(0.28, 0.28, 0.04, glow("#5fbf8f", 0.5));
  gate.add(slot);
  group.add(gate);
  const gateName = label("prisma · $1", 1.0, 0.18, { size: 0.6, mono: true, color: C.mist });
  gateName.position.set(0.05, 2.2, 0.2);
  group.add(gateName);

  const db = new THREE.Group();
  db.position.set(1.9, 0.25, -0.1);
  const rims: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 32), steel);
    disk.position.y = 0.18 + i * 0.32;
    db.add(disk);
    const rimMat = glow(C.mist, 0.4);
    rims.push(rimMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 6, 40), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.32 + i * 0.32;
    db.add(rim);
  }
  group.add(db);

  const bad = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), lit("#e5484d", 1));
  const badText = label("' OR 1=1 --", 1.1, 0.2, { size: 0.65, mono: true, color: "#f0888b" });
  group.add(bad, badText);
  const shards = Array.from({ length: 10 }, (_, i) => {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.06), lit("#e5484d", 1));
    group.add(s);
    const a = (i / 10) * Math.PI * 2;
    return { s, dir: new THREE.Vector3(Math.cos(a) * 0.6 - 0.4, Math.sin(a) * 0.7, Math.sin(a * 2) * 0.5) };
  });
  const rejected = label(T.rejected, 1.1, 0.24, { size: 0.65, mono: true, weight: 700, color: "#e5484d" });
  rejected.position.set(-0.5, 2.05, 0.4);
  group.add(rejected);

  const good = box(0.24, 0.24, 0.24, lit("#5fbf8f", 0.9));
  const goodText = label("{ email }", 0.9, 0.2, { size: 0.65, mono: true, color: "#9fe3bd" });
  group.add(good, goodText);
  const used = label(T.used, 1.6, 0.22, { size: 0.6, mono: true, weight: 700, color: "#5fbf8f" });
  used.position.set(0.9, 2.05, 0.4);
  const safe = label(T.safe, 1.1, 0.24, { size: 0.65, mono: true, weight: 700, color: "#5fbf8f", bg: "rgba(16,24,32,0.9)" });
  safe.position.set(-1.9, 2.35, 0.4);
  group.add(used, safe);

  const from = new THREE.Vector3(-1.4, 1.35, 0.15);
  const at = new THREE.Vector3(-0.12, 1.35, 0.1);
  const to = new THREE.Vector3(1.9, 0.9, 0.1);

  return {
    group,
    rest: 8,
    duration: 10,
    update(time) {
      const t = loop(time, 10);
      gate.rotation.z = time * 0.3;

      const go = ramp(t, 0.8, 2.2);
      const burst = ramp(t, 2.2, 3.2);
      bad.visible = go > 0 && go < 1;
      bad.position.lerpVectors(from, at, easeInOut(go));
      bad.rotation.set(time * 3, time * 2, 0);
      badText.position.copy(bad.position).add(new THREE.Vector3(0, 0.3, 0.2));
      fade(badText, go > 0 ? 1 - burst : 0);
      shards.forEach(({ s, dir }) => {
        s.visible = burst > 0 && burst < 1;
        s.position.copy(at).addScaledVector(dir, easeInOut(burst));
        s.rotation.set(burst * 8, burst * 6, 0);
        fade(s, 1 - burst);
      });
      fade(rejected, ramp(t, 2.2, 2.5) * (1 - ramp(t, 4, 4.4)));
      const hitRed = 1 - ramp(t, 2.2, 3);
      ringMat.emissive.set(t > 2.2 && hitRed > 0 ? "#e5484d" : TINT);
      filmMat.opacity = 0.15 + (t > 2.2 ? hitRed * 0.5 : 0);

      const g = ramp(t, 4.4, 6.6);
      good.visible = g > 0;
      const p = g < 0.5 ? new THREE.Vector3().lerpVectors(from, at, easeInOut(g * 2)) : new THREE.Vector3().lerpVectors(at, to, easeInOut((g - 0.5) * 2));
      good.position.copy(p);
      good.rotation.y = g * 6;
      fade(good, 1 - ramp(t, 6.6, 6.9));
      goodText.position.copy(good.position).add(new THREE.Vector3(0, 0.3, 0.2));
      fade(goodText, g > 0 ? 1 - ramp(t, 6.6, 6.9) : 0);
      fade(used, ramp(t, 5.4, 5.8));
      const stored = ramp(t, 6.6, 7);
      rims.forEach((r, i) => {
        r.color.set(stored > 0 ? "#5fbf8f" : C.mist);
        r.opacity = 0.4 + stored * 0.6 * (0.6 + 0.4 * Math.sin(time * 5 + i));
      });
      fade(safe, ramp(t, 7, 7.4));
    },
  };
};
