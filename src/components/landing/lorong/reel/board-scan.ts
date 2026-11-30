/**
 * Stage 4 — testing and audit. A scan rail reports the toolchain, six findings
 * land on the left while the score steps down, then three are closed and the
 * score climbs to 91. Every mark is a pure function of `f.t`.
 */
import { C, M, W, measure, mono, rule, sans, span, type Frame, type Ink } from "./kit";

const LIST_R = 748;
const RIGHT_COL = 812;
const RIGHT = W - M;
const RAIL_Y = 238;
const RULE_Y = 448;
const TOTAL_Y = 566;
const SCORE_BASE = 388;

/** The panel kit owns this stack; the reel kit only re-exports drawing helpers. */
const SANS_FAMILY = "ui-sans-serif, system-ui, sans-serif";

type Severity = "high" | "medium" | "low";

/** Score points lost; the bar under each severity word is 6 px per point. */
const WEIGHT: Record<Severity, number> = { high: 10, medium: 4, low: 1 };

interface Finding {
  at: number;
  /** Seconds the finding is closed, or null while it stays open. */
  close: number | null;
  severity: Severity;
  title: string;
  file: string;
  y: number;
}

const FINDINGS: Finding[] = [
  { at: 1.5, close: 7.2, severity: "high", title: "SQL injection", file: "api/login/route.ts:18", y: 288 },
  {
    at: 2.0,
    close: 7.6,
    severity: "medium",
    title: "lodash prototype pollution",
    file: "package-lock.json",
    y: 336,
  },
  { at: 2.5, close: null, severity: "medium", title: "Cookie without Secure", file: "lib/session.ts:42", y: 384 },
  { at: 3.0, close: null, severity: "medium", title: "cross-spawn ReDoS", file: "package.json", y: 432 },
  {
    at: 3.5,
    close: 8.0,
    severity: "low",
    title: "Session data in console.log",
    file: "lib/session.ts:57",
    y: 480,
  },
  { at: 4.0, close: null, severity: "low", title: "Dockerfile runs as root", file: "Dockerfile", y: 528 },
];

const SEVERITY: Record<Frame["lang"], Record<Severity, string>> = {
  id: { high: "TINGGI", medium: "SEDANG", low: "RENDAH" },
  en: { high: "HIGH", medium: "MEDIUM", low: "LOW" },
};

/** The score after each of the six penalty steps, then after each closure. */
const SCORE: [number, number][] = [
  [4.95, 96],
  [5.2, 92],
  [5.45, 88],
  [5.7, 84],
  [5.95, 81],
  [6.2, 76],
  [7.45, 86],
  [7.85, 90],
  [8.25, 91],
];

interface Notch {
  at: number;
  /** Distance from the 0 end of the rule, in score points. */
  penalty: number;
  retract: number | null;
}

/** The three highest notches retract as the three closed findings give their points back. */
const NOTCHES: Notch[] = [
  { at: 4.95, penalty: 4, retract: null },
  { at: 5.2, penalty: 8, retract: null },
  { at: 5.45, penalty: 12, retract: null },
  { at: 5.7, penalty: 16, retract: 8.25 },
  { at: 5.95, penalty: 19, retract: 7.85 },
  { at: 6.2, penalty: 24, retract: 7.45 },
];

const OPEN = FINDINGS.filter((row) => row.close === null).length;

function words(lang: Frame["lang"]) {
  return {
    findings: lang === "en" ? "FINDINGS" : "TEMUAN",
    score: lang === "en" ? "SCORE" : "SKOR",
    skipped: lang === "en" ? "skipped" : "dilewati",
    closed: lang === "en" ? "CLOSED" : "DITUTUP",
    open: lang === "en" ? "OPEN" : "TERBUKA",
  };
}

function scoreAt(t: number) {
  let value = 100;
  for (const [at, next] of SCORE) if (t >= at) value = next;
  return value;
}

function paintHeads(f: Frame) {
  const { ctx, lang } = f;
  const text = words(lang);
  mono(ctx, text.findings, M, 268, { size: 10, color: C.slate, tracking: 2 });
  mono(ctx, text.score, RIGHT_COL, 268, { size: 10, color: C.slate, tracking: 2 });
}

