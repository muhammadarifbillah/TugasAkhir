/**
 * Shared frame, palette and drawing primitives for the stage films. Every board
 * module paints inside these bounds; every frame must be a pure function of `t`.
 */
import type { Beat, Lang, SceneText } from "../copy";
import { PRINT_INK } from "../palette";
import { MONO, SANS } from "../panels/kit";

export type Ctx = CanvasRenderingContext2D;
export type FilmStage = 1 | 2 | 3 | 4 | 5;

export const W = 1280;
export const H = 720;
export const M = 64;
export const BOARD_TOP = 232;
export const BOARD_BOT = 584;

/** Unified Obsidian Sapphire film palette. */
export const C = {
  base: "#0A1533",
  surface: "#112250",
  slate: "#3B507D",
  mist: "#B9C3D8",
  paper: PRINT_INK,
  crimson: "#E0C58E",
} as const;

export const clamp = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
export const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0→1 over [a, b] seconds, smoothed. */
export const span = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a)));
export const out = (x: number) => 1 - (1 - x) ** 3;
export const scanPos = (t: number) => BOARD_TOP + (BOARD_BOT - BOARD_TOP) * span(t, 4, 9);

export interface Frame {
  ctx: Ctx;
  stage: FilmStage;
  t: number;
  lang: Lang;
  beat: Beat;
  scene: SceneText;
  /** Staggered board reveal: 0 before its beat, 1 once it has landed. */
  reveal: (i: number) => number;
  /** 0..1 glow of a row as the scan line crosses its baseline. */
  hot: (y: number) => number;
}

export interface Ink {
  size: number;
  color: string;
  weight?: number;
  align?: CanvasTextAlign;
  tracking?: number;
  alpha?: number;
}

export function rule(
  ctx: Ctx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  alpha = 1,
  width = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.45;
  ctx.fillStyle = C.surface;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = alpha * 0.5;
  ctx.strokeStyle = C.slate;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();
}

export function measure(ctx: Ctx, s: string, ink: Ink, family = MONO) {
  ctx.save();
  ctx.font = `${ink.weight ?? 500} ${ink.size}px ${family}`;
  const pad = ink.tracking ? ink.tracking * Math.max(0, [...s].length - 1) : 0;
  const w = ctx.measureText(s).width + pad;
  ctx.restore();
  return w;
}

export function write(ctx: Ctx, s: string, x: number, y: number, ink: Ink, family: string) {
  ctx.save();
  ctx.font = `${ink.weight ?? 500} ${ink.size}px ${family}`;
  ctx.fillStyle = ink.color;
  ctx.textAlign = ink.align ?? "left";
  ctx.globalAlpha = ink.alpha ?? 1;
  const tracking = ink.tracking ?? 0;
  if (!tracking) {
    ctx.fillText(s, x, y);
    ctx.restore();
    return;
  }
  const chars = [...s];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
  let cx = ink.align === "right" ? x - total : ink.align === "center" ? x - total / 2 : x;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cx, y);
    cx += widths[i] + tracking;
  }
  ctx.restore();
}

export const mono = (ctx: Ctx, s: string, x: number, y: number, ink: Ink) => write(ctx, s, x, y, ink, MONO);
export const sans = (ctx: Ctx, s: string, x: number, y: number, ink: Ink) => write(ctx, s, x, y, ink, SANS);

/** Greedy wrap; needs the caller to have set the font already. */
export function wrap(ctx: Ctx, s: string, maxW: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of s.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[ ,.;:]$/, "")}…`;
  return kept;
}
