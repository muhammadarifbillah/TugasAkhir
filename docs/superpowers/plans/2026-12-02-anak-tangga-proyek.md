# Anak Tangga Proyek Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memberi `/studio/{id}` isi nyata (ringkasan proyek) dan memastikan setiap URL yang salah di bawah `/{lang}` jatuh ke halaman 404 yang dirancang, bukan 404 bawaan Next.

**Architecture:** Satu fungsi murni menyimpan aturan kunci tahap; satu halaman server membaca database dan menyusun ringkasan dari helper yang sudah ada (`getScoreInfo`, `completionGaps`, `buildTraceabilityRows`); satu catch-all memanggil `notFound()` supaya batas `[lang]/not-found.tsx` terpakai.

**Tech Stack:** Next.js (App Router), Prisma, Vitest + `node:assert/strict`, Tailwind + token shadcn.

**Spec:** `docs/superpowers/specs/2026-12-02-anak-tangga-proyek-design.md`

## Global Constraints

- Navbar global tidak berubah: tetap Beranda · Dasbor · Pengaturan.
- Setiap teks baru masuk ke `src/dictionaries/en.json` **dan** `src/dictionaries/id.json`; `npm run check:dictionaries` harus lulus (kunci identik).
- Klaim ISO selalu "dipetakan ke ISO/IEC 27001:2022", tidak pernah "patuh/sesuai/tersertifikasi".
- Tidak ada warna baru, tidak ada `backdrop-blur` baru. `src/app/[lang]/studio` tidak termasuk cakupan `palette-guard.test.ts`, jadi gunakan token standar: `bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`.
- Jangan jalankan `npm run build` di akar repo (dev server memakai `.next` yang sama).
- Gaya uji yang ada: `vitest`, `test()` polos, `node:assert/strict`, tanpa DOM. Ikuti itu.
- Commit hanya berkas milik tugas ini (daftar eksplisit di `git add`); jangan menyentuh WIP pemilik yang belum di-commit. Tanpa push.

## Review Focus

- Tahap terkunci tetap tampil sebagai tautan, atau tahap selesai tampil terkunci — aturan kunci harus sama dengan `stageIsComplete` (status `completed` **dan** tanpa celah sub-langkah).
- Catch-all menelan rute yang sebenarnya ada (`/lab/lorong/reel`, `/settings/audit`, `/credits`) sehingga halaman asli berubah jadi 404.
- `/studio/{id}` milik pengguna lain membocorkan nama/ringkasan — cek `project.userId !== session.user.id` sebelum render.
- Proyek kosong (tanpa tahap, tanpa kebutuhan, tanpa deliverable) membuat halaman error, bukan menampilkan angka nol.
- Halaman membaca kunci kamus yang tidak ada di salah satu bahasa sehingga tampil `undefined`.

---

### Task 1: Aturan kunci tahap sebagai fungsi murni

**Files:**
- Create: `src/lib/project-overview.ts`
- Test: `src/lib/project-overview.test.ts`

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `export interface ProjectStageRow { code: string; orderIndex: number; status: string; gaps: readonly string[] }`
  - `export interface OverviewRow { code: string; orderIndex: number; status: string; complete: boolean; locked: boolean; gapCount: number }`
  - `export function overviewRows(rows: readonly ProjectStageRow[]): OverviewRow[]`
  - `export function activeStageCode(rows: readonly ProjectStageRow[]): string | null`

**Aturan:** `complete = status === "completed" && gaps.length === 0`. `locked = !complete && ada baris lain dengan orderIndex lebih kecil yang !complete`. Urutan hasil selalu menaik menurut `orderIndex`. `activeStageCode` = kode baris pertama yang `!complete`; bila semua selesai, kode baris terakhir; bila kosong, `null` (hasil `overviewRows` boleh dipakai langsung).

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import { activeStageCode, overviewRows } from "./project-overview";

const row = (code: string, orderIndex: number, status = "not_started", gaps: string[] = []) => ({
  code, orderIndex, status, gaps,
});

test("tahap pertama tidak pernah terkunci, sisanya terkunci", () => {
  const rows = overviewRows([row("design", 1), row("analysis", 0), row("testing", 2)]);
  assert.deepEqual(rows.map((r) => r.code), ["analysis", "design", "testing"]);
  assert.deepEqual(rows.map((r) => r.locked), [false, true, true]);
  assert.deepEqual(rows.map((r) => r.complete), [false, false, false]);
});

