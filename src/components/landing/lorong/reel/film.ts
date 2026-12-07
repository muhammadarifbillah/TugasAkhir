/**
 * The stage films: a 12-second, fully deterministic canvas drawing of one
 * corridor stage. reel/page.tsx records these to .webm with MediaRecorder, so
 * every frame must be a pure function of `t` — no clocks, no randomness.
 */
import { COPY, type Lang } from "../copy";
import { ARTIFACTS } from "../content";
import {
  DELIVERABLE_FILES,
  formatTime,
} from "../facts";
import { SANS } from "../panels/kit";
import { boardAnalysis } from "./board-analysis";
import { boardBuild } from "./board-build";
import { boardDesign } from "./board-design";
import { boardScan } from "./board-scan";
import {
  BOARD_BOT,
  BOARD_TOP,
  C,
  H,
  M,
  W,
  measure,
  mono,
  out,
  rule,
  sans,
  scanPos,
  span,
  wrap,
  type Ctx,
  type Frame,
  type FilmStage,
  type Ink,
} from "./kit";
import { createStruktur, type StrukturFilm } from "./struktur";
import { strukturAt } from "./struktur-plan";

export const LOOP = 12;
export const FILM = { w: W, h: H } as const;
export type { FilmStage };

const LANE_Y = 672;

/** Frames render at 1280x720; anything else scales from that. */
const scaleOf = (size: { w: number; h: number }) => size.w / W;

// ---------------------------------------------------------------- primitives

// -------------------------------------------------------------------- frame

function mkFrame(ctx: Ctx, stage: FilmStage, t: number, lang: Lang): Frame {
  const copy = COPY[lang];
  const scanning = t >= 4 && t <= 9.4;
  const y = scanPos(t);
  return {
    ctx,
    stage,
    t,
    lang,
    beat: copy.beats[stage - 1],
    scene: copy.scene,
    reveal: (i) => span(t, 1 + i * 0.34, 1.7 + i * 0.34),
    hot: (row) => (scanning ? Math.max(0, 1 - Math.abs(row - y) / 56) : 0),
  };
}

function backdrop(ctx: Ctx) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = C.surface;
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    const x = M + ((W - 2 * M) * i) / 6;
    ctx.beginPath();
    ctx.moveTo(x, 84);
    ctx.lineTo(x, 656);
    ctx.stroke();
  }
  ctx.restore();
}

function paintHeader(f: Frame) {
  const { ctx, beat, lang, stage, t } = f;

  mono(ctx, beat.kicker.toUpperCase(), M, 52, { size: 11, color: C.mist, tracking: 2.4, alpha: 0.8 });
  mono(ctx, COPY[lang].ui.brand.toUpperCase(), W - M, 52, { size: 10, color: C.slate, tracking: 2, align: "right" });
  rule(ctx, M, 66, W - M, 66, C.surface);

  // Title: a rect wipe from the left, with a crimson caret at the cut.
  const title = beat.title;
  const ink: Ink = { size: 52, color: C.paper, weight: 300 };
  const wipe = out(span(t, 0.15, 1.2));
  const edge = M + (measure(ctx, title, ink, SANS) + 12) * wipe;
  if (wipe > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(M - 8, 96, edge - M + 8, 68);
    ctx.clip();
    sans(ctx, title, M, 152, ink);
    ctx.restore();
    if (wipe < 1) rule(ctx, edge, 110, edge, 160, C.crimson, 0.85);
  }

  // NIST / ISO chips, then the stage's artifact label.
  let cx = M;
  const cy = 176;
  [`NIST ${beat.nist}`, `ISO ${beat.iso}`].forEach((label, i) => {
    const a = span(t, 0.85 + i * 0.15, 1.55 + i * 0.15);
    if (a <= 0) return;
    const chip: Ink = { size: 10, color: C.mist, tracking: 1.2, alpha: a };
    const cw = measure(ctx, label, chip) + 22;
    ctx.save();
    ctx.globalAlpha = a * 0.6;
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cw, 26);
    ctx.restore();
    mono(ctx, label, cx + 11, cy + 17, chip);
    cx += cw + 12;
  });
  const art = span(t, 1.3, 2);
  if (art > 0) {
    mono(ctx, beat.artifact, cx + 10, cy + 17, { size: 10, color: C.slate, tracking: 1, alpha: art * 0.9 });
  }

  // Ghost numeral, right of the title block.
  const num = span(t, 0.5, 1.3);
  if (num > 0) {
    sans(ctx, `0${stage}`, W - M, 222, { size: 132, color: C.surface, weight: 200, align: "right", alpha: num });
  }
}

function paintBoard(f: Frame) {
  const { ctx } = f;
  rule(ctx, M, BOARD_TOP, W - M, BOARD_TOP, C.surface);
  rule(ctx, M, BOARD_BOT, W - M, BOARD_BOT, C.surface);
  switch (f.stage) {
    case 1:
      boardAnalysis(f);
      break;
    case 2:
      boardDesign(f);
      break;
    case 3:
      boardBuild(f);
      break;
    case 4:
      boardScan(f);
      break;
    default:
      board5(f);
  }
  if (f.stage === 5) scanOverlay(f);
}

