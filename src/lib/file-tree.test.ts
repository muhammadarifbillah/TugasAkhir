import { describe, expect, it } from "vitest";
import { buildFileTree, filterFilePaths, parentDirs } from "@/lib/file-tree";

describe("file-tree helpers", () => {
  it("groups directories before files and sorts both alphabetically", () => {
    const tree = buildFileTree([
      "src/z.ts",
      "src/components/b.tsx",
      "package.json",
      "src/app/page.tsx",
      "src/a.ts",
      "README.md",
    ]);

    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual([
      "dir:src",
      "file:package.json",
      "file:README.md",
    ]);

    const src = tree[0];
    expect(src.children?.map((n) => `${n.type}:${n.name}`)).toEqual([
      "dir:app",
      "dir:components",
      "file:a.ts",
      "file:z.ts",
    ]);
    expect(src.children?.[0].path).toBe("src/app");
    expect(src.children?.[0].children?.[0].path).toBe("src/app/page.tsx");
  });

  it("filters paths case-insensitively and preserves order when empty", () => {
    const paths = ["src/app/page.tsx", "src/lib/Auth.ts", "package.json"];
    expect(filterFilePaths(paths, "")).toEqual(paths);
    expect(filterFilePaths(paths, "auth")).toEqual(["src/lib/Auth.ts"]);
    expect(filterFilePaths(paths, "SRC/APP")).toEqual(["src/app/page.tsx"]);
  });

  it("computes ancestor directories for nested and root files", () => {
    expect(parentDirs("src/components/ui/button.tsx")).toEqual([
      "src",
      "src/components",
      "src/components/ui",
    ]);
    expect(parentDirs("package.json")).toEqual([]);
  });
});
