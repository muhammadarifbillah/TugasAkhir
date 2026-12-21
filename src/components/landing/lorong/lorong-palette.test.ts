import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { C, TEMPER, hex } from "./palette";

const DIR = "src/components/landing/lorong";
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}

// The landing's own tokens, plus scan statuses and real materials (paper, limestone, copper) that keep their colours.
const LANDING = ["070709", "16151A", "1F2326", "45554C", "5E6B64", "65776E", "A3B0A8", "F4F7F5", "02D564", "2AC66A", "047842", "8DE0B4"];
const KEEP = new Set([...LANDING, "5FBF8F", "E5484D", "F0883E", "D9B45E", "C93B3F", "9A7420", "ECE0C2", "E4D7B9", "D9CBA9", "DDCDAB", "D8CFC0", "D8A66C"]);

/** A royal-blue or brass literal: the hue families the landing does not use. */
function offPalette(h: string): boolean {
  if (KEEP.has(h)) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min, L = (max + min) / 510;
  let hue = 0;
  if (c) hue = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  hue = (hue * 60 + 360) % 360;
  const blue = hue >= 185 && hue <= 255 && (c > 30 || (L < 0.3 && c > 6));
  const brass = hue >= 28 && hue <= 60 && c > 40;
  return blue || brass;
}

describe("corridor palette follows the landing (graphite + emerald)", () => {
  it("has no royal-blue or brass literal left in the corridor", () => {
    const hits = walk(DIR).flatMap((f) =>
      [...readFileSync(join(process.cwd(), f), "utf8").matchAll(/(?:#|0x)([0-9a-fA-F]{6})\b/g)]
        .map((m) => m[1]!.toUpperCase())
        .filter(offPalette)
        .map((h) => `${f}: ${h}`),
    );
    expect(hits).toEqual([]);
  });

  it("scene background and fog use the landing's surface tone", () => {
    const scene = readFileSync(join(process.cwd(), DIR, "scene.ts"), "utf8");
    expect(scene).toContain("scene.background = new THREE.Color(0x1f2326)");
    expect(scene).toContain("scene.fog = new THREE.Fog(0x1f2326");
  });

  it("corridor tokens are the landing tokens; statuses keep their meaning", () => {
    expect(C.navy).toBe("#070709");
    expect(C.ink).toBe("#070709");
    expect(C.deep).toBe("#16151A");
    expect(C.accent).toBe("#2AC66A");
    expect(C.mist).toBe("#A3B0A8");
    expect(C.low).toBe("#A3B0A8");
    expect([C.ok, C.critical, C.high, C.medium]).toEqual(["#5fbf8f", "#e5484d", "#f0883e", "#d9b45e"]);
    expect(TEMPER.map((n) => hex(n).toUpperCase())).toEqual(["#5E6B64", "#A3B0A8", "#8DE0B4", "#2AC66A", "#02D564"]);
  });
});
