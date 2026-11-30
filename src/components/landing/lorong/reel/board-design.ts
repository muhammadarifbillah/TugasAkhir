/**
 * Stage 2 — a hi-fi coffee-shop screen assembled component by component on a
 * design canvas, with a component rail on the left ticking off each part.
 */
import {
  BOARD_BOT,
  BOARD_TOP,
  C,
  M,
  W,
  box,
  measure,
  mono,
  out,
  rule,
  sans,
  span,
  type Frame,
  type Ink,
} from "./kit";

type Ctx = Frame["ctx"];

const PX = M + 232;
const PY = 252;
const PW = W - M - PX;
const PH = 312;
const RAIL = M + 208;

const HEAD = 44;
const HERO = 104;
const MENU = 92;
const FOOT = 38;
const CART = 34;

const HEAD_Y = PY;
const HERO_Y = HEAD_Y + HEAD;
const MENU_Y = HERO_Y + HERO;
const FOOT_Y = MENU_Y + MENU;
const CART_Y = FOOT_Y + FOOT;

const CARD_W = 285;
const CARD_GAP = 16;
const CARD_H = 78;

interface Plate {
  components: string;
  rows: [string, string, string, string, string];
  nav: [string, string, string, string];
  cta: string;
  total: string;
  amount: string;
  prices: [string, string, string];
  cols: { title: string; links: [string, string] }[];
  ready: string;
  canvas: string;
}

const TEXT: Record<"id" | "en", Plate> = {
  id: {
    components: "KOMPONEN",
    rows: ["Header", "Hero", "Grid menu", "Bar pesanan", "Footer"],
    nav: ["Menu", "Tentang", "Lokasi", "Kontak"],
    cta: "Pesan",
    total: "Total",
    amount: "Rp 84.000",
    prices: ["Rp 25.000", "Rp 22.000", "Rp 18.000"],
    cols: [
      { title: "Menu", links: ["Kopi", "Teh"] },
      { title: "Bantuan", links: ["Kirim", "FAQ"] },
      { title: "Ikuti", links: ["IG", "WA"] },
    ],
    ready: "HI-FI SIAP",
    canvas: "HI-FI · 1280",
  },
  en: {
    components: "COMPONENTS",
    rows: ["Header", "Hero", "Menu grid", "Cart bar", "Footer"],
    nav: ["Menu", "About", "Find us", "Contact"],
    cta: "Order",
    total: "Total",
    amount: "Rp 84.000",
    prices: ["Rp 25.000", "Rp 22.000", "Rp 18.000"],
    cols: [
      { title: "Menu", links: ["Coffee", "Tea"] },
      { title: "Help", links: ["Shipping", "FAQ"] },
      { title: "Follow", links: ["IG", "WA"] },
    ],
    ready: "HI-FI READY",
    canvas: "HI-FI · 1280",
  },
};

const STEPS = [
  { at: 1, land: 1.5, end: 2.2, x: PX, y: HEAD_Y, w: PW, h: HEAD },
  { at: 2.2, land: 2.7, end: 3.6, x: PX, y: HERO_Y, w: PW, h: HERO },
  { at: 3.6, land: 4.1, end: 5.2, x: PX, y: MENU_Y, w: PW, h: MENU },
  { at: 5.2, land: 5.7, end: 6.4, x: PX, y: CART_Y, w: PW, h: CART },
  { at: 6.4, land: 6.9, end: 7.6, x: PX, y: FOOT_Y, w: PW, h: FOOT },
];

/** Fade-in and drop offset for the piece that owns `step`. */
function land(t: number, step: number) {
  const s = STEPS[step];
  return { a: span(t, s.land, s.land + 0.2), dy: (1 - out(span(t, s.land, s.land + 0.4))) * -14 };
}

