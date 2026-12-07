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
const COPPER = "#d08a4e";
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

/** Vector cup mark painted directly on canvas (replaces OS-dependent emoji). */
function paintCupLogo(ctx: CanvasRenderingContext2D, x: number, cy: number, s: number) {
  ctx.save();
  fillRR(ctx, x, cy - s * 0.42, s * 0.78, s * 0.68, s * 0.16, BRAND.deep);
  ctx.beginPath();
  ctx.arc(x + s * 0.78, cy - s * 0.08, s * 0.18, -Math.PI / 2, Math.PI / 2);
  ctx.strokeStyle = BRAND.deep;
  ctx.lineWidth = Math.max(2, s * 0.11);
  ctx.stroke();
  fillRR(ctx, x - s * 0.08, cy + s * 0.3, s * 0.94, s * 0.11, s * 0.05, BRAND.accent);
  ctx.restore();
}

/** Grounded uiPlan console -> wireframe parts fan out -> snap into a monitor on a stand as clickable hi-fi HTML. */
export const desainLeft: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 16, TINT));

  // The style guide belongs on the UI design side (moved from desainRight).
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

  const steel = mat(0x23384d, { metalness: 0.62, roughness: 0.32 });
  const darkSteel = mat(0x0d1825, { metalness: 0.55, roughness: 0.38 });

  // Grounded uiPlan Role & Route Blueprint Console on the left of the plinth (replaces generic AI orb).
  const uiConsole = new THREE.Group();
  uiConsole.position.set(-1.76, 0.24, 0.16);
  for (const sx of [-0.46, 0.46]) {
    const leg = box(0.06, 1.48, 0.08, steel);
    leg.position.set(sx, 0.74, -0.06);
    const pad = box(0.16, 0.03, 0.22, darkSteel);
    pad.position.set(sx, 0.015, -0.06);
    uiConsole.add(leg, pad);
  }
  const consoleCross = box(1.0, 0.05, 0.06, steel);
  consoleCross.position.set(0, 0.68, -0.06);
  uiConsole.add(consoleCross);

  const planHead = new THREE.Group();
  planHead.position.set(0, 1.62, 0.02);
  planHead.rotation.x = -0.18;
  planHead.rotation.y = 0.2;
  planHead.add(box(1.52, 1.18, 0.07, darkSteel));
  const planFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.08),
    new THREE.MeshBasicMaterial({
      map: face(1.42, 1.08, (ctx, w, h) => {
        ctx.fillStyle = "#11243a";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = COPPER;
        ctx.fillRect(0, 0, w, h * 0.055);
        ctx.fillStyle = C.mist;
        ctx.font = `700 ${h * 0.078}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillText("UI PLAN · ROLES & ROUTES", w * 0.06, h * 0.16, w * 0.88);
        ctx.fillStyle = PRINT_INK;
        ctx.font = `700 ${h * 0.088}px ${SANS}`;
        ctx.fillText(`“${T.prompt}”`, w * 0.06, h * 0.31, w * 0.88);
        fillRR(ctx, w * 0.06, h * 0.4, w * 0.88, h * 0.22, 8, "rgba(208,138,78,0.14)");
        ctx.fillStyle = COPPER;
        ctx.font = `700 ${h * 0.072}px ${MONO}`;
        ctx.fillText("Guest", w * 0.1, h * 0.5);
        ctx.fillStyle = PRINT_INK;
        ctx.fillText(UI_ROUTES.slice(0, 3).join("  "), w * 0.34, h * 0.5, w * 0.56);
        fillRR(ctx, w * 0.06, h * 0.67, w * 0.88, h * 0.22, 8, "rgba(134,172,224,0.14)");
        ctx.fillStyle = "#86ace0";
        ctx.fillText("Admin", w * 0.1, h * 0.77);
        ctx.fillStyle = PRINT_INK;
        ctx.fillText(UI_ROUTES.slice(3).join("  "), w * 0.34, h * 0.77, w * 0.56);
      }),
      toneMapped: false,
    }),
  );
  planFace.position.z = 0.038;
  const writing = label(T.aiWriting, 1.36, 0.16, { size: 0.62, mono: true, color: "#f0b27a", bg: "rgba(16,24,32,0.92)" });
  writing.position.set(0, -0.7, 0.06);
  const pulseRim = box(1.56, 0.03, 0.08, lit(TINT, 0.8));
  pulseRim.position.set(0, 0.6, 0);
  planHead.add(planFace, writing, pulseRim);
  uiConsole.add(planHead);
  group.add(uiConsole);

  const spawnPort = new THREE.Object3D();
  spawnPort.position.set(0.55, 0.1, 0.18);
  planHead.add(spawnPort);

  // Desktop browser frame mounted on a machined monitor neck + plinth base stand.
  const monitorStand = new THREE.Group();
  monitorStand.userData.monitorStand = true;
  monitorStand.position.set(0.82, 0.24, -0.1);
  const standFoot = box(1.36, 0.05, 0.68, darkSteel);
  standFoot.position.set(0, 0.025, 0.02);
  const standNeck = box(0.24, 0.72, 0.14, steel);
  standNeck.position.set(0, 0.38, -0.08);
  const savedDock = box(2.14, 0.22, 0.08, darkSteel);
  savedDock.position.set(0, 0.16, 0.32);
  const saved = label(T.savedHtml, 2.04, 0.18, { size: 0.58, mono: true, color: "#5fbf8f" });
  saved.position.set(0, 0.16, 0.365);
  monitorStand.add(standFoot, standNeck, savedDock, saved);
  group.add(monitorStand);

  const screen = new THREE.Group();
  screen.position.set(0.82, 2.02, -0.08);
  screen.rotation.y = -0.18;
  const SW = 3.2;
  const SH = 2.15;
  screen.add(box(SW + 0.14, SH + 0.34, 0.09, darkSteel));
  const bgMat = new THREE.MeshStandardMaterial({ color: 0x0f2238, roughness: 0.6 });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), bgMat);
  bg.position.set(0, -0.08, 0.048);
  screen.add(bg);
  ["#e5484d", "#d9b45e", "#5fbf8f"].forEach((c, i) => {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: c }));
    dot.position.set(-SW / 2 + 0.1 + i * 0.1, SH / 2 + 0.05, 0.049);
    screen.add(dot);
  });
  const url = label("/  ·  desktop", 1.1, 0.12, { size: 0.65, mono: true, color: C.mist, bg: "rgba(154,169,184,0.12)" });
  url.position.set(-0.6, SH / 2 + 0.05, 0.05);
  screen.add(url);
  group.add(screen);

  const parts: Part[] = [
    {
      w: 3.0,
      h: 0.2,
      x: 0,
      y: 0.86,
      draw: (ctx, w, h) => {
        ctx.fillStyle = BRAND.bg;
        ctx.fillRect(0, 0, w, h);
        paintCupLogo(ctx, 14, h * 0.5, h * 0.52);
        ctx.fillStyle = BRAND.ink;
        ctx.font = `800 ${h * 0.48}px ${SANS}`;
        ctx.textBaseline = "middle";
        ctx.fillText("Kopi Senja", 14 + h * 0.62, h / 2);
        ctx.font = `600 ${h * 0.4}px ${SANS}`;
        ["Menu", "Tentang", "Lokasi"].forEach((s, i) => ctx.fillText(s, w - 300 + i * 96, h / 2));
      },
    },
    {
      w: 1.45,
      h: 0.78,
      x: -0.72,
      y: 0.28,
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
      w: 0.66,
      h: 0.2,
      x: -1.06,
      y: -0.25,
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
      w: 1.3,
      h: 0.9,
      x: 0.78,
      y: 0.24,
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
      w: 0.92,
      h: 0.6,
      x: -1.03 + i * 1.03,
      y: -0.66,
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

  const sideShell = mat(0x1b2b3c, { roughness: 0.45, metalness: 0.25 });
  const pieces = parts.map((p, i) => {
    const geometry = new THREE.BoxGeometry(p.w, p.h, 0.05);
    const skin = new THREE.Mesh(geometry, [
      sideShell,
      sideShell,
      sideShell,
      sideShell,
      new THREE.MeshStandardMaterial({ map: face(p.w, p.h, p.draw), roughness: 0.5 }),
      sideShell,
    ]);
    const wire = edges(geometry, "#f0b27a", 1);
    const piece = new THREE.Group();
    piece.add(skin, wire);
    screen.add(piece);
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

  // Demo: the hi-fi page is clicked and a product card opens.
  const cursor = new THREE.Group();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 3), new THREE.MeshBasicMaterial({ color: 0x2b1a10, toneMapped: false }));
  arrow.rotation.z = -1.95;
  cursor.add(arrow);
  cursor.position.set(1.0, 0.5, 0.3);
  const tap = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.01, 6, 26),
    new THREE.MeshBasicMaterial({ color: 0x2b1a10, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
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
        g.addColorStop(0, "#d9a066");
        g.addColorStop(1, BRAND.deep);
        ctx.fillStyle = g;
        ctx.fillRect(w * 0.06, h * 0.1, w * 0.34, h * 0.8);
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
  const bgFrom = new THREE.Color(0x0f2238);
  const bgTo = new THREE.Color(BRAND.bg);

  return {
    group,
    rest: 12.5,
    duration: 16,
    hotspots: [{ object: uiConsole, id: "ui-plan" }],
    update(time) {
      const t = loop(time, 16);
      const thinking = ramp(t, 1, 1.4) * (1 - ramp(t, 9.5, 10.5));
      (pulseRim.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + thinking * (1.2 + Math.sin(time * 9) * 0.45);
      fade(writing, ramp(t, 1.1, 1.6) * (1 - ramp(t, 9.6, 10.2)));

      screen.worldToLocal(spawnPort.getWorldPosition(port0));

      pieces.forEach((p, i) => {
        const born = ramp(t, 1.6 + i * 0.18, 2.6 + i * 0.18);
        const place = ramp(t, 4.2 + i * 0.62, 4.95 + i * 0.62);
        const e = easeBack(place);
        tmp.lerpVectors(port0, p.spread, easeInOut(born));
        tmp.y += Math.sin(time * 1.3 + i) * 0.03 * (1 - place);
        p.piece.position.lerpVectors(tmp, p.final, e);
        p.piece.rotation.set(p.spin.x * (1 - e), p.spin.y * (1 - e) + Math.sin(time * 0.6 + i) * 0.1 * (1 - place), p.spin.z * (1 - e));
        p.piece.scale.setScalar(Math.max(0.001, lerp(0.1, 1, easeInOut(born))));
        p.piece.visible = born > 0;
        fade(p.skin, ramp(t, 4.5 + i * 0.62, 5 + i * 0.62));
        fade(p.wire, 1 - ramp(t, 4.8 + i * 0.62, 5.2 + i * 0.62));
      });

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
      fade(saved, 0.2 + 0.8 * ramp(t, 10.8, 11.3));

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

/** Browser -> physical trust-boundary gate -> Next.js -> PostgreSQL; STRIDE attacks shatter & light a framed matrix board. */
export const desainRight: BuildExhibit = (T, title) => {
  const group = new THREE.Group();
  group.add(plinth(5, 2.2, TINT));
  group.add(plaque(title, 12, TINT));

  // Dedicated STRIDE threat-model board on the architecture side.
  const strideSheet = displayBoard(1.15, 0.95, TINT, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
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
      ctx.fillStyle = "#1b2533";
      ctx.font = `600 ${h * 0.038}px ${SANS}`;
      ctx.fillText(T.mitigations[i], w * 0.08, y + h * 0.055, w * 0.72);
      ctx.fillStyle = "#5fbf8f";
      ctx.font = `800 ${h * 0.058}px ${SANS}`;
      ctx.fillText("✓", w * 0.86, y + h * 0.02);
      ctx.fillStyle = "rgba(27,37,51,0.12)";
      ctx.fillRect(w * 0.08, y + h * 0.082, w * 0.84, h * 0.008);
    });
  });
  group.add(strideSheet);

  const steel = mat(0x23384d, { metalness: 0.6, roughness: 0.3 });
  const darkSteel = mat(0x0d1825, { metalness: 0.55, roughness: 0.38 });

  const browser = new THREE.Group();
  browser.position.set(-1.88, 0.25, 0.18);
  const bFoot = box(0.46, 0.04, 0.34, darkSteel);
  bFoot.position.y = 0.02;
  const monitor = box(0.95, 0.62, 0.06, steel);
  monitor.position.y = 1.05;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.52), lit(0x86ace0, 0.6));
  glass.position.set(0, 1.05, 0.035);
  const stand = box(0.09, 0.72, 0.08, steel);
  stand.position.y = 0.38;
  const bTag = box(0.95, 0.2, 0.05, darkSteel);
  bTag.position.set(0, 1.48, 0.01);
  const bName = label("Browser", 0.9, 0.16, { size: 0.68, weight: 700 });
  bName.position.set(0, 1.48, 0.04);
  browser.add(bFoot, monitor, glass, stand, bTag, bName);
  group.add(browser);

  const server = new THREE.Group();
  server.position.set(0.38, 0.25, -0.06);
  const sChassis = box(0.84, 1.24, 0.72, darkSteel);
  sChassis.position.y = 0.62;
  server.add(sChassis);
  const leds: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i += 1) {
    const unit = box(0.76, 0.32, 0.68, steel);
    unit.position.y = 0.24 + i * 0.38;
    server.add(unit);
    const led = lit("#5fbf8f", 1.5);
    leds.push(led);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), led);
    dot.position.set(0.28, 0.24 + i * 0.38, 0.35);
    server.add(dot);
  }
  const sTag = box(0.84, 0.2, 0.06, darkSteel);
  sTag.position.set(0, 1.36, 0.33);
  const sName = label("Next.js", 0.8, 0.16, { size: 0.68, weight: 700 });
  sName.position.set(0, 1.36, 0.365);
  server.add(sTag, sName);
  group.add(server);

  const db = new THREE.Group();
  db.position.set(1.88, 0.25, -0.06);
  const dbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 28), darkSteel);
  dbBase.position.y = 0.03;
  db.add(dbBase);
  for (let i = 0; i < 3; i += 1) {
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 32), steel);
    disk.position.y = 0.18 + i * 0.28;
    db.add(disk);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 6, 40), glow(TINT, 0.8));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.3 + i * 0.28;
    db.add(rim);
  }
  const dbTag = box(0.98, 0.2, 0.05, darkSteel);
  dbTag.position.set(0, 1.16, 0.34);
  const dbName = label("PostgreSQL", 0.94, 0.16, { size: 0.64, weight: 700 });
  dbName.position.set(0, 1.16, 0.37);
  db.add(dbTag, dbName);
  group.add(db);

  // Links and the packets that run along them.
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.42, 1.2, 0.18),
    new THREE.Vector3(-0.52, 1.0, 0.05),
    new THREE.Vector3(0.38, 0.88, -0.02),
    new THREE.Vector3(1.52, 0.78, -0.06),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.022, 8), glow(C.mist, 0.55)));
  const packets = [0, 1, 2].map(() => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), glow("#e6f0f8", 1));
    group.add(p);
    return p;
  });

  // Physical Trust-Boundary Security Gate anchored on the plinth between Browser and Server+DB.
  const trustGate = new THREE.Group();
  trustGate.userData.trustGate = true;
  trustGate.position.set(-0.52, 0.24, -0.02);
  for (const gz of [-0.74, 0.74]) {
    const pillar = box(0.09, 1.98, 0.09, steel);
    pillar.position.set(0, 0.99, gz);
    const foot = box(0.2, 0.04, 0.2, darkSteel);
    foot.position.set(0, 0.02, gz);
    trustGate.add(pillar, foot);
  }
  const threshold = box(0.14, 0.025, 1.58, lit("#e5484d", 0.65));
  threshold.position.set(0, 0.014, 0);
  const gateHeader = box(0.16, 0.24, 1.62, darkSteel);
  gateHeader.position.set(0, 2.04, 0);
  const bLabelFront = label(T.boundary.toUpperCase(), 1.38, 0.17, { size: 0.64, mono: true, color: "#f0888b", weight: 700 });
  bLabelFront.position.set(0, 2.04, 0.82);
  const gateCross = box(1.42, 0.22, 0.06, darkSteel);
  gateCross.position.set(0, 2.04, 0.78);
  const shieldMat = glow("#e5484d", 0.12);
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.88), shieldMat);
  shield.rotation.y = Math.PI / 2;
  shield.position.set(0, 0.96, 0);
  trustGate.add(threshold, gateHeader, gateCross, bLabelFront, shield);
  group.add(trustGate);

  // Framed STRIDE Telemetry Matrix Board mounted on twin rear stanchions (replaces floating text rows).
  const strideBoard = new THREE.Group();
  strideBoard.userData.strideBoard = true;
  strideBoard.position.set(0.25, 0, -0.36);
  for (const sx of [-1.6, 1.6]) {
    const post = box(0.07, 2.95, 0.07, steel);
    post.position.set(sx, 1.72, -0.06);
    const pad = box(0.18, 0.04, 0.2, darkSteel);
    pad.position.set(sx, 0.26, -0.06);
    strideBoard.add(post, pad);
  }
  const matrixPanel = box(4.42, 0.92, 0.07, darkSteel);
  matrixPanel.position.set(0, 3.16, 0);
  const matrixTrim = box(4.46, 0.03, 0.09, glow(TINT, 0.85));
  matrixTrim.position.set(0, 3.63, 0.01);
  strideBoard.add(matrixPanel, matrixTrim);
  group.add(strideBoard);

  const attacks = T.stride.map((name, i) => {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 12), lit("#e5484d", 1.2));
    dart.rotation.z = -Math.PI / 2;
    group.add(dart);

    const col = i % 2;
    const r = Math.floor(i / 2);
    const cellX = -1.08 + col * 2.16;
    const cellY = 3.36 - r * 0.38;
    const cellSlot = box(2.04, 0.3, 0.03, steel);
    cellSlot.position.set(cellX, cellY, 0.035);
    const statusMat = lit("#3b4d5e", 0.25);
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
    return { dart, row, statusMat, y: 0.72 + i * 0.32 };
  });

  return {
    group,
    rest: 10.5,
    duration: 12,
    hotspots: [{ object: trustGate, id: "stride-gate" }],
    update(time) {
      const t = loop(time, 12);
      packets.forEach((p, i) => {
        p.position.copy(path.getPointAt(((time * 0.35 + i / 3) % 1 + 1) % 1));
      });
      leds.forEach((led, i) => {
        led.emissiveIntensity = 0.8 + Math.max(0, Math.sin(time * 6 + i * 2)) * 1.4;
      });

      let hit = 0;
      attacks.forEach((a, i) => {
        const start = 1.6 + i * 1.8;
        const go = ramp(t, start, start + 0.7);
        const back = ramp(t, start + 0.7, start + 1.4);
        a.dart.visible = go > 0 && back < 1;
        const x = go < 1 ? lerp(-2.85, -0.58, easeInOut(go)) : lerp(-0.58, -1.75, back);
        a.dart.position.set(x, a.y + (go >= 1 ? back * 0.55 : 0), lerp(0.75, 0, go));
        a.dart.rotation.z = go < 1 ? -Math.PI / 2 : Math.PI / 2 + back * 2;
        fade(a.dart, 1 - back);
        if (t >= start + 0.7 && t < start + 1.1) hit = Math.max(hit, 1 - (t - start - 0.7) / 0.4);
        const mitigated = ramp(t, start + 0.7, start + 1.05);
        fade(a.row, 0.22 + 0.78 * mitigated);
        a.statusMat.color.set(mitigated > 0.5 ? "#5fbf8f" : go > 0 ? "#e5484d" : "#3b4d5e");
        a.statusMat.emissive.set(mitigated > 0.5 ? "#5fbf8f" : go > 0 ? "#e5484d" : "#3b4d5e");
        a.statusMat.emissiveIntensity = 0.3 + 1.3 * Math.max(go * (1 - mitigated), mitigated);
      });
      shieldMat.opacity = 0.1 + hit * 0.55;
      fade(bLabelFront, 0.35 + 0.65 * ramp(t, 0.4, 1.1));
    },
  };
};
