# Admin Tracking Console Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the admin console answer tracking questions with complete, structured data: who did what, which project is stuck, what security risk exists, and where the tokens went, all filterable and linked.

**Architecture:** Server components read Prisma directly, exactly like the console does today. One pure module parses and builds URL query state (`q`, filters, `sort`, `dir`, `page`, `days`), so every list is a plain GET form over `searchParams` with no client state and no new API routes. Each list links to a detail page, and detail pages reuse the same formatting helpers.

**Tech Stack:** Next.js 16 App Router, React server components, Prisma (Postgres), Tailwind + existing `src/components/ui/*`, Vitest, TypeScript strict.

**Spec:** No separate spec file. The scope, data inventory and format decisions were agreed in chat; they are restated in "Design decisions" below, which is the authority for this plan.

## Global constraints

- Admin routes stay under `src/app/[lang]/admin/...`; folders are kebab-case; dictionary keys are camelCase; both `en` and `id` get every key in the same task that uses it.
- `RequirementLink.status` in the database holds four values: `recommended`, `implemented`, `issue`, `verified`. The schema comment is stale and omits `issue`; the UI must count all four.
- No new API routes, no admin UI library, no client-side table library. Server components only, except existing client primitives.
- Query parameters: `q`, `role`, `status`, `severity`, `tool`, `action`, `actor`, `days`, `page`, `sort`, `dir`. Page size is 50 for list pages.
- Every list page must handle: invalid params (clamp, never 500), zero rows (`EmptyState`), and more rows than fit (`Pager`).
- Detail pages resolve unknown ids with `notFound()`, never a 500 or an empty shell.
- Empty cell keeps the `—` placeholder already used by these pages. New prose copy must not use em dashes at all.
- No destructive action is added. The only write stays `updateUserRole`. Deletion, suspension, editing projects, CSV export, saved views and alerts are out of scope.
- `src/app/[lang]/admin` and `src/components/admin` are outside the palette guard's `SCOPE`; keep the existing `shortcut:` note in `admin.css` and do not move tokens.
- Run tests with `npx vitest run --no-file-parallelism` (machine memory is tight). Type gate is `npx tsc --noEmit`; lint is `npx eslint <paths>`.
- Never run `npm run build` while `next dev` is running in this checkout (shared `.next`).
- The admin instance runs separately: `npm run dev:admin` serves `http://localhost:3001/id/admin` with `ADMIN_ONLY=1`.

## Design decisions (the format every page must follow)

**Users list** columns: email + name line, role badge, projects count, tokens 30d, last active (absolute + relative), joined, keys active/total. Filters: `q` (email/name contains, case-insensitive), `role` (all/admin/developer). Sort: `joined` (default desc), `lastActive`, `tokens`, `projects`. Link: email opens `/admin/users/[id]`.

**User detail**: header (email, name, role badge, joined, last active, preferred language, auth source: GitHub or password, keys active/total, models count). Sections: projects (name, status, stage x/y, score, updated), security findings for their projects (severity counts + last 5), AI usage 30d (prompt/completion, per source), audit trail 20 rows.

**Projects list** columns: name, owner email, status badge, stages `completed/total` plus active stage name, score with source (`scanner`/`ai`), findings count by severity (critical/high only in list), updated, and an `idle` badge when `in_progress` and not updated for 7 days. Filters: `q` (name/owner), `status`, `score` (`none`), `idle` (`7`). Sort: `updated` (default desc), `score`, `name`. Link: name opens `/admin/projects/[id]`.

**Project detail**: header (name, owner link, status, version, stack, template, targets, created, updated, score block with source/scannedAt/stale). Sections: stage list (5 rows, status badge, percentage, started/completed), findings (severity counts + latest 10 with tool, file:line, CWE/OWASP), requirements traceability (counts per status), deliverables (5 latest, type badge, version, repo/file), revisions (5 latest, version, status, branch, PR), owner audit (latest 10, labelled as owner activity).

**Security page** (`/admin/security`): severity counters (critical/high/medium/low) as top stats with the current filter applied only to the table, table of findings: severity badge, project (link), tool, title, file:line, CWE/OWASP, created. Filters: `severity`, `tool`, `q` (title/project), `days`. Sort: `created` desc only. Pager.

**Audit page**: columns: time, action label (human), actor email (link to user), target (project/user link when the details carry one), IP, details rendered as key/value chips instead of raw JSON. Filters: `action`, `q` (actor email), `days` (7/30/90, default 30). Pager. Unknown action values render the raw enum string.

