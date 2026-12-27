/**
 * Runs the app for the browser tests on its own port, build dir and database.
 * It refuses to start on anything but a separate test database, and no AI
 * provider of the operator can be reached from it.
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";

/** The only parameters an address may have: any other could lead to another server or database. */
const PARAMETERS = ["schema", "sslmode", "connection_limit", "connect_timeout", "pool_timeout"];

/**
 * The database name in a connection string; null for an address that programs could read in different ways. It is taken
 * as written, not from URL: that drops line breaks, and Prisma's migrations use only the first part of a longer path.
 */
function databaseName(url) {
  const [, name, query] = /^postgres(?:ql)?:\/\/[^/?#\\\s]+\/([\w-]+)(?:\?([^#\s]*))?$/.exec(url) ?? [];
  if (!name || [...new URLSearchParams(query).keys()].some((key) => !PARAMETERS.includes(key))) return null;
  return name.toLowerCase();
}

/** Why the tests may not use this database, or null. Never repeats any part of an address: it holds a password. */
export function databaseProblem(testUrl, appUrl) {
  if (!testUrl?.trim()) return "TEST_DATABASE_URL is empty. See \"Tes browser\" in README.md.";
  const test = databaseName(testUrl);
  if (!test) {
    return `TEST_DATABASE_URL must be postgresql://user:password@host:port/name, the name in letters, digits, "_" and "-" only, with no other parameters than ${PARAMETERS.join(", ")}.`;
  }
  if (!test.includes("test")) return "The name of the database in TEST_DATABASE_URL must contain \"test\".";
  if (!appUrl?.trim()) return null;
  const app = databaseName(appUrl);
  if (!app) return "DATABASE_URL cannot be read for certain, so TEST_DATABASE_URL could lead to the same database.";
  // Whatever the host: one server has many names.
  return app === test ? "TEST_DATABASE_URL and DATABASE_URL name the same database. Use another name for the tests." : null;
}

function start() {
  config({ quiet: true });
  const problem = databaseProblem(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);
  if (problem) {
    console.error(`[browser-test-server] ${problem}`);
    process.exit(1);
  }

  const port = "3100";
  const origin = `http://localhost:${port}`;
  // Set here, so that neither Next nor Prisma takes them from .env.
  const env = {
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    NEXT_DIST_DIR: ".next-browser-test",
    AUTH_URL: origin,
    NEXTAUTH_URL: origin,
    APP_URL: origin,
    ADMIN_ONLY: "",
    ALLOW_LOCAL_AI_ENDPOINTS: "true",
    // Without a key this one cannot be used: a user has only the model the test gives them.
    DEFAULT_AI_PROVIDER: "openai",
    DEFAULT_AI_API_KEY: "",
    AUTH_GITHUB_ID: "",
    AUTH_GITHUB_SECRET: "",
    RUNNER_MODE: "disabled",
    // Every test signs up from an address of its own; the limits stay as they are.
    TRUSTED_PROXY: "1",
  };

  for (const script of ["db:deploy", "db:seed"]) {
    const { status } = spawnSync("npm", ["run", script], { stdio: "inherit", shell: true, env });
    if (status !== 0) process.exit(status ?? 1);
  }

  const typesFile = "next-env.d.ts";
  let types = null;
  try {
    // A run that was stopped while it started has left its own path in it.
    types = readFileSync(typesFile, "utf8").replaceAll("/.next-browser-test/", "/.next/");
  } catch {
    // A fresh checkout has none.
  }
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", port], { stdio: "inherit", env });
  child.on("exit", (code) => process.exit(code ?? 0));

  // Next points this file at its own build dir while it starts; the main dev server and the typecheck use the other one.
  const restore = setInterval(async () => {
    const up = await fetch(`${origin}/api/health`).then((res) => res.ok, () => false);
    if (!up) return;
    clearInterval(restore);
    if (types !== null && readFileSync(typesFile, "utf8") !== types) writeFileSync(typesFile, types);
  }, 1000);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) start();