/** Stage 5 — handover: the six outputs, two columns. */
function board5(f: Frame) {
  const { ctx, scene, t } = f;
  const items = ARTIFACTS[f.lang];
  const colW = 552;

  mono(ctx, "OUTPUT", M, 252, { size: 9, color: C.slate, tracking: 2, alpha: 0.9 });
  const ready = span(t, 3.4, 4.2);
  if (ready > 0) {
    mono(ctx, scene.ready, W - M, 252, { size: 9, color: C.paper, tracking: 1.4, align: "right", alpha: ready * 0.85 });
  }

  items.forEach((art, i) => {
    const a = f.reveal(i);
    if (a <= 0) return;
    const x = M + (i % 2) * (colW + 40);
    const y = 268 + Math.floor(i / 2) * 104;
    const hot = f.hot(y + 42);
    const dy = (1 - a) * 10;
    const file = DELIVERABLE_FILES[i];

    mono(ctx, String(i + 1).padStart(2, "0"), x, y + 14 + dy, { size: 9, color: C.slate, tracking: 1.4, alpha: a });
    mono(ctx, file.kind, x + colW, y + 14 + dy, { size: 9, color: C.slate, tracking: 1.6, align: "right", alpha: a * 0.8 });
    sans(ctx, art.title, x, y + 48 + dy, {
      size: 20,
      weight: 400,
      color: hot > 0.35 ? C.paper : C.mist,
      alpha: a,
    });
    mono(ctx, file.file, x, y + 70 + dy, { size: 10, color: C.slate, alpha: a * 0.9 });
    rule(ctx, x, y + 86 + dy, x + colW, y + 86 + dy, C.surface, a);
    if (hot > 0.15) rule(ctx, x, y + 6, x + 24, y + 6, C.crimson, hot * a);
  });
}

/** The 4→9 s sweep: a crimson scan band, plus a percentage readout at its head. */
function scanOverlay(f: Frame) {
  const { ctx, t } = f;
  const a = span(t, 4, 4.6) * (1 - span(t, 8.8, 9.4));
  if (a <= 0) return;
  const y = scanPos(t);

  const band = ctx.createLinearGradient(0, y - 64, 0, y);
  band.addColorStop(0, "rgba(165, 0, 24, 0)");
  band.addColorStop(1, "rgba(165, 0, 24, 0.16)");

  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = band;
  ctx.fillRect(M, y - 64, W - 2 * M, 64);
  ctx.globalAlpha = a * 0.8;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(M, y, W - 2 * M, 1);
  ctx.restore();

  const pct = String(Math.round(span(t, 4, 9) * 100)).padStart(2, "0");
  mono(ctx, `SCAN ${pct}%`, W - M - 2, y - 10, {
    size: 9,
    color: C.crimson,
    tracking: 1.4,
    align: "right",
    alpha: a,
  });
}

/** Caption, output label, and the crimson progress lane. */
function paintFooter(f: Frame) {
  const { ctx, t, beat } = f;

  ctx.save();
  ctx.font = `400 13px ${SANS}`;
  const lines = wrap(ctx, beat.body, 860, 2);
  ctx.restore();
  lines.forEach((line, i) => {
    sans(ctx, line, M, 606 + i * 17, { size: 13, weight: 400, color: C.mist, alpha: 0.55 });
  });
  mono(ctx, beat.artifact.toUpperCase(), W - M, 623, {
    size: 9,
    color: C.slate,
    tracking: 1.6,
    align: "right",
    alpha: 0.9,
  });

  rule(ctx, M, LANE_Y, W - M, LANE_Y, C.surface);
  for (let i = 0; i <= LOOP; i += 1) {
    const x = M + ((W - 2 * M) * i) / LOOP;
    rule(ctx, x, LANE_Y + 1, x, LANE_Y + 5, C.slate, 0.35);
  }
  const head = M + ((W - 2 * M) * t) / LOOP;
  rule(ctx, M, LANE_Y - 1, head, LANE_Y - 1, C.crimson, 0.9, 2);
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(head - 1, LANE_Y - 5, 2, 10);
  ctx.restore();

  mono(ctx, `LOOP · ${LOOP}S`, M, 700, { size: 9, color: C.slate, tracking: 1.6, alpha: 0.8 });
  mono(ctx, `${formatTime(t)} / ${formatTime(LOOP)}`, W - M, 700, {
    size: 9,
    color: C.mist,
    tracking: 1.2,
    align: "right",
    alpha: 0.8,
  });
}

/** 9→11 s: the frame locks with four drafting corners. */
function settle(ctx: Ctx, t: number) {
  const a = span(t, 9.2, 10.4);
  if (a <= 0) return;
  const m = 40;
  const arm = 12;
  const edges: [number, number, number, number][] = [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1],
  ];
  edges.forEach(([x, y, dx, dy]) => {
    rule(ctx, x, y, x + arm * dx, y, C.slate, a * 0.55);
    rule(ctx, x, y, x, y + arm * dy, C.slate, a * 0.55);
  });
}

// --------------------------------------------------------------------- entry

/** Stage 02's three.js scene, one per language; null when WebGL is unavailable (boardDesign then). */
const strukturFilms = new Map<Lang, StrukturFilm | null>();
const strukturFilm = (lang: Lang) => {
  if (!strukturFilms.has(lang)) strukturFilms.set(lang, createStruktur(W, H, lang));
  return strukturFilms.get(lang) ?? null;
};

export function drawFilm(
  ctx: Ctx,
  stage: FilmStage,
  t: number,
  lang: Lang,
  size: { w: number; h: number },
) {
  const s = scaleOf(size);
  const time = ((t % LOOP) + LOOP) % LOOP;

  ctx.save();
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = C.base;
  ctx.fillRect(0, 0, W, H);

  const threeD = stage === 2 ? strukturFilm(lang) : null;
  if (threeD) {
    threeD.renderAt(time);
    ctx.drawImage(threeD.canvas, 0, 0, W, H);
    const { fade } = strukturAt(time);
    if (fade < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - fade;
      ctx.fillStyle = C.base;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  backdrop(ctx);
  const frame = mkFrame(ctx, stage, time, lang);
  paintHeader(frame);
  if (threeD === null) paintBoard(frame);
  paintFooter(frame);
  settle(ctx, time);

  ctx.restore();
}
