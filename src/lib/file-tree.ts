export interface FileTreeNode {
  name: string;
  path: string;
  type: "dir" | "file";
  children?: FileTreeNode[];
}

interface MutableDir {
  name: string;
  path: string;
  dirs: Map<string, MutableDir>;
  files: { name: string; path: string }[];
}

function finalizeDir(dir: MutableDir): FileTreeNode[] {
  const childDirs: FileTreeNode[] = [...dir.dirs.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((sub) => ({
      name: sub.name,
      path: sub.path,
      type: "dir",
      children: finalizeDir(sub),
    }));
  const childFiles: FileTreeNode[] = [...dir.files]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => ({
      name: f.name,
      path: f.path,
      type: "file",
    }));
  return [...childDirs, ...childFiles];
}

/** Builds a sorted hierarchical file tree with directories grouped before files. */
export function buildFileTree(paths: readonly string[]): FileTreeNode[] {
  const root: MutableDir = { name: "", path: "", dirs: new Map(), files: [] };

  for (const rawPath of paths) {
    const parts = rawPath.split("/").filter(Boolean);
    if (parts.length === 0) continue;

    let cursor = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const nextPath = cursor.path ? `${cursor.path}/${seg}` : seg;
      let existing = cursor.dirs.get(seg);
      if (!existing) {
        existing = { name: seg, path: nextPath, dirs: new Map(), files: [] };
        cursor.dirs.set(seg, existing);
      }
      cursor = existing;
    }

    const fileName = parts[parts.length - 1];
    if (!cursor.files.some((f) => f.path === rawPath)) {
      cursor.files.push({ name: fileName, path: rawPath });
    }
  }

  return finalizeDir(root);
}

/** Filters file paths case-insensitively by substring match on the full path. */
export function filterFilePaths(paths: readonly string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...paths];
  return paths.filter((p) => p.toLowerCase().includes(q));
}

/** Returns ancestor directory paths from outermost to immediate parent for a file path. */
export function parentDirs(filePath: string): string[] {
  const parts = filePath.split("/").filter(Boolean);
  const dirs: string[] = [];
  for (let i = 0; i < parts.length - 1; i++) {
    dirs.push(parts.slice(0, i + 1).join("/"));
  }
  return dirs;
}
