/**
 * Stage 3 — secure development. The stage-2 grid canvas stays put: the file rail
 * fills on the left while the editor on the right types the safe patterns that
 * keep CI green. Every pixel is a pure function of `f.t`.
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

const RAIL_X = M;
const RAIL_W = 208;
const PANEL_X = M + 232;
const PANEL_R = W - M;
const PANEL_TOP = 236;
const PANEL_BOT = 580;
const CODE_X = PANEL_X + 52;
const NUM_R = PANEL_X + 32;
const LINE_TOP = 284;
const LH = 24;
const FILES = ["package.json", ".env.example", "README.md", ".gitignore", "security.yml", "run.json"];

/** One coloured run of a code line; `hl` marks a security-relevant token. */
type Tok = { s: string; c?: string; hl?: boolean };

interface Row {
  /** Seconds the line starts and finishes typing. */
  a: number;
  b: number;
  toks: Tok[];
}

const text = (row: Row) => row.toks.map((tok) => tok.s).join("");
const codeInk: Ink = { size: 15, color: C.paper };

const ROUTE: Row[] = [
  {
    a: 1.25,
    b: 1.68,
    toks: [
      { s: "import", c: C.mist },
      { s: " { db } " },
      { s: "from", c: C.mist },
      { s: ' "@/lib/db";' },
    ],
  },
  {
    a: 1.68,
    b: 2.12,
    toks: [
      { s: "export async function", c: C.mist },
      { s: " POST(req: Request) {" },
    ],
  },
  {
    a: 2.12,
    b: 2.64,
    toks: [
      { s: "  const", c: C.mist },
      { s: " { email } = " },
      { s: "await", c: C.mist },
      { s: " req.json();" },
    ],
  },
  {
    a: 2.64,
    b: 3.35,
    toks: [
      { s: "  const", c: C.mist },
      { s: " user = " },
      { s: "await", c: C.mist },
      { s: " db.user.findFirst({ where: { email } });" },
    ],
  },
];

const SESSION: Row[] = [
  {
    a: 5.05,
    b: 5.5,
    toks: [
      { s: "import", c: C.mist },
      { s: " { cookies } " },
      { s: "from", c: C.mist },
      { s: ' "next/headers";' },
    ],
  },
  { a: 5.5, b: 5.52, toks: [{ s: " " }] },
  {
    a: 5.52,
    b: 5.92,
    toks: [
      { s: "export async function", c: C.mist },
      { s: " issue(token: string) {" },
    ],
  },
  {
    a: 5.92,
    b: 6.2,
    toks: [
      { s: '  cookies().set("sid", token, {' },
    ],
  },
  {
    a: 6.2,
    b: 6.5,
    toks: [
      { s: "    httpOnly", hl: true },
      { s: ": true, " },
      { s: "secure", hl: true },
      { s: ': true, sameSite: "lax",' },
    ],
  },
  { a: 6.5, b: 6.6, toks: [{ s: "  });" }] },
];

const WORKFLOW: Row[] = [
  { a: 6.65, b: 6.75, toks: [{ s: "name", c: C.mist }, { s: ": security" }] },
  { a: 6.75, b: 6.82, toks: [{ s: "on", c: C.mist }, { s: ": [push]" }] },
  { a: 6.82, b: 6.88, toks: [{ s: "jobs", c: C.mist }, { s: ":" }] },
  { a: 6.88, b: 6.94, toks: [{ s: "  scan", c: C.mist }, { s: ":" }] },
  { a: 6.94, b: 7, toks: [{ s: "    steps", c: C.mist }, { s: ":" }] },
  { a: 7, b: 7.25, toks: [{ s: "      - run", c: C.mist }, { s: ": npm ci" }] },
  {
    a: 7.25,
    b: 7.72,
    toks: [{ s: "      - run", c: C.mist }, { s: ": npx semgrep --config p/owasp-top-ten" }],
  },
  {
    a: 7.72,
    b: 8.05,
    toks: [{ s: "      - run", c: C.mist }, { s: ": npm audit --audit-level=high" }],
  },
];

/** Same fraction on both languages: the tab keeps its filename, only prose is translated. */
function labels(lang: Frame["lang"]) {
  return { safe: lang === "id" ? "AMAN" : "SAFE", green: lang === "id" ? "CI hijau" : "CI green" };
}