**Overview**: keep the six stats and the 14-day bar chart; add a range switch (`days` 7/30/90) for the token totals and chart, and a "Perlu perhatian" card with four linked counts: critical findings, projects without a score, in-progress projects not updated in 7 days, users with no projects.

**Labels**: audit action, severity and role labels come from the dictionary through one pure mapping module, so an unmapped enum value falls back to the raw string instead of rendering `undefined`.

## Data readiness (verified in code, not assumed)

Every column below is backed by a writer, not only by a schema field:

- `audit_logs`: all 21 `AuditAction` values are written by app code. Actions with a `projectId` in `details`: `CREATE_PROJECT`, `UPDATE_PROJECT`, `START_STAGE`, `COMPLETE_STAGE`, `START_REVISION`, `PUSH_GITHUB`, `GENERATE_DELIVERABLE`, `RUN_APP`, `STOP_APP`, `RUN_SCAN`. `UPDATE_ROLE` carries `targetUserId` and `role`. `LOGIN` carries `provider`; `REGISTER` carries `method`; key/model actions carry provider and model facts. Nothing else is guaranteed, so the details renderer must tolerate any shape.
- Activity: `session.strategy` is `jwt`, so the `sessions` table stays empty; the latest audit row is the only activity signal, and `writeAudit` swallows failures by design. Label it as audit activity, never as a verified login time.
- `security_findings`: written only by `POST /api/projects/[id]/scan`, which deletes and reinserts that project's rows in one transaction. Counts are therefore "as of the last scan", and a project never scanned has zero rows, which is not the same as clean. The scanner fills tool, ruleId, severity, title, description, file, line, CWE, OWASP, NIST task and ISO controls.
- `requirement_links`: created as `recommended` or `implemented`, and rewritten by the scanner to `verified` or `issue`. Count all four.
- `ai_usage`: covers Design Studio and stack picks only. Chat turns keep `usage.prompt/completion` inside `messages.promptMeta` with no provider or model, so per-model numbers never include chat, and per-source numbers cover Design Studio and stack only. The existing `admin.usageNote` already says this.
- `deliverables` and `project_revisions`: both are created by their routes and are safe to list.
- Score: `globalSpec.testing.scanScore` (scanner) falls back to `securityScore` (AI). Both are written as numbers, but the SQL must still guard the JSON cast.
- Not available anywhere, so do not plan UI for it: soft delete or restore, cost or price per token, request latency or error logs, device or geo data, saved views, alert rules, and per-requirement evidence beyond the link status.

## Review Focus

- Parsing hostile query strings (`page=0`, `page=abc`, `days=5`, `status=../../`, repeated params) must clamp or ignore, never throw, and never silently drop an active filter from the pager link.
- Every list must stay correct when a filter yields zero rows, and every detail page must return 404 for an unknown or deleted id.
- Users with `email = null`, `name = null`, or a role string that is neither `admin` nor `developer` must render without crashing and without looking like an admin.
- Long values (project name, finding title, JSON details) must not push the table off screen; truncate in lists, show full value in detail.
- Nested data loads (project detail: stages, findings, requirements, deliverables, revisions, audit) must not become one query per row; each section is one query.

---

### Task 1: URL state helpers

