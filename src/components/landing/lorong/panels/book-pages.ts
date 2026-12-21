/**
 * Hand-over grimoires (portrait 512 × 704): brass-cornered leather covers and
 * parchment pages, like the books in a game. English, like the files FUSE exports.
 */
import { type BookDef, SAMPLE_PROJECT } from "../facts";
import { type Ctx, MONO, SERIF, text } from "./kit";

export const PAGE_W = 512;
export const PAGE_H = 704;

const PAPER = "#ece0c2";
const INK = "#2a2119";
const BRASS = "#5A76A3";
const BRASS_LIGHT = "#93C0FF";
const EMERALD = "#6AA8FF";
const ROMAN = ["I", "II", "III", "IV", "V"] as const;

function diamond(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A rule broken by a diamond, the ornament under a heading. */
function ornament(ctx: Ctx, y: number, width = 180) {
  const cx = PAGE_W / 2;
  ctx.strokeStyle = "rgba(90,118,163,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - width / 2, y);
  ctx.lineTo(cx - 16, y);
  ctx.moveTo(cx + 16, y);
  ctx.lineTo(cx + width / 2, y);
  ctx.stroke();
  diamond(ctx, cx, y, 7, BRASS);
}

function centered(ctx: Ctx, s: string, y: number, color: string, size: number, weight = 600, family = SERIF) {
  ctx.textAlign = "center";
  text(ctx, s, PAGE_W / 2, y, color, size, weight, family, PAGE_W - 100);
  ctx.textAlign = "left";
}

/** Parchment: aged, mottled, darker toward the spine and the cut edges. */
function paper(ctx: Ctx, spineLeft: boolean) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  for (let i = 0; i < 240; i += 1) {
    const x = Math.random() * PAGE_W;
    const y = Math.random() * PAGE_H;
    const r = 2 + Math.random() * 14;
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(90,118,163,0.035)" : "rgba(255,250,232,0.07)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The cut edges and the gutter of a bound page.
  const edge = ctx.createLinearGradient(0, 0, 0, 44);
  edge.addColorStop(0, "rgba(28,22,16,0.28)");
  edge.addColorStop(1, "rgba(28,22,16,0)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, PAGE_W, 44);
  ctx.fillRect(0, PAGE_H - 28, PAGE_W, 28);
  const g = spineLeft ? ctx.createLinearGradient(0, 0, 64, 0) : ctx.createLinearGradient(PAGE_W, 0, PAGE_W - 64, 0);
  g.addColorStop(0, "rgba(28,22,16,0.38)");
  g.addColorStop(1, "rgba(28,22,16,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  // A tooled frame inside the page.
  ctx.strokeStyle = "rgba(90,118,163,0.42)";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, PAGE_W - 60, PAGE_H - 60);
  ctx.strokeStyle = "rgba(90,118,163,0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(38, 38, PAGE_W - 76, PAGE_H - 76);
  diamond(ctx, 38, 38, 4, "rgba(90,118,163,0.45)");
  diamond(ctx, PAGE_W - 38, 38, 4, "rgba(90,118,163,0.45)");
  diamond(ctx, 38, PAGE_H - 38, 4, "rgba(90,118,163,0.45)");
  diamond(ctx, PAGE_W - 38, PAGE_H - 38, 4, "rgba(90,118,163,0.45)");
}

function folio(ctx: Ctx, n: number) {
  const y = PAGE_H - 30;
  diamond(ctx, PAGE_W / 2, y - 6, 13, "rgba(90,118,163,0.28)");
  ctx.textAlign = "center";
  text(ctx, String(n), PAGE_W / 2, y, "rgba(42,33,25,0.75)", 15, 600, SERIF);
  ctx.textAlign = "left";
}

/** One brass corner plate: an L bent the way the corner turns. */
function cornerPlate(ctx: Ctx, x: number, y: number, sx: 1 | -1, sy: 1 | -1) {
  const S = 96;
  const C = 30;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(S, 0);
  ctx.lineTo(S, C);
  ctx.lineTo(C, C);
  ctx.lineTo(C, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, "#f4f2ec");
  g.addColorStop(0.45, "#d8a66c");
  g.addColorStop(1, "#4c4e51");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(42,26,8,0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(S - 12, 12);
  ctx.lineTo(S - 12, C - 6);
  ctx.lineTo(C - 6, C - 6);
  ctx.lineTo(C - 6, S - 12);
  ctx.lineTo(12, S - 12);
  ctx.closePath();
  ctx.strokeStyle = "rgba(29,78,216,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const [px, py] of [
    [20, 20],
    [S - 20, 20],
    [20, S - 20],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#1D4ED8";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - 1, py - 1, 2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(244,247,252,0.85)";
    ctx.fill();
  }
  ctx.restore();
}

/** A leaf-and-curl tooling stroke, mirrored down both sides of the medallion. */
function filigree(ctx: Ctx, x: number, y: number, dir: 1 | -1) {
  ctx.strokeStyle = "rgba(147,192,255,0.4)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + dir * 42, y - 46, x + dir * 96, y - 18, x + dir * 82, y + 34);
  ctx.bezierCurveTo(x + dir * 74, y + 66, x + dir * 38, y + 56, x + dir * 44, y + 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + dir * 66, y - 40, 16, 7, dir * 0.6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(147,192,255,0.25)";
  ctx.fill();
}

/** A small square gem in a brass mount. */
function setGem(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r, 0);
  ctx.closePath();
  ctx.fillStyle = "#1D4ED8";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -r + 7);
  ctx.lineTo(r - 7, 0);
  ctx.lineTo(0, r - 7);
  ctx.lineTo(-r + 7, 0);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, 2, 0, 0, r);
  g.addColorStop(0, "#E4EEFC");
  g.addColorStop(0.45, EMERALD);
  g.addColorStop(1, "#1E40AF");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

/** The cover: tooled leather, brass corners, an emerald cabochon. */
export function paintCover(ctx: Ctx, def: BookDef) {
  ctx.fillStyle = def.tint;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const light = ctx.createRadialGradient(PAGE_W / 2, PAGE_H * 0.42, 40, PAGE_W / 2, PAGE_H * 0.42, PAGE_W);
  light.addColorStop(0, "rgba(255,255,255,0.12)");
  light.addColorStop(0.55, "rgba(255,255,255,0.02)");
  light.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  // Leather grain.
  for (let i = 0; i < 1500; i += 1) {
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.035)";
    ctx.fillRect(Math.random() * PAGE_W, Math.random() * PAGE_H, 2 + Math.random() * 5, 1);
  }
  // Hinge shadow down the spine edge.
  const hinge = ctx.createLinearGradient(0, 0, 34, 0);
  hinge.addColorStop(0, "rgba(0,0,0,0.5)");
  hinge.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hinge;
  ctx.fillRect(0, 0, 34, PAGE_H);

  // Doubled tooling line inside the edges.
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, PAGE_W - 36, PAGE_H - 36);
  ctx.strokeStyle = "rgba(147,192,255,0.55)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(30, 30, PAGE_W - 60, PAGE_H - 60);
  ctx.strokeStyle = "rgba(147,192,255,0.22)";
  ctx.lineWidth = 1;
  ctx.strokeRect(38, 38, PAGE_W - 76, PAGE_H - 76);

  cornerPlate(ctx, 26, 26, 1, 1);
  cornerPlate(ctx, PAGE_W - 26, 26, -1, 1);
  cornerPlate(ctx, 26, PAGE_H - 26, 1, -1);
  cornerPlate(ctx, PAGE_W - 26, PAGE_H - 26, -1, -1);

  filigree(ctx, 148, 286, -1);
  filigree(ctx, 364, 286, 1);
  setGem(ctx, 104, 286, 30);
  setGem(ctx, 408, 286, 30);

  // The cabochon: halo, brass ring, studs, then the stone.
  const cx = PAGE_W / 2;
  const cy = 286;
  const halo = ctx.createRadialGradient(cx, cy, 54, cx, cy, 186);
  halo.addColorStop(0, "rgba(216,166,108,0.3)");
  halo.addColorStop(0.55, "rgba(216,166,108,0.12)");
  halo.addColorStop(1, "rgba(216,166,108,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);
  const ring = ctx.createLinearGradient(cx - 108, cy - 108, cx + 108, cy + 108);
  ring.addColorStop(0, "#f4f2ec");
  ring.addColorStop(0.35, "#d8a66c");
  ring.addColorStop(0.7, "#4c4e51");
  ring.addColorStop(1, "#d8a66c");
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.fillStyle = "#111C33";
  ctx.fill();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const px = cx + Math.cos(a) * 102;
    const py = cy + Math.sin(a) * 102;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? "#f4f2ec" : "#4c4e51";
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 1.18);
  const stone = ctx.createRadialGradient(-20, -26, 4, 0, 0, 66);
  stone.addColorStop(0, "#F4F7FC");
  stone.addColorStop(0.35, "#93C0FF");
  stone.addColorStop(0.75, "#1D4ED8");
  stone.addColorStop(1, "#163A82");
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fillStyle = stone;
  ctx.fill();
  ctx.strokeStyle = "rgba(220,255,240,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-14, -20, 26, Math.PI * 0.8, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  text(ctx, "FUSE · SECURE SDLC", cx, 90, "rgba(244,247,252,0.9)", 15, 600, MONO, 300);
  const size = Math.min(64, (64 * 10) / Math.max(10, def.title[0].length));
  text(ctx, def.title[0], cx, 462, "#f3e9d2", size, 700, SERIF, PAGE_W - 150);
  text(ctx, def.title[1], cx, 524, "#f3e9d2", size, 700, SERIF, PAGE_W - 150);
  ornament(ctx, 548, 210);
  text(ctx, SAMPLE_PROJECT.name, cx, 586, "rgba(243,233,210,0.92)", 23, 500, SERIF, 260);
  // File kind on a brass tag, so six similar covers stay tellable apart.
  const tagW = 92;
  const tagH = 34;
  ctx.fillStyle = "rgba(147,192,255,0.16)";
  ctx.strokeStyle = "rgba(147,192,255,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - tagW / 2, 612, tagW, tagH, 6);
  ctx.fill();
  ctx.stroke();
  text(ctx, def.kind, cx, 636, BRASS_LIGHT, 17, 700, MONO, tagW - 18);
  text(ctx, def.file, cx, 676, "rgba(147,192,255,0.72)", 13, 500, MONO, 260);
  ctx.textAlign = "left";
}