function grid(ctx: Ctx) {
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = C.surface;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = PX; x < PX + PW; x += 40) {
    ctx.moveTo(x + 0.5, BOARD_TOP);
    ctx.lineTo(x + 0.5, BOARD_BOT);
  }
  for (let y = BOARD_TOP; y < BOARD_BOT; y += 40) {
    ctx.moveTo(PX, y + 0.5);
    ctx.lineTo(PX + PW, y + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

function page(ctx: Ctx, a: number) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a * 0.5;
  ctx.fillStyle = C.surface;
  ctx.fillRect(PX, PY, PW, PH);
  ctx.globalAlpha = a * 0.6;
  ctx.strokeStyle = C.slate;
  ctx.lineWidth = 1;
  ctx.strokeRect(PX + 0.5, PY + 0.5, PW - 1, PH - 1);
  ctx.restore();
}

/** Drafting guide: dashed box plus dimension ticks on the left and top edges. */
function dimension(ctx: Ctx, x: number, y: number, w: number, h: number, a: number) {
  if (a <= 0) return;
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.globalAlpha = a * 0.7;
  ctx.strokeStyle = C.crimson;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();

  const d = a * 0.55;
  rule(ctx, x - 9, y, x - 9, y + h, C.crimson, d);
  rule(ctx, x - 13, y, x - 5, y, C.crimson, d);
  rule(ctx, x - 13, y + h, x - 5, y + h, C.crimson, d);
  rule(ctx, x, y - 9, x + w, y - 9, C.crimson, d);
  rule(ctx, x, y - 13, x, y - 5, C.crimson, d);
  rule(ctx, x + w, y - 13, x + w, y - 5, C.crimson, d);
}

function check(ctx: Ctx, x: number, y: number, s: number, a: number) {
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = C.slate;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  ctx.restore();
  if (a <= 0) return;
  rule(ctx, x + 3, y + 6.5, x + 5.5, y + 9, C.crimson, a, 2);
  rule(ctx, x + 5.5, y + 9, x + 10.5, y + 3.5, C.crimson, a, 2);
}

function cartGlyph(ctx: Ctx, x: number, y: number, a: number) {
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  ctx.strokeStyle = C.mist;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + 12, y + 4);
  ctx.lineTo(x + 10.5, y + 14);
  ctx.lineTo(x + 1.5, y + 14);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 6, y + 4, 2.6, Math.PI, 0);
  ctx.stroke();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(x + 12, y, 4, 4);
  ctx.restore();
}

/** Takeaway cup: paper body, crimson sleeve, mist lid. */
function cup(ctx: Ctx, cx: number, top: number, a: number, s: number) {
  const w = 44 * s;
  const h = 46 * s;
  const lid = 7 * s;
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, top + lid);
  ctx.lineTo(cx + w / 2, top + lid);
  ctx.lineTo(cx + w * 0.41, top + h);
  ctx.lineTo(cx - w * 0.41, top + h);
  ctx.closePath();
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = C.crimson;
  ctx.fillRect(cx - w, top + h * 0.52, w * 2, 10 * s);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.mist;
  ctx.fillRect(cx - w / 2 - 3 * s, top, w + 6 * s, lid);
  ctx.restore();
}

function rail(f: Frame, plate: Plate) {
  const { ctx, t } = f;
  mono(ctx, plate.components, M, 250, { size: 9, color: C.slate, tracking: 2, alpha: 0.9 });

  plate.rows.forEach((row, i) => {
    const y = 264 + i * 46;
    const tick = span(t, STEPS[i].end - 0.15, STEPS[i].end);
    const hot = f.hot(y + 22);
    const on = tick > 0.5;

    mono(ctx, String(i + 1).padStart(2, "0"), M, y + 24, { size: 9, color: C.slate, alpha: 0.85 });
    mono(ctx, row, M + 28, y + 24, {
      size: 11,
      color: hot > 0.35 || on ? C.paper : C.mist,
      tracking: 1,
      alpha: on ? 1 : 0.62,
    });
    check(ctx, M + 176, y + 12, 13, tick);
    rule(ctx, M, y + 38, RAIL, y + 38, C.surface, 0.9);
    if (hot > 0.15) rule(ctx, M, y + 6, M + 20, y + 6, C.crimson, hot);
  });

  const done = STEPS.filter((s) => t >= s.end).length;
  mono(ctx, `${String(done).padStart(2, "0")} / 05`, M, 548, { size: 9, color: C.slate, tracking: 1.6, alpha: 0.8 });
}