**Files:**
- Create: `src/lib/admin-query.ts`
- Test: `src/lib/admin-query.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `export const PAGE_SIZE = 50`
  - `export interface AdminParams { q: string; page: number; sort: string; dir: "asc" | "desc"; days: number; filters: Record<string, string> }`
  - `export function parseAdminParams(sp: Record<string, string | string[] | undefined>, options: { sorts: readonly string[]; defaultSort: string; filters?: readonly string[]; defaultDays?: number; days?: readonly number[] }): AdminParams`
  - `export function pageWindow(page: number, pageSize?: number): { skip: number; take: number; page: number }`
  - `export function pageCount(total: number, pageSize?: number): number`
  - `export function queryString(params: Record<string, string | number | undefined>): string` returns `"q=a&page=1"` with values URL-encoded, skipping `undefined`, `""` and `"all"`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { pageCount, pageWindow, parseAdminParams, queryString } from "@/lib/admin-query";

describe("admin query params", () => {
  const options = { sorts: ["joined", "tokens"], defaultSort: "joined", filters: ["role"], defaultDays: 30 };

  it("keeps only known filters and the first value of a repeated param", () => {
    const p = parseAdminParams({ q: "  arif ", role: ["admin", "developer"], evil: "x" }, options);
    expect(p.q).toBe("arif");
    expect(p.filters.role).toBe("admin");
    expect(p.filters).not.toHaveProperty("evil");
  });

  it("clamps a hostile page, sort, dir and days", () => {
    for (const page of ["0", "-3", "abc", "", undefined]) {
      expect(parseAdminParams({ page, sort: "password", dir: "up", days: "5" }, options)).toMatchObject({
        page: 1,
        sort: "joined",
        dir: "desc",
        days: 30,
      });
    }
    expect(parseAdminParams({ page: "4", sort: "tokens", dir: "asc", days: "90" }, options)).toMatchObject({
      page: 4, sort: "tokens", dir: "asc", days: 90,
    });
  });

  it("bounds the search string", () => {
    expect(parseAdminParams({ q: "x".repeat(500) }, options).q).toHaveLength(100);
  });

  it("windows a page and counts pages", () => {
    expect(pageWindow(3)).toEqual({ skip: 100, take: 50, page: 3 });
    expect(pageWindow(0)).toEqual({ skip: 0, take: 50, page: 1 });
    expect(pageCount(0)).toBe(1);
    expect(pageCount(51)).toBe(2);
  });

  it("builds a stable query string", () => {
    expect(queryString({ q: "a b", page: 2, sort: undefined, role: "all", dir: "asc" })).toBe("q=a+b&page=2&dir=asc");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/admin-query.test.ts --no-file-parallelism`
Expected: FAIL, cannot resolve `@/lib/admin-query`.

- [ ] **Step 3: Implement `src/lib/admin-query.ts`**

`parseAdminParams` rules: arrays take the first entry; `q` is trimmed and sliced to 100; `page` is `Number.parseInt`, clamped to `>= 1`; `sort` must be in `options.sorts`; `dir` is only `"asc"`/`"desc"` (default `"desc"`); `days` must be listed in `options.days` (default `[7, 30, 90]`) and falls back to `defaultDays`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/admin-query.test.ts --no-file-parallelism`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-query.ts src/lib/admin-query.test.ts
git commit -m "feat(admin): parse and build list query state"
```

---

### Task 2: Indexes for the new filters

**Files:**
- Create: `prisma/migrations/20261202010000_admin_tracking_indexes/migration.sql`
- Modify: `prisma/schema.prisma`

**Interfaces:**
- Consumes: nothing.
- Produces: indexes used by Tasks 7, 9 and 10.

- [ ] **Step 1: Add the indexes to the schema**

Add `@@index([updatedAt])` to `Project`, `@@index([severity, createdAt])` to `SecurityFinding`, and `@@index([action, createdAt])` to `AuditLog`.

- [ ] **Step 2: Write the migration by hand**

```sql
CREATE INDEX "projects_updatedAt_idx" ON "projects"("updatedAt");
CREATE INDEX "security_findings_severity_createdAt_idx" ON "security_findings"("severity", "createdAt");
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt");
```

- [ ] **Step 3: Apply and regenerate**

Run: `npx prisma migrate deploy && npx prisma generate`
Expected: migration applied; client regenerated.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20261202010000_admin_tracking_indexes
git commit -m "feat(db): index admin list filters"
```

---

### Task 3: Labels, badges and relative time

**Files:**
- Create: `src/lib/admin-labels.ts`
- Test: `src/lib/admin-labels.test.ts`
- Modify: `src/components/admin/status-badge.tsx`, `src/components/admin/format.ts`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json` (`admin.actions.*`, `admin.severity*`, `admin.relative*`)

**Interfaces:**
- Consumes: `Dictionary` from `@/lib/i18n`.
- Produces:
  - `export const AUDIT_ACTIONS: readonly string[]` (all 21 enum values)
  - `export function auditActionKey(action: string): string` returns camelCase (`UPDATE_ROLE` → `"updateRole"`) or `"unknown"`
  - `export function severityVariant(severity: string): "muted" | "info" | "warning" | "danger"`
  - `export function roleVariant(role: string): "info" | "muted"`
  - `SeverityBadge({ severity, dict })`, `RoleBadge({ role, dict })`, `AuditActionLabel({ action, dict })` in `status-badge.tsx`
  - `formatRelative(value: Date, lang: string): string` in `format.ts` (uses `Intl.RelativeTimeFormat`, day granularity, falls back to `formatDateTime` beyond 30 days)

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { AUDIT_ACTIONS, auditActionKey, severityVariant } from "@/lib/admin-labels";

