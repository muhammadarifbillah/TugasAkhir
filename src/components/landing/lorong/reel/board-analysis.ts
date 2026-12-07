/**
 * Stage 1 — analysis and requirements. The prompt brief resolves into four
 * REQ-SEC rows mapped to NIST + ISO on the left, while data classes and stack
 * lock in on the right. Every mark is a pure function of `f.t`.
 */
import { DATA_CLASS_KEYS, REQUIREMENT_IDS, STACK } from "../facts";
import { BOARD_BOT, BOARD_TOP, C, M, W, box, measure, mono, out, rule, sans, span, type Frame, type Ink } from "./kit";

const LEFT_W = 684;
const RIGHT_X = M + LEFT_W + 36;
const RIGHT_W = W - M - RIGHT_X;

export function boardAnalysis(f: Frame): void {
  const { ctx, t, lang, scene } = f;
  const heading = lang === "en" ? "REQUIREMENTS · CROSSWALK" : "KEBUTUHAN · PEMETAAN";
  const dataHeading = lang === "en" ? "DATA & STACK" : "KELAS DATA & STACK";
  const lockedWord = lang === "en" ? "LOCKED" : "DIKUNCI";

  mono(ctx, heading, M, 256, { size: 9.5, color: C.slate, tracking: 2, alpha: 0.9 });
  mono(ctx, dataHeading, RIGHT_X, 256, { size: 9.5, color: C.slate, tracking: 2, alpha: 0.9 });

  const briefA = span(t, 0.3, 0.95);
  if (briefA > 0) {
    box(ctx, M, 268, LEFT_W, 50, briefA);
    mono(ctx, "PROMPT", M + 16, 298, { size: 9, color: C.slate, tracking: 1.6, alpha: briefA });
    sans(ctx, `“${scene.prompt}”`, M + 92, 299, { size: 16, weight: 500, color: C.paper, alpha: briefA });
  }

  REQUIREMENT_IDS.forEach((req, i) => {
    const a = span(t, 1.1 + i * 0.45, 1.65 + i * 0.45);
    if (a <= 0) return;
    const dy = (1 - out(a)) * 10;
    const y = 342 + i * 56 + dy;

    mono(ctx, req.id, M, y + 16, { size: 11, color: C.paper, weight: 700, tracking: 0.8, alpha: a });
    sans(ctx, scene.requirements[i], M + 132, y + 16, { size: 16, weight: 400, color: C.mist, alpha: a * 0.95 });

    const badge = `NIST ${req.nist} · ISO ${req.iso}`;
    const ink: Ink = { size: 9.5, color: C.slate, tracking: 0.8, alpha: a * 0.9 };
    mono(ctx, badge, M + LEFT_W - 26, y + 16, { ...ink, align: "right" });

    const tick = span(t, 3.2 + i * 0.25, 3.55 + i * 0.25);
    if (tick > 0) {
      rule(ctx, M + LEFT_W - 16, y + 12, M + LEFT_W - 12, y + 16, C.crimson, tick, 2);
      rule(ctx, M + LEFT_W - 12, y + 16, M + LEFT_W - 5, y + 8, C.crimson, tick, 2);
    }
    rule(ctx, M, y + 32, M + LEFT_W, y + 32, C.surface, a * 0.9);
  });

  DATA_CLASS_KEYS.forEach((cls, i) => {
    const a = span(t, 2.2 + i * 0.4, 2.75 + i * 0.4);
    if (a <= 0) return;
    const y = 268 + i * 68;
    box(ctx, RIGHT_X, y, RIGHT_W, 56, a);
    mono(ctx, cls.toUpperCase(), RIGHT_X + 16, y + 23, {
      size: 10.5,
      color: i === 2 ? C.crimson : C.paper,
      weight: 700,
      tracking: 1.4,
      alpha: a,
    });
    sans(ctx, scene.dataItems[i].join(" · "), RIGHT_X + 16, y + 43, { size: 13.5, color: C.mist, alpha: a * 0.9 });
    if (i === 2) {
      const lockA = span(t, 4.2, 4.7);
      if (lockA > 0) {
        mono(ctx, lockedWord, RIGHT_X + RIGHT_W - 16, y + 23, {
          size: 9,
          color: C.crimson,
          tracking: 1.4,
          align: "right",
          alpha: lockA,
        });
      }
    }
  });

  const stackA = span(t, 5.1, 5.7);
  if (stackA > 0) {
    mono(ctx, scene.stack.toUpperCase(), RIGHT_X, 502, { size: 9, color: C.slate, tracking: 1.8, alpha: stackA });
    let sx = RIGHT_X;
    STACK.forEach((item, i) => {
      const chipA = span(t, 5.35 + i * 0.2, 5.75 + i * 0.2);
      if (chipA <= 0) return;
      const ink: Ink = { size: 10.5, color: C.paper, tracking: 0.5, alpha: chipA };
      const cw = measure(ctx, item, ink) + 20;
      ctx.save();
      ctx.globalAlpha = chipA * 0.55;
      ctx.strokeStyle = C.slate;
      ctx.strokeRect(sx + 0.5, 516.5, cw, 26);
      ctx.restore();
      mono(ctx, item, sx + 10, 533, ink);
      sx += cw + 8;
    });
  }

  rule(ctx, M + LEFT_W + 18, BOARD_TOP + 12, M + LEFT_W + 18, BOARD_BOT - 12, C.surface, 0.7);
}
