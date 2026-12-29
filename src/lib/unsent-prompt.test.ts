import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearUnsentPrompts, joinPrompts, unsentPrompt } from "./unsent-prompt";

const stored = new Map<string, string>();
const storage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
};
const open = (projectId = "p1", stage = "design") => unsentPrompt(projectId, stage, () => storage);
/** What a reload does: the module starts anew, the storage stays. */
const afterReload = async (projectId?: string, stage?: string) => {
  vi.resetModules();
  const { unsentPrompt: fresh } = await import("./unsent-prompt");
  return fresh(projectId ?? "p1", stage ?? "design", () => storage);
};

beforeEach(() => stored.clear());

describe("a prompt that is on its way", () => {
  it("is there after a reload until an answer arrives, for its own project and stage", async () => {
    open().sending("Plan the site.", 2);
    expect((await afterReload()).load(["A", "B"])).toBe("Plan the site.");
    expect((await afterReload("p2")).load([])).toBeNull();
    expect((await afterReload("p1", "testing")).load([])).toBeNull();
    open().clear();
    expect((await afterReload()).load(["A", "B"])).toBeNull();
    expect(stored.size).toBe(0);
  });

  it("is not offered again while it is still on its way, only once it has failed", () => {
    const unsent = open("p3");
    unsent.sending("Plan the site.", 0);
    expect(open("p3").load([])).toBeNull();
    unsent.failed();
    expect(open("p3").load([])).toBe("Plan the site.");
  });

  it("is not offered when the chat has it already", async () => {
    open().sending("Go on with sk-abcdefghijklmnopqrstuvwx", 1);
    const unsent = await afterReload();
    expect(unsent.load(["Go on", "Go on with [REDACTED]"])).toBeNull();
    expect(unsent.load(["Go on", "[BUILD MODE] Go on with [REDACTED]"])).toBeNull();
    // The same words from before do not count.
    expect(unsent.load(["Go on with [REDACTED]"])).toBe("Go on with sk-abcdefghijklmnopqrstuvwx");
    expect(unsent.load(["Go on", "Something else"])).toBe("Go on with sk-abcdefghijklmnopqrstuvwx");
  });

  it("does without storage, and with something else in it", () => {
    const none = unsentPrompt("p4", "design", () => { throw new Error("denied"); });
    none.sending("A", 0);
    none.failed();
    expect(none.load([])).toBeNull();
    none.clear();
    open("p5").sending("A", 0);
    for (const value of ["", "{", "null", '{"prompt":5}']) {
      stored.set([...stored.keys()][0], value);
      const unsent = open("p5");
      unsent.failed();
      expect(unsent.load([])).toBeNull();
    }
  });
});

it("a full storage does not bring an older prompt back", async () => {
  open("p6").sending("The first one.", 0);
  const full = { ...storage, setItem: () => { throw new Error("full"); } };
  unsentPrompt("p6", "design", () => full).sending("The second one.", 1);
  expect((await afterReload("p6")).load([])).toBeNull();
});

it("the login page leaves none of them, and nothing else", () => {
  const kept: Record<string, unknown> = { "fuse.unsentPrompt.p1.design": "a", "fuse.unsentPrompt.p2.testing": "b", other: "c" };
  Object.defineProperty(kept, "removeItem", { value: (key: string) => void delete kept[key] });
  clearUnsentPrompts(() => kept as never);
  expect(kept).toEqual({ other: "c" });
  expect(() => clearUnsentPrompts(() => { throw new Error("denied"); })).not.toThrow();
  expect(readFileSync("src/components/auth/login-form.tsx", "utf8")).toContain("useEffect(() => clearUnsentPrompts(), []);");
});

it("a prompt that comes back stands before what was typed meanwhile", () => {
  expect(joinPrompts("Plan the site.", "")).toBe("Plan the site.");
  expect(joinPrompts("Plan the site.", " \n")).toBe("Plan the site.");
  expect(joinPrompts("Plan the site.", "Still typing.")).toBe("Plan the site.\n\nStill typing.");
  // It is back already.
  expect(joinPrompts("Plan the site.", "Plan the site.")).toBe("Plan the site.");
  expect(joinPrompts("Plan the site.", "Plan the site.\n\nStill typing.")).toBe("Plan the site.\n\nStill typing.");
});
