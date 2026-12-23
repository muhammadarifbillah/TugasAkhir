import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROVIDER_CATALOG } from "./ai/provider-catalog";

const readme = readFileSync("README.md", "utf8");

describe("README matches the code", () => {
  it("names the real provider count and the local-endpoint switch", () => {
    expect(readme).toContain(`Katalog berisi ${PROVIDER_CATALOG.length} provider`);
    expect(readme).toContain("ALLOW_LOCAL_AI_ENDPOINTS=true");
  });

  it("generates the client before migrating and documents both compose stacks", () => {
    expect(readme.indexOf("npm run db:generate")).toBeLessThan(readme.indexOf("npm run db:migrate"));
    expect(readme).toContain("docker compose -f docker-compose.dev.yml up --build");
    for (const needed of ["POSTGRES_PASSWORD", "AUTH_URL", "ADMIN_PASSWORD", "/srv/shieldforge/scan", "127.0.0.1:6001"]) {
      expect(readme, needed).toContain(needed);
    }
    expect(readFileSync("docker-compose.yml", "utf8")).toContain('"127.0.0.1:6001:3000"');
  });

  it("fix round 1 (4): the dev stack trusts its host and the README names the admin login", () => {
    expect(readFileSync("docker-compose.dev.yml", "utf8")).toMatch(/AUTH_TRUST_HOST: "true"/);
    expect(readme).toMatch(/ADMIN_EMAIL.*ADMIN_PASSWORD/);
    expect(readme).not.toContain("menolak melayani (HTTP 503)");
  });
});
