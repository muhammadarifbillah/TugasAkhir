/** The guard for everything that writes to a throwaway database: the browser tests and src/lib/real-sql.test.ts. */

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
  if (!testUrl?.trim()) return "TEST_DATABASE_URL is empty. README.md says how to set it.";
  const test = databaseName(testUrl);
  if (!test) {
    return `TEST_DATABASE_URL must be postgresql://user:password@host:port/name, the name in letters, digits, "_" and "-" only, with no other parameters than ${PARAMETERS.join(", ")}.`;
  }
  if (appUrl?.trim()) {
    const app = databaseName(appUrl);
    if (!app) return "DATABASE_URL cannot be read for certain, so TEST_DATABASE_URL could lead to the same database.";
    // Whatever the host: one server has many names.
    if (app === test) return "The name of the database in TEST_DATABASE_URL must not equal the one in DATABASE_URL.";
  }
  return test.includes("test") ? null : "The name of the database in TEST_DATABASE_URL must contain \"test\".";
}
