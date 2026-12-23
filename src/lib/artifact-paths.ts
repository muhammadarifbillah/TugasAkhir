/**
 * Validation for AI-supplied artifact paths and sizes.
 *
 * Generated file names come from model output, which is untrusted input. They
 * are later used as ZIP entry names (`api/export/zip`, `api/export/artifacts`)
 * and as GitHub tree paths (`api/github/push`). Without validation a hostile or
 * prompt-injected response could emit keys such as `../../.env` or
 * `/etc/cron.d/x` and escape the extraction directory — CWE-22 (path traversal
 * / "ZIP slip").
 */

/** Hard ceiling on how many files one stage result may contribute. */
export const MAX_ARTIFACT_FILES = 300;
/** Hard ceiling on a single file's length, in characters. */
export const MAX_ARTIFACT_BYTES = 512 * 1024;
/** Hard ceiling on the total payload of one stage result, in characters. */
export const MAX_ARTIFACT_TOTAL_BYTES = 8 * 1024 * 1024;
/** Hard ceiling on the raw model response we are willing to parse, in characters. */
export const MAX_MODEL_OUTPUT_CHARS = 4 * 1024 * 1024;

const WINDOWS_DRIVE = /^[A-Za-z]:/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const BACKSLASH = /\\/;
const RESERVED_WINDOWS_NAMES =
  /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * @returns an error message when `path` is not a safe, relative POSIX-style
 * artifact path; `null` when it is acceptable.
 */
export function validateArtifactPath(path: string): string | null {
  if (!path) return "empty path";
  if (path.length > 400) return "path too long";
  if (CONTROL_CHARS.test(path)) return "path contains control characters";
  if (BACKSLASH.test(path)) return "path must use forward slashes";
  if (path.startsWith("/")) return "absolute path not allowed";
  if (path.startsWith("~")) return "home-relative path not allowed";
  if (WINDOWS_DRIVE.test(path)) return "drive-qualified path not allowed";

  const segments = path.split("/");
  for (const segment of segments) {
    if (segment === "" ) return "path contains an empty segment";
    if (segment === "." || segment === "..") return "path traversal not allowed";
    if (RESERVED_WINDOWS_NAMES.test(segment)) return "reserved file name not allowed";
  }

  return null;
}

export function isSafeArtifactPath(path: string): boolean {
  return validateArtifactPath(path) === null;
}

/**
 * Collects every problem with an artifact map so the caller can reject the whole
 * batch and report why, instead of silently dropping files.
 */
export function findArtifactProblems(
  artifacts: Record<string, string>,
): string[] {
  const problems: string[] = [];

  const paths = Object.keys(artifacts);
  if (paths.length > MAX_ARTIFACT_FILES) {
    problems.push(
      `too many files: ${paths.length} (max ${MAX_ARTIFACT_FILES})`,
    );
  }

  let total = 0;
  for (const path of paths) {
    const error = validateArtifactPath(path);
    if (error) problems.push(`${JSON.stringify(path)}: ${error}`);

    const content = artifacts[path] ?? "";
    total += content.length;
    if (content.length > MAX_ARTIFACT_BYTES) {
      problems.push(
        `${JSON.stringify(path)}: file too large (${content.length} chars, max ${MAX_ARTIFACT_BYTES})`,
      );
    }
  }

  if (total > MAX_ARTIFACT_TOTAL_BYTES) {
    problems.push(`total size too large: ${total} chars (max ${MAX_ARTIFACT_TOTAL_BYTES})`);
  }

  return problems;
}

const ENV_FILE = /^\.env(\..+)?$/i;
const ENV_TEMPLATE = /\.(example|sample|template)$/i;
const SECRET_NAME = /^(id_(rsa|dsa|ecdsa|ed25519)|\.npmrc)$|\.(pem|key|p12|pfx)$/i;

/** True for credential-bearing files (env files, private keys, .npmrc) that must never leave in an export. */
export function isSecretPath(path: string): boolean {
  const name = path.split("/").pop() ?? "";
  if (ENV_FILE.test(name)) return !ENV_TEMPLATE.test(name);
  return SECRET_NAME.test(name);
}

/** True for an env template (.env.example, .env.sample, .env.local.example, nested ones) that leaves in an export. */
export function isEnvTemplatePath(path: string): boolean {
  const name = path.split("/").pop() ?? "";
  return ENV_FILE.test(name) && ENV_TEMPLATE.test(name);
}

/**
 * The one filter for every file set that leaves FUSE (ZIP, push, auto-save, replayed
 * stage commits): secret files are dropped and env templates cleaned by sanitizeEnvExample.
 */