test("pendahulu yang selesai membuka tahap berikutnya", () => {
  const rows = overviewRows([row("analysis", 0, "completed"), row("design", 1)]);
  assert.deepEqual(rows.map((r) => r.locked), [false, false]);
});

test("status completed dengan celah tetap mengunci tahap berikutnya", () => {
  const rows = overviewRows([row("analysis", 0, "completed", ["security"]), row("design", 1)]);
  assert.deepEqual(rows.map((r) => r.complete), [false, false]);
  assert.equal(rows[1].locked, true);
  assert.equal(rows[0].gapCount, 1);
});

test("activeStageCode memilih tahap pertama yang belum selesai", () => {
  assert.equal(
    activeStageCode([row("analysis", 0, "completed"), row("design", 1), row("testing", 2)]),
    "design",
  );
  assert.equal(activeStageCode([row("analysis", 0, "completed")]), "analysis");
  assert.equal(activeStageCode([]), null);
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/lib/project-overview.test.ts`
Expected: FAIL — "Cannot find module './project-overview'".

- [ ] **Step 3: Implementasi `src/lib/project-overview.ts`**

Ekspor empat hal di blok Interfaces. Badan fungsi: salin `rows` lalu `sort` menurut `orderIndex`; hitung `complete` dan `locked` seperti aturan di atas; `gapCount = gaps.length`. Tambahkan komentar satu baris di atas `overviewRows`: `/** Sama dengan aturan halaman tahap: selesai = status completed tanpa celah sub-langkah. */`

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/lib/project-overview.test.ts`
Expected: PASS, 4 tes.

- [ ] **Step 5: Commit**

```bash
git add src/lib/project-overview.ts src/lib/project-overview.test.ts
git commit -m "feat(studio): add the stage-lock rule as a pure helper"
```

---

### Task 2: Catch-all 404 di dalam segmen bahasa

**Files:**
- Create: `src/app/[lang]/[...notFound]/page.tsx`
- Test: `src/app/not-found-route.test.ts`

**Interfaces:**
- Consumes: `notFound` dari `next/navigation`; `src/app/[lang]/not-found.tsx` (sudah ada, jangan diubah).
- Produces: tidak ada ekspor yang dipakai tugas lain.

**Catatan penting:** jangan membuat `src/app/not-found.tsx` di akar — `src/app` tidak punya root layout (layout akar ada di `src/app/[lang]/layout.tsx`). Rute statis/dinamis yang sudah ada tetap menang atas catch-all, jadi rute lama tidak tertelan.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { test } from "vitest";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), "src/app/[lang]/[...notFound]/page.tsx");

test("catch-all memanggil notFound supaya 404 yang dirancang tampil", () => {
  assert.ok(fs.existsSync(file), "catch-all page hilang");
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /from "next\/navigation"/);
  assert.match(text, /notFound\(\)/);
});

