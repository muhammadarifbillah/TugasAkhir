import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { SITE_CATEGORIES } from "./site-categories";
import { SITE_FEATURES, featureIdsFor } from "./site-features";

type Tree = { [key: string]: Tree | string };
const DICTS = { en, id } as unknown as Record<string, { wizard?: Tree }>;
const at = (tree: Tree | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Tree)[key] : undefined), tree);

describe("site features", () => {
  it("every category has 6–8 unique features, at least 2 core, and checks from its own category", () => {
    expect(Object.keys(SITE_FEATURES).sort()).toEqual(SITE_CATEGORIES.map((c) => c.id).sort());
    for (const c of SITE_CATEGORIES) {
      const list = SITE_FEATURES[c.id];
      expect(list.length, c.id).toBeGreaterThanOrEqual(6);
      expect(list.length, c.id).toBeLessThanOrEqual(8);
      expect(new Set(list.map((f) => f.id)).size, c.id).toBe(list.length);
      expect(list.filter((f) => f.core).length, c.id).toBeGreaterThanOrEqual(2);
      const checkIds = c.checks.map((k) => k.id);
      for (const f of list) for (const k of f.checks ?? []) expect(checkIds, `${c.id}.${f.id}`).toContain(k);
      // The three headline features on the category card stay the same ids, marked core.
      for (const key of c.features) expect(list.find((f) => f.id === key)?.core, `${c.id}.${key}`).toBe(true);
    }
  });

  it("featureIdsFor returns the category's feature ids", () => {
    expect(featureIdsFor("clinic")).toEqual(new Set(SITE_FEATURES.clinic.map((f) => f.id)));
    expect(featureIdsFor("clinic").has("appointments")).toBe(true);
    expect(featureIdsFor("clinic").has("cart")).toBe(false);
  });

  it("every feature has a name and a one-sentence desc in both dictionaries", () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      for (const c of SITE_CATEGORIES) {
        for (const f of SITE_FEATURES[c.id]) {
          const key = `features.${c.id}.${f.id}`;
          const name = at(d.wizard, `${key}.name`);
          const desc = at(d.wizard, `${key}.desc`);
          expect(typeof name, `${lang}:${key}.name`).toBe("string");
          expect((name as string).trim(), `${lang}:${key}.name`).not.toBe("");
          expect(typeof desc, `${lang}:${key}.desc`).toBe("string");
          const s = (desc as string).trim();
          expect(s.length, `${lang}:${key}.desc`).toBeGreaterThan(0);
          expect(s.length, `${lang}:${key}.desc`).toBeLessThanOrEqual(160);
          expect(s.endsWith("."), `${lang}:${key}.desc`).toBe(true);
          // One sentence: no full stop followed by another sentence inside.
          expect(s.slice(0, -1), `${lang}:${key}.desc`).not.toMatch(/[.!?]\s/);
        }
      }
    }
  });
});
