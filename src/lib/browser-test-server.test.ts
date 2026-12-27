import { describe, expect, it } from "vitest";
import { databaseProblem } from "../../scripts/browser-test-server.mjs";

const APP = "postgresql://me:s3cret@localhost:5432/secure_sdlc?schema=public";
const TEST = "postgresql://me:s3cret@localhost:5432/fuse_browser_test?schema=public";

describe("the database of the browser tests", () => {
  it("is a separate one whose name says it is for tests", () => {
    expect(databaseProblem(TEST, APP)).toBeNull();
    expect(databaseProblem(TEST, undefined)).toBeNull();
  });

  it.each([
    ["nothing", "", APP],
    ["nothing", undefined, APP],
    ["the app's own", APP, APP],
    ["the app's own, written in another way", "postgresql://other:pw@127.0.0.1/secure_sdlc", APP],
    ["a name without 'test'", "postgresql://me:s3cret@localhost:5432/other", APP],
    ["a name without 'test', which another part has", "postgresql://test:test@test:5432/other?application_name=test", APP],
    ["the app's own, with 'test' in its name", "postgresql://other:pw@127.0.0.1/contest", "postgresql://me:s3cret@localhost:5432/contest?schema=public"],
    ["something that is no address", "fuse_browser_test", APP],
    ["one that cannot be compared", TEST, "not an address"],
  ])("is never %s", (_, test, app) => {
    const problem = databaseProblem(test, app);
    expect(problem).toBeTruthy();
    expect(problem).not.toContain("s3cret");
  });
});