test("tidak ada not-found di akar app (tidak ada root layout)", () => {
  assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/not-found.tsx")), false);
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/app/not-found-route.test.ts`
Expected: FAIL — "catch-all page hilang".

- [ ] **Step 3: Implementasi halaman**

```tsx
import { notFound } from "next/navigation";

/** URL apa pun di bawah /{lang} yang tidak cocok mendarat di sini agar 404 berheader yang tampil. */
export default function CatchAllNotFound() {
  notFound();
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/app/not-found-route.test.ts`
Expected: PASS, 2 tes.

- [ ] **Step 5: Periksa manual di dev server**

Run: buka `http://localhost:3000/id/projects` dan `http://localhost:3000/id/studio/abc`.
Expected: halaman "Halaman tidak ditemukan" berbahasa Indonesia **dengan header** dan tombol "Kembali ke beranda" / "Kembali ke dasbor" — bukan 404 bawaan Next.

- [ ] **Step 6: Commit**

```bash
git add "src/app/[lang]/[...notFound]/page.tsx" src/app/not-found-route.test.ts
git commit -m "fix(routing): send unmatched /{lang} URLs to the designed 404"
```

---

### Task 3: Halaman ringkasan proyek di `/studio/{id}`

**Files:**
- Create: `src/app/[lang]/studio/[projectId]/page.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json` (tambah objek `studio.overview`)
- Test: tidak ada tes unit baru; aturan diuji di Task 1, paritas kamus diuji `npm run check:dictionaries`, render diverifikasi di Step 5.

**Interfaces:**
- Consumes: `overviewRows`, `activeStageCode` (Task 1); `getScoreInfo`, `getProjectStack` (`src/lib/project-stats.ts`); `completionGaps`, `STAGE_DEFINITIONS` (`src/lib/stages.ts`); `buildTraceabilityRows` (`src/lib/docs.ts`); `prisma`, `auth`, `getDictionary`.
- Produces: rute `/studio/[projectId]`; tidak ada ekspor.

**Kamus:** tambahkan kunci `"overview"` di dalam objek `studio` pada kedua berkas, dengan jumlah kunci identik.

`src/dictionaries/id.json`:
```json
"overview": {
  "title": "Ringkasan proyek",
  "subtitle": "Seluruh perjalanan proyek dalam satu halaman.",
  "back": "Dasbor",
  "continue": "Lanjutkan",
  "stages": "Tahap",
  "done": "Selesai",
  "active": "Sedang dikerjakan",
  "ready": "Siap dikerjakan",
  "locked": "Terkunci",
  "gaps": "Langkah tersisa",
  "score": "Skor keamanan",
  "noScore": "Belum dipindai",
  "requirements": "Kebutuhan keamanan",
  "mapped": "Terpetakan ke ISO/IEC 27001:2022",
  "deliverables": "Deliverable",
  "artifacts": "Berkas kode",
  "updated": "Diperbarui"
}
```

`src/dictionaries/en.json`:
```json
"overview": {
  "title": "Project overview",
  "subtitle": "The whole project journey on one page.",
  "back": "Dashboard",
  "continue": "Continue",
  "stages": "Stages",
  "done": "Done",
  "active": "In progress",
  "ready": "Ready",
  "locked": "Locked",
  "gaps": "Steps left",
  "score": "Security score",
  "noScore": "Not scanned yet",
  "requirements": "Security requirements",
  "mapped": "Mapped to ISO/IEC 27001:2022",
  "deliverables": "Deliverables",
  "artifacts": "Code files",
  "updated": "Updated"
}
```

- [ ] **Step 1: Tambah kunci kamus**

Sunting kedua JSON di atas (letakkan `overview` di dalam `studio`). Lalu jalankan `npm run check:dictionaries`; Expected: `[OK]` untuk `en` dan `id`.

- [ ] **Step 2: Tulis halaman**

Badan halaman, urut dari atas:

1. `const { lang, projectId } = await params;` → `dict`, `auth()`. Tanpa sesi: `redirect(/${lang}/login)`.
2. `prisma.project.findUnique({ where: { id: projectId }, include: { projectStages: { include: { stage: true, _count: { select: { recommendations: true } } }, orderBy: { stage: { orderIndex: "asc" } } }, requirements: { include: { nistControl: true, links: { include: { recommendation: { include: { nistControl: true } } } } } } } })`.
3. `if (!project || project.userId !== session.user.id) notFound();`
4. `const deliverableCount = await prisma.deliverable.count({ where: { projectId } });`
5. Susun `stageRows = overviewRows(project.projectStages.map((ps) => ({ code: ps.stage.code, orderIndex: ps.stage.orderIndex, status: ps.status, gaps: completionGaps(ps.stage.code, project.globalSpec, { recommendationCount: ps._count.recommendations, deliverableCount }) })))`.
6. `const active = activeStageCode(...)` — pakai argumen yang sama; `continueHref = /${lang}/studio/${projectId}/${active ?? "analysis"}`.
7. `const trace = buildTraceabilityRows(project.requirements)`; hitung `{ total: trace.length, implemented, partial, gap }` dengan filter `r.status`.
8. Render, di dalam `<div className="mx-auto max-w-5xl px-4 py-8">`:
   - Remah roti: `Link` ke `/${lang}/dashboard` berisi `dict.studio.overview.back`, lalu nama proyek.
   - `<h1>` nama proyek + `<p>` `project.description` (bila ada) + badge versi (`project.currentVersion`), stack (`getProjectStack(project)`), dan `dict.studio.overview.updated` + tanggal `project.updatedAt` (`toLocaleDateString(lang)`).
   - `Button asChild` di kanan judul berisi tautan `continueHref`, label `dict.studio.overview.continue`.
   - Kartu skor: `getScoreInfo(project.globalSpec)`. Bila `score === null` tampilkan `dict.studio.overview.noScore`; bila ada, angka + label sumber memakai `dict.dashboard.scoreScanner` / `scoreAi` / `scoreNone`, plus `dict.dashboard.scoreStale` bila `stale`.
   - Kartu "Tahap" (`dict.studio.overview.stages`): `<ol>` dari `stageRows`; tiap baris nomor (`orderIndex + 1`), nama dari `(dict.stages as Record<string, { name: string }>)[code]?.name ?? code`, badge status (`done` / `active` / `ready` / `locked` — `active` untuk kode yang sama dengan `active`), dan bila `gapCount > 0` teks `dict.studio.overview.gaps` + angka. Baris `locked` dirender `<span aria-disabled="true" className="...text-muted-foreground">`; baris lain `<Link href={/${lang}/studio/${projectId}/${code}}>`.
   - Kartu "Kebutuhan keamanan": total, `dict.studio.overview.mapped`, dan tiga angka implemented/partial/gap. Hanya teks; tidak ada tabel matriks.
   - Dua angka kecil: deliverable (`deliverableCount`) dan berkas kode (`Object.keys((project.globalSpec as Record<string, unknown>)?.codeArtifacts ?? {}).length`).
9. Semua teks memakai kamus. Jangan menulis "patuh", "sesuai", atau "tersertifikasi".

- [ ] **Step 3: Typecheck dan lint**

Run: `npx tsc --noEmit` lalu `npx eslint "src/app/[lang]/studio/[projectId]/page.tsx"`
Expected: tanpa error.

- [ ] **Step 4: Jalankan seluruh tes**

Run: `npm test`
Expected: semua lulus, termasuk `palette-guard` dan `check:dictionaries` tidak dipanggil di sini (dijalankan di `npm run verify`).

- [ ] **Step 5: Verifikasi di dev server**

Buka `/id/studio/<id-proyek-nyata>` dan `/en/studio/<id>`.
Expected: halaman tampil, 5 tahap dengan status benar, tombol "Lanjutkan" menuju tahap aktif, tanpa error konsol, dan tidak ada 404.

- [ ] **Step 6: Commit**

```bash
git add "src/app/[lang]/studio/[projectId]/page.tsx" src/dictionaries/en.json src/dictionaries/id.json
git commit -m "feat(studio): give a project its own overview page"
```

---

### Task 4: Remah roti studio menuju rumah proyek

**Files:**
- Modify: `src/components/studio/studio-workspace.tsx` (bilah atas, teks `{project.name}` di dalam `ViewTransition`)

**Interfaces:**
- Consumes: rute Task 3.
- Produces: tidak ada.

- [ ] **Step 1: Ubah teks nama proyek menjadi tautan**

Ganti `<span className="truncate font-medium">{project.name}</span>` menjadi `<Link href={`/${lang}/studio/${project.id}`} transitionTypes={["nav-back"]} className="truncate font-medium hover:text-foreground">{project.name}</Link>`. `Link` dan `lang` sudah tersedia di berkas itu; jangan mengubah `href` remah "Dasbor" di sebelah kirinya.

- [ ] **Step 2: Typecheck, lint, tes**

Run: `npx tsc --noEmit && npx eslint src/components/studio/studio-workspace.tsx && npx vitest run src/lib/project-overview.test.ts`
Expected: tanpa error, tes lulus.

- [ ] **Step 3: Verifikasi di dev server**

Buka `/id/studio/<id>/analysis`, klik nama proyek di remah roti.
Expected: pindah ke `/id/studio/<id>` (ringkasan), lalu "Lanjutkan" kembali ke tahap aktif.

- [ ] **Step 4: Commit**

```bash
git add src/components/studio/studio-workspace.tsx
git commit -m "feat(studio): link the project crumb to the project overview"
```

---

### Verifikasi akhir

- [ ] `npm run verify` lulus di worktree (typecheck + lint + check:dictionaries + test).
- [ ] `git status --short` di akar repo tetap memuat WIP pemilik tanpa tambahan dari tugas ini.
- [ ] Catat bukti: screenshot 404 Indonesia berheader, ringkasan proyek mode terang dan gelap, dan remah roti yang bisa diklik.
