# Sisa daftar: C4 · A3 · A4 · B2 · B3 · B4 · C1 · C2 · C5

Owner meminta seluruh item daftar dikerjakan kecuali **C3 (persempit CSP)**.
B6 (panel admin) sudah ada di working copy owner dan **tidak** disentuh di sini.
B5 (uji 390 px) adalah verifikasi, bukan kode.

Semua perubahan di worktree `sisa-daftar` dari `HEAD` (`7516146`).

## Aturan tetap

- Bahasa UI: kamus `src/dictionaries/en.json` + `id.json`, key set identik.
- Klaim: "dipetakan ke ISO/IEC 27001:2022". Tidak ada kata sertifikasi/patuh/aman 100%.
- Tanpa dependensi baru. Tanpa migrasi Prisma.
- `npm run verify` wajib hijau. Jangan `npm run build`.

---

## 1. C4 — rate limit pada rute mahal

Rute yang belum dibatasi (tambah `rateLimited` setelah `auth()`):

| Berkas | Scope | Batas |
|---|---|---|
| `src/app/api/export/zip/route.ts` | `export:${userId}` | 20 / 60 s |
| `src/app/api/export/doc/route.ts` | `export:${userId}` | 20 / 60 s |
| `src/app/api/export/artifacts/route.ts` | `export:${userId}` | 20 / 60 s |
| `src/app/api/export/sbom/route.ts` (baru, C1) | `export:${userId}` | 20 / 60 s |
| `src/app/api/github/push/route.ts` | `push:${userId}` | 5 / 60 s |
| `src/app/api/projects/[id]/finalize/route.ts` | `finalize:${userId}` | 10 / 60 s |
| `src/app/api/revisions/route.ts` (POST) | `revision:${userId}` | 10 / 60 s |
| `src/app/api/revisions/[id]/route.ts` (PATCH) | `revision:${userId}` | 10 / 60 s |
| `src/app/api/user/github/route.ts` (DELETE) | `github-unlink:${userId}` | 5 / 60 s |

Balasan: `NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 })`
(mengikuti gaya galat API yang sudah ada, bahasa Inggris).

## 2. A3 — bukti pindai per kebutuhan

Data sudah ada; tidak ada tabel baru.

- `src/lib/project-stats.ts`: tambah
  ```ts
  export interface ScanEvidence { at: string; score: number | null; findings: number }
  export function scanEvidence(globalSpec: unknown): ScanEvidence | null
  ```
  Membaca `globalSpec.testing.scan` (`scannedAt`, `scanScore`/`score`, `findingCount`).
  `null` bila tidak ada. Tes: ada scan, tidak ada, bentuk rusak.
- `src/app/api/projects/[id]/traceability/route.ts`: sertakan `globalSpec` di query;
  balas `scan: scanEvidence(project.globalSpec)`; setiap baris dapat
  `verifiedAt: string | null` = `scan.at` bila salah satu `link.status === "verified"`.
  Ringkasan tetap.
- `src/components/studio/traceability-panel.tsx`: tampilkan di atas daftar
  "Pindai terakhir <tanggal>" + jumlah temuan; per baris berstatus `Implemented`
  yang punya `verifiedAt`, tampilkan "Terverifikasi oleh pindai <tanggal>";
  baris `Issue` menampilkan "… temuan terbuka" + kalimat `traceRescan`.
  Label baru: `traceVerified`, `traceScan`, `traceFindings`, `traceRescan`
  (di `studio.*`, bukan `studio.controls.*`).

## 3. A4 — kesiapan per kontrol

- `src/lib/control-map.ts`:
  ```ts
  export type ControlReadiness = "ready" | "partial" | "empty";
  export function controlReadiness(c: ControlCoverage): ControlReadiness
  ```
  `empty` bila `total === 0`; `ready` bila `gap === 0 && issue === 0 && partial === 0`;
  selain itu `partial`. Tes: keempat cabang.
- Halaman `controls/page.tsx`: badge "Siap"/"Belum siap" di tiap kartu A.8.25–A.8.29,
  plus `readinessHint` sebagai teks kecil. Tabel lain tidak berubah.
- Key: `studio.controls.ready`, `notReady`, `readinessHint`.

## 4. B2 — anchor tamu

Hanya untuk tamu (`!session?.user`), dan hanya kalau bukan `admin`:

- `header.tsx` nav desktop: `<Link href={`/${lang}#tahap`}>` dst. untuk tiga anchor.
- `mobile-menu.tsx`: tiga tautan yang sama di atas `border-t`, hanya bila `!isLoggedIn`.
- Key: `nav.anchorStages`, `nav.anchorResults`, `nav.anchorLimits`
  (en: Stages/Results/Limits, id: Tahap/Hasil/Batasan).
- Landing sudah punya `id="tahap"`, `id="hasil"`, `id="batasan"` — jangan diubah.

## 5. B3 — halaman profil

- Rute baru `src/app/[lang]/profile/page.tsx` (server component). Auth wajib, redirect
  ke `/${lang}/login`. Data: `prisma.user.findUnique` + `_count` proyek & API key.
  Tampilkan: nama, email, username, peran, tanggal bergabung, jumlah proyek,
  jumlah kunci API, status tautan GitHub, tombol ke `/${lang}/settings`.
