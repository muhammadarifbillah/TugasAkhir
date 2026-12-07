# Minimisasi data sensitif konsol admin FUSE Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Konsol admin berhenti mengirim dan menampilkan data pribadi atau sensitif yang tidak diperlukan: masked API key, label key, nama model, nama user, detail temuan, IP, JSON audit mentah, deskripsi proyek, URL repo/PR, dan path file.

**Architecture:** Potong di sumber data lebih dulu (`src/lib/admin-data.ts`), lalu halaman, lalu ekspor CSV dan audit. Server Component mengirim semua field yang dipilih ke payload RSC, jadi menyembunyikan kolom di JSX saja tidak cukup. Yang tersisa untuk admin: email, agregat, status, dan waktu.

**Tech Stack:** Next.js App Router (Server Components), Prisma, TypeScript, Vitest, Tailwind.

**Spec:** `reports/Analisis data sensitif konsol admin FUSE.md`

## Global Constraints

- Konsol tetap read-only. Tidak ada perubahan role, route akses, atau aksi tulis admin.
- Hapus field di Prisma `select` dan tipe kembalian, bukan hanya di JSX.
- Pertahankan audit `VIEW_ADMIN`, audit `EXPORT_DATA`, alasan ekspor, cek same-host, dan batas 5.000 baris.
- Jangan mengubah data di database. Tidak ada migrasi atau penghapusan baris audit lama.
- Kamus `en` dan `id` diubah bersamaan; key camelCase.
- Tidak ada em dash di prosa konsol admin.
- Jangan jalankan `npm run build` selama `next dev` aktif.
- Jalankan vitest dengan `--no-file-parallelism`.
- Jangan menyentuh `src/app/[lang]/page.tsx`, `src/lib/docs.ts`, `src/lib/brand-name.test.ts`, atau `src/components/landing/gallery/hero-wall.test.ts`; itu pekerjaan lain yang belum di-commit.
- Jangan mengubah halaman pengaturan user. `label` key tetap terlihat oleh pemilik key di sana.

## Review Focus

1. User tanpa API key atau model: bagian key dan model menampilkan teks kosong, bukan tabel kosong.
2. Proyek tanpa temuan: bagian temuan menampilkan teks "belum dipindai" atau "bersih", bukan tabel nol baris.
3. Security dengan temuan di banyak proyek: jumlah baris agregat, total tile, dan pagination saling cocok; proyek tanpa temuan tidak muncul.
4. Ekspor audit dengan `details` null, primitif, dan nested: CSV tetap tiga kolom dan tidak memuat `[object Object]`.
5. Email atau nama proyek yang panjang: truncation tabel tetap bekerja setelah kolom dikurangi.

---

### Task 1: Identitas user, API key, model, dan ekspor users

**Files:**
- Modify: `src/lib/admin-data.ts`
- Modify: `src/app/[lang]/admin/(panel)/users/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/users/[id]/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/export/download/route.ts`
- Modify: `src/app/api/keys/route.ts`
- Modify: `src/dictionaries/en.json`
- Modify: `src/dictionaries/id.json`
- Create: `src/lib/admin-privacy.test.ts`

**Interfaces:**
- Consumes: `AdminUserRow`, `AdminUserDetail`, `userRows`, `userDetail` dari `src/lib/admin-data.ts`.
- Produces: `AdminUserRow` tanpa `name`; `AdminUserDetail.user.hasGithub: boolean`; `keys.items` tanpa `keyMasked`/`label`; `models` tanpa `modelName`.

- [ ] **Step 1: Tulis test penjaga yang gagal**

