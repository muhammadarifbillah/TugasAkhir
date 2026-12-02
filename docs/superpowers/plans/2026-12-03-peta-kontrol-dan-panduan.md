# Peta Kontrol dan Panduan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membuat tiga hal yang selama ini tidak terlihat oleh penguji: (1) tab keterlacakan sudah terbuka sejak tahap Analisis, (2) halaman peta kontrol Annex A per proyek, (3) halaman Panduan dari `panduan-jalankan-app.docx`.

**Architecture:** Satu helper murni mengelompokkan tugas NIST per kontrol ISO (dengan cakupan kebutuhan proyek); satu halaman server menampilkannya; satu modul konten terstruktur (`src/lib/guide.ts`, sudah ditulis arsitek) dirender tanpa parser Markdown; tautan masuk lewat ringkasan proyek dan footer.

**Tech Stack:** Next.js App Router, Prisma, Vitest + `node:assert/strict`, Tailwind + token shadcn.

**Spec:** `docs/superpowers/specs/2026-12-02-anak-tangga-proyek-design.md` (konteks), dokumen ini untuk keputusan baru.

## Global Constraints

- Navbar global tidak berubah: Beranda · Dasbor · Pengaturan. Tautan Panduan masuk ke **footer**.
- Setiap teks baru masuk ke `src/dictionaries/en.json` **dan** `src/dictionaries/id.json`; `npm run check:dictionaries` harus lulus.
- Klaim ISO selalu "dipetakan ke ISO/IEC 27001:2022", tidak pernah "patuh/tersertifikasi/dijamin".
- Tidak ada warna baru, tidak ada `backdrop-blur`, tidak ada dependensi baru (tidak ada pemarser Markdown).
- `src/app/[lang]/studio` dan halaman baru di luar `SCOPE` `palette-guard.test.ts`, jadi pakai token standar: `bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`.
- Jangan jalankan `npm run build` (dev server memakai `.next` yang sama). Worktree boleh.
- Gaya uji: `vitest`, `test()` polos, `node:assert/strict`, tanpa DOM.
- Commit hanya berkas tugas ini; tanpa push.

## Review Focus

- Tab keterlacakan muncul di **kelima** tahap, termasuk Analisis, dan panel tetap bisa diganti dengan keyboard (panah) tanpa error.
- Peta kontrol tidak menampilkan kontrol yang tidak ada di seed, tidak menggandakan tugas yang dipetakan ke dua kontrol, dan urutannya alami (A.5.2 sebelum A.5.15).
- Proyek tanpa kebutuhan tetap menampilkan kelima kontrol A.8.25–A.8.29 dengan hitungan nol dan kalimat kosong — bukan halaman kosong/error.
- `/studio/{id}/controls` milik pengguna lain → 404 (cek `project.userId !== session.user.id`), dan **tidak** tertangkap `[stage]` sebagai tahap bernama "controls".
- Halaman panduan publik (tanpa login), dan blok kode identik di kedua bahasa (perintah shell tidak boleh diterjemahkan).

---

### Task 1: Keterlacakan terbuka sejak tahap pertama

**Files:**
- Modify: `src/components/studio/studio-right-panel.tsx`
- Modify: `src/components/studio/studio-workspace.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- Produces: `export const PANEL_TABS: PanelTab[]` (= `["score", "findings", "compliance", "traceability"]`), menggantikan `panelTabsFor(stageCode: string)`.
- Menghapus: `workspace.traceabilityUnavailable` dari kedua kamus (tidak dipakai lagi dan isinya sudah tidak benar).

**Steps:**
- [ ] Ganti fungsi `panelTabsFor` dengan konstanta `PANEL_TABS`; hapus argumen di kedua pemanggil (`studio-right-panel.tsx` baris 60, `studio-workspace.tsx` baris 1136) dan impor `panelTabsFor` di baris 66.
- [ ] Hapus kunci `traceabilityUnavailable` dari kedua kamus.
- [ ] `npx tsc --noEmit` dan `npx eslint src/components/studio` bersih.
- [ ] Verifikasi manual di worktree: `panelTabsFor` tidak lagi dirujuk (`grep -r panelTabsFor src` kosong).

### Task 2: Peta kontrol Annex A per proyek

**Files:**
- Create: `src/lib/control-map.ts`
- Test: `src/lib/control-map.test.ts`
- Create: `src/lib/iso-controls.ts`
- Create: `src/app/[lang]/studio/[projectId]/controls/page.tsx`
- Modify: `src/app/[lang]/studio/[projectId]/page.tsx` (tautan dari kartu kebutuhan)
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**

```ts
// src/lib/control-map.ts
import type { TraceRow } from "@/lib/docs";