describe("admin labels", () => {
  it("has a dictionary label for every audit action in both locales", () => {
    expect(AUDIT_ACTIONS).toHaveLength(21);
    for (const action of AUDIT_ACTIONS) {
      const key = auditActionKey(action) as keyof typeof en.admin.actions;
      expect(en.admin.actions[key], action).toBeTruthy();
      expect(id.admin.actions[key], action).toBeTruthy();
    }
  });

  it("falls back for unknown values instead of rendering undefined", () => {
    expect(auditActionKey("SOMETHING_NEW")).toBe("unknown");
    expect(severityVariant("nope")).toBe("muted");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/admin-labels.test.ts --no-file-parallelism`
Expected: FAIL, cannot resolve `@/lib/admin-labels`.

- [ ] **Step 3: Implement the module, dictionary keys and components**

Add to both dictionaries under `admin`: `"actions": { "login": "Masuk", ... , "updateRole": "Ubah peran", "unknown": "Aksi lain" }` (21 entries plus `unknown`), `"severityLow"`, `"severityMedium"`, `"severityHigh"`, `"severityCritical"`, and `"relativeJustNow"`, `"relativeDaysAgo"` if `Intl.RelativeTimeFormat` is not used directly.

- [ ] **Step 4: Run dictionary check and test**

Run: `npm run check:dictionaries && npx vitest run src/lib/admin-labels.test.ts --no-file-parallelism`
Expected: 1074+ keys in both locales, 2 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-labels.ts src/lib/admin-labels.test.ts src/components/admin/status-badge.tsx src/components/admin/format.ts src/dictionaries
git commit -m "feat(admin): human labels for audit actions and severity"
```

---

### Task 4: Filter bar and pager

**Files:**
- Create: `src/components/admin/filter-bar.tsx`, `src/components/admin/pager.tsx`
- Modify: `src/components/admin/admin.css` (only if a new class is unavoidable; prefer Tailwind classes)

**Interfaces:**
- Consumes: `queryString` from `@/lib/admin-query`, `formatDateTime` not needed here.
- Produces:
  - `FilterBar({ action, lang, dict, labels, children, resetHref }: { action: string; lang: string; dict: Dictionary; labels: { apply: string; reset: string }; children: React.ReactNode; resetHref: string })` renders `<form method="get" action={action}>` with `children` inside a flex row, plus a submit button and a reset link. It must not render a `page` field.
  - `Pager({ page, pages, total, pageSize, lang, dict, params }: { page: number; pages: number; total: number; pageSize: number; lang: string; dict: Dictionary; params: Record<string, string | number | undefined> })` renders "1-50 dari 320" plus prev/next links built with `queryString({ ...params, page })`, disabled at the ends.

- [ ] **Step 1: Implement both components**

`FilterBar` inputs are passed as children so each page owns its fields; every field is `name`-attributed and server-rendered, no `use client`. `Pager` prev/next are `<Link>` with `aria-disabled` and `pointer-events-none` styling when out of range.

- [ ] **Step 2: Verify they typecheck and lint**

Run: `npx tsc --noEmit && npx eslint src/components/admin`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/components/admin/filter-bar.tsx src/components/admin/pager.tsx
git commit -m "feat(admin): shared filter bar and pager"
```

---

### Task 5: Users list with search, filter, sort, pages

**Files:**
- Modify: `src/lib/admin-data.ts` (add `userRows`)
- Modify: `src/app/[lang]/admin/(panel)/users/page.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`
- Test: none new (logic covered by Tasks 1 and 3)

**Interfaces:**
- Consumes: `parseAdminParams`, `pageWindow`, `PAGE_SIZE`; `usageByUser`, `sinceDays`; `RoleBadge`, `formatRelative`.
- Produces:
  ```ts
  export interface AdminUserRow { id: string; email: string | null; name: string | null; role: string; createdAt: Date; projects: number; lastActive: Date | null; tokens: number; keysActive: number; keysTotal: number }
  export async function userRows(params: AdminParams): Promise<{ rows: AdminUserRow[]; total: number }>
  ```

- [ ] **Step 1: Implement `userRows`**

`where`: `q` → `OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }]`; `role` filter only when the value is exactly `admin` or `developer`; `projects=none` → `projects: { none: {} }`. `orderBy` from `sort`: `joined` → `createdAt`, `lastActive` → `auditLogs: { _max: { createdAt: dir } }`, `projects` → `_count`. `tokens` must sort inside SQL: extend the existing `usageByUser` UNION with `ORDER BY tokens ${dir}, "userId"` and `LIMIT/OFFSET` in a `$queryRaw`, then fetch those users by id. Sorting the page in JS would order 50 of N rows and break the page boundaries. When `sort` is not `tokens`, use `count` + `findMany` in one `$transaction`, plus `usageByUser`, and a `userApiKey.groupBy` for key counts.

- [ ] **Step 2: Rebuild the page**

Add `searchParams` prop, `parseAdminParams(sp, { sorts: ["joined", "lastActive", "tokens", "projects"], defaultSort: "joined", filters: ["role", "projects"], defaultDays: 30 })`. Header shows the filtered total. Table gains sort links in the header cells (a `<Link>` with `queryString` toggling `dir`), retains the role form exactly as it is, and wraps the email in a link to `/admin/users/${id}`. Empty result renders `EmptyState` with `dict.admin.noUsers`.

- [ ] **Step 3: Add dictionary keys and check**

Add `noUsers`, `searchUsers`, `filterRole`, `allRoles`, `sortBy`, `prev`, `next`, `showing` (a template like `{from}-{to} dari {total}`), `keysActiveShort`.

Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin" src/lib/admin-data.ts`
Expected: clean.

- [ ] **Step 4: Click through in the browser**

Open `http://localhost:3001/id/admin/users`, then: search an email, filter `developer`, sort by tokens, click next page, open a user link, reset. Record each result.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/users/page.tsx" src/dictionaries
git commit -m "feat(admin): searchable users list"
```

---

### Task 6: User detail page

**Files:**
- Create: `src/app/[lang]/admin/(panel)/users/[id]/page.tsx`
- Modify: `src/lib/admin-data.ts` (add `userDetail`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `SeverityBadge`, `ProjectStatusBadge`, `AuditActionLabel`, `formatDateTime`, `formatRelative`.
- Produces:
  ```ts
  export interface AdminUserDetail {
    user: { id: string; email: string | null; name: string | null; role: string; createdAt: Date; preferredLanguage: string; hasPassword: boolean; githubUsername: string | null; lastActive: Date | null };
    keys: { active: number; total: number };
    models: number;
    projects: { id: string; name: string; status: string; completed: number; total: number; score: number | null; updatedAt: Date }[];
    findings: { severity: Record<string, number>; latest: { id: string; title: string; severity: string; tool: string; projectId: string; projectName: string; createdAt: Date }[] };
    usage: { prompt: number; completion: number; bySource: { source: string; tokens: number }[] };
    audit: { id: string; action: string; createdAt: Date; ipAddress: string | null; details: unknown }[];
  }
  export async function userDetail(id: string, days: number): Promise<AdminUserDetail | null>
  ```

- [ ] **Step 1: Implement `userDetail`**

One `findUnique` with `select` for the user, then `Promise.all` for counts, projects, findings (latest 5 joined to project name), usage (reuse `usageSeries`-style SQL scoped to `userId`, or sum `ai_usage` plus assistant messages), and audit (latest 20). Return `null` when the user does not exist.

- [ ] **Step 2: Build the page**

`params: Promise<{ lang: string; id: string }>`, `notFound()` when `userDetail` returns `null`. Header card with identity facts and `RoleBadge`; the activity figure is labelled as coming from the audit trail, because `writeAudit` is best-effort and that is the only activity source (`session.strategy` is `jwt`, so `sessions` stays empty). Sections in this order: projects (table, empty state), security findings (4 severity counters + latest 5), AI usage (prompt, completion, per source; the per-source split only covers Design Studio and stack picks, chat turns are totals only, same caveat as the usage page), audit trail (20 rows using `AuditActionLabel` and key/value detail chips). Every project row links to `/admin/projects/${id}`.

- [ ] **Step 3: Add dictionary keys and verify**

Keys: `userDetail`, `identity`, `authSource`, `authGithub`, `authPassword`, `keysTitle`, `modelsTitle`, `findingsTitle`, `usageTitle`, `auditTitle`, `backToUsers`, `noProjects`.

Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin"`
Expected: clean.

- [ ] **Step 4: Click through and check the unknown id**

Open a real user id, then `/id/admin/users/does-not-exist` and confirm 404.

- [ ] **Step 5: Commit**

```bash
git add "src/app/[lang]/admin/(panel)/users/[id]" src/lib/admin-data.ts src/dictionaries
git commit -m "feat(admin): user detail with activity, findings and usage"
```

---

### Task 7: Projects list with filters, score source and links

**Files:**
- Modify: `src/lib/admin-data.ts` (`projectRows` becomes `adminProjectRows(params)`)
- Modify: `src/app/[lang]/admin/(panel)/projects/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/page.tsx` (overview call site only)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `parseAdminParams`, `pageWindow`.
- Produces:
  ```ts
  export interface AdminProjectRow { id: string; name: string; status: string; updatedAt: Date; owner: string | null; ownerId: string; stages: number; completed: number; activeStage: string | null; score: number | null; scoreSource: "scanner" | "ai" | null; idle: boolean; critical: number; high: number; stack: string }
  export async function adminProjectRows(params: AdminParams): Promise<{ rows: AdminProjectRow[]; total: number }>
  ```
  `idle` is `status === "in_progress" && updatedAt < sinceDays(7)`, computed from data already selected. Score staleness is deliberately not shown here: it needs `globalSpec.codeArtifacts`, the whole generated source, and loading that for 50 rows would move megabytes per request. Staleness stays on the detail page.

- [ ] **Step 1: Extend the SQL**

Add `ownerId`, active stage name (subquery on `project_stages` joined to `stages`, ordered by `stages."orderIndex"` ascending, where `status <> 'completed'`, limit 1; ordering by `stageId` is wrong because the id is only incidental to the order), critical/high counts (subqueries on `security_findings`), and the stack via `languagePlan->'recommendedStack'->'languages'` falling back to `globalSpec->'analysis'->'languages'`. Replace `LIMIT` with `LIMIT ${take} OFFSET ${skip}` and add a matching `count(*)` query for `total`. Filters: `q` on project name or owner email; `status` must be one of the four enum values; `score=none` → the score expression `IS NULL`; `idle=7` → `p."updatedAt" < now() - interval '7 days'` and `status = 'in_progress'`. Guard the JSON score cast with `jsonb_typeof(...) = 'number'` before `::float`, so a non-numeric value can never abort the whole list.

- [ ] **Step 2: Rebuild the page**

Sort links on name, score, updated; score cell shows the number plus a small source badge; an `idle` badge sits next to the updated time when the project is in progress and untouched for 7 days; owner links to `/admin/users/[ownerId]`; name links to `/admin/projects/[id]`. Empty state `dict.admin.noProjects`.

- [ ] **Step 3: Update the overview call site**

`projectRows(6)` becomes `adminProjectRows` with `parseAdminParams({}, { sorts: ["updated"], defaultSort: "updated" })` and `.rows`.

- [ ] **Step 4: Verify**

Keys: `noProjects`, `scoreSourceScanner`, `scoreSourceAi`, `idleBadge`, `filterStatus`, `allStatuses`, `scoreNone`.
Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin" src/lib/admin-data.ts`
Expected: clean. Then click through filters and open a project link.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/projects" "src/app/[lang]/admin/(panel)/page.tsx" src/dictionaries
git commit -m "feat(admin): filterable project inventory with score provenance"
```

---

### Task 8: Project detail page

**Files:**
- Create: `src/app/[lang]/admin/(panel)/projects/[id]/page.tsx`
- Modify: `src/lib/admin-data.ts` (add `projectDetail`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `getScoreInfo`, `scoreColorClass`, `SeverityBadge`, `ProjectStatusBadge`, `Progress`, `formatDateTime`.
- Produces:
  ```ts
  export interface AdminProjectDetail {
    project: { id: string; name: string; description: string | null; status: string; currentVersion: string; template: string | null; targets: string[]; stack: string; createdAt: Date; updatedAt: Date; ownerId: string; ownerEmail: string | null };
    score: { score: number | null; source: "scanner" | "ai" | null; scannedAt: string | null; stale: boolean };
    stages: { code: string; name: string; status: string; percentage: number; startedAt: Date | null; completedAt: Date | null }[];
    findings: { counts: Record<string, number>; latest: { id: string; title: string; severity: string; tool: string; filePath: string | null; line: number | null; cwe: string | null; owasp: string | null; createdAt: Date }[] };
    requirements: Record<string, number>;
    deliverables: { id: string; type: string; title: string; version: string; githubRepoUrl: string | null; filePath: string | null; createdAt: Date }[];
    revisions: { id: string; version: string; status: string; githubBranch: string | null; githubPrUrl: string | null; createdAt: Date }[];
    audit: { id: string; action: string; createdAt: Date; ipAddress: string | null; details: unknown }[];
  }
  export async function projectDetail(id: string, days: number): Promise<AdminProjectDetail | null>
  ```

- [ ] **Step 1: Implement `projectDetail`**

One `findUnique` including `projectStages.stage` and `user`, then `Promise.all` for findings (groupBy severity + latest 10), `requirementLink.groupBy` by `status` filtered to this project's requirements (expect the four values `recommended`, `implemented`, `issue`, `verified`), deliverables (5), revisions (5), and audit for the owner (10). Each section is exactly one query. Return `null` when missing.

- [ ] **Step 2: Build the page**

`notFound()` on `null`. Score block reuses `getScoreInfo(project.globalSpec)`; stage list shows `Progress` with `aria-label` per stage; findings table links nothing external; deliverables show the type badge and either the repo link (`rel="noreferrer" target="_blank"`) or the file path; revisions show branch and PR link when present; audit rows use `AuditActionLabel`.

- [ ] **Step 3: Add keys and verify**

Keys: `projectDetail`, `stageProgress`, `findingsTitle`, `requirementsTitle`, `deliverablesTitle`, `revisionsTitle`, `ownerActivity`, `noFindings`, `noDeliverables`, `noRevisions`, `openRepo`, `openPr`, `backToProjects`.

Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin"`
Expected: clean. Then open one project, check stage rows, and confirm unknown id gives 404.

- [ ] **Step 4: Commit**

```bash
git add "src/app/[lang]/admin/(panel)/projects/[id]" src/lib/admin-data.ts src/dictionaries
git commit -m "feat(admin): project detail with stages, findings and deliverables"
```

---

### Task 9: Security findings page

**Files:**
- Create: `src/app/[lang]/admin/(panel)/security/page.tsx`
- Modify: `src/lib/admin-data.ts` (add `securityRows`)
- Modify: `src/app/[lang]/admin/(panel)/layout.tsx` (nav item)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `parseAdminParams`, `pageWindow`, `SeverityBadge`.
- Produces:
  ```ts
  export async function securityRows(params: AdminParams): Promise<{
    rows: { id: string; title: string; severity: string; tool: string; filePath: string | null; line: number | null; cwe: string | null; owasp: string | null; createdAt: Date; projectId: string; projectName: string }[];
    total: number;
    counts: Record<string, number>;
  }>
  ```
  `counts` is computed from the unfiltered table (by severity) so the top counters stay meaningful while a filter is active.

- [ ] **Step 1: Implement `securityRows`**

`where` from `severity` (must be one of four enum values), `tool` (exact), `q` (title contains, or project name contains via relation), `createdAt >= sinceDays(days)`. `orderBy: { createdAt: "desc" }`. `counts` uses `groupBy(["severity"])` with no filters.

- [ ] **Step 2: Build the page and nav item**

Stat row of four counters, then `FilterBar` (severity select, tool select built from `distinct tool`), table, `Pager`. Nav label `dict.admin.security`, inserted after Proyek.

- [ ] **Step 3: Verify**

Keys: `security`, `securitySubtitle`, `filterTool`, `allTools`, `colFileLine`, `colCweOwasp`.
Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin"`
Expected: clean. Then check `/id/admin/security?severity=critical` and the empty case with an impossible tool.

- [ ] **Step 4: Commit**

```bash
git add "src/app/[lang]/admin/(panel)/security" "src/app/[lang]/admin/(panel)/layout.tsx" src/lib/admin-data.ts src/dictionaries
git commit -m "feat(admin): security findings console"
```

---

### Task 10: Audit page with filters and readable details

**Files:**
- Modify: `src/app/[lang]/admin/(panel)/audit/page.tsx`
- Modify: `src/lib/admin-data.ts` (add `auditRows`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `parseAdminParams`, `pageWindow`, `AuditActionLabel`, `AUDIT_ACTIONS`.
- Produces:
  ```ts
  export async function auditRows(params: AdminParams): Promise<{
    rows: { id: string; action: string; createdAt: Date; ipAddress: string | null; details: unknown; userId: string | null; email: string | null }[];
    total: number;
  }>
  ```

- [ ] **Step 1: Implement `auditRows`**

`where`: `action` when it is in `AUDIT_ACTIONS`; `q` on `user.email` contains; `createdAt >= sinceDays(days)`. `include: { user: { select: { id: true, email: true } } }`, `orderBy: { createdAt: "desc" }`, `skip`/`take` from `pageWindow`.

- [ ] **Step 2: Rebuild the page**

Filter bar (action select with human labels, actor search, days select), table with time, `AuditActionLabel`, actor link, target chip, IP, and details rendered as up to 4 `key=value` chips (primitive values only) with the full JSON in a `<details>` element for long objects. `Pager` at the bottom. The target chip is read defensively from `details`: `projectId` renders a project link, `targetUserId` renders a user link, and every other action (login, logout, keys, models, connection tests) has no target and shows the details chips only; never assume a key exists.

- [ ] **Step 3: Verify**

Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin" src/lib/admin-data.ts`
Expected: clean. Then filter by `UPDATE_ROLE`, by an actor email, and switch the range to 7 days.

- [ ] **Step 4: Commit**

```bash
git add "src/app/[lang]/admin/(panel)/audit/page.tsx" src/lib/admin-data.ts src/dictionaries
git commit -m "feat(admin): filterable audit trail with human labels"
```

---

### Task 11: Overview attention queue and range switch

**Files:**
- Modify: `src/app/[lang]/admin/(panel)/page.tsx`
- Modify: `src/lib/admin-data.ts` (add `attentionCounts`)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Consumes: `parseAdminParams` (only `days`), `sinceDays`.
- Produces:
  ```ts
  export async function attentionCounts(): Promise<{ criticalFindings: number; projectsWithoutScore: number; idleProjects: number; usersWithoutProjects: number }>
  ```

- [ ] **Step 1: Implement `attentionCounts`**

Four counts in one `$transaction` with Prisma `count`: findings `severity: "critical"`; projects where the score SQL expression `IS NULL` (reuse the `$queryRaw` pattern); projects `status: "in_progress"` and `updatedAt < sinceDays(7)`; users `projects: { none: {} }`.

- [ ] **Step 2: Rebuild the overview**

Read `searchParams`, parse `days` only. The token total follows the selected range; the 14-day bar chart stays 14 days (one day per bar) so it never becomes unreadable. Add a "Perlu perhatian" section: four rows, each a link with the matching filter (`/admin/security?severity=critical`, `/admin/projects?score=none`, `/admin/projects?idle=7`, `/admin/users?projects=none`), showing the count. Stats stay six; the token card labels the active range.

- [ ] **Step 3: Verify**

Keys: `attention`, `attentionCritical`, `attentionNoScore`, `attentionIdle`, `attentionNoProjects`, `range7`, `range30`, `range90`.
Run: `npm run check:dictionaries && npx tsc --noEmit && npx eslint "src/app/[lang]/admin"`
Expected: clean. Then click each attention row and confirm the destination page opens with the filter applied.

- [ ] **Step 4: Commit**

```bash
git add "src/app/[lang]/admin/(panel)/page.tsx" src/lib/admin-data.ts src/dictionaries
git commit -m "feat(admin): attention queue and usage range switch"
```

---

### Task 12: Full verification sweep

**Files:** none created; only fixes found by the checks.

- [ ] **Step 1: Run the full gate**

Run: `npx tsc --noEmit && npx eslint "src/app/[lang]/admin" src/components/admin src/lib/admin.ts src/lib/admin-data.ts src/lib/admin-query.ts src/lib/admin-labels.ts && npm run check:dictionaries && npx vitest run --no-file-parallelism`
Expected: typecheck clean, lint clean, dictionaries equal in both locales, all tests pass.

- [ ] **Step 2: Click through every page and control on 3001**

Record each result, one line per control: overview (range switch, 4 attention links), users (search, role filter, 4 sort headers, pager, user link), user detail (project link, back link), projects (search, status, score=none, idle=7, sort, pager, project link), project detail (owner link, repo/PR links, back link), security (severity, tool, pager), audit (action, actor, days, details toggle, pager), console (no errors), 404 for a bad user and project id.

- [ ] **Step 3: Fix anything the sweep found, then commit**

```bash
git add "src/app/[lang]/admin" src/components/admin src/lib/admin-data.ts src/lib/admin-query.ts src/lib/admin-labels.ts src/dictionaries
git commit -m "test(admin): tracking console verification fixes"
```

---

## Self-review notes

- Coverage: the four tracking questions from the brief are each answered by a page (who/what → audit, which project → projects + detail, security risk → security page + detail, tokens → usage + overview).
- Non-goals are explicit: no destructive action, no CSV export, no saved views, no new charts.
- The only migration is three indexes; no column or enum change, so existing data is untouched.