Buat `src/lib/admin-privacy.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("admin privacy", () => {
  test("users data layer and pages drop key secrets, labels, model names, and user names", () => {
    const data = read("src/lib/admin-data.ts");
    expect(data).not.toContain("keyMasked");
    expect(data).not.toContain("modelName");
    expect(data).not.toContain("label: true");
    expect(data).not.toContain("u.name");
    expect(data).not.toContain("githubUsername: user.githubUsername");

    const userSelect = data.slice(
      data.indexOf("const user = await prisma.user.findUnique"),
      data.indexOf("if (!user) return null"),
    );
    expect(userSelect).not.toMatch(/\bname:\s*true/);

    const list = read("src/app/[lang]/admin/(panel)/users/page.tsx");
    expect(list).not.toContain("user.name");

    const detail = read("src/app/[lang]/admin/(panel)/users/[id]/page.tsx");
    expect(detail).not.toContain("user.name");
    expect(detail).not.toContain("keyMasked");
    expect(detail).not.toContain("key.label");
    expect(detail).not.toContain("model.modelName");
  });

  test("users export and API key audit leave out names and labels", () => {
    const route = read("src/app/[lang]/admin/(panel)/export/download/route.ts");
    const users = route.slice(route.indexOf('type === "users"'), route.indexOf('type === "projects"'));
    expect(users).not.toContain("colName");
    expect(users).not.toContain("row.name");

    const keys = read("src/app/api/keys/route.ts");
    const start = keys.indexOf('"ADD_API_KEY"');
    expect(keys.slice(start, start + 200)).not.toContain("label");
  });
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "users data layer" --no-file-parallelism`
Expected: FAIL karena `keyMasked`, `modelName`, `label: true`, dan `user.name` masih ada.

- [ ] **Step 3: Potong data layer user**

Di `src/lib/admin-data.ts`:

- `AdminUserRow`: hapus `name: string | null`.
- `userRows`: ubah kondisi `q` menjadi hanya email:

```ts
conditions.push(Prisma.sql`u.email ILIKE ${like}`);
```

- Hapus `u.name,` dari `SELECT` raw SQL `userRows`.
- `AdminUserDetail.user`: hapus `name`; ganti `githubUsername: string | null` menjadi `hasGithub: boolean`.
- `AdminUserDetail.keys.items`: hapus `keyMasked` dan `label`.
- `AdminUserDetail.models`: ganti menjadi `{ id: string; providerCode: string; isDefault: boolean }[]`.
- `userDetail` select user: hapus `name: true`; `githubUsername: true` tetap dipakai untuk boolean.
- `userDetail` select `apiKeys`: hapus `keyMasked: true` dan `label: true`.
- `userDetail` select `models`: hapus `modelName: true`; `orderBy` menjadi `[{ isDefault: "desc" }, { providerCode: "asc" }]`.
- Return user: hapus `name: user.name`; ganti `githubUsername: user.githubUsername` dengan `hasGithub: Boolean(user.githubUsername)`.

- [ ] **Step 4: Sesuaikan halaman users**

`src/app/[lang]/admin/(panel)/users/page.tsx`:

- Ganti `initials(user.name ?? user.email ?? "?")` menjadi `initials(user.email ?? "?")`.
- Hapus blok `<p className="truncate text-[11px] ...">{user.name}</p>`.

`src/app/[lang]/admin/(panel)/users/[id]/page.tsx`:

- Ganti `initials(user.name ?? user.email ?? "?")` menjadi `initials(user.email ?? "?")`.
- Hapus `{user.name && <p ...>{user.name}</p>}`.
- Ganti `user.githubUsername && user.hasPassword` menjadi `user.hasGithub && user.hasPassword`; ganti `user.githubUsername ?` menjadi `user.hasGithub ?`.
- Tabel key: header `Provider`, `Status`, `Created`. Hapus kolom `Keys` dan `Label`. Baris: provider, badge status, tanggal.
- Tabel model: header `Provider`, `Default model`. Hapus kolom model. Baris: provider, badge default.

- [ ] **Step 5: Potong ekspor users dan audit key**

`src/app/[lang]/admin/(panel)/export/download/route.ts`, cabang `type === "users"`:

```ts
rows = [
  [
    dict.admin.colEmail,
    dict.admin.colRole,
    dict.admin.colProjects,
    dict.admin.colTokens,
    dict.admin.colJoined,
    dict.admin.colKeys,
    dict.admin.colLastActive,
  ],
  ...data.map((row) => [
    row.email,
    row.role,
    row.projects,
    row.tokens,
    row.createdAt.toISOString(),
    `${row.keysActive}/${row.keysTotal}`,
    row.lastActive?.toISOString() ?? "",
  ]),
];
```

`src/app/api/keys/route.ts`, ganti detail `ADD_API_KEY` menjadi:

```ts
await writeAudit(session.user.id, "ADD_API_KEY", { providerCode: provider.code }, requestIp(request));
```

- [ ] **Step 6: Ubah teks pencarian**

