import { describe, expect, it } from "vitest";
import { COLUMN_X, LAYER_Y, PARTS, STRUKTUR_LOOP, strukturAt } from "./struktur-plan";

describe("struktur plan", () => {
  it("has nine parts with unique ids", () => {
    expect(PARTS).toHaveLength(9);
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(9);
  });

  it("puts each layer slab on its LAYER_Y", () => {
    expect([...LAYER_Y]).toEqual([1.55, 0, -1.55]);
    for (let n = 0; n < 3; n++) {
      const slab = PARTS.find((p) => p.id === `layer-${n}`);
      expect(slab?.slot[1]).toBe(LAYER_Y[n]);
    }
  });

  it("starts every part at its from position", () => {
    const { parts } = strukturAt(0);
    parts.forEach((s, i) => {
      expect(s.progress).toBe(0);
      expect(s.position).toEqual([...PARTS[i].from]);
    });
  });

  it("has every part in its slot by t = 8", () => {
    const { parts } = strukturAt(8);
    parts.forEach((s, i) => {
      expect(s.progress).toBe(1);
      for (let a = 0; a < 3; a++) expect(Math.abs(s.position[a] - PARTS[i].slot[a])).toBeLessThan(1e-9);
    });
  });

  it("raises the boundary between 4.4 and 6", () => {
    expect(strukturAt(4.4).boundary).toBe(0);
    expect(strukturAt(6).boundary).toBe(1);
  });

  it("grows the beams between 6 and 7.2", () => {
    expect(strukturAt(6).beams).toBe(0);
    expect(strukturAt(7.2).beams).toBe(1);
  });

  it("grows the layer stubs between 4.6 and 5.6", () => {
    expect(strukturAt(4.6).stubs).toBeCloseTo(0);
    expect(strukturAt(5.6).stubs).toBeCloseTo(1);
  });

  it("runs one packet per column and phase", () => {
    expect(COLUMN_X).toEqual([-2.55, 2.55]);
    const { packets } = strukturAt(8);
    expect(packets).toHaveLength(4);
    for (const p of packets) {
      expect(COLUMN_X).toContain(p.x);
      expect(p.alpha).toBeGreaterThan(0);
    }
  });

  it("draws the shell between 8.2 and 9.4", () => {
    expect(strukturAt(8.2).shell).toBe(0);
    expect(strukturAt(9.4).shell).toBe(1);
  });

  it("fades in and out at the loop ends", () => {
    expect(strukturAt(0.05).fade).toBeLessThan(0.15);
    expect(strukturAt(6).fade).toBe(1);
    expect(strukturAt(11.95).fade).toBeLessThan(0.15);
  });

  it("is deterministic", () => {
    expect(strukturAt(5.5)).toEqual(strukturAt(5.5));
  });

  it("wraps time around the loop", () => {
    expect(strukturAt(STRUKTUR_LOOP + 5.5)).toEqual(strukturAt(5.5));
  });

  it("models the database layer chips as cylinders so storage reads distinct from browser and server boxes", () => {
    const dbChips = PARTS.filter((p) => p.id.startsWith("chip-2-"));
    expect(dbChips).toHaveLength(2);
    for (const chip of dbChips) expect(chip.shape).toBe("cyl");
    for (const other of PARTS.filter((p) => !p.id.startsWith("chip-2-"))) expect(other.shape).toBe("box");
  });
});
