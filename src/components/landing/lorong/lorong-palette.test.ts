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

// Starlight Cobalt + Porcelain tokens, plus scan statuses and real architectural materials (paper, limestone, warm trim).
const LANDING = ["091122", "111C33", "1A2947", "3D5478", "5A76A3", "9FB3D4", "F4F7FC", "6AA8FF", "93C0FF", "C9DCF8", "1D4ED8", "163A82", "1E40AF", "12284C", "7BA7E8", "284A85", "E4EEFC", "EDF3FC"];
const KEEP = new Set([...LANDING, "5FBF8F", "E5484D", "F0883E", "D9B45E", "C93B3F", "9A7420", "ECE0C2", "E4D7B9", "D9CBA9", "DDCDAB", "D8CFC0", "D8A66C"]);

const RETIRED_EMERALD = new Set(["02D564", "2AC66A", "8DE0B4", "047842", "04532B", "0C502D", "104E2D", "070709", "040406", "16151A", "1F2326", "45554C", "5E6B64", "65776E", "A3B0A8", "F4F7F5"]);

/** Retired obsidian/emerald or saturated bright-brass literal outside approved architectural materials. */
function offPalette(h: string): boolean {
  if (KEEP.has(h)) return false;
  if (RETIRED_EMERALD.has(h)) return true;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
  let hue = 0;
  if (c) hue = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  hue = (hue * 60 + 360) % 360;
  const greenEmerald = hue >= 130 && hue <= 170 && c > 28;
  const brass = hue >= 28 && hue <= 60 && c > 40;
  return greenEmerald || brass;
}

describe("corridor palette follows Starlight Cobalt & Porcelain Citadel", () => {
  it("has no retired obsidian/emerald or off-palette brass literal left in the corridor", () => {
    const hits = walk(DIR).flatMap((f) =>
      [...readFileSync(join(process.cwd(), f), "utf8").matchAll(/(?:#|0x)([0-9a-fA-F]{6})\b/g)]
        .map((m) => m[1]!.toUpperCase())
        .filter(offPalette)
        .map((h) => `${f}: ${h}`),
    );
    expect(hits).toEqual([]);
  });

  it("scene background and fog use the Starlight Navy surface tone", () => {
    const scene = readFileSync(join(process.cwd(), DIR, "scene.ts"), "utf8");
    expect(scene).toContain("scene.background = new THREE.Color(0x111c33)");
    expect(scene).toContain("scene.fog = new THREE.Fog(0x111c33");
  });

  it("corridor tokens are Starlight Cobalt tokens; statuses keep their meaning", () => {
    expect(C.navy).toBe("#091122");
    expect(C.ink).toBe("#091122");
    expect(C.deep).toBe("#111C33");
    expect(C.accent).toBe("#6AA8FF");
    expect(C.mist).toBe("#9FB3D4");
    expect(C.low).toBe("#9FB3D4");
    expect([C.ok, C.critical, C.high, C.medium]).toEqual(["#5fbf8f", "#e5484d", "#f0883e", "#d9b45e"]);
    expect(TEMPER.map((n) => hex(n).toUpperCase())).toEqual(["#3D5478", "#5A76A3", "#7BA7E8", "#1D4ED8", "#6AA8FF"]);
  });
});
