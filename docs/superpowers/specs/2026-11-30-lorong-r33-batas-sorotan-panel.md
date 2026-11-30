# Lorong R33: batas geser, sorotan yang benar-benar menyorot, panel yang terbaca

Tanggal: 2026-11-30 · Halaman: `/[lang]/lab/lorong` · Status: lanjutan R32 setelah cek browser

## Maksud

R32 sudah mendarat (geser A/D, lampu redup, panel + ambang perbatasan). Cek browser di 1440×900
menemukan tiga hal yang harus dibetulkan sebelum diserahkan:

1. **Geser 5 m terlalu jauh.** `EXHIBIT_X = 4.5`; isi pameran menonjol sampai `z` lokal 1,05 m, jadi
   muka panel ada di `|x| ≈ 3,35`. Kamera di `|x| = 5` masuk ke dalam pameran saat melewati stasiun.
   Ditambah `lean` ±1,9 saat menoleh ke belakang, `eye.x` bisa mencapai 6,9 — 0,1 m dari dinding.
2. **Sorotan menyempit tapi tidak menyorot.** Sudut 0,62 → 0,42 rad memperkecil lingkaran cahaya,
   tetapi intensitas tiga.js tidak bertambah saat sudut menyempit. Dengan `spotMax` 88 → 64 dan
   penumbra 0,9, pameran justru 27 % lebih redup — hasilnya lorong gelap, bukan terfokus.
3. **Panel perbatasan terlalu kecil.** 2,4 × 1,35 m dengan judul 60 px = 0,19 m: judul masih terbaca
   dari 7 m, tetapi label dan tiga keping isi (24 px = 0,075 m) tidak.

## Sasaran

- **Batas geser menurut geometri, bukan angka bulat.** `STRAFE_MAX = LATERAL_MAX = 2.8` m, dan
  `eye.x` (masuk + lean + geser) di-clamp ke `±LATERAL_MAX` lewat fungsi murni `lateral()`.
  Pameran tetap 0,55 m di luar jangkauan; menoleh ke belakang sambil bergeser tidak lagi menembus.
- **Sorotan lebih terang, sekeliling tetap redup.** `spotMax` 64 → 96, `spotPenumbra` 0,9 → 0,8,
  `fillMax` 14 → 16, `glowMax` 12 → 18, `hemi` 0,35 → 0,45. Sudut 0,42 rad, `env` 0,3, plafon
  `0x8fa6bb`, pantulan 0,1 tidak berubah — jadi tidak ada lagi cahaya merata, tetapi kontennya terang.
- **Panel perbatasan 2,8 × 1,5 m** (pusat 2,3 m, jadi 1,55–3,05 m: di antara rel 1,0 m dan strip dinding
  3,35 m, di bawah poster 3,67 m). Kanvas 880 × 470: label 30 px, judul 76 px, keping isi 30 px.
- **`stopWalk` tidak lagi mematikan geser.** Melepas tombol Maju/Mundur di layar hanya menghentikan
  jalan; geser A/D yang masih ditahan berhenti saat `blur` dan saat efek dibongkar (`stopAll`).

## Bukan sasaran

- Pointer lock, tabrakan fisik, atau mengubah isi pameran/buku/enam podium.
- Menyentuh banner R31, snap, atau menambah gerak otomatis.
- Memperbaiki tumpang-tindih blok salinan di 390 px (masalah lama, di luar lorong 3D).
- Memindahkan poster dinding, bangku, atau tanaman.

## Angka

```
LATERAL_MAX   = 2.8     // m dari garis tengah; muka pameran di 3.35
STRAFE_MAX    = 2.8     // m, sama supaya tidak ada zona mati
spotMax       = 96      // dari 88 (sebelum R32), 64 (R32)
spotPenumbra  = 0.8     // dari 0,9
fillMax       = 16      // dari 14
glowMax       = 18      // dari 12
hemi          = 0.45    // dari 0,35 (0,9 sebelum R32)
PREVIEW       = { w: 2.8, h: 1.5, y: 2.3 }
```

## Batasan

- Hanya `src/components/landing/lorong/**`; teks baru tidak ada (label "Selanjutnya" sudah ada).
- `npm run verify` hijau; tanpa `npm run build` di root; tanpa dependensi baru.
- Reduced motion: geser tetap jalan, tidak ada gerak otomatis baru.