export interface ControlTask { taskCode: string; title: string }
export interface ControlCoverage {
  total: number;
  implemented: number;
  partial: number;
  gap: number;
  issue: number;
}
export interface ControlRow {
  code: string;
  tasks: ControlTask[];
  coverage: ControlCoverage;
}
export function controlCodeOrder(a: string, b: string): number;
export function buildControlMap(
  tasks: readonly { taskCode: string; title: string; iso27001Mapping: unknown }[],
  requirements: readonly TraceRow[],
): ControlRow[];
```

```ts
// src/lib/iso-controls.ts
export const SECURE_DEVELOPMENT_CONTROLS: readonly {
  code: string;
  name: { en: string; id: string };
}[] = [
  { code: "A.8.25", name: { en: "Secure development life cycle", id: "Siklus hidup pengembangan aman" } },
  { code: "A.8.26", name: { en: "Application security requirements", id: "Persyaratan keamanan aplikasi" } },
  { code: "A.8.27", name: { en: "Secure system architecture and engineering principles", id: "Arsitektur sistem aman dan prinsip rekayasa" } },
  { code: "A.8.28", name: { en: "Secure coding", id: "Pengodean aman" } },
  { code: "A.8.29", name: { en: "Security testing in development and acceptance", id: "Pengujian keamanan dalam pengembangan dan penerimaan" } },
];
```

**Aturan `buildControlMap`:**
- Ambil hanya string dari `iso27001Mapping`; satu tugas yang memetakan kontrol sama dua kali hanya muncul sekali.
- Setiap kontrol yang muncul di seed tampil, walaupun tidak ada kebutuhan proyek.
- `coverage` menghitung baris `TraceRow` yang `iso`-nya memuat kode kontrol itu, per `status` (`Implemented`/`Partial`/`Gap`/`Issue`); `total = implemented + partial + gap + issue`.
- Urutan kontrol dan tugas memakai `controlCodeOrder` (bandingkan segmen angka: `A.5.2` sebelum `A.5.15`).
- Masukan kosong → `[]`. Kebutuhan tanpa ISO tidak muncul di mana pun.

**Tes yang harus ada (`control-map.test.ts`):**
1. satu tugas dipetakan ke dua kontrol → muncul di keduanya; duplikat dalam satu larik tidak menggandakan.
2. kebutuhan dihitung per kontrol sesuai statusnya.
3. urutan alami `A.5.2` sebelum `A.5.15`, dan `A.8.8` sebelum `A.8.25`.
4. masukan kosong → `[]`.

**Halaman `/studio/{projectId}/controls`:**
- Pola sama dengan `src/app/[lang]/studio/[projectId]/page.tsx`: `auth()`, redirect login, `prisma.project.findUnique`, `notFound()` bila bukan milik pengguna.
- Ambil `prisma.nistSsdfControl.findMany()` dan kebutuhan proyek (relasi `nistControl` + `links.recommendation.nistControl`), lalu `buildTraceabilityRows`.
- Remah roti: nama proyek → `/${lang}/studio/${projectId}`; judul `studio.controls.title`.
- Lima kartu `SECURE_DEVELOPMENT_CONTROLS`: kode + nama sesuai locale, daftar tugas (`taskCode — title`) dalam `text-xs text-muted-foreground`, lalu hitungan kebutuhan (Terimplementasi / Sebagian / Belum tertangani / Temuan pemindai). Bila `coverage.total === 0`, tampilkan `studio.controls.empty`.
- Tabel `studio.controls.others` untuk kontrol di luar lima itu: kode, jumlah tugas, jumlah kebutuhan.
- Kalimat `studio.controls.note` di bawah judul.

**Tautan dari ringkasan:** di kartu `overview.requirements` (setelah `<dl>`), tautan `overview.controlMap` ke `/${lang}/studio/${projectId}/controls`.

**Kamus baru `studio.controls` (kunci sama di kedua bahasa):**

| kunci | id | en |
|---|---|---|
| title | Peta kontrol ISO/IEC 27001:2022 | ISO/IEC 27001:2022 control map |
| subtitle | Setiap tugas NIST SP 800-218 dipetakan ke kontrol Annex A; kebutuhan proyek ditampilkan per kontrol. | Every NIST SP 800-218 task is mapped to an Annex A control; project requirements are shown per control. |
| note | Ini pemetaan konsep, bukan sertifikasi. | This is a conceptual mapping, not a certification. |
| back | Ringkasan proyek | Project overview |
| tasks | Tugas NIST | NIST tasks |
| requirements | Kebutuhan | Requirements |
| implemented | Terimplementasi | Implemented |
| partial | Sebagian | Partial |
| gap | Belum tertangani | Unaddressed |
| issue | Temuan pemindai | Scanner findings |
| empty | Belum ada kebutuhan yang dipetakan ke kontrol ini. | No requirement is mapped to this control yet. |
| others | Kontrol pendukung lainnya | Other supporting controls |
| control | Kontrol | Control |
| taskCount | Tugas | Tasks |
| requirementCount | Kebutuhan | Requirements |

`studio.overview.controlMap`: id "Lihat peta kontrol" / en "View control map".

### Task 3: Halaman Panduan

**Files:**
- Create: `src/app/[lang]/guide/page.tsx`
- Test: `src/lib/guide.test.ts`
- Modify: `src/components/site-footer.tsx`
- Modify: `src/dictionaries/en.json`, `src/dictionaries/id.json`

**Interfaces:**
- `src/lib/guide.ts` **sudah ditulis** (isi dari `panduan-jalankan-app.docx`): `GuideBlock`, `GuideSection`, `GUIDE: Record<"en" | "id", GuideSection[]>`. Jangan mengubah isi kecuali memperbaiki fakta yang salah; jangan menerjemahkan blok kode.
- Halaman merender `GUIDE[locale]` sebagai `<section id={section.id}>` dengan `<h2>`, lalu blok `p` / `code` / `steps` / `table` / `note`.

**Tes `guide.test.ts`:**
1. kedua locale punya urutan `id` bagian yang sama.
2. kedua locale punya jenis blok yang sama per bagian.
3. semua blok `code` identik di kedua locale.

**Halaman `/guide`:**
- Publik (tanpa `auth()`), `getDictionary(lang as Locale)`.
- `<h1>{dict.guide.title}</h1>`, `<p>{dict.guide.intro}</p>`, `note` kecil di bawah judul.
- `<code>` untuk blok kode: `pre` dengan `overflow-x-auto rounded-lg border border-border bg-muted p-3 text-xs`, isi teks apa adanya (tanpa HTML).
- Tabel: `w-full text-sm`, `border-border`, `<th>` rata kiri; bungkus dengan `overflow-x-auto` agar 390 px tidak melebar.
- Tautan "Kembali ke beranda" ke `/${lang}`.

**Footer:** tambah tautan `footer.guide` → `/${lang}/guide` di samping tautan `credits`, gaya sama.

**Kamus baru:**

| kunci | id | en |
|---|---|---|
| guide.title | Panduan menjalankan aplikasi | How to run the application |
| guide.intro | Langkah demi langkah untuk demonstrasi dan pengujian, dari memasang dependensi sampai menyelesaikan tahap pertama. | Step by step for a demo or a test run, from installing dependencies to completing the first stage. |
| guide.note | Panduan ini untuk demonstrasi lokal; pemetaan ISO bersifat konsep, bukan sertifikasi. | This guide is for local demos; the ISO mapping is conceptual, not a certification. |
| guide.home | Kembali ke beranda | Back to home |
| footer.guide | Panduan | Guide |

## Verifikasi Akhir

- `npm run verify` di worktree: typecheck, lint, kamus identik, semua tes lulus.
- Di akar repo (setelah merge): jalankan dev server dan cek di browser `/id/studio/{id}/controls` (terang + gelap), `/id/guide`, `/en/guide`, tautan footer, dan tab Keterlacakan di tahap Analisis.
