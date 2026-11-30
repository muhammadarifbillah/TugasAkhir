/** 2D canvas helpers shared by labels, UI faces and the book pages. */
export type Ctx = CanvasRenderingContext2D;

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
/** 0→1 over [from, to] seconds, eased. */
export const ramp = (t: number, from: number, to: number) => {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};
/** Restart the story every `period` seconds. */
export const loop = (t: number, period: number) => t % period;

export const SANS = "ui-sans-serif, system-ui, sans-serif";
export const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
/** The hand-over books are game grimoires, so their pages use a serif. */
export const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';

export function font(ctx: Ctx, size: number, weight = 500, family = SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
}

export function fillRR(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function text(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  color: string,
  size = 22,
  weight = 500,
  family = SANS,
  maxWidth?: number,
) {
  font(ctx, size, weight, family);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y, maxWidth);
}
