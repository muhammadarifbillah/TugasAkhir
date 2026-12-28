import { readFileSync, readdirSync, statSync } from "node:fs";
import { isBuiltin } from "node:module";
import { posix } from "node:path";
import ts from "typescript";
import { expect, test } from "vitest";

/** Server code besides Node's own modules. */
const SERVER = ["src/lib/prisma.ts", "src/lib/github-push.ts"];

/**
 * What a module still imports once its types are gone. Without `verbatimModuleSyntax` in tsconfig.json that leaves out
 * `import { type A }` as well as `import type`; one name without `type` keeps the whole import. `computed` lists the
 * imports whose name is only known when they run.
 */
function read(file: string, text = readFileSync(file, "utf8")): { directive?: string; imports: string[]; computed: string[] } {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const imports: string[] = [];
  const computed: string[] = [];
  const loads = (node: ts.Expression) => node.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node) && node.text === "require");
  const onlyTypes = (names?: ts.Node) =>
    names !== undefined && (ts.isNamedImports(names) || ts.isNamedExports(names)) && names.elements.length > 0 && names.elements.every((name) => name.isTypeOnly);
  const add = (from?: ts.Node) => {
    if (!from) return;
    if (ts.isStringLiteralLike(from)) imports.push(from.text);
    else computed.push(from.parent.getText(source));
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      if (!clause?.isTypeOnly && (clause?.name || !onlyTypes(clause?.namedBindings))) add(node.moduleSpecifier);
    } else if (ts.isExportDeclaration(node)) {
      if (!node.isTypeOnly && !onlyTypes(node.exportClause)) add(node.moduleSpecifier);
    } else if (ts.isImportEqualsDeclaration(node)) {
      if (!node.isTypeOnly && ts.isExternalModuleReference(node.moduleReference)) add(node.moduleReference.expression);
    } else if (ts.isCallExpression(node) && loads(node.expression)) add(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(source);
  const first = source.statements[0];
  return { directive: first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) ? first.expression.text : undefined, imports, computed };
}

/** The file behind an import of our own; null for a package. */
function resolve(from: string, name: string): string | null {
  if (!name.startsWith("@/") && !name.startsWith(".")) return null;
  const path = name.startsWith("@/") ? `src/${name.slice(2)}` : posix.join(posix.dirname(from), name);
  const found = ["", ".ts", ".tsx", ".js", "/index.ts", "/index.tsx"].map((end) => path + end).find((file) => statSync(file, { throwIfNoEntry: false })?.isFile());
  if (!found) throw new Error(`${from} imports ${name}, which is not there.`);
  return found;
}

const modules = new Map<string, ReturnType<typeof read>>();
function moduleAt(file: string) {
  if (!modules.has(file)) modules.set(file, /\.[cm]?[jt]sx?$/.test(file) ? read(file) : { imports: [], computed: [] });
  return modules.get(file)!;
}

/** The shortest way from a client file to each piece of server code it reaches. */
function chainsToServer(entry: string): string[] {
  const found: string[] = [];
  const seen = new Set([entry]);
  // Grows while it is walked.
  const queue = [[entry]];
  for (const chain of queue) {
    const file = chain[chain.length - 1];
    const { directive, imports, computed } = moduleAt(file);
    // The browser gets a reference to a server action, not its code.
    if (directive === "use server") continue;
    if (computed.length > 0) throw new Error(`${chain.join(" → ")}: ${computed.join(", ")} can load any file; write its name out.`);
    for (const name of imports) {
      const next = isBuiltin(name) ? name : resolve(file, name);
      if (!next || seen.has(next)) continue;
      seen.add(next);
      if (isBuiltin(name) || SERVER.includes(next)) found.push([...chain, next].join(" → "));
      else queue.push([...chain, next]);
    }
  }
  return found;
}

test("no client component reaches Node's modules, Prisma or the GitHub push", () => {
  const clients = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((path) => `src/${path.replaceAll("\\", "/")}`)
    .filter((path) => /\.tsx?$/.test(path) && !path.includes(".test.") && !path.startsWith("src/generated/"))
    .filter((path) => moduleAt(path).directive === "use client");
  expect(clients).toContain("src/components/studio/deliverables-panel.tsx");
  expect(clients.flatMap(chainsToServer)).toEqual([]);
});

test("the walk follows what is left at runtime, and nothing that is only a type", () => {
  const text = `"use client";
    import "./effect";
    import a from "./default";
    import * as b from "./namespace";
    import { type C, d } from "./mixed";
    import e, { type F } from "./default-and-type";
    export { g } from "./named-export";
    export * from "./star-export";
    const h = () => import("./dynamic").then((m) => m.h);
    import type { I } from "./no-1";
    import { type J } from "./no-2";
    export type { K } from "./no-3";
    export { type L } from "./no-4";
    type M = typeof import("./no-5");
    // import "./no-6"
    const n = require("./require");
    const o = import(\`./template\`);
    import p = require("./import-equals");
    import type q = require("./no-7");
    import r = b.s;`;
  expect(read("example.tsx", text)).toEqual({
    directive: "use client",
    imports: ["./effect", "./default", "./namespace", "./mixed", "./default-and-type", "./named-export", "./star-export", "./dynamic", "./require", "./template", "./import-equals"],
    computed: [],
  });
});

test("an import whose file cannot be read from the source fails the walk, unless it stays on the server", () => {
  for (const load of ["import(name)", "import(`./${name}`)", 'import("./" + name)', "require(name)"]) {
    modules.set("example.tsx", read("example.tsx", `"use client"; ${load};`));
    expect(() => chainsToServer("example.tsx"), load).toThrow(`example.tsx: ${load}`);
  }
  modules.set("example.tsx", read("example.tsx", '"use server"; import(name);'));
  expect(chainsToServer("example.tsx")).toEqual([]);
  modules.delete("example.tsx");
});

test("a computed import behind another module is named with the whole way to it", () => {
  // The file has to exist; only its text is another one here.
  modules.set("example.tsx", read("example.tsx", '"use client"; import "@/lib/utils";'));
  modules.set("src/lib/utils.ts", read("src/lib/utils.ts", "export const load = (name: string) => import(name);"));
  expect(() => chainsToServer("example.tsx")).toThrow("example.tsx → src/lib/utils.ts: import(name)");
  modules.delete("example.tsx");
  modules.delete("src/lib/utils.ts");
});

test("the walk reads JavaScript modules too", () => {
  expect(moduleAt("eslint.config.mjs").imports).toContain("eslint/config");
});