function header(ctx: Ctx, plate: Plate, t: number) {
  const { a, dy } = land(t, 0);
  if (a <= 0) return;
  const y = HEAD_Y + dy;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(PX + 16, y + 15, 14, 14);
  ctx.restore();

  sans(ctx, "KOPI", PX + 38, y + 27, { size: 13, weight: 600, color: C.paper, alpha: a });
  plate.nav.forEach((word, i) => {
    mono(ctx, word, PX + 120 + i * 74, y + 26, { size: 10, color: C.mist, tracking: 1, alpha: a * 0.85 });
  });
  cartGlyph(ctx, PX + PW - 30, y + 16, a);
  rule(ctx, PX, y + HEAD, PX + PW, y + HEAD, C.slate, a * 0.4);
}

function hero(ctx: Ctx, plate: Plate, lines: readonly string[], t: number) {
  const { a, dy } = land(t, 1);
  if (a <= 0) return;
  const y = HERO_Y + dy;

  lines.forEach((line, i) => {
    sans(ctx, line, PX + 22, y + 38 + i * 30, { size: 30, weight: 600, color: C.paper, alpha: a });
  });

  const ink: Ink = { size: 10, weight: 600, color: C.paper, tracking: 1.2 };
  const bw = measure(ctx, plate.cta, ink) + 28;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(PX + 22, y + 78, bw, 21);
  ctx.restore();
  mono(ctx, plate.cta, PX + 22 + bw / 2, y + 92, { ...ink, align: "center", alpha: a });

  const pw = 310;
  const px = PX + PW - 16 - pw;
  box(ctx, px, y + 8, pw, 88, a * 0.8);
  cup(ctx, px + pw / 2, y + 30, a, 1);
}

function menu(ctx: Ctx, t: number, plate: Plate, names: readonly string[]) {
  const s = STEPS[2];
  names.forEach((name, i) => {
    const start = s.land + i * 0.12;
    const a = span(t, start, start + 0.2);
    if (a <= 0) return;
    const dy = (1 - out(span(t, start, start + 0.4))) * -12;
    const x = PX + 16 + i * (CARD_W + CARD_GAP);
    const y = MENU_Y + 8 + dy;

    box(ctx, x, y, CARD_W, CARD_H, a * 0.9);
    ctx.save();
    ctx.globalAlpha = a * 0.18;
    ctx.fillStyle = C.mist;
    ctx.fillRect(x + 8, y + 8, CARD_W - 16, 36);
    ctx.restore();
    cup(ctx, x + 32, y + 13, a * 0.9, 0.5);

    sans(ctx, name, x + 10, y + 60, { size: 16, weight: 500, color: C.paper, alpha: a });
    mono(ctx, plate.prices[i], x + 10, y + 74, { size: 10, color: C.mist, alpha: a * 0.9 });
  });
}

function cart(ctx: Ctx, plate: Plate, t: number) {
  const { a, dy } = land(t, 3);
  if (a <= 0) return;
  const y = CART_Y + dy;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.surface;
  ctx.fillRect(PX, y, PW, CART);
  ctx.restore();

  rule(ctx, PX, y, PX + PW, y, C.slate, a * 0.5);
  mono(ctx, plate.total, PX + 18, y + 22, { size: 9, color: C.slate, tracking: 1.4, alpha: a });
  sans(ctx, plate.amount, PX + 66, y + 23, { size: 15, weight: 500, color: C.paper, alpha: a });

  const bw = 92;
  const bx = PX + PW - 16 - bw;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(bx, y + 6, bw, 22);
  ctx.restore();
  mono(ctx, plate.cta, bx + bw / 2, y + 21, {
    size: 10,
    weight: 600,
    color: C.paper,
    tracking: 1.2,
    align: "center",
    alpha: a,
  });
}

function footer(ctx: Ctx, plate: Plate, t: number) {
  const { a, dy } = land(t, 4);
  if (a <= 0) return;
  const y = FOOT_Y + dy;

  plate.cols.forEach((col, i) => {
    const x = PX + 22 + i * 280;
    mono(ctx, col.title, x, y + 13, { size: 9, color: C.slate, tracking: 1.6, alpha: a * 0.9 });
    col.links.forEach((link, j) => {
      mono(ctx, link, x, y + 25 + j * 10, { size: 9.5, color: C.mist, alpha: a * 0.85 });
    });
  });
}