`src/dictionaries/en.json`: `"searchUsers": "Search email"`.
`src/dictionaries/id.json`: `"searchUsers": "Cari email"`.

- [ ] **Step 7: Jalankan test, typecheck, dan eslint**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "users" --no-file-parallelism`
Expected: PASS.

Run: `npx tsc --noEmit`
Expected: tanpa error.

Run: `npx eslint src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/users" "src/app/[lang]/admin/(panel)/export/download/route.ts" src/app/api/keys/route.ts src/lib/admin-privacy.test.ts`
Expected: tanpa error.

- [ ] **Step 8: Cek kasus kosong dan email panjang**

Dengan `next dev` yang sudah aktif di 3001, buka satu user tanpa key dan satu user dengan email panjang. Pastikan bagian key dan model menampilkan teks kosong, bukan tabel kosong, dan tidak ada overflow horizontal pada 390px.

- [ ] **Step 9: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/users/page.tsx" "src/app/[lang]/admin/(panel)/users/[id]/page.tsx" "src/app/[lang]/admin/(panel)/export/download/route.ts" src/app/api/keys/route.ts src/dictionaries/en.json src/dictionaries/id.json src/lib/admin-privacy.test.ts
git commit -m "refactor(admin): drop user names, key secrets, and model names"
```

---

### Task 2: Audit tanpa IP dan JSON mentah

**Files:**
- Modify: `src/lib/admin-data.ts`
- Modify: `src/app/[lang]/admin/(panel)/audit/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/users/[id]/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/projects/[id]/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/export/download/route.ts`
- Delete: `src/components/admin/audit-details.tsx`
- Modify: `src/lib/admin-privacy.test.ts`

**Interfaces:**
- Consumes: `AdminUserDetail.audit`, `AdminProjectDetail.audit`, `AdminAuditRow`.
- Produces: ketiganya hanya `{ id, action, createdAt }`; `AdminAuditRow` menambah `userId` dan `email`; tidak ada `ipAddress` atau `details` di data yang dikirim ke halaman.

- [ ] **Step 1: Tambah test yang gagal**

Tambahkan di `src/lib/admin-privacy.test.ts`:

```ts
test("audit data layer and views drop IP and raw details", () => {
  const data = read("src/lib/admin-data.ts");
  expect(data).not.toContain("ipAddress");
  expect(data).not.toContain("details: true");

  for (const path of [
    "src/app/[lang]/admin/(panel)/audit/page.tsx",
    "src/app/[lang]/admin/(panel)/page.tsx",
    "src/app/[lang]/admin/(panel)/users/[id]/page.tsx",
    "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx",
  ]) {
    const src = read(path);
    expect(src).not.toContain("AuditDetails");
    expect(src).not.toContain("ipAddress");
  }
});

