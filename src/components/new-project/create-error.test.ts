import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import { createProjectErrorText } from "./create-error";
import { GITHUB_CHOICE_DEFAULT, connectProjectRepo } from "./github-choice";
import { WIZARD_FILES } from "./test-host";

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/csrf-client", () => ({ csrfFetch: fetchMock }));

describe("connectProjectRepo errors without a known code (FW-B7)", () => {
  const value = { ...GITHUB_CHOICE_DEFAULT, mode: "now" as const, repoName: "toko" };
  const dict = id as unknown as Dictionary;
  const answer = (status: number) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: "Too many requests. Slow down." }), { status }));

  it("never shows the server's English sentence or a bare HTTP status", async () => {
    answer(429);
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.studio.rateLimited);
    answer(500);
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.studio.requestFailed);
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await connectProjectRepo("p1", value, dict)).toBe(dict.studio.networkError);
  });
});

describe("createProjectErrorText (FW-B7)", () => {
  for (const [lang, d] of [["id", id], ["en", en]] as const) {
    const dict = d as unknown as Dictionary;
    it(`${lang}: maps the HTTP status of POST /api/projects to a localized sentence, never the server's English`, () => {
      expect(createProjectErrorText(429, dict)).toBe(dict.studio.rateLimited);
      expect(createProjectErrorText(400, dict)).toBe(dict.dashboard.createProjectInvalid);
      expect(createProjectErrorText(401, dict)).toBe(dict.studio.sessionExpired);
      for (const status of [403, 500, 502]) expect(createProjectErrorText(status, dict)).toBe(dict.dashboard.failedCreateProject);
    });
  }

  it("the wizard shows the mapped text, not data.error", () => {
    const src = readFileSync("src/components/new-project/use-create-project.ts", "utf8");
    expect(src).toContain("setError(createProjectErrorText(res.status, dict));");
    for (const file of WIZARD_FILES) expect(readFileSync(file, "utf8"), file).not.toContain("setError(data.error ??");
  });
});
