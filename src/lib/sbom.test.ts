import { describe, expect, it } from "vitest";
import { buildSbom } from "@/lib/sbom";

const pkg = (body: unknown) => ({ "package.json": JSON.stringify(body) });

describe("buildSbom", () => {
  it("emits a CycloneDX 1.5 document without a serial number", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.2.0",
      artifacts: pkg({ dependencies: {} }),
    });

    expect(doc.bomFormat).toBe("CycloneDX");
    expect(doc.specVersion).toBe("1.5");
    expect(doc.version).toBe(1);
    expect(doc.metadata).toEqual({
      component: { type: "application", name: "demo", version: "1.2.0" },
    });
    expect(doc.components).toEqual([]);
    expect(doc).not.toHaveProperty("serialNumber");
  });

  it("encodes a scoped package name in the purl", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.0.0",
      artifacts: pkg({ dependencies: { "@scope/pkg": "^1.2.3" } }),
    });

    expect(doc.components).toEqual([
      {
        type: "library",
        name: "@scope/pkg",
        version: "1.2.3",
        purl: "pkg:npm/%40scope/pkg@1.2.3",
        "bom-ref": "pkg:npm/%40scope/pkg@1.2.3",
      },
    ]);
  });

  it("strips range prefixes and treats an empty range as 0.0.0", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.0.0",
      artifacts: pkg({
        dependencies: { caret: "^2.1.0", tilde: "~3.0.1", gte: ">=4.2.0", blank: "  " },
      }),
    });

    const byName = Object.fromEntries(
      (doc.components as { name: string; version: string }[]).map((c) => [c.name, c.version]),
    );
    expect(byName).toEqual({ caret: "2.1.0", tilde: "3.0.1", gte: "4.2.0", blank: "0.0.0" });
  });

  it("merges dependencies and devDependencies, with dependencies winning", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.0.0",
      artifacts: pkg({
        dependencies: { react: "^19.0.0", zod: "^3.0.0" },
        devDependencies: { react: "^18.0.0", vitest: "^3.2.0" },
      }),
    });

    const names = (doc.components as { name: string }[]).map((c) => c.name);
    expect(names).toEqual(["react", "vitest", "zod"]);
    const react = (doc.components as { name: string; version: string }[]).find(
      (c) => c.name === "react",
    );
    expect(react?.version).toBe("19.0.0");
  });

  it("returns no components when the package.json is not valid JSON", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.0.0",
      artifacts: { "package.json": "{ not json" },
    });

    expect(doc.components).toEqual([]);
  });

  it("returns no components when there is no package.json artifact", () => {
    const doc = buildSbom({
      name: "demo",
      version: "1.0.0",
      artifacts: { "src/index.ts": "export {};" },
    });

    expect(doc.components).toEqual([]);
  });
});