/** Left page of the first spread (inside of the cover). */
export function paintContents(ctx: Ctx, def: BookDef) {
  paper(ctx, false);
  centered(ctx, "Contents", 124, INK, 42, 700);
  ornament(ctx, 152, 200);
  def.chapters.forEach((ch, i) => {
    const y = 216 + i * 62;
    text(ctx, ROMAN[i], 68, y, BRASS, 19, 700, SERIF);
    text(ctx, ch.title, 116, y, INK, 23, 600, SERIF, 250);
    ctx.textAlign = "left";
    const tw = Math.min(250, ctx.measureText(ch.title).width);
    ctx.strokeStyle = "rgba(90,118,163,0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(126 + tw, y - 6);
    ctx.lineTo(PAGE_W - 84, y - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "right";
    text(ctx, String(i + 2), PAGE_W - 68, y, "rgba(42,33,25,0.7)", 18, 500, SERIF);
    ctx.textAlign = "left";
  });
  ctx.textAlign = "center";
  text(ctx, "Generated by FUSE from the", PAGE_W / 2, PAGE_H - 130, "rgba(42,33,25,0.62)", 16, 500, SERIF);
  text(ctx, "results of all five gates.", PAGE_W / 2, PAGE_H - 104, "rgba(42,33,25,0.62)", 16, 500, SERIF);
  ctx.textAlign = "left";
}

/** Chapter pages alternate right (odd) and left (even) of a spread. */
export function paintChapter(ctx: Ctx, def: BookDef, index: number) {
  paper(ctx, index % 2 === 0);
  const ch = def.chapters[index];
  // A faint watermark, so a page with few lines still reads as a grimoire.
  ctx.save();
  ctx.globalAlpha = 0.06;
  diamond(ctx, PAGE_W / 2, 430, 150, "#5A76A3");
  ctx.strokeStyle = "#5A76A3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(PAGE_W / 2, 430, 176, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  centered(ctx, `C H A P T E R   ${ROMAN[index]}`, 96, BRASS, 15, 600, SERIF);
  centered(ctx, ch.title, 158, INK, ch.title.length > 16 ? 30 : 38, 700);
  ornament(ctx, 186, 170);
  ch.lines.forEach((line, i) => {
    const mono = /[./]/.test(line) && !line.includes(" ");
    text(ctx, line, 66, 256 + i * 46, INK, mono ? 19 : 22, mono ? 500 : 500, mono ? MONO : SERIF, PAGE_W - 132);
  });
  folio(ctx, index + 2);
}

export function paintColophon(ctx: Ctx, def: BookDef) {
  paper(ctx, false);
  centered(ctx, "Notes", 124, INK, 40, 700);
  ornament(ctx, 152, 190);
  def.notes.forEach((line, i) => text(ctx, line, 66, 218 + i * 40, INK, 21, 500, SERIF, PAGE_W - 132));
  // A wax-seal style stamp, drawn rather than a bitmap.
  const cx = PAGE_W / 2;
  const cy = 566;
  ctx.strokeStyle = "rgba(90,118,163,0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,118,163,0.3)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 36, 0, Math.PI * 2);
  ctx.stroke();
  diamond(ctx, cx, cy, 16, EMERALD);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    diamond(ctx, cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 3.5, "rgba(90,118,163,0.65)");
  }
  folio(ctx, 7);
}

