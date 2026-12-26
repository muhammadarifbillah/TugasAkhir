import { describe, expect, it } from "vitest";
import { DRAFT_TTL_MS, clearDraft, draftKey, loadDraft, saveDraft } from "./wizard-draft";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("wizard draft", () => {
  it("saves, loads and clears a draft under fuse.projectDraft.<userId>", () => {
    const s = memoryStorage();
    saveDraft("user-1", { step: 3, template: "e-commerce", features: ["cart"], theme: null, layoutId: "auto", targets: ["web"], name: "Toko" }, s);
    expect(s.map.has(draftKey("user-1"))).toBe(true);
    const d = loadDraft("user-1", Date.now(), s);
    expect(d?.template).toBe("e-commerce");
    expect(d?.features).toEqual(["cart"]);
    expect(d?.name).toBe("Toko");
    expect(d?.v).toBe(1);
    clearDraft("user-1", s);
    expect(loadDraft("user-1", Date.now(), s)).toBeNull();
  });

  it("never stores or returns PAT/token fields", () => {
    const s = memoryStorage();
    const draft = {
      step: 7,
      template: "saas",
      features: null,
      theme: null,
      layoutId: "auto",
      targets: ["web"],
      pat: "ghp_secret",
      token: "secret",
    } as never;
    saveDraft("u", draft, s);
    expect(s.map.get(draftKey("u"))).not.toContain("ghp_secret");
    expect(loadDraft("u", Date.now(), s)).not.toHaveProperty("pat");
  });

  it("expires after 7 days and rejects corrupt or old-version JSON", () => {
    const s = memoryStorage();
    saveDraft("u", { step: 1, template: null, features: null, theme: null, layoutId: "auto", targets: [] }, s);
    const saved = JSON.parse(s.map.get(draftKey("u"))!);
    expect(loadDraft("u", saved.savedAt + DRAFT_TTL_MS + 1, s)).toBeNull();
    s.map.set(draftKey("u"), "{not json");
    expect(loadDraft("u", Date.now(), s)).toBeNull();
    s.map.set(draftKey("u"), JSON.stringify({ v: 0, savedAt: Date.now(), step: 1 }));
    expect(loadDraft("u", Date.now(), s)).toBeNull();
  });
});
