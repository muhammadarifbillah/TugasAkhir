import { describe, expect, it } from "vitest";
import { databaseProblem } from "../../scripts/browser-test-server.mjs";

const APP = "postgresql://me:s3cret@localhost:5432/secure_sdlc?schema=public";
const TEST = "postgresql://me:s3cret@localhost:5432/fuse_browser_test?schema=public";
/** An app database that has "test" in its name itself. */
const CONTEST = "postgresql://me:s3cret@localhost:5432/contest?schema=public";
const at = (host: string, rest: string) => `postgresql://me:s3cret@${host}/${rest}`;

/** Refused, without repeating anything of the address: not the password, not the host, not the name. */
function refused(test: string | undefined, app: string | undefined) {
  const problem = databaseProblem(test, app);
  expect(problem).toBeTruthy();
  for (const part of ["s3cret", "secure_sdlc", "contest", "elsewhere", "localhost", "5432"]) expect(problem).not.toContain(part);
}

describe("the database of the browser tests", () => {
  it("is a separate one whose name says it is for tests", () => {
    expect(databaseProblem(TEST, APP)).toBeNull();
    expect(databaseProblem(TEST, undefined)).toBeNull();
    expect(databaseProblem(at("127.0.0.1", "fuse-test"), APP)).toBeNull();
    expect(databaseProblem(at("localhost:5432", "fuse_test?schema=public&sslmode=disable"), APP)).toBeNull();
  });

  it.each([
    ["empty", ""],
    ["missing", undefined],
    ["the app's own", APP],
    ["one without 'test' in its name", at("localhost:5432", "elsewhere")],
    ["one where only another part says 'test'", "postgresql://test:test@test:5432/elsewhere?schema=test"],
    ["something that is no address", "fuse_browser_test"],
    ["of another kind", "mysql://me:s3cret@localhost/fuse_test"],
  ])("is never %s", (_, test) => refused(test, APP));

  it.each([
    // The migration engine takes the first part of the path only.
    "secure_sdlc/test",
    "secure_sdlc/../fuse_test",
    "secure_sdlc%2Ftest",
    "secure_sdlc%00test",
    "secure_sdlc%3Ftest",
    "fuse%5Ftest",
    "secure_sdlc\ttest",
    "secure_sdlc\n/test",
    "secure_sdlc\\test",
    "secure_sdlc;test",
    "secure_sdlc#test",
    "/fuse_test",
    "fuse_test/",
    "fuse_test\n",
  ])("has a plain name, not %j", (path) => refused(at("localhost:5432", path), APP));

  it.each(["localhost", "localhost.", "LOCALHOST:5432", "127.0.0.1", "127.1", "0.0.0.0", "[::1]", "[::ffff:127.0.0.1]", "db.elsewhere:6543"])(
    "is not one named like the app's at %s",
    (host) => {
      refused(at(host, "contest"), CONTEST);
      refused(at(host, "CONTEST?schema=other"), CONTEST);
    },
  );

  it.each(["host=elsewhere", "hostaddr=10.0.0.1", "port=6543", "dbname=secure_sdlc", "database=secure_sdlc", "schema=public&host=elsewhere", "%68ost=elsewhere", "HOST=elsewhere", "service=elsewhere", "options=-c"])(
    "has no parameter that can lead elsewhere: ?%s",
    (query) => {
      refused(at("localhost:5432", `fuse_test?${query}`), APP);
      // Nor can the app's: its real name would not be the one that is compared.
      refused(TEST, at("localhost:5432", `secure_sdlc?${query}`));
    },
  );

  it("is not compared with an address that cannot be read", () => {
    refused(TEST, "not an address");
    refused(TEST, at("localhost:5432", "secure_sdlc/fuse_browser_test"));
  });
});