export function filterExportFiles(files: Record<string, string>): {
  files: Record<string, string>;
  secretsDropped: string[];
} {
  const kept: Record<string, string> = {};
  const secretsDropped: string[] = [];
  for (const [path, content] of Object.entries(files)) {
    if (isSecretPath(path)) secretsDropped.push(path);
    else kept[path] = isEnvTemplatePath(path) ? sanitizeEnvExample(content) : content;
  }
  return { files: kept, secretsDropped };
}

const SECRET_SEGMENTS = new Set([
  "SECRET", "SECRETS", "TOKEN", "TOKENS", "KEY", "KEYS", "APIKEY", "PASSWORD", "PASSWORDS", "PASSWD", "PASS",
  "PASSPHRASE", "PWD", "PRIVATE", "CREDENTIAL", "CREDENTIALS", "CREDS", "SK", "PAT", "SALT", "HMAC",
]);
const URL_USERINFO = /([a-z][a-z0-9+.-]*:\/\/)[^\s/?#@]+@/gi;
const SECRET_VALUE = [
  /[a-z][a-z0-9+.-]*:\/\/[^\s/?#@]+@/i,
  /[?&](password|passwd|pwd|token|access_token|key|api_key|apikey|secret|client_secret|sig|signature)=[^&\s]/i,
  /hooks\.slack\.com\/services\//i,
  /discord(app)?\.com\/api\/webhooks\//i,
  /^(sk_live_|sk_test_|rk_live_|sk-|ghp_|gho_|ghs_|github_pat_|AKIA|xox[abpr]-|AIza)/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /"private_key"/,
];
const HARMLESS_VALUE = /^(-?\d+(\.\d+)?|true|false|yes|no|on|off|[a-z][a-z0-9+.-]*:\/\/\S*)$/i;

function unquote(value: string): string {
  return value.trim().replace(/^(["'])([\s\S]*)\1$/, "$2");
}

/** Whether one assignment's value must leave FUSE empty. */
function secretAssignment(name: string, value: string): boolean {
  const v = unquote(value);
  if (v === "") return false;
  if (SECRET_VALUE.some((re) => re.test(v))) return true;
  if (/^(NEXT_PUBLIC|PUBLIC)_/i.test(name)) return false;
  const segments = name.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  // DB_PASSWORD=12345678 is a password; PASSWORD_MIN_LENGTH=12 is a setting about one.
  if (SECRET_SEGMENTS.has(segments.at(-1) ?? "")) return true;
  if (HARMLESS_VALUE.test(v)) return false;
  return segments.some((segment) => SECRET_SEGMENTS.has(segment));
}

/**
 * An env template as it leaves FUSE. A secret-like assignment (also commented out) keeps its
 * name with an empty value, continuation lines of a multi-line quoted value included: secret
 * value shapes (URL userinfo, credential query parameters, webhook URLs, known token prefixes)
 * always, other values when a name segment says secret, unless the name is public or the value
 * is a number, a boolean or a URL without credentials. Credentials in comment URLs are removed.
 */
export function sanitizeEnvExample(text: string): string {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*(?:#\s*)?(?:export\s+)?)([A-Za-z_][A-Za-z0-9_.-]*)(\s*=\s*)(.*)$/.exec(lines[i]);
    if (!m) {
      out.push(lines[i].replace(URL_USERINFO, "$1"));
      continue;
    }
    // A quoted value without its closing quote continues on the next lines.
    let value = m[4];
    let end = i;
    // A quoted value without its closing quote continues up to the line that closes it;
    // with no closing quote anywhere after, it is a one-line typo and later lines stay.
    const quote = /^\s*(["'])/.exec(value)?.[1];
    if (quote && !value.trimStart().slice(1).includes(quote)) {
      const close = lines.findIndex((l, k) => k > i && l.includes(quote));
      if (close > 0) {
        end = close;
        value = [value, ...lines.slice(i + 1, close + 1)].join("\n");
      }
    }
    if (secretAssignment(m[2], value)) out.push(`${m[1]}${m[2]}=`);
    else out.push(...lines.slice(i, end + 1));
    i = end;
  }
  return out.join("\n");
}

/**
 * Returns only the safe entries of an artifact map, reporting what was dropped.
 * Used at the export boundary, where failing the whole download would be worse
 * than omitting an unusable entry.
 */
export function filterSafeArtifacts(artifacts: Record<string, string>): {
  files: Record<string, string>;
  rejected: string[];
} {
  const files: Record<string, string> = {};
  const rejected: string[] = [];

  for (const [path, content] of Object.entries(artifacts)) {
    if (!isSafeArtifactPath(path) || typeof content !== "string") {
      rejected.push(path);
      continue;
    }
    files[path] = content;
  }

  return { files, rejected };
}
