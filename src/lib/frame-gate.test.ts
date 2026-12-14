import { describe, expect, it } from "vitest";
import { createFrameGate } from "./frame-gate";

describe("createFrameGate", () => {
  it("opens on the first frame", () => {
    expect(createFrameGate(15)(1000)).toBe(true);
  });

  it("stays closed until the interval passes", () => {
    const gate = createFrameGate(15);
    expect(gate(1000)).toBe(true);
    expect(gate(1050)).toBe(false);
    expect(gate(1066)).toBe(false);
    expect(gate(1067)).toBe(true);
  });

  it("honours the requested rate", () => {
    const gate = createFrameGate(2);
    expect(gate(0)).toBe(true);
    expect(gate(400)).toBe(false);
    expect(gate(500)).toBe(true);
  });
});