/** Faint graph paper behind both panels — the design canvas from stage 2. */
function paintGrid(f: Frame) {
  const { ctx, t } = f;
  const a = span(t, 0.1, 0.9) * 0.4;
  if (a <= 0) return;
  for (let x = M + 32; x < W - M; x += 32) rule(ctx, x, BOARD_TOP, x, BOARD_BOT, C.surface, a);
  for (let y = BOARD_TOP + 32; y < BOARD_BOT; y += 32) rule(ctx, M, y, W - M, y, C.surface, a);
}

function paintRail(f: Frame) {
  const { ctx, t } = f;
  const a = span(t, 0.2, 0.95);
  if (a <= 0) return;
  box(ctx, RAIL_X, PANEL_TOP, RAIL_W, PANEL_BOT - PANEL_TOP, a);
  mono(ctx, "FILES", RAIL_X + 22, 252, { size: 9, color: C.slate, tracking: 2, alpha: a * 0.9 });

  FILES.forEach((file, i) => {
    const rowA = span(t, 0.3 + i * 0.05, 0.75 + i * 0.05);
    if (rowA <= 0) return;
    const y = 294 + i * 48;
    const hot = f.hot(y - 8);

    mono(ctx, file, RAIL_X + 22, y, {
      size: 14,
      color: hot > 0.35 ? C.paper : C.mist,
      alpha: rowA * 0.94,
    });

    // Empty checkbox first, ticked when the file's content lands.
    ctx.save();
    ctx.globalAlpha = rowA * 0.45;
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 1;
    ctx.strokeRect(RAIL_X + RAIL_W - 34.5, y - 11.5, 13, 13);
    ctx.restore();

    const tick = out(span(t, 8.2 + i * 0.1, 8.45 + i * 0.1));
    if (tick > 0) {
      mono(ctx, "✓", RAIL_X + RAIL_W - 28, y + 1, {
        size: 11,
        color: C.paper,
        align: "center",
        alpha: tick * 0.95,
      });
    }

    rule(ctx, RAIL_X + 22, y + 12, RAIL_X + RAIL_W - 22, y + 12, C.surface, rowA * 0.9);
    if (hot > 0.15) rule(ctx, RAIL_X + 22, y - 16, RAIL_X + 46, y - 16, C.crimson, hot * rowA);
  });

  mono(ctx, "06 / 06", RAIL_X + RAIL_W - 22, 568, {
    size: 9,
    color: C.slate,
    tracking: 1,
    align: "right",
    alpha: span(t, 8.8, 9.2) * 0.9,
  });
}

function paintTabs(f: Frame) {
  const { ctx, t } = f;
  const active = t < 5 ? 0 : t < 6.6 ? 1 : 2;
  const names = ["route.ts", "session.ts", "workflow.yml"];
  let x = PANEL_X + 16;

  names.forEach((name, i) => {
    const on = i === active;
    const ink: Ink = { size: 12.5, color: on ? C.paper : C.slate, alpha: on ? 1 : 0.75 };
    mono(ctx, name, x, 252, ink);
    if (on) rule(ctx, x - 6, 264, x + measure(ctx, name, ink) + 6, 264, C.crimson, 0.9, 2);
    x += measure(ctx, name, ink) + 34;
  });

  rule(ctx, PANEL_X + 16, 268, PANEL_R - 16, 268, C.surface, 0.9);
}

