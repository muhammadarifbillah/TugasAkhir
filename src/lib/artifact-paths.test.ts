import { describe, expect, it } from "vitest";
import { filterExportFiles, isSecretPath } from "./artifact-paths";

describe("isSecretPath", () => {
  it.each([
    ".env",
    ".env.local",
    "config/.env.production",
    "id_rsa",
    "keys/id_ed25519",
    "server.pem",
    "cert.key",
    ".npmrc",
    ".ENV",
    "ID_RSA",
    "server.PEM",
  ])("flags %s", (path) => {
    expect(isSecretPath(path)).toBe(true);
  });

  it.each([
    ".env.example",
    ".env.sample",
    ".env.template",
    ".ENV.EXAMPLE",
    "src/env.ts",
    "docs/README.md",
  ])(
    "allows %s",
    (path) => {
      expect(isSecretPath(path)).toBe(false);
    },
  );
});

describe("filterExportFiles", () => {
  it("buildProjectFiles drops secret files", () => {
    const { files, secretsDropped } = filterExportFiles({
      ".env": "A=1",
      ".env.example": "A=",
      "index.ts": "x",
    });
    expect(files).toEqual({ ".env.example": "A=", "index.ts": "x" });
    expect(secretsDropped).toEqual([".env"]);
  });
});