- Tautan "Profil" (`dict.nav.profile`, sudah ada) di `user-menu.tsx` (item pertama
  sebelum Dasbor) dan di `mobile-menu.tsx` (label baru `profile` di props).
- Key baru top-level `profile`: `title`, `subtitle`, `name`, `email`, `username`,
  `role`, `joined`, `projects`, `apiKeys`, `github`, `githubLinked`, `githubNot`,
  `editSettings`, `noName`.

## 6. B4 — aktivitas per proyek

- Rute baru `src/app/[lang]/studio/[projectId]/activity/page.tsx`. Auth + kepemilikan
  (404 bila bukan miliknya). Query:
  `prisma.auditLog.findMany({ where: { userId, details: { path: ["projectId"], equals: projectId } }, orderBy: { createdAt: "desc" }, take: 50 })`.
- Tampilkan waktu (locale), aksi (label dari `studio.activity.actions`), rincian
  ringkas dari `details` (JSON → daftar `kunci: nilai` pendek, maks 3 kunci).
- Catatan `activity.note` menyebut panggilan AI tercatat di pemakaian AI (C5).
- Tautan dari `studio/[projectId]/page.tsx`: baris `overview.activity`.
- Key: `studio.overview.activity`; top-level `studio.activity`:
  `title`, `subtitle`, `empty`, `back`, `action`, `time`, `details`, `note`,
  `actions` (objek 10 kunci: `CREATE_PROJECT`, `UPDATE_PROJECT`, `START_STAGE`,
  `COMPLETE_STAGE`, `START_REVISION`, `RUN_SCAN`, `PUSH_GITHUB`,
  `GENERATE_DELIVERABLE`, `RUN_APP`, `STOP_APP`).

## 7. C1 — SBOM CycloneDX

- `src/lib/sbom.ts`:
  ```ts
  export function buildSbom(input: {
    name: string; version: string; artifacts: Record<string, string>;
  }): Record<string, unknown>
  ```
  Baca `artifacts["package.json"]`; `dependencies` ∪ `devDependencies` (dependencies
  menang). Keluaran CycloneDX 1.5: `bomFormat`, `specVersion: "1.5"`, `version: 1`,
  `metadata.component` (`type: "application"`, name, version),
  `components[]` = `{ type: "library", name, version, purl, "bom-ref" }`.
  Versi = rentang dibersihkan dari awalan `^ ~ > = <` dan spasi; kosong → `"0.0.0"`.
  purl = `pkg:npm/${name.startsWith("@") ? "%40" + name.slice(1) : name}@${version}`.
  JSON rusak / berkas tidak ada → `components: []`. Tanpa `serialNumber`.
  Tes: scoped package, caret range, dedupe dep+devDep, JSON rusak, tanpa berkas.
- Rute `src/app/api/export/sbom/route.ts`: GET, auth, `projectId`, kepemilikan,
  rate limit (lihat C4), audit `GENERATE_DELIVERABLE` `{ projectId, type: "sbom", components }`,
  balas JSON dengan header `Content-Disposition: attachment; filename="sbom-<id>.json"`.
- `deliverables-panel.tsx`: tombol `downloadSbom()` di blok unduhan, key
  `deliverables.downloadSbom`, `deliverables.sbomHint`.

## 8. C2 — guardrail prompt injection

- `src/lib/sanitize.ts`: tambah
  ```ts
  export function scanPromptInjection(text: string): string[]
  ```
  Mengembalikan nama sinyal (bukan isi prompt). Pola (case-insensitive):
  `ignore|disregard ... (previous|above|prior) instructions`,
  `system prompt`, `you are now`, `reveal ... prompt`, `jailbreak`,
  `<\|im_start\|>`, `^###\s*(system|assistant)`, `developer mode`.
  `sanitizePrompt` tidak diubah perilakunya. Tes: teks normal → `[]`; tiap pola → sinyal.
- `src/app/api/chat/route.ts`: setelah parse body, bila `scanPromptInjection(body.prompt).length > 0`
  balas 422 `{ error: "That prompt looks like an instruction-override attempt. Rephrase it as a normal request." }`.
  Terapkan juga di `chat/reparse` bila body memuat teks bebas. Audit tidak ditambah
  (tidak ada enum yang cocok).

## 9. C5 — cakupan audit & rate limit dijaga tes

- `src/lib/route-guards.test.ts`: baca semua `src/app/api/**/route.ts` dengan `fs`,
  lalu:
  1. setiap rute yang mengekspor POST/PUT/PATCH/DELETE harus memuat `rateLimited(`
     atau ada di daftar pengecualian bernama dengan alasan;
  2. setiap rute mutasi harus memuat `writeAudit(` atau ada di daftar pengecualian
     bernama dengan alasan.
  Pengecualian yang sah: `auth/[...nextauth]` (ditangani NextAuth), `chat`,
  `chat/build`, `chat/plan`, `chat/reparse`, `models/list` (panggilan AI dicatat di
  `AiUsage`, bukan `AuditLog`), `lorong-reel`, `badge/[projectId]` (publik, baca),
  `run/*` (baca).
- Tidak ada perubahan skema.

---

## Verifikasi

`npm run verify` (typecheck, lint, kamus, vitest) + cek manual:
`/id/studio/{id}/controls` (badge siap), `/id/studio/{id}/activity`,
`/id/profile`, `/id` (anchor tamu), traceability (bukti pindai), unduh SBOM.