/** Types one tab's rows, clipping each token to its slice of the elapsed span. */
function paintCode(f: Frame, rows: Row[]) {
  const { ctx, t } = f;
  let headX = -1;
  let headY = LINE_TOP;

  for (let i = 0; i < 12; i += 1) {
    mono(ctx, String(i + 1).padStart(2, "0"), NUM_R, LINE_TOP + i * LH, {
      size: 10,
      color: C.slate,
      align: "right",
      alpha: span(t, 0.25 + i * 0.05, 0.7 + i * 0.05) * 0.8,
    });
  }

  rows.forEach((row, i) => {
    const y = LINE_TOP + i * LH;
    const full = text(row);
    const shown = Math.floor(full.length * span(t, row.a, row.b));
    if (shown <= 0) return;

    let used = 0;
    row.toks.forEach((tok) => {
      const take = Math.max(0, Math.min(tok.s.length, shown - used));
      const x = CODE_X + measure(ctx, full.slice(0, used), codeInk);
      if (take > 0) {
        if (tok.hl) {
          ctx.save();
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = C.paper;
          ctx.fillRect(x - 2, y - 12, measure(ctx, tok.s.slice(0, take), codeInk) + 4, 16);
          ctx.restore();
        }
        mono(ctx, tok.s.slice(0, take), x, y, {
          size: 15,
          color: tok.c ?? C.paper,
          weight: tok.hl ? 700 : 500,
          alpha: tok.c ? 0.82 : 0.92,
        });
      }
      used += tok.s.length;
    });

    headX = CODE_X + measure(ctx, full.slice(0, shown), codeInk);
    headY = y;
  });

  if (headX < 0) return;
  if (Math.floor(t * 2.5) % 2 !== 0) return;
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(headX, headY - 12, 2, 17);
  ctx.restore();
}

/** 3.4–5.0: the parameterised call and the concatenation it replaces, side by side. */
function paintCompare(f: Frame, safeLabel: string) {
  const { ctx, t } = f;
  const a = span(t, 3.4, 3.75);
  if (a <= 0) return;

  const safe = 'db.query("where email = $1", [email])';
  const unsafe = `db.query("where email = '" + email + "'")`;
  const ink: Ink = { size: 14, color: C.paper };
  const top = 402;

  rule(ctx, PANEL_X + 16, 384, PANEL_R - 16, 384, C.surface, a);

  // Crimson bar beside the label; the words themselves stay paper.
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  ctx.fillStyle = C.crimson;
  ctx.fillRect(PANEL_X + 24, top - 8, 12, 2);
  ctx.restore();
  sans(ctx, safeLabel, PANEL_X + 44, top, { size: 10, weight: 600, color: C.paper, tracking: 1.8, alpha: a * 0.9 });

  mono(ctx, safe, PANEL_X + 24, 428, { ...ink, alpha: a * 0.92 });
  const uw = measure(ctx, safe, ink) * span(t, 3.9, 4.5);
  if (uw > 0) rule(ctx, PANEL_X + 24, 434, PANEL_X + 24 + uw, 434, C.crimson, a, 2);

  rule(ctx, 664, 410, 664, 440, C.slate, a * 0.5);

  const ux = 700;
  mono(ctx, unsafe, ux, 428, { size: 14, color: C.mist, alpha: a * 0.7 });
  rule(ctx, ux, 423, ux + measure(ctx, unsafe, ink), 423, C.crimson, a * 0.95, 2);
}

function paintChips(f: Frame, green: string) {
  const { ctx, t } = f;
  const chips = ["✓ 0 secret", `✓ ${green}`];
  const delays = [8.2, 8.35];
  let x = PANEL_X + 16;

  chips.forEach((label, i) => {
    const a = span(t, delays[i], delays[i] + 0.35);
    if (a <= 0) return;
    const ink: Ink = { size: 10.5, color: C.paper, tracking: 0.4, alpha: a };
    const w = measure(ctx, label, ink) + 22;
    ctx.save();
    ctx.globalAlpha = a * 0.5;
    ctx.strokeStyle = C.slate;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, 558.5, w, 20);
    ctx.restore();
    mono(ctx, label, x + 11, 572, ink);
    x += w + 10;
  });
}

export function boardBuild(f: Frame) {
  const { ctx, t } = f;
  const { safe, green } = labels(f.lang);

  paintGrid(f);

  const panel = span(t, 0.05, 0.85);
  if (panel > 0) box(ctx, PANEL_X, PANEL_TOP, PANEL_R - PANEL_X, PANEL_BOT - PANEL_TOP, panel);
  paintRail(f);
  if (panel > 0) paintTabs(f);

  const tab = t < 5 ? ROUTE : t < 6.6 ? SESSION : WORKFLOW;
  if (panel > 0) paintCode(f, tab);

  if (t < 5) {
    const y = LINE_TOP + 3 * LH + 6;
    const w = measure(ctx, text(ROUTE[3]), codeInk) * span(t, 3.1, 3.45);
    if (w > 0) rule(ctx, CODE_X, y, CODE_X + w, y, C.crimson, 0.85, 2);
    paintCompare(f, safe);
  }

  paintChips(f, green);
}
