/**
 * Runs the app for the browser tests on its own port, build dir and database.
 * It refuses to start on anything but a separate test database, and no AI
 * provider of the operator can be reached from it.
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { config } from "dotenv";

/** Where a connection string leads, whatever the user, password and options in it. */
function place(url) {
  const { hostname, port, pathname } = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  return { host: local ? "localhost" : hostname, port: port || "5432", database: decodeURIComponent(pathname.slice(1)) };
}

/** Why the tests may not use this database, or null. Never repeats a connection string: it holds a password. */
export function databaseProblem(testUrl, appUrl) {
  if (!testUrl?.trim()) return "TEST_DATABASE_URL is empty. See \"Tes browser\" in README.md.";
  let test;
  try {
    test = place(testUrl);
  } catch {
    return "TEST_DATABASE_URL is not a valid connection string.";
  }
  if (!/test/i.test(test.database)) return `The database of TEST_DATABASE_URL must have "test" in its name, not "${test.database}".`;
  if (!appUrl?.trim()) return null;
  try {
    const app = place(appUrl);
    const same = testUrl === appUrl || (app.host === test.host && app.port === test.port && app.database === test.database);
    return same ? "TEST_DATABASE_URL leads to the same database as DATABASE_URL." : null;
  } catch {
    return "DATABASE_URL cannot be read, so it is not certain that TEST_DATABASE_URL is another database.";
  }
}

const isFree = (port) =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(Number(port), () => probe.close(() => resolve(true)));
  });

async function start() {
  config({ quiet: true });
  const problem = databaseProblem(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL);
  if (problem) {
    console.error(`[browser-test-server] ${problem}`);
    process.exit(1);
  }

  const port = "3100";
  const origin = `http://localhost:${port}`;
  // On Windows the port stays taken for a while after the server of an earlier run was stopped.
  for (let seconds = 0; !(await isFree(port)); seconds++) {
    if (seconds === 90) {
      console.error(`[browser-test-server] Port ${port} is in use by something else.`);
      process.exit(1);
    }
    await setTimeout(1000);
  }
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
    types = readFileSync(typesFile, "utf8");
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

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await start();
