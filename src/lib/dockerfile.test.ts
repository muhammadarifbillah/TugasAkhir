import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

/** Destinations (repo-relative, "/"-separated) the runtime stage copies from the build stage. */
function runtimeCopies(dockerfile: string): string[] {
  const stage = dockerfile.split(/^FROM .* AS runtime$/m)[1] ?? "";
  const out: string[] = [];
  for (const line of stage.split("\n")) {
    const m = /^COPY --from=build (.+)$/.exec(line.trim());
    if (!m) continue;
    const parts = m[1].split(/\s+/);
    const dest = parts.pop()!;
    const sources = parts.map((p) => p.replace(/^\/app\//, ""));
    // "COPY a b ./dir/" puts each file into dir; "COPY a ./a" maps one path.
    if (dest.endsWith("/")) for (const s of sources) out.push(s);
    else out.push(dest.replace(/^\.\//, ""));
  }
  return out;
}

function resolveImport(from: string, spec: string): string | null {
  if (!spec.startsWith(".") && !spec.startsWith("@/")) return null;
  const base = spec.startsWith("@/") ? join(ROOT, "src", spec.slice(2)) : resolve(dirname(from), spec);
  const candidates = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts")];
  if (/\.[cm]?[jt]sx?$/.test(base)) candidates.unshift(base);
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error(`cannot resolve ${spec} from ${from}`);
}

/** Every local file reachable from `entry` through relative or "@/" imports (generated client excluded: it is copied whole). */
function reachable(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.includes(join("src", "generated"))) continue;
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)[^"'\n]*?from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|^import\s+["']([^"']+)["']/gm)) {
      const target = resolveImport(file, m[1] ?? m[2] ?? m[3]);
      if (target) queue.push(target);
    }
  }
  return [...seen].map((f) => relative(ROOT, f).split("\\").join("/"));
}

describe("Dockerfile runtime stage", () => {
  it("copies every local file prisma/seed.ts imports (the CMD runs db:seed with tsx)", () => {
    const copies = runtimeCopies(readFileSync(join(ROOT, "Dockerfile"), "utf8"));
    const files = reachable(join(ROOT, "prisma", "seed.ts"));
    expect(files).toContain("src/lib/ai/provider-catalog.ts");
    const missing = files.filter((f) => !copies.some((c) => f === c || f.startsWith(`${c}/`)));
    expect(missing).toEqual([]);
  });

  it(".dockerignore keeps out the bulky non-build folders but nothing the build, typecheck or runtime needs", () => {
    const rules = readFileSync(join(ROOT, ".dockerignore"), "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && !l.startsWith("!"));
    const glob = (rule: string) => new RegExp(`^${rule.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}(/|$)`);
    const ignored = (path: string) => rules.some((r) => glob(r).test(path));
    for (const dir of ["LaporanTA", "docs", ".superpowers", ".playwright-mcp", ".next", ".next-admin", ".next-browser-test", "test-results", "playwright-report", "referensi", "coverage"]) {
      expect(ignored(`${dir}/x`), dir).toBe(true);
    }
    const needed = [
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "next.config.ts",
      "postcss.config.mjs",
      "prisma.config.ts",
      "vitest.config.ts",
      "src/app/globals.css",
      "src/app/fonts",
      "src/dictionaries/id.json",
      "prisma/schema.prisma",
      "prisma/seed.ts",
      "prisma/migrations",
      "public/sw.js",
      "public/templates-local",
      "scripts/copy-monaco.mjs",
    ];
    // Generated or filled locally (next-env.d.ts by Next, public/videos by hand): never ignored, but not in git.
    const local = ["next-env.d.ts", "public/videos/lorong/x.mp4"];
    // Tracked by git, so the paths exist on every fresh checkout (CI), not only in this working copy.
    const untracked = needed.filter((p) => !execFileSync("git", ["ls-files", "--", p], { cwd: ROOT, encoding: "utf8" }).trim());
    expect(untracked).toEqual([]);
    expect([...needed, ...local].filter(ignored)).toEqual([]);
  });
});