/** Four scanner slots. The fourth is skipped, so its slot is slate and dashed, never crimson. */
function paintRail(f: Frame) {
  const { ctx, t, lang } = f;
  const draw = span(t, 0.7, 1.5);
  if (draw <= 0) return;

  const fill = span(t, 4.2, 4.6);
  const names = ["semgrep", "trivy", "npm-audit", `pip-audit · ${words(lang).skipped}`];
  const xs = [M, 238, 406, 584];
  const ink: Ink = { size: 9, color: C.mist, tracking: 0.8 };
  const widths = names.map((name) => measure(ctx, name, ink));

  ctx.save();
  ctx.beginPath();
  ctx.rect(M, RAIL_Y - 6, (LIST_R - M) * draw, 14);
  ctx.clip();

  names.forEach((name, i) => {
    const skipped = i === 3;
    mono(ctx, name, xs[i], RAIL_Y + 2, {
      size: 9,
      color: skipped ? C.slate : C.mist,
      tracking: 0.8,
      alpha: skipped ? 0.85 : 0.62 + fill * 0.3,
    });
  });

  const runs = [
    { from: xs[0] + widths[0] + 8, to: xs[1] - 12, dashed: false },
    { from: xs[1] + widths[1] + 8, to: xs[2] - 12, dashed: false },
    { from: xs[2] + widths[2] + 8, to: xs[3] - 12, dashed: true },
    { from: xs[3] + widths[3] + 8, to: LIST_R, dashed: true },
  ];

  runs.forEach((run) => {
    if (!run.dashed) {
      rule(ctx, run.from, RAIL_Y, run.to, RAIL_Y, C.mist, 0.4 + fill * 0.35);
      return;
    }
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(run.from, RAIL_Y);
    ctx.lineTo(run.to, RAIL_Y);
    ctx.stroke();
    ctx.restore();
  });

  // Dashed underline keeps the fourth slot dashed even where the label interrupts the rail.
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = C.slate;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xs[3], RAIL_Y + 6);
  ctx.lineTo(xs[3] + widths[3], RAIL_Y + 6);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function paintRows(f: Frame) {
  const { ctx, t, lang } = f;
  const text = words(lang);

  FINDINGS.forEach((row) => {
    const land = span(t, row.at, row.at + 0.3);
    if (land <= 0) return;

    const close = row.close;
    const shut = close === null ? 0 : span(t, close, close + 0.25);
    const dim = 1 - 0.72 * shut;
    const y = row.y + (1 - land) * 8;
    const hot = f.hot(row.y);
    const titleInk: Ink = { size: 17, weight: 400, color: C.paper };

    mono(ctx, SEVERITY[lang][row.severity], M, y, {
      size: 10,
      color: hot > 0.4 ? C.paper : C.mist,
      tracking: 1.4,
      alpha: land * dim * (0.72 + hot * 0.2),
    });

    // The bar is the penalty, not a colour: high 60 px, medium 24 px, low 6 px.
    const keep = close === null ? 1 : 1 - span(t, close, close + 0.2);
    const bar = 6 * WEIGHT[row.severity] * keep;
    if (bar > 0) {
      ctx.save();
      ctx.globalAlpha = land * dim * 0.55;
      ctx.fillStyle = C.mist;
      ctx.fillRect(M, y + 8, bar, 4);
      ctx.restore();
    }

    sans(ctx, row.title, 176, y, { ...titleInk, alpha: land * dim * 0.94 });

    mono(ctx, row.file, LIST_R, y, {
      size: 9,
      color: C.slate,
      tracking: 0.4,
      align: "right",
      alpha: land * dim * (1 - shut) * (0.75 + hot * 0.15),
    });

    if (close !== null) {
      const cut = span(t, close, close + 0.2);
      if (cut > 0) {
        rule(ctx, 176, y - 5, 176 + measure(ctx, row.title, titleInk, SANS_FAMILY) * cut, y - 5, C.paper, 0.7 * land);
        mono(ctx, text.closed, LIST_R, y, {
          size: 9,
          color: C.paper,
          tracking: 1.4,
          align: "right",
          alpha: land * dim * cut,
        });
      }
    }

    rule(ctx, M, y + 22, LIST_R, y + 22, C.surface, land * 0.8);
  });
}

function paintScore(f: Frame) {
  const { ctx, t } = f;
  const live = t >= 4.95;

  sans(ctx, String(scoreAt(t)), RIGHT, SCORE_BASE, {
    size: 132,
    weight: 200,
    align: "right",
    color: live ? C.paper : C.mist,
    alpha: live ? 1 : 0.35,
  });

  const show = span(t, 4.75, 5.05);
  if (show <= 0) return;

  rule(ctx, RIGHT_COL, RULE_Y, RIGHT, RULE_Y, C.slate, show * 0.4);
  mono(ctx, "0", RIGHT_COL, RULE_Y + 14, { size: 9, color: C.slate, alpha: show * 0.7 });
  mono(ctx, "100", RIGHT, RULE_Y + 14, { size: 9, color: C.slate, tracking: 1, align: "right", alpha: show * 0.7 });

  NOTCHES.forEach((notch) => {
    const gone = notch.retract === null ? 0 : span(t, notch.retract, notch.retract + 0.2);
    const a = span(t, notch.at, notch.at + 0.15) * (1 - gone);
    if (a <= 0) return;
    const x = RIGHT_COL + notch.penalty * 4.04;
    rule(ctx, x, RULE_Y - 7, x, RULE_Y + 7, C.crimson, a * 0.9, 2);
  });

  const under = span(t, 8.8, 9.6);
  if (under > 0) {
    const w = measure(ctx, "91", { size: 132, weight: 200, color: C.paper }, SANS_FAMILY);
    rule(ctx, RIGHT - w, SCORE_BASE + 14, RIGHT - w + w * under, SCORE_BASE + 14, C.crimson, 0.9, 2);
  }
}

function paintTotal(f: Frame) {
  const { ctx, t, lang } = f;
  const text = words(lang);
  const landed = span(t, 4.3, 4.9);
  const swap = span(t, 8.8, 9.2);

  const total = landed * (1 - swap);
  if (total > 0) {
    mono(ctx, `${FINDINGS.length} ${text.findings}`, RIGHT, TOTAL_Y, {
      size: 10,
      color: C.mist,
      tracking: 1.4,
      align: "right",
      alpha: total * 0.9,
    });
  }
  if (swap > 0) {
    mono(ctx, `${OPEN} ${text.open}`, RIGHT, TOTAL_Y, {
      size: 10,
      color: C.paper,
      tracking: 1.4,
      align: "right",
      alpha: swap * 0.9,
    });
  }
}

export function boardScan(f: Frame): void {
  paintHeads(f);
  paintRail(f);
  paintRows(f);
  paintScore(f);
  paintTotal(f);
}
