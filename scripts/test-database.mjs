/** The guard for everything that writes to a throwaway database: the browser tests and src/lib/real-sql.test.ts. */

/** The only parameters an address may have: any other could lead to another server or database. */
const PARAMETERS = ["schema", "sslmode", "connection_limit", "connect_timeout", "pool_timeout"];

/**
 * The database name in a connection string; null for an address that programs could read in different ways. It is taken
 * as written, not from URL: that drops line breaks, and Prisma's migrations use only the first part of a longer path.
 * Next fills in every $NAME after this has looked, and PostgreSQL cuts a name off after 63 characters.
 */
function databaseName(url) {
  const [, name, query] = /^postgres(?:ql)?:\/\/[^/?#\\\s$]+\/([\w-]{1,63})(?:\?([^#\s$]*))?$/.exec(url) ?? [];
  if (!name || [...new URLSearchParams(query).keys()].some((key) => !PARAMETERS.includes(key))) return null;
  return name.toLowerCase();
}

/** Why the tests may not use this database, or null. Never repeats any part of an address: it holds a password. */
export function databaseProblem(testUrl, appUrl) {
  if (!testUrl?.trim()) return "TEST_DATABASE_URL is empty. README.md says how to set it.";
  const test = databaseName(testUrl);
  if (!test) {
    return `TEST_DATABASE_URL must be postgresql://user:password@host:port/name, without "$" (write %24 in a password), the name in at most 63 letters, digits, "_" and "-", with no other parameters than ${PARAMETERS.join(", ")}.`;
  }
  if (appUrl?.trim()) {
    const app = databaseName(appUrl);
    if (!app) return "DATABASE_URL cannot be read for certain, so TEST_DATABASE_URL could lead to the same database.";
    // Whatever the host: one server has many names.
    if (app === test) return "The name of the database in TEST_DATABASE_URL must not equal the one in DATABASE_URL.";
  }
  return test.includes("test") ? null : "The name of the database in TEST_DATABASE_URL must contain \"test\".";
}

/** This environment for the programs the tests start, with the test database as the app's. */
export function testEnvironment(env) {
  // With this set, dotenv puts the DATABASE_URL of .env back. Windows takes a name in any case.
  const kept = Object.entries(env).filter(([name]) => name.toUpperCase() !== "DOTENV_CONFIG_OVERRIDE");
  return { ...Object.fromEntries(kept), DATABASE_URL: env.TEST_DATABASE_URL };
}