/** Marbled endpaper, the same for every book (one shared texture). */
export function paintEndpaper(ctx: Ctx) {
  ctx.fillStyle = "#ddcdab";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  for (let i = 0; i < 26; i += 1) {
    ctx.strokeStyle = i % 3 === 0 ? "rgba(29,78,216,0.16)" : "rgba(90,118,163,0.14)";
    ctx.lineWidth = 1 + Math.random() * 3;
    ctx.beginPath();
    const y = Math.random() * PAGE_H;
    ctx.moveTo(-40, y);
    ctx.bezierCurveTo(PAGE_W * 0.3, y + 90, PAGE_W * 0.6, y - 110, PAGE_W + 40, y + 30);
    ctx.stroke();
  }
  const shade = ctx.createLinearGradient(0, 0, 90, 0);
  shade.addColorStop(0, "rgba(28,22,16,0.45)");
  shade.addColorStop(1, "rgba(28,22,16,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 90, PAGE_H);
  // A bookplate, so the inside cover reads as an endpaper rather than a blank leaf.
  const cx = PAGE_W / 2;
  const cy = PAGE_H / 2;
  ctx.strokeStyle = "rgba(90,118,163,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 118, 158, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,118,163,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 106, 146, 0, 0, Math.PI * 2);
  ctx.stroke();
  diamond(ctx, cx, cy, 34, "rgba(90,118,163,0.22)");
  diamond(ctx, cx, cy, 18, "rgba(29,78,216,0.35)");
}

/** Outside back board, shared: dark leather with a brass border. */
export function paintBack(ctx: Ctx) {
  ctx.fillStyle = "#1A2947";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const g = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  g.addColorStop(0, "rgba(255,255,255,0.08)");
  g.addColorStop(0.5, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.strokeStyle = "rgba(90,118,163,0.5)";
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, PAGE_W - 64, PAGE_H - 64);
  diamond(ctx, PAGE_W / 2, PAGE_H / 2, 26, "rgba(90,118,163,0.35)");
}

/** The cut page edges: a stack of leaves seen from the side. */
export function paintEdges(ctx: Ctx) {
  ctx.fillStyle = "#d9cba9";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(139,106,62,${0.04 + Math.random() * 0.16})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(28,22,16,0.28)");
  g.addColorStop(0.5, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(28,22,16,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
}
