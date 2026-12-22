import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { STAGE_DEFINITIONS } from "@/lib/stages";
import { SHELF_ORDER, SITE_CATEGORIES, categoryForTemplate } from "./site-categories";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

type Tree = { [key: string]: Tree | string };
const DICTS = { en, id } as unknown as Record<string, { categories: Tree }>;

function at(tree: Tree, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Tree)[key] : undefined), tree);
}

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)));
}

describe("site categories", () => {
  // R27: SiteArt is gone, so its illustration data (tone, page blocks, BLOCK_KINDS) went with it. The tone/block tests were
  // removed; the page ids stay because the shelf search matches the page names (gallery-logic searchCategories).
  it("SiteArt and its illustration data are gone; the data the viewer and shelf use stays", () => {
    expect(existsSync(join(process.cwd(), "src/components/site-art/site-art.tsx"))).toBe(false);
    expect(SITE_CATEGORIES).toHaveLength(18);
    expect(new Set(SITE_CATEGORIES.map((c) => c.id)).size).toBe(18);
    for (const c of SITE_CATEGORIES) {
      expect(Object.keys(c).sort(), c.id).toEqual(["checks", "features", "id", "pages", "shelf", "stack", "templates"]);
      expect(c.pages).toHaveLength(3);
      expect(new Set(c.pages.map((p) => p.id)).size).toBe(3);
      for (const p of c.pages) expect(Object.keys(p), `${c.id}.${p.id}`).toEqual(["id"]);
      expect(c.features).toHaveLength(3);
      expect(c.stack.length).toBeGreaterThan(0);
    }
    const src = read("src/lib/site-categories.ts");
    for (const s of ["tone", "blocks", "BLOCK_KINDS", "CategoryTone", "./palette"]) expect(src, s).not.toContain(s);
  });

  it("the 18 site types sit on the confirmed shelves; no shelf is empty and there is no public shelf yet", () => {
    const placement = Object.fromEntries(SHELF_ORDER.map((s) => [s, SITE_CATEGORIES.filter((c) => c.shelf === s).map((c) => c.id).sort()]));
    expect(placement).toEqual({
      sell: ["ecommerce", "marketplace"],
      learn: ["lms", "school"],
      business: ["company", "portfolio", "saas"],
      tech: ["api", "docs"],
      community: ["blog", "community", "jobs", "news", "nonprofit"],
      service: ["clinic", "event", "hotel", "restaurant"],
    });
    expect(SHELF_ORDER).toEqual(["sell", "learn", "business", "tech", "community", "service"]);
    for (const c of SITE_CATEGORIES) expect(SHELF_ORDER, c.id).toContain(c.shelf);
  });

  it("new site types use their id as template code; old codes stay unchanged", () => {
    for (const id of ["portfolio", "blog", "restaurant", "hotel", "event", "nonprofit", "community", "jobs", "school", "docs"] as const) {
      expect(categoryForTemplate(id)?.id, id).toBe(id);
      expect(SITE_CATEGORIES.find((c) => c.id === id)?.templates, id).toEqual([id]);
    }
  });

  it("no source under src still references SiteArt or the illustration data", () => {
    const hits: string[] = [];
    const visit = (rel: string) => {
      const abs = join(process.cwd(), rel);
      if (statSync(abs).isDirectory()) for (const n of readdirSync(abs)) visit(`${rel}/${n}`);
      else if (/\.(ts|tsx)$/.test(rel) && !/\.test\.ts$/.test(rel)) {
        const text = readFileSync(abs, "utf8");
        for (const s of ["SiteArt", "site-art/site-art", "BLOCK_KINDS", "CategoryTone"]) if (text.includes(s)) hits.push(`${rel}: ${s}`);
      }
    };
    visit("src");
    expect(hits).toEqual([]);
  });

  it("every security check names a NIST task and ISO control of its own stage in stages.ts", () => {
    for (const c of SITE_CATEGORIES) {
      expect(new Set(c.checks.map((k) => k.id)).size).toBe(3);
      for (const k of c.checks) {
        const stage = STAGE_DEFINITIONS.find((s) => s.code === k.stage);
        expect(stage, `${c.id}.${k.id}`).toBeDefined();
        expect(stage!.nistTasks, `${c.id}.${k.id}`).toContain(k.nist);
        expect(stage!.isoControls, `${c.id}.${k.id}`).toContain(k.iso);
      }
    }
  });

  it("every check's ISO control is one prisma/seed.ts maps to its NIST task, apart from the owner-listed stretches", () => {
    const seed = read("prisma/seed.ts");
    const isoOf = new Map(
      [...seed.matchAll(/taskCode: "([A-Z]{2}\.\d\.\d)"[^\n]*?iso: \[([^\]]*)\]/g)].map((m) => [m[1], [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1])]),
    );
    expect(isoOf.get("RV.1.2")).toEqual(["A.8.8", "A.8.29"]);
    // Pairs stages.ts uses in its own sub-steps but seed.ts does not map; listed in T16-report.md for the owner.
    const STRETCHES = new Set(["PW.1.2 A.5.15", "PW.1.2 A.8.5", "PW.1.3 A.8.27", "PS.1.1 A.8.28"]);
    const off: string[] = [];
    for (const c of SITE_CATEGORIES)
      for (const k of c.checks) {
        const pair = `${k.nist} ${k.iso}`;
        if (!isoOf.get(k.nist)?.includes(k.iso) && !STRETCHES.has(pair)) off.push(`${c.id}.${k.id}: ${pair}`);
      }
    expect(off).toEqual([]);
  });

  it("every ALLOWED_TEMPLATES value but custom maps to one category; custom, null, undefined and unknown map to none", () => {
    const m = read("src/app/api/projects/route.ts").match(/ALLOWED_TEMPLATES = new Set\(\[([^\]]*)\]\)/);
    expect(m).not.toBeNull();
    const templates = [...m![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    expect(templates).toContain("custom");
    for (const t of ["marketplace", "clinic", "company", "news"]) expect(templates, t).toContain(t);
    for (const t of templates.filter((x) => x !== "custom")) {
      expect(SITE_CATEGORIES.filter((c) => c.templates.includes(t)), t).toHaveLength(1);
      expect(categoryForTemplate(t), t).not.toBeNull();
    }
    expect(categoryForTemplate("e-commerce")?.id).toBe("ecommerce");
    expect(categoryForTemplate("saas")?.id).toBe("saas");
    expect(categoryForTemplate("rest-api")?.id).toBe("api");
    expect(categoryForTemplate("lms")?.id).toBe("lms");
    expect(categoryForTemplate("clinic")?.id).toBe("clinic");
    expect(categoryForTemplate("marketplace")?.id).toBe("marketplace");
    expect(categoryForTemplate("company")?.id).toBe("company");
    expect(categoryForTemplate("news")?.id).toBe("news");
    for (const t of ["custom", null, undefined, "zzz"]) expect(categoryForTemplate(t), String(t)).toBeNull();
    // Every category is reachable from a template code.
    for (const c of SITE_CATEGORIES) expect(c.templates.length, c.id).toBeGreaterThan(0);
    // ...and every allowed code can be picked in the new-project dialog, with its label in both dictionaries.
    const dialog = read("src/components/new-project-dialog.tsx");
    for (const t of templates) expect(dialog, t).toContain(`code: "${t}"`);
    const labels = [...dialog.matchAll(/label: "(template\w+)"/g)].map((x) => x[1]).filter((k) => k !== "templateCustom");
    expect(labels).toHaveLength(SITE_CATEGORIES.length);
    for (const k of labels)
      for (const d of [en, id] as unknown as { dashboard: Record<string, string> }[]) {
        for (const key of [k, `${k}Desc`, `${k}Req`]) expect(d.dashboard[key]?.trim(), key).toBeTruthy();
      }
  });

  it("id and en dictionaries describe every category, page, feature and check", () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      const cat = d.categories;
      expect(cat, lang).toBeDefined();
      const str = (path: string) => {
        const v = at(cat, path);
        expect(typeof v, `${lang}:${path}`).toBe("string");
        expect((v as string).trim(), `${lang}:${path}`).not.toBe("");
      };
      str("galleryLabel");
      // R27: artLabel only labelled the SiteArt illustration.
      expect(at(cat, "artLabel"), lang).toBeUndefined();
      for (const shelf of SHELF_ORDER) str(`shelves.${shelf}`);
      expect(Object.keys(at(cat, "shelves") as object).sort(), lang).toEqual([...SHELF_ORDER].sort());
      for (const c of SITE_CATEGORIES) {
        str(`items.${c.id}.name`);
        str(`items.${c.id}.desc`);
        for (const p of c.pages) str(`items.${c.id}.pages.${p.id}`);
        for (const f of c.features) str(`items.${c.id}.features.${f}`);
        for (const k of c.checks) str(`items.${c.id}.checks.${k.id}`);
      }
    }
    expect(keys(DICTS.id.categories).sort()).toEqual(keys(DICTS.en.categories).sort());
    for (const shelf of SHELF_ORDER)
      expect(SITE_CATEGORIES.some((c) => c.shelf === shelf), shelf).toBe(true);
  });

  it("each type carries one name: the wizard label matches the category name (case aside); REST API is a backend", () => {
    const dialog = read("src/components/new-project-dialog.tsx");
    const pairs = [...dialog.matchAll(/code: "([^"]+)", label: "(\w+)"/g)].filter((m) => m[1] !== "custom");
    expect(pairs).toHaveLength(SITE_CATEGORIES.length);
    for (const [lang, d] of Object.entries({ en, id } as unknown as Record<string, { dashboard: Record<string, string>; categories: { items: Record<string, { name: string; desc: string }> } }>)) {
      for (const [, code, label] of pairs) {
        const c = categoryForTemplate(code)!;
        expect(d.categories.items[c.id].name.toLowerCase(), `${lang}:${c.id}`).toBe(d.dashboard[label].toLowerCase());
      }
      expect(d.categories.items.api.desc.toLowerCase(), lang).toContain("backend");
      // The school text points to the learning portal by its real name.
      expect(d.categories.items.school.desc, lang).toContain(d.categories.items.lms.name);
    }
    expect(en.categories.items.api.name).toBe("REST API backend");
    expect(id.categories.items.api.name).toBe("Backend REST API");
  });

  it("English checks avoid 'whether … not' double negatives and English school copy explains PPDB", () => {
    for (const c of SITE_CATEGORIES)
      for (const k of c.checks) {
        const s = (en.categories.items as Record<string, { checks: Record<string, string> }>)[c.id].checks[k.id];
        expect(s, `${c.id}.${k.id}`).not.toMatch(/whether[^.]*\b(cannot|can't|not|no)\b/);
      }
    for (const s of [en.categories.items.school.desc, en.dashboard.templateSchoolDesc]) expect(s).toMatch(/PPDB[^.]*Indonesia|Indonesia[^.]*PPDB/);
  });

  it("site-categories.ts imports neither React nor @/lib/stages", () => {
    const src = read("src/lib/site-categories.ts");
    expect(src).not.toMatch(/from ["']react["']/);
    expect(src).not.toContain("@/lib/stages");
    expect(src).not.toMatch(/from ["']\.\/stages["']/);
  });
});
