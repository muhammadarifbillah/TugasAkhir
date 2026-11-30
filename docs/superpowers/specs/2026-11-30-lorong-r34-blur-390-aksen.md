# Lorong R34: tanpa backdrop-blur, salinan 390 px yang tidak menabrak, aksen yang menyala

Tanggal: 2026-11-30 · Halaman: `/[lang]/lab/lorong` · Status: lanjutan R33 setelah cek browser

## Maksud

Tiga cacat tersisa di lorong, semuanya terukur:

1. **`backdrop-blur` 7× di `lorong-suite.tsx`** — satu-satunya pelanggaran aturan proyek yang tersisa di
   `src` (`hero.test.ts:368` melarangnya). Panel semi-transparan itu mengandalkan blur untuk
   keterbacaan, jadi begitu blur dicabut opasitasnya harus naik.
2. **Blok salinan tahap menabrak baris tombol di 390 px.** Blok di `bottom-24` (96 px) sedangkan baris
   tombol di `bottom-6` tumbuh jadi ~124 px karena labelnya terlipat di bawah ikon. Hasilnya teks
   salinan tertimpa tombol dan baris NIST/ISO/artefak.
3. **Kanvas terlalu datar.** p95 luminansi 74/255, sedangkan halaman hero yang sudah disetujui 221/255.
   Bukan soal dinding gelap (itu disengaja dan menghilangkan silau), melainkan tidak ada satu pun
   aksen terang di bingkai.

## Sasaran

- **Blur dicabut, opasitas naik.** Tujuh `backdrop-blur` hilang; setiap panel teks jadi ≥ 92 % opak
  (`/70 → /92`, `/80 → /92`, `/85 → /95`, `/92 → /96`) supaya tetap terbaca di atas kanvas 3D.
- **Tidak ada tumbukan di 390 × 844 dan 360 × 640.** Blok salinan naik ke `bottom-40` di `max-sm`, dan
  paragraf isi disembunyikan di `max-sm` (judul, NIST, ISO, dan artefak tetap ada). Baris tombol tetap
  boleh terlipat dua baris.
- **Aksen menyala, ruangan tetap redup.** Trofer `0x9fb6cb` (dari `0x8fa6bb`), pantulannya 0,13,
  strip pencuci dinding 0,32 → 0,5, garis pemandu lantai 0,14 → 0,22, `hemi` 0,45 → 0,52,
  `env` 0,3 → 0,36, `fillMax` 16 → 22. Sasaran terukur: p95 ≥ 110, rata-rata ≥ 40, piksel >200 < 2 %
  (sebelumnya 0,7 %; hero 6,7 %).

## Bukan sasaran

- Palet. `#101820`, `#9AA9B8`, `#F3F5F8` adalah token situs di `globals.css`; lorong sudah konsisten.
- Geometri pameran, banner, panel perbatasan, ambang, geser, atau buku.
- Menambah `backdrop-filter`, gambar raster, atau efek baru.

## Angka

```
LIGHT.troffer     0x8fa6bb -> 0x9fb6cb
LIGHT.trofferGlow 0.10     -> 0.13
LIGHT.wallWash    0.32     -> 0.50   (baru)
LIGHT.guideLine   0.14     -> 0.22   (baru)
LIGHT.hemi        0.45     -> 0.52
LIGHT.env         0.30     -> 0.36
LIGHT.fillMax     16       -> 22
```

## Batasan

- Hanya `src/components/landing/lorong/**`; tanpa teks baru; tanpa dependensi baru.
- `npm run verify` hijau; tanpa `npm run build` di root.
- Reduced motion tidak terpengaruh.