test("audit export omits IP and raw details", () => {
  const route = read("src/app/[lang]/admin/(panel)/export/download/route.ts");
  const audit = route.slice(route.indexOf('type === "audit"'), route.indexOf('type === "users"'));
  expect(audit).not.toContain("colIp");
  expect(audit).not.toContain("colDetails");
  expect(audit).not.toContain("row.ipAddress");
  expect(audit).not.toContain("JSON.stringify(row.details)");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "audit" --no-file-parallelism`
Expected: FAIL.

- [ ] **Step 3: Potong data audit**

Di `src/lib/admin-data.ts`:

- `AdminUserDetail.audit`: hapus `ipAddress` dan `details`.
- `userDetail` select audit: `{ id: true, action: true, createdAt: true }`.
- `AdminProjectDetail.audit`: hapus `ipAddress` dan `details`.
- `projectDetail` select audit: `{ id: true, action: true, createdAt: true }`. Pertahankan `where: { details: { path: ["projectId"], equals: id } }` karena filter tetap di server.
- `AdminAuditRow`: hapus `ipAddress` dan `details`.
- `auditRows` select: hapus `ipAddress` dan `details`.
- `auditRows` map: hapus kedua field itu. `userId` dan `email` tetap.

- [ ] **Step 4: Sesuaikan halaman audit**

`src/app/[lang]/admin/(panel)/audit/page.tsx`:

- Hapus import `AuditDetails`.
- Hapus fungsi `targetOf`.
- Hapus `const showIp = ...`.
- Tabel: header `Time`, `Action`, `Email`. Hapus kolom Target, IP, dan Details.
- Hapus `targetOf(row.details)` dan seluruh JSX target, IP, dan `AuditDetails`.
- `colSpan` jika ada, sesuaikan.

`src/app/[lang]/admin/(panel)/users/[id]/page.tsx` dan `projects/[id]/page.tsx`:

- Hapus import `AuditDetails`, `const showIp`, kolom IP, dan kolom Details.
- Tabel audit hanya `Time` dan `Action`.

`src/app/[lang]/admin/(panel)/page.tsx`:

- Hapus import `AuditDetails`.
- Query `events`: hapus `details: true` dari `select`.
- Tabel aktivitas: header `Action`, `Email`, `Time`; hapus kolom Details dan `AuditDetails`; `colSpan` menjadi 3.

- [ ] **Step 5: Potong ekspor audit**

Cabang `type === "audit"` di `src/app/[lang]/admin/(panel)/export/download/route.ts`:

```ts
rows = [
  [dict.admin.colTime, dict.admin.colAction, dict.admin.colEmail],
  ...data.map((row) => [
    row.createdAt.toISOString(),
    auditActionLabel(row.action, dict),
    row.email,
  ]),
];
```

- [ ] **Step 6: Hapus komponen yang tidak dipakai**

Hapus `src/components/admin/audit-details.tsx` setelah `grep -R "AuditDetails" src` tidak menemukan pemanggil.

- [ ] **Step 7: Jalankan test, typecheck, dan eslint**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "audit" --no-file-parallelism`
Expected: PASS.

Run: `npx tsc --noEmit`
Expected: tanpa error.

Run: `npx eslint src/lib/admin-data.ts "src/app/[lang]/admin/(panel)"`
Expected: tanpa error.

- [ ] **Step 8: Cek ekspor audit**

Dengan sesi admin di 3001, ekspor audit lewat halaman export dengan alasan. Buka CSV dan pastikan header hanya `Time,Action,Email`, tidak ada kolom IP, dan tidak ada `[object Object]`.

- [ ] **Step 9: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/audit/page.tsx" "src/app/[lang]/admin/(panel)/page.tsx" "src/app/[lang]/admin/(panel)/users/[id]/page.tsx" "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx" "src/app/[lang]/admin/(panel)/export/download/route.ts" src/lib/admin-privacy.test.ts
git rm src/components/admin/audit-details.tsx
git commit -m "refactor(admin): remove audit IP and raw details from views and CSV"
```

---

### Task 3: Proyek tanpa deskripsi, URL repo, dan path file

**Files:**
- Modify: `src/lib/admin-data.ts`
- Modify: `src/app/[lang]/admin/(panel)/projects/[id]/page.tsx`
- Modify: `src/lib/admin-privacy.test.ts`

**Interfaces:**
- Consumes: `AdminProjectDetail`.
- Produces: `project.description` dihapus; `deliverables` hanya `{ id, type, title, version, createdAt }`; `revisions` hanya `{ id, version, status, createdAt }`.

- [ ] **Step 1: Tambah test yang gagal**

Tambahkan:

```ts
test("project data layer and page drop description, repo links, and file paths", () => {
  const data = read("src/lib/admin-data.ts");
  expect(data).not.toContain("githubRepoUrl");
  expect(data).not.toContain("githubPrUrl");
  expect(data).not.toContain("githubBranch");
  expect(data).not.toContain("description: true");

  const page = read("src/app/[lang]/admin/(panel)/projects/[id]/page.tsx");
  expect(page).not.toContain("project.description");
  expect(page).not.toContain("githubRepoUrl");
  expect(page).not.toContain("githubPrUrl");
  expect(page).not.toContain("githubBranch");
  expect(page).not.toContain("item.filePath");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "project data layer" --no-file-parallelism`
Expected: FAIL.

- [ ] **Step 3: Potong data layer proyek**

Di `src/lib/admin-data.ts`:

- `AdminProjectDetail.project`: hapus `description`.
- `projectDetail` select project: hapus `description: true`; return: hapus `description: project.description`.
- `AdminProjectDetail.deliverables`: hapus `githubRepoUrl` dan `filePath`.
- Deliverables select: hapus `githubRepoUrl: true` dan `filePath: true`.
- `AdminProjectDetail.revisions`: hapus `githubBranch` dan `githubPrUrl`.
- Revisions select: hapus `githubBranch: true` dan `githubPrUrl: true`.

- [ ] **Step 4: Sesuaikan halaman proyek**

`src/app/[lang]/admin/(panel)/projects/[id]/page.tsx`:

- Hapus `{project.description && <p ...>{project.description}</p>}`.
- Deliverable: hapus blok `item.githubRepoUrl` dan `item.filePath`; sel judul hanya `item.title`.
- Revisi: hapus kolom `Branch`/`Pull request`; header hanya `Version`, `Status`, `Created`; baris hanya version, status, createdAt.

- [ ] **Step 5: Jalankan test, typecheck, dan eslint**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "project data layer" --no-file-parallelism`
Expected: PASS.

Run: `npx tsc --noEmit`
Expected: tanpa error.

Run: `npx eslint src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx"`
Expected: tanpa error.

- [ ] **Step 6: Cek halaman proyek**

Buka satu proyek di 3001. Pastikan tidak ada paragraf deskripsi, tautan repo/PR, atau path file. Tabel deliverable dan revisi tetap sejajar di 390px dan 1440px.

- [ ] **Step 7: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx" src/lib/admin-privacy.test.ts
git commit -m "refactor(admin): drop project description, repo links, and file paths"
```

---

### Task 4: Temuan keamanan menjadi agregat

**Files:**
- Modify: `src/lib/admin-data.ts`
- Modify: `src/app/[lang]/admin/(panel)/security/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/users/[id]/page.tsx`
- Modify: `src/app/[lang]/admin/(panel)/projects/[id]/page.tsx`
- Modify: `src/dictionaries/en.json`
- Modify: `src/dictionaries/id.json`
- Modify: `src/lib/admin-privacy.test.ts`

**Interfaces:**
- Consumes: `securityRows`, `securityTools`, `userDetail.findings`, `projectDetail.findings`.
- Produces: `AdminSecurityRow` menjadi `{ projectId: string; projectName: string; severity: string; count: number; latestAt: Date }`; `securityTools` dihapus; `userDetail.findings` dan `projectDetail.findings` hanya `{ counts: Record<string, number> }`.

- [ ] **Step 1: Tambah test yang gagal**

Tambahkan:

```ts
test("security views show counts without titles, tools, locations, or CWE", () => {
  const data = read("src/lib/admin-data.ts");
  expect(data).not.toContain("securityTools");
  expect(data).not.toContain("cwe: true");
  expect(data).not.toContain("owasp: true");
  expect(data).not.toContain("filePath: true");
  expect(data).not.toContain("line: true");
  expect(data).not.toContain("tool: true");

  const security = read("src/app/[lang]/admin/(panel)/security/page.tsx");
  for (const token of [
    "finding.title",
    "finding.filePath",
    "finding.cwe",
    "finding.owasp",
    "finding.tool",
    "searchFindings",
    "filterTool",
    "securityTools",
  ]) {
    expect(security).not.toContain(token);
  }

  const userDetail = read("src/app/[lang]/admin/(panel)/users/[id]/page.tsx");
  expect(userDetail).not.toContain("finding.title");
  expect(userDetail).not.toContain("finding.tool");

  const projectDetail = read("src/app/[lang]/admin/(panel)/projects/[id]/page.tsx");
  expect(projectDetail).not.toContain("finding.title");
  expect(projectDetail).not.toContain("finding.filePath");
  expect(projectDetail).not.toContain("finding.cwe");
  expect(projectDetail).not.toContain("finding.owasp");
  expect(projectDetail).not.toContain("finding.tool");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "security views" --no-file-parallelism`
Expected: FAIL.

- [ ] **Step 3: Ganti query temuan global**

Di `src/lib/admin-data.ts`, ganti `AdminSecurityRow` dan `securityRows` menjadi:

```ts
export interface AdminSecurityRow {
  projectId: string;
  projectName: string;
  severity: string;
  count: number;
  latestAt: Date;
}

export async function securityRows(params: AdminParams, days?: number): Promise<{
  rows: AdminSecurityRow[];
  total: number;
  counts: Record<string, number>;
}> {
  const base: Prisma.SecurityFindingWhereInput = {};
  if (days) base.createdAt = { gte: sinceDays(days) };
  if (params.filters.project) base.projectId = params.filters.project;

  const where: Prisma.SecurityFindingWhereInput = { ...base };
  const severity = params.filters.severity;
  if (["low", "medium", "high", "critical"].includes(severity)) {
    where.severity = severity as "low" | "medium" | "high" | "critical";
  }

  const [groups, bySeverity] = await Promise.all([
    prisma.securityFinding.groupBy({
      by: ["projectId", "severity"],
      where,
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.securityFinding.groupBy({ where: base, by: ["severity"], _count: { _all: true } }),
  ]);

  const projects = await prisma.project.findMany({
    where: { id: { in: [...new Set(groups.map((row) => row.projectId))] } },
    select: { id: true, name: true },
  });
  const nameById = new Map(projects.map((row) => [row.id, row.name]));

  const sorted = groups
    .map((row) => ({
      projectId: row.projectId,
      projectName: nameById.get(row.projectId) ?? "",
      severity: row.severity,
      count: row._count._all,
      latestAt: row._max.createdAt ?? new Date(0),
    }))
    .sort((a, b) => b.count - a.count || b.latestAt.getTime() - a.latestAt.getTime());

  const { skip, take } = pageWindow(params.page);
  const counts: Record<string, number> = {};
  for (const row of bySeverity) counts[row.severity] = row._count._all;

  return { rows: sorted.slice(skip, skip + take), total: sorted.length, counts };
}
```

Hapus `securityTools()`.

- [ ] **Step 4: Potong detail temuan user dan proyek**

Di `src/lib/admin-data.ts`:

- `AdminUserDetail.findings`: hanya `counts`; hapus `latest`.
- `userDetail`: hapus `latestFindings` dari `Promise.all`, hapus query `securityFinding.findMany`, dan return hanya `counts`.
- `AdminProjectDetail.findings`: hanya `counts`; hapus `latest`.
- `projectDetail`: hapus `latestFindings` dari `Promise.all`, hapus query `findMany`, dan return hanya `counts`.

- [ ] **Step 5: Sesuaikan halaman security**

`src/app/[lang]/admin/(panel)/security/page.tsx`:

- `parseAdminParams` filters menjadi `["severity", "project"]`.
- Hapus `securityTools` dari import dan dari `Promise.all`.
- Hapus `FilterField` pencarian judul dan filter tool.
- Tabel: header `Severity`, `Project`, `Findings`, `Last finding`.
- Baris: `SeverityBadge`, link proyek, `row.count` dengan `tabular-nums`, `formatRelative(row.latestAt, lang)`.
- `key={`${row.projectId}-${row.severity}`}`.
- Hapus `linkParams.q` jika tidak dipakai.
- `filtered` menjadi `Object.keys(query.filters).length > 0`.

- [ ] **Step 6: Sesuaikan bagian temuan di dua detail**

`users/[id]/page.tsx`:

- Hapus tabel `findings.latest` dan header `colTitle`, `colProject`, `colTime`.
- Hitung `findingsTotal` dari `severityOrder`.
- Tampilkan chips severity + angka; jika `findingsTotal === 0`, tampilkan `noFindingsUser`.

`projects/[id]/page.tsx`:

- Hapus tabel `findings.latest`.
- Pertahankan chips severity + angka dan link `viewAll`.
- Jika `findingsTotal === 0`, tampilkan `score.scannedAt ? findingsClean : notScanned`.

- [ ] **Step 7: Tambah label kolom jumlah**

`src/dictionaries/en.json`: tambah `"colFindings": "Findings"` di objek `admin`.
`src/dictionaries/id.json`: tambah `"colFindings": "Temuan"` di objek `admin`.

- [ ] **Step 8: Jalankan test, typecheck, dan eslint**

Run: `npx vitest run src/lib/admin-privacy.test.ts -t "security views" --no-file-parallelism`
Expected: PASS.

Run: `npx tsc --noEmit`
Expected: tanpa error.

Run: `npx eslint src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/security/page.tsx" "src/app/[lang]/admin/(panel)/users/[id]/page.tsx" "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx"`
Expected: tanpa error.

- [ ] **Step 9: Cek agregat dan pagination**

Di 3001, buka security. Pastikan:
- Tanpa filter severity, jumlah semua `count` di tabel sama dengan total keempat tile severity.
- Dengan filter severity, jumlah `count` di tabel sama dengan tile severity yang dipilih.
- Proyek tanpa temuan tidak muncul.
- Pagination tetap muncul saat grup lebih dari 50.
- Halaman user/proyek tanpa temuan menampilkan teks kosong, bukan tabel kosong.

- [ ] **Step 10: Commit**

```bash
git add src/lib/admin-data.ts "src/app/[lang]/admin/(panel)/security/page.tsx" "src/app/[lang]/admin/(panel)/users/[id]/page.tsx" "src/app/[lang]/admin/(panel)/projects/[id]/page.tsx" src/dictionaries/en.json src/dictionaries/id.json src/lib/admin-privacy.test.ts
git commit -m "refactor(admin): aggregate security findings without code detail"
```

---

### Task 5: Bersihkan kamus dan verifikasi penuh

**Files:**
- Modify: `src/dictionaries/en.json`
- Modify: `src/dictionaries/id.json`

**Interfaces:**
- Consumes: key yang sudah tidak dipakai setelah Task 1 sampai Task 4.
- Produces: kamus `en` dan `id` dengan jumlah key sama dan tanpa key mati.

- [ ] **Step 1: Cari key yang tidak lagi dipakai**

Cari setiap kandidat dengan grep tool (atau `Select-String` di PowerShell), pola:

```text
dict\.admin\.(searchFindings|filterTool|allTools|colIp|colDetails|colTarget|colCweOwasp|colFileLine|colModel|colLabel|colTool|colBranch|colPr|colProject)\b
```

Batasi pencarian ke `src`, kecualikan `src/dictionaries`. Hapus dari `en.json` dan `id.json` hanya key yang tidak punya hasil. Jangan hapus `colName`, `colTitle`, `colTime`, `colCreated`, `colProvider`, `colKeys`, `colSeverity`, `colType`, `colVersion`, atau `colDefaultModel`; key itu masih dipakai.

- [ ] **Step 2: Jalankan pemeriksaan kamus**

Run: `npm run check:dictionaries`
Expected: jumlah key `en` dan `id` sama.

- [ ] **Step 3: Jalankan typecheck dan eslint**

Run: `npx tsc --noEmit`
Expected: tanpa error.

Run: `npx eslint src/lib/admin-data.ts "src/app/[lang]/admin/(panel)" src/app/api/keys/route.ts src/lib/admin-privacy.test.ts`
Expected: tanpa error.

- [ ] **Step 4: Jalankan seluruh test**

Run: `npx vitest run --no-file-parallelism`
Expected: semua test lulus. Dua test `src/lib/brand-name.test.ts` dan `src/components/landing/gallery/hero-wall.test.ts` adalah kegagalan lama dari pekerjaan lain di worktree; jangan perbaiki di plan ini. Jika keduanya masih merah, catat sebagai pra-ada dan pastikan tidak ada kegagalan baru di file yang disentuh plan ini.

- [ ] **Step 5: Verifikasi runtime halaman admin**

Dengan `next dev` yang sudah aktif di 3001 dan sesi admin:

- `/en/admin/users` dan `/en/admin/users/[id]`: tidak ada nama user, `sk-`, label key, atau nama model; tabel key/model tidak kosong secara visual saat data ada.
- `/en/admin/security`: tidak ada judul temuan, tool, path file, CWE/OWASP; ada kolom jumlah.
- `/en/admin/audit`: tidak ada IP atau chip JSON; hanya waktu, aksi, email.
- `/en/admin/projects/[id]`: tidak ada deskripsi, tautan repo/PR, atau path file.
- Ekspor audit: header hanya `Time,Action,Email`.
- 390px dan 1440px: tidak ada overflow horizontal baru; error console kosong.

- [ ] **Step 6: Commit**

```bash
git add src/dictionaries/en.json src/dictionaries/id.json
git commit -m "chore(admin): drop dictionary keys for removed sensitive fields"
```

---

## Catatan eksekusi

- Plan ini tidak mengubah database. Kalau kebijakan retensi menuntut penghapusan `AuditLog.details` lama, itu pekerjaan terpisah dengan migrasi dan backup.
- Kalau tautan repo dikembalikan nanti, validasi server-side `https` dan host `github.com` lebih dulu.
- Jangan memperluas plan ini ke role `auditor`, MFA, atau Redis. Semua itu di luar keputusan "hapus permanen".
