# Rancangan: satu anak tangga proyek + 404 yang tidak buntu

Tanggal: 2026-12-02
Status: disetujui pemilik ("ya lanjutkan")

## Maksud

Navbar global sudah benar tiga item (Beranda · Dasbor · Pengaturan) dan tidak
diubah. Yang diperbaiki adalah celah di bawahnya: hierarki Beranda → Dasbor →
**Proyek** → Tahap kehilangan tingkat ketiga.

Bukti yang dikumpulkan sebelum rancangan ini:

- `GET /id/projects` → 404, dan `/id/studio/{id}` (tanpa tahap) → 404.
- Keduanya menampilkan **404 bawaan Next berbahasa Inggris tanpa header dan
  tanpa tautan**, bukan `src/app/[lang]/not-found.tsx` yang sudah dirancang.
  Sebabnya: batas `not-found` di dalam segmen hanya dipakai saat `notFound()`
  dipanggil dari rute yang cocok, bukan untuk URL yang tidak cocok sama sekali.
- `src/app/not-found.tsx` di akar tidak bisa dibuat: tidak ada root layout di
  `src/app`; layout akar ada di `src/app/[lang]/layout.tsx` yang merender
  `<html>`.

## Tujuan

1. Setiap URL di bawah `/{lang}` yang tidak cocok berakhir di halaman 404
   berbahasa Indonesia dengan header dan jalan pulang.
2. `/studio/{id}` menjadi rumah proyek: satu halaman baca-saja yang menunjukkan
   lima tahap, skor, kebutuhan keamanan, deliverable, dan artefak.
3. Studio dapat kembali ke rumah proyek lewat remah roti yang sudah ada.

## Bukan tujuan

- Tidak menambah item navbar, halaman "Proyek", halaman profil, notifikasi,
  atau dasbor kedua.
- Tidak membuka tab Matriks di tahap Analisis (itu pekerjaan terpisah #4).
- Tidak mengubah warna, film lorong, halaman landing, atau panel admin (panel
  admin memang instance terpisah lewat `src/proxy.ts`; tidak ditautkan).

## Pendekatan

**404.** Catch-all di dalam segmen bahasa:
`src/app/[lang]/[...notFound]/page.tsx` yang memanggil `notFound()`. Rute
statis dan dinamis yang ada tetap menang atas catch-all, jadi tidak ada rute
yang tertelan. Alternatif yang ditolak: root `not-found.tsx` (tidak ada root
layout), dan `global-not-found` (butuh flag eksperimental serta menyentuh
konfigurasi).

**Rumah proyek.** Halaman server baru di `src/app/[lang]/studio/[projectId]/page.tsx`.
Tidak ada redirect terpisah: halaman ini sekaligus menggantikan 404
`/studio/{id}`. Isinya memakai ulang yang sudah ada:

| Kebutuhan | Sumber yang dipakai ulang |
|---|---|
| skor + sumber + basi | `getScoreInfo` (`src/lib/project-stats.ts`) |
| stack | `getProjectStack` |
| kelengkapan tahap | `completionGaps` + `stageIsComplete` (`src/lib/stages.ts`) |
| ringkasan keterlacakan | `buildTraceabilityRows` (`src/lib/docs.ts`) |
| nama tahap | `dict.stages[code].name` |

Aturan kunci tahap disamakan dengan halaman tahap studio: sebuah tahap terkunci
bila ada pendahulu yang belum selesai (status `completed` **dan** tanpa celah
sub-langkah). Tahap yang sudah selesai tetap dapat dibuka.

Logika aturan itu dijadikan fungsi murni `src/lib/project-overview.ts` supaya
bisa diuji tanpa database dan tidak diduplikasi di halaman.

**Pintu masuk.** Remah roti di bilah atas studio
(`src/components/studio/studio-workspace.tsx`, teks `{project.name}`) menjadi
tautan ke `/{lang}/studio/{id}`. Kartu proyek tidak diubah: tombol "Buka Studio"
tetap langsung ke tahap aktif, dan berkas itu sedang dipegang pemilik.

## Batasan

- Teks baru masuk ke `src/dictionaries/en.json` **dan** `id.json` dengan
  kumpulan kunci identik.
- Klaim ISO tetap "dipetakan ke", bukan "patuh/sesuai".
- Halaman baru memakai token shadcn yang sudah ada (`bg-card`, `text-muted-foreground`,
  `border-border`); tidak ada warna baru, dan `src/app/[lang]/studio` tidak
  termasuk cakupan `palette-guard.test.ts`.
- Tanpa `backdrop-blur` baru, tanpa `npm run build` di akar repo.

## Ukuran pekerjaan

Perubahan kecil–sedang: 3 berkas baru (1 halaman, 1 helper, 1 catch-all),
1 berkas diubah (studio-workspace), 2 kamus, 2 berkas uji. Satu putaran Mandor.