function trace(ctx: Ctx, x: number, y: number, w: number, h: number, p: number, a: number) {
  if (p <= 0 || a <= 0) return;
  const corners: [number, number][] = [
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
    [x, y],
  ];
  let left = p * 2 * (w + h);
  let cx = x;
  let cy = y;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = C.crimson;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  for (const [nx, ny] of corners) {
    const len = Math.abs(nx - cx) + Math.abs(ny - cy);
    const step = Math.min(len, left);
    if (len > 0) ctx.lineTo(cx + ((nx - cx) * step) / len, cy + ((ny - cy) * step) / len);
    left -= step;
    if (left <= 0) break;
    cx = nx;
    cy = ny;
  }
  ctx.stroke();
  ctx.restore();
}

const CURSOR = [
  { x: M + 182, y: 280, from: 0, to: 0 },
  { x: PX + PW / 2, y: 276, from: 1, to: 1.4 },
  { x: PX + 120, y: 352, from: 2.2, to: 2.6 },
  { x: PX + 16 + CARD_W / 2, y: 448, from: 3.6, to: 4 },
  { x: PX + PW - 82, y: 547, from: 5.2, to: 5.6 },
  { x: PX + 172, y: 516, from: 6.4, to: 6.8 },
  { x: W - M - 18, y: BOARD_BOT - 8, from: 7.7, to: 8.5 },
];

function pointer(ctx: Ctx, x: number, y: number, a: number) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 15);
  ctx.lineTo(x + 4, y + 11);
  ctx.lineTo(x + 7, y + 16.5);
  ctx.lineTo(x + 9.5, y + 15.2);
  ctx.lineTo(x + 6.5, y + 10);
  ctx.lineTo(x + 12, y + 10);
  ctx.closePath();
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.strokeStyle = C.base;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function cursor(f: Frame) {
  const { ctx, t } = f;
  const a = span(t, 0.5, 0.9) * (1 - span(t, 8.2, 8.9));
  if (a <= 0) return;

  let p = CURSOR[0];
  for (let i = 1; i < CURSOR.length; i += 1) {
    const q = CURSOR[i];
    if (t < q.from) break;
    if (t < q.to) {
      const k = out(span(t, q.from, q.to));
      p = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, from: 0, to: 0 };
      break;
    }
    p = q;
  }
  pointer(ctx, p.x, p.y, a);
}

export function boardDesign(f: Frame): void {
  const { ctx, t, lang } = f;
  const plate = TEXT[lang];
  const guides = 1 - span(t, 7.6, 8.2);

  grid(ctx);
  page(ctx, span(t, 0, 0.8));

  STEPS.forEach((s) => {
    const a = span(t, s.at, s.at + 0.4) * (1 - span(t, s.land + 0.05, s.land + 0.55)) * guides;
    dimension(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, a);
  });

  rail(f, plate);
  header(ctx, plate, t);
  hero(ctx, plate, f.scene.hero, t);
  menu(ctx, t, plate, f.scene.products);
  cart(ctx, plate, t);
  footer(ctx, plate, t);

  mono(ctx, plate.canvas, PX, 578, { size: 9, color: C.slate, tracking: 1.4, alpha: 0.7 });

  trace(ctx, PX + 1, PY + 1, PW - 2, PH - 2, span(t, 8, 9), 0.9);
  cursor(f);

  const ready = span(t, 9.4, 9.9);
  if (ready > 0) {
    const ink: Ink = { size: 10, color: C.paper, tracking: 1.8 };
    const tw = measure(ctx, plate.ready, ink);
    const x = W - M;
    mono(ctx, plate.ready, x, 247, { ...ink, align: "right", alpha: ready });
    const tx = x - tw - 16;
    rule(ctx, tx, 242, tx + 3, 245, C.crimson, ready, 2);
    rule(ctx, tx + 3, 245, tx + 7.5, 239, C.crimson, ready, 2);
  }
}
