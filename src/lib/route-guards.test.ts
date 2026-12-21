import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static guards for the API surface: a new mutating route must opt in to rate
 * limiting and the audit trail, or be named here with a reason. These tests read
 * the route sources rather than running them, so they stay cheap and database-free.
 */
const API_DIR = path.join(process.cwd(), "src", "app", "api");

const MUTATION = /\bexport\s+(?:async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/;
const RATE_GUARD = /\brateLimited(?:ByIp|Any)?\s*\(/;
const AUDIT_GUARD = /\bwriteAudit\s*\(/;

const RATE_EXEMPT: Record<string, string> = {
  "auth/[...nextauth]": "NextAuth owns its own POST handlers and abuse controls.",
  chat: "AI calls are metered by the per-user and per-IP budgets inside runStageTurn.",
  "chat/build": "AI call metered by the chat budget and recorded in AiUsage.",
  "chat/plan": "AI call metered by the chat budget and recorded in AiUsage.",
  "chat/reparse": "AI call metered by the chat budget and recorded in AiUsage.",
  "models/list": "Read-only provider catalogue lookup; recorded in AiUsage.",
  "lorong-reel": "Dev-only recorder sink; limited by a process-wide IP bucket.",
  "badge/[projectId]": "Public read-only SVG badge.",
  "run/*": "Read-only status/log endpoints for the running app.",
};

const AUDIT_EXEMPT: Record<string, string> = {
  "auth/[...nextauth]": "Session lifecycle is owned by NextAuth.",
  chat: "AI calls are recorded in AiUsage, not AuditLog.",
  "chat/build": "AI calls are recorded in AiUsage, not AuditLog.",
  "chat/plan": "AI calls are recorded in AiUsage, not AuditLog.",
  "chat/reparse": "AI calls are recorded in AiUsage, not AuditLog.",
  "models/list": "AI/provider calls are recorded in AiUsage, not AuditLog.",
  "lorong-reel": "Dev-only file sink; no user data or lifecycle event.",
  "badge/[projectId]": "Public read-only SVG badge.",
  "run/*": "Read-only status/log endpoints for the running app.",
};

interface RouteSource {
  id: string;
  text: string;
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function apiRoutes(): RouteSource[] {
  return walk(API_DIR)
    .filter((file) => file.endsWith("route.ts"))
    .map((file) => ({
      id: path.relative(API_DIR, file).split(path.sep).join("/").replace(/\/route\.ts$/, ""),
      text: fs.readFileSync(file, "utf8"),
    }));
}

function exemption(id: string, list: Record<string, string>): string | undefined {
  return list[id] ?? (id.startsWith("run/") ? list["run/*"] : undefined);
}

const routes = apiRoutes();
const mutations = routes.filter((route) => MUTATION.test(route.text));

describe("API route guards", () => {
  it("finds the mutating routes (guard against a silently broken scan)", () => {
    expect(routes.length).toBeGreaterThan(20);
    const ids = mutations.map((route) => route.id);
    expect(ids).toContain("projects");
    expect(ids).toContain("github/push");
    expect(ids).toContain("user/github");
  });

  it("rate-limits every mutating route or names why not", () => {
    const offenders = mutations
      .filter((route) => !RATE_GUARD.test(route.text) && !exemption(route.id, RATE_EXEMPT))
      .map((route) => route.id);
    expect(offenders).toEqual([]);
  });

  it("audits every mutating route or names why not", () => {
    const offenders = mutations
      .filter((route) => !AUDIT_GUARD.test(route.text) && !exemption(route.id, AUDIT_EXEMPT))
      .map((route) => route.id);
    expect(offenders).toEqual([]);
  });

  it("gives every named exemption a reason", () => {
    for (const list of [RATE_EXEMPT, AUDIT_EXEMPT]) {
      for (const [id, reason] of Object.entries(list)) {
        expect(reason.trim().length, id).toBeGreaterThan(0);
      }
    }
  });
});
