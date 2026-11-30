import * as THREE from "three";
import { UI_ROUTES } from "../facts";
import { C, PRINT_INK, PRINT_PAPER, TEMPER } from "../palette";
import { MONO, SANS, fillRR } from "../panels/kit";
import {
  type BuildExhibit,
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

const TINT = TEMPER[1];
/** The sample client's brand, so the screen reads as their site, not FUSE. */
const BRAND = { bg: "#f3e9dc", ink: "#2b1a10", accent: "#c8873a", deep: "#6b4226" };

interface Part {
  /** Size on the screen and final position (screen-local, centre origin). */
  w: number;
  h: number;
  x: number;
  y: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

/** Prompt → AI core → wireframe parts scatter in depth → each snaps into the frame as hi-fi,
 *  then the finished page is used: a cursor opens a product card. */
export const desainLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 16, TINT));

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), lit(TINT, 1.2));
  core.position.set(-1.95, 3.15, 0.4);
  const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.015, 8, 48), glow(TINT, 0.7));
  coreHalo.position.copy(core.position);
  group.add(core, coreHalo);
  const prompt = label(`“${T.prompt}”`, 2.2, 0.26, { size: 0.5, bg: "rgba(26,34,44,0.9)" });
  prompt.position.set(-1.6, 3.75, 0.4);
  group.add(prompt);
  const routes = label(UI_ROUTES.join("  "), 2.2, 0.2, { size: 0.5, mono: true, color: C.mist });
  routes.position.set(-1.6, 2.6, 0.4);
  group.add(routes);
  const writing = label(T.aiWriting, 1.4, 0.2, { size: 0.6, mono: true, color: "#f0b27a" });
  writing.position.set(-1.95, 2.25, 0.4);
  group.add(writing);

  // The browser frame the parts land in.
  const screen = new THREE.Group();
  screen.position.set(0.75, 1.95, -0.1);
  screen.rotation.y = -0.18;
  const SW = 3.2;
  const SH = 2.15;
  screen.add(box(SW + 0.12, SH + 0.32, 0.08, mat(0x0b1622, { metalness: 0.5, roughness: 0.3 })));
  const bgMat = new THREE.MeshStandardMaterial({ color: 0x0f2238, roughness: 0.6 });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), bgMat);
  bg.position.set(0, -0.08, 0.045);
  screen.add(bg);
  ["#e5484d", "#d9b45e", "#5fbf8f"].forEach((c, i) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: c }));
    dot.position.set(-SW / 2 + 0.1 + i * 0.1, SH / 2 + 0.05, 0.045);
    screen.add(dot);
  });
  const url = label("/  ·  desktop", 1.1, 0.12, { size: 0.65, mono: true, color: C.mist, bg: "rgba(154,169,184,0.12)" });
  url.position.set(-0.6, SH / 2 + 0.05, 0.046);
  screen.add(url);
  group.add(screen);

  const parts: Part[] = [
    {
      w: 3.0, h: 0.2, x: 0, y: 0.86,
      draw: (ctx, w, h) => {
        ctx.fillStyle = BRAND.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = BRAND.ink;
        ctx.font = `800 ${h * 0.5}px ${SANS}`;
        ctx.textBaseline = "middle";
        ctx.fillText("☕ Kopi Senja", 14, h / 2);
        ctx.font = `600 ${h * 0.4}px ${SANS}`;
        ["Menu", "Tentang", "Lokasi"].forEach((s, i) => ctx.fillText(s, w - 300 + i * 96, h / 2));
      },
    },
    {
      w: 1.45, h: 0.78, x: -0.72, y: 0.28,
      draw: (ctx, w, h) => {
        ctx.fillStyle = BRAND.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.font = `800 ${h * 0.2}px ${SANS}`;
        ctx.fillStyle = BRAND.ink;
        ctx.fillText(T.hero[0], 8, h * 0.3);
        ctx.fillStyle = BRAND.accent;
        ctx.fillText(T.hero[1], 8, h * 0.58);
        ctx.font = `500 ${h * 0.08}px ${SANS}`;
        ctx.fillStyle = BRAND.deep;
        ctx.fillText(T.heroSub, 8, h * 0.82);
      },
    },
    {
      w: 0.66, h: 0.2, x: -1.06, y: -0.25,
      draw: (ctx, w, h) => {
        fillRR(ctx, 0, 0, w, h, h / 2, BRAND.deep);
        ctx.fillStyle = "#fff";
        ctx.font = `700 ${h * 0.42}px ${SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(T.cta, w / 2, h / 2);
      },
    },
    {
      w: 1.3, h: 0.9, x: 0.78, y: 0.24,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#d9a066");
        g.addColorStop(1, BRAND.deep);
        fillRR(ctx, 0, 0, w, h, 24, "transparent");
        ctx.fillStyle = g;
        ctx.fill();
        fillRR(ctx, w * 0.33, h * 0.42, w * 0.32, h * 0.36, 12, BRAND.bg);
        ctx.beginPath();
        ctx.arc(w * 0.66, h * 0.58, h * 0.08, -Math.PI / 2, Math.PI / 2);
        ctx.strokeStyle = BRAND.bg;
        ctx.lineWidth = 10;
        ctx.stroke();
        fillRR(ctx, w * 0.28, h * 0.78, w * 0.42, h * 0.05, 6, BRAND.bg);
      },
    },
    ...T.products.map((name, i) => ({
      w: 0.92, h: 0.6, x: -1.03 + i * 1.03, y: -0.66,
      draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        fillRR(ctx, 0, 0, w, h, 16, PRINT_PAPER);
        fillRR(ctx, 10, 10, w - 20, h * 0.42, 12, ["#c8873a", "#6b4226", "#e0b97a"][i]);
        ctx.fillStyle = BRAND.ink;
        ctx.font = `700 ${h * 0.13}px ${SANS}`;
        ctx.fillText(name, 14, h * 0.66);
        ctx.fillStyle = BRAND.accent;
        ctx.font = `700 ${h * 0.1}px ${MONO}`;
        ctx.fillText(["Rp 22.000", "Rp 18.000", "Rp 20.000"][i], 14, h * 0.86);
      },
    })),
  ];

  const pieces = parts.map((p, i) => {
    const geometry = new THREE.BoxGeometry(p.w, p.h, 0.05);
    const skin = new THREE.Mesh(geometry, [
      mat(0xd9cbb5),
      mat(0xd9cbb5),
      mat(0xd9cbb5),
      mat(0xd9cbb5),
      new THREE.MeshStandardMaterial({ map: face(p.w, p.h, p.draw), roughness: 0.5 }),
      mat(0xd9cbb5),
    ]);
    const wire = edges(geometry, "#f0b27a", 1);
    const piece = new THREE.Group();
    piece.add(skin, wire);
    screen.add(piece);
    // Exploded position: pulled forward and fanned out so the depth reads.
    const angle = (i / parts.length) * Math.PI * 2;
    return {
      piece,
      skin,
      wire,
      final: new THREE.Vector3(p.x, p.y - 0.08, 0.08),
      spread: new THREE.Vector3(p.x * 1.15 + Math.cos(angle) * 0.3, p.y * 1.2 + Math.sin(angle) * 0.25, 0.55 + (i % 3) * 0.3),
      spin: new THREE.Euler((i % 2 ? 1 : -1) * 0.5, (i % 3) * 0.4 - 0.4, (i % 2 ? -1 : 1) * 0.25),
    };
  });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow("#ffd9a8", 0.9));
  screen.add(flash);

  const saved = label(T.savedHtml, 2.0, 0.22, { size: 0.55, mono: true, color: "#5fbf8f", bg: "rgba(16,24,32,0.9)" });
  saved.position.set(0.9, 0.5, 0.5);
  group.add(saved);

  // ── Demo: the hi-fi page is clicked and a product card opens ──────────────
  const cursor = new THREE.Group();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 3), new THREE.MeshBasicMaterial({ color: 0x2b1a10, toneMapped: false }));
  arrow.rotation.z = -1.95;
  cursor.add(arrow);
  cursor.position.set(1.0, 0.5, 0.3);
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.01, 6, 26), new THREE.MeshBasicMaterial({ color: 0x2b1a10, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  tap.position.z = 0.28;
  screen.add(cursor, tap);

  const card = new THREE.Group();
  const CW = 1.95;
  const CH2 = 1.12;
  card.position.set(0.15, -0.04, 0.24);
  card.add(box(CW, CH2, 0.03, mat(0xe4ded2, { roughness: 0.6 })));
  const cardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(CW, CH2),
    new THREE.MeshBasicMaterial({ map: face(CW, CH2, (ctx, w, h) => {
      ctx.fillStyle = PRINT_PAPER;
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w * 0.45, h);
      g.addColorStop(0, "#d9a066");
      g.addColorStop(1, BRAND.deep);
      ctx.fillStyle = g;
      ctx.fillRect(w * 0.06, h * 0.1, w * 0.34, h * 0.8);
      // The product itself, so the card reads as a shop detail and not a colour block.
      fillRR(ctx, w * 0.14, h * 0.3, w * 0.12, h * 0.34, 8, PRINT_PAPER);
      ctx.beginPath();
      ctx.arc(w * 0.29, h * 0.47, h * 0.08, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = PRINT_PAPER;
      ctx.lineWidth = 8;
      ctx.stroke();
      fillRR(ctx, w * 0.14, h * 0.66, w * 0.16, h * 0.035, 4, "rgba(244,239,228,0.75)");
      ctx.fillStyle = BRAND.ink;
      ctx.textAlign = "left";
      ctx.font = `800 ${h * 0.16}px ${SANS}`;
      ctx.fillText(T.products[0], w * 0.46, h * 0.3, w * 0.48);
      ctx.font = `600 ${h * 0.11}px ${MONO}`;
      ctx.fillStyle = BRAND.accent;
      ctx.fillText("Rp 22.000", w * 0.46, h * 0.45);
      ctx.fillStyle = "rgba(43,26,16,0.5)";
      ctx.font = `500 ${h * 0.08}px ${SANS}`;
      ctx.fillText(T.heroSub, w * 0.46, h * 0.56, w * 0.46);
      fillRR(ctx, w * 0.46, h * 0.68, w * 0.34, h * 0.18, 12, BRAND.deep);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.font = `700 ${h * 0.09}px ${SANS}`;
      ctx.fillText(T.cta, w * 0.63, h * 0.79);
      ctx.fillStyle = "rgba(43,26,16,0.4)";
      ctx.textAlign = "right";
      ctx.font = `700 ${h * 0.11}px ${SANS}`;
      ctx.fillText("×", w * 0.94, h * 0.16);
    }), toneMapped: false }),
  );
  cardFace.position.z = 0.017;
  card.add(cardFace);
  card.scale.setScalar(0.001);
  screen.add(card);

  const core0 = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const bgFrom = new THREE.Color(0x0f2238);
  const bgTo = new THREE.Color(BRAND.bg);

  return {
    group,
    rest: 12.5,
    duration: 16,
    update(time) {
      const t = loop(time, 16);
      core.rotation.set(time * 0.7, time * 1.1, 0);
      coreHalo.rotation.set(Math.PI / 2 + Math.sin(time) * 0.3, time, 0);
      const thinking = ramp(t, 1, 1.4) * (1 - ramp(t, 9.5, 10.5));
      (core.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + thinking * (1 + Math.sin(time * 9) * 0.5);
      fade(prompt, ramp(t, 0.1, 0.6));
      fade(routes, ramp(t, 0.8, 1.3));
      fade(writing, ramp(t, 1.2, 1.6) * (1 - ramp(t, 9.6, 10.2)));

      // Core position in screen-local space, where the parts are born.
      screen.worldToLocal(core.getWorldPosition(core0));

      pieces.forEach((p, i) => {
        const born = ramp(t, 1.6 + i * 0.18, 2.6 + i * 0.18);
        const place = ramp(t, 4.2 + i * 0.62, 4.95 + i * 0.62);
        const e = easeBack(place);
        tmp.lerpVectors(core0, p.spread, easeInOut(born));
        tmp.y += Math.sin(time * 1.3 + i) * 0.03 * (1 - place);
        p.piece.position.lerpVectors(tmp, p.final, e);
        p.piece.rotation.set(p.spin.x * (1 - e), p.spin.y * (1 - e) + Math.sin(time * 0.6 + i) * 0.1 * (1 - place), p.spin.z * (1 - e));
        p.piece.scale.setScalar(Math.max(0.001, lerp(0.1, 1, easeInOut(born))));
        p.piece.visible = born > 0;
        fade(p.skin, ramp(t, 4.5 + i * 0.62, 5 + i * 0.62));
        fade(p.wire, 1 - ramp(t, 4.8 + i * 0.62, 5.2 + i * 0.62));
      });

      // A flash where the latest part lands.
      const landed = pieces.findLastIndex((_, i) => t >= 4.95 + i * 0.62);
      const since = landed >= 0 ? t - (4.95 + landed * 0.62) : 9;
      flash.visible = since < 0.35;
      if (flash.visible) {
        const p = parts[landed];
        flash.position.set(p.x, p.y - 0.08, 0.12);
        flash.scale.set(p.w + 0.2, p.h + 0.2, 1);
        (flash.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - since / 0.35);
      }

      bgMat.color.lerpColors(bgFrom, bgTo, ramp(t, 9.6, 10.6));
      screen.rotation.y = -0.18 + Math.sin(ramp(t, 10.6, 15) * Math.PI) * 0.22;
      fade(saved, ramp(t, 10.8, 11.3));

      // Demo: the visitor's cursor opens the first product on the finished page.
      const reach = easeInOut(ramp(t, 11.4, 12.2));
      cursor.visible = t > 11.4 && t < 13.2;
      cursor.position.set(lerp(1.0, -1.03, reach), lerp(0.5, -0.6, reach), 0.3);
      const click = ramp(t, 12.3, 12.7);
      tap.visible = click > 0 && click < 1;
      tap.position.set(cursor.position.x, cursor.position.y, 0.28);
      tap.scale.setScalar(lerp(0.4, 1.7, click));
      (tap.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - click);
      const open = easeBack(ramp(t, 12.5, 13.2));
      card.scale.setScalar(Math.max(0.001, open));
      card.visible = open > 0.01;
      fade(card, 1 - ramp(t, 15.3, 15.9));
    },
  };
};

/** Browser → server → database; attacks hit the trust boundary and STRIDE mitigations light up. */
export const desainRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 12, TINT));

  // The style guide the design stage hands over: palette and type on a board.
  const guide = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = PRINT_PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h * 0.15);
    ctx.fillStyle = PRINT_INK;
    ctx.font = `800 ${h * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("STYLE", w * 0.08, h * 0.105);
    [BRAND.bg, BRAND.accent, BRAND.deep, BRAND.ink].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(w * (0.08 + i * 0.22), h * 0.24, w * 0.18, h * 0.16);
    });
    ctx.fillStyle = BRAND.ink;
    ctx.font = `800 ${h * 0.24}px ${SANS}`;
    ctx.fillText("Aa", w * 0.08, h * 0.62);
    ctx.fillStyle = BRAND.accent;
    ctx.font = `500 ${h * 0.24}px ${SANS}`;
    ctx.fillText("Aa", w * 0.4, h * 0.62);
    ctx.fillStyle = "rgba(43,26,16,0.55)";
    ctx.font = `600 ${h * 0.045}px ${MONO}`;
    ctx.fillText("800 / 700", w * 0.08, h * 0.78);
    ctx.fillText("500 / 400", w * 0.08, h * 0.87);
  });
  group.add(guide);
  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });

  const browser = new THREE.Group();
  browser.position.set(-1.85, 0.25, 0.2);
  const monitor = box(0.95, 0.62, 0.06, steel);
  monitor.position.y = 1.05;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.52), lit(0x86ace0, 0.6));
  glass.position.set(0, 1.05, 0.035);
  const stand = box(0.08, 0.6, 0.08, steel);
  stand.position.y = 0.45;
  browser.add(monitor, glass, stand);
  group.add(browser);

  const server = new THREE.Group();
  server.position.set(0.25, 0.25, -0.1);
  const leds: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const unit = box(0.75, 0.34, 0.65, steel);
    unit.position.y = 0.2 + i * 0.38;
    server.add(unit);
    const led = lit("#5fbf8f", 1.5);
    leds.push(led);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), led);
    dot.position.set(0.28, 0.2 + i * 0.38, 0.33);
    server.add(dot);
  }
  group.add(server);

  const db = new THREE.Group();
  db.position.set(1.85, 0.25, -0.1);
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 32), steel);
    disk.position.y = 0.15 + i * 0.28;
    db.add(disk);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 40), glow(TINT, 0.8));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.27 + i * 0.28;
    db.add(rim);
  }
  group.add(db);

  const names = [
    ["Browser", -1.85, 1.65],
    ["Next.js", 0.25, 1.6],
    ["PostgreSQL", 1.85, 1.3],
  ] as const;
  names.forEach(([n, x, y]) => {
    const l = label(n, 1.1, 0.2, { size: 0.65, weight: 700 });
    l.position.set(x, y, 0.4);
    group.add(l);
  });

  // Links and the packets that run along them.
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, 1.25, 0.2),
    new THREE.Vector3(-0.2, 0.9, 0.0),
    new THREE.Vector3(0.6, 0.85, 0.0),
    new THREE.Vector3(1.5, 0.75, -0.1),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.02, 6), glow(C.mist, 0.5)));
  const packets = [0, 1, 2].map(() => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), glow("#e6f0f8", 1));
    group.add(p);
    return p;
  });

  // Trust boundary around server + database.
  const boundaryGeometry = new THREE.BoxGeometry(2.7, 1.9, 1.5);
  const boundary = new THREE.LineSegments(
    new THREE.EdgesGeometry(boundaryGeometry),
    new THREE.LineDashedMaterial({ color: "#e5484d", dashSize: 0.12, gapSize: 0.08, transparent: true, toneMapped: false }),
  );
  boundary.computeLineDistances();
  boundary.position.set(1.05, 1.2, -0.1);
  group.add(boundary);
  const shieldMat = glow("#e5484d", 0.0);
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.9), shieldMat);
  shield.rotation.y = Math.PI / 2;
  shield.position.set(-0.3, 1.2, -0.1);
  group.add(shield);
  const bLabel = label(T.boundary, 1.3, 0.18, { size: 0.65, mono: true, color: "#e5484d" });
  bLabel.position.set(1.05, 2.3, 0.4);
  group.add(bLabel);

  // Four attacks (STRIDE), one after another.
  const attacks = T.stride.map((name, i) => {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 12), lit("#e5484d", 1.2));
    dart.rotation.z = -Math.PI / 2;
    group.add(dart);
    const row = new THREE.Group();
    const threat = label(name, 1.15, 0.2, { size: 0.62, color: "#f0888b", mono: true, align: "left" });
    const fix = label(`✓ ${T.mitigations[i]}`, 1.5, 0.2, { size: 0.6, color: "#5fbf8f", align: "left" });
    threat.position.x = -0.55;
    fix.position.x = 0.85;
    row.add(threat, fix);
    row.position.set(-1.2 + (i % 2) * 2.6, 3.55 - Math.floor(i / 2) * 0.32, 0.3);
    group.add(row);
    return { dart, row, y: 0.75 + i * 0.32 };
  });

  return {
    group,
    rest: 10.5,
    duration: 12,
    update(time) {
      const t = loop(time, 12);
      packets.forEach((p, i) => {
        p.position.copy(path.getPointAt(((time * 0.35 + i / 3) % 1 + 1) % 1));
      });
      leds.forEach((led, i) => {
        led.emissiveIntensity = 0.8 + Math.max(0, Math.sin(time * 6 + i * 2)) * 1.4;
      });
      (boundary.material as THREE.LineDashedMaterial).opacity = ramp(t, 0.4, 1);

      let hit = 0;
      attacks.forEach((a, i) => {
        const start = 1.6 + i * 1.8;
        const go = ramp(t, start, start + 0.7);
        const back = ramp(t, start + 0.7, start + 1.4);
        a.dart.visible = go > 0 && back < 1;
        const x = go < 1 ? lerp(-2.9, -0.36, easeInOut(go)) : lerp(-0.36, -1.6, back);
        a.dart.position.set(x, a.y + (go >= 1 ? back * 0.6 : 0), lerp(0.9, 0, go));
        a.dart.rotation.z = go < 1 ? -Math.PI / 2 : Math.PI / 2 + back * 2;
        fade(a.dart, 1 - back);
        if (t >= start + 0.7 && t < start + 1.1) hit = Math.max(hit, 1 - (t - start - 0.7) / 0.4);
        fade(a.row, ramp(t, start + 0.7, start + 1));
      });
      shieldMat.opacity = 0.05 + hit * 0.5;
      fade(bLabel, ramp(t, 0.6, 1.2));
    },
  };
};
