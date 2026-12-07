/**
 * Builds a CycloneDX 1.5 SBOM from the generated project's package.json.
 * Only direct dependencies are listed; `dependencies` wins over `devDependencies`.
 */
export function buildSbom(input: {
  name: string;
  version: string;
  artifacts: Record<string, string>;
}): Record<string, unknown> {
  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    version: 1,
    metadata: {
      component: { type: "application", name: input.name, version: input.version },
    },
    components: readComponents(input.artifacts),
  };
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function readComponents(artifacts: Record<string, string>) {
  const manifest = artifacts["package.json"];
  if (!manifest) return [];

  let parsed: PackageJson;
  try {
    parsed = JSON.parse(manifest) as PackageJson;
  } catch {
    return [];
  }

  const merged: Record<string, string> = {
    ...(parsed.devDependencies ?? {}),
    ...(parsed.dependencies ?? {}),
  };

  return Object.entries(merged)
    .map(([name, range]) => {
      const version = cleanVersion(range);
      const purl = `pkg:npm/${encodeName(name)}@${version}`;
      return { type: "library" as const, name, version, purl, "bom-ref": purl };
    })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** `^1.2.3` / `>=1.2.3` / `~1.2.3` all reduce to `1.2.3`; an empty range becomes `0.0.0`. */
function cleanVersion(range: unknown): string {
  const raw = typeof range === "string" ? range : "";
  const cleaned = raw.replace(/[\s^~><=]/g, "");
  return cleaned.length > 0 ? cleaned : "0.0.0";
}

/** npm purls percent-encode the leading `@` of a scoped package name. */
function encodeName(name: string): string {
  return name.startsWith("@") ? `%40${name.slice(1)}` : name;
}
