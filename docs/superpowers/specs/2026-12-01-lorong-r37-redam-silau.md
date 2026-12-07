# R37 — meredam silau konten di Lorong Bukti

**Tanggal:** 2026-12-01 · **Status:** selesai, merge ke `feat/lorong-enam-podium`

## Keluhan

Lampu menyorot konten (buku, pameran) sehingga pengunjung silau.

## Pengukuran: lampu bukan penyebabnya

Semua angka dari kanvas 3D saja (HUD HTML tidak ikut dihitung), pandangan menghadap pameran tahap 02.

| Uji | p95 | p99 | >200 | >240 |
|---|---|---|---|---|
| apa adanya | 121 | 228 | 1,33 % | 0,22 % |
| seluruh lampu 3D dimatikan | 120 | 227 | 1,30 % | 0,23 % |
| sorotan dimatikan saja, menyapu saat berjalan | selisih −2/255 | | | |
| `environmentIntensity` 0 | 74 | 224 | 1,27 % | 0,22 % |

Mematikan seluruh lampu mengubah puncak 0,03 %. Jadi lampu sorot tidak pernah menyentuh konten.
Piksel >200 berasal dari permukaan **tak-ternilai** (`MeshBasicMaterial`, `toneMapped: false`) yang
memakai tinta putih: judul dinding, kartu pameran, papan keluar, panel film.

## Perubahan

1. `palette.ts` `PRINT_INK = "#d3e0ec"` — tinta semua cetakan di dalam lorong (sebelumnya `#f3f5f8`),
   dengan tes pagar: luminansi ≤ 0,78 dan kontras terhadap pelat cetak tergelap `#0f2238` ≥ 7:1.
2. `palette.ts` `PRINT_PAPER = "#e4ded2"` — kertas kartu pameran.
3. `scene.ts` — muka panel film diberi `color: 0xcfcfcf` dan `toneMapped: true` (turun ±19 %).
4. `facts.ts` `exposureFor(close)` + `LIGHT.exposure` 1,2 / `LIGHT.exposureClose` 1,05 — saat
   pengunjung masuk mode lihat dekat, exposure diturunkan dengan easing, bukan melompat.

## Pengukuran sesudah

| | sebelum | sesudah |
|---|---|---|
| p99 | 228 | **221** |
| piksel >240 | 0,22 % | **0,06 %** |
| exposure saat lihat dekat | 1,2 | **1,05**, kembali 1,2 setelah ditutup |

Puncak 221 yang tersisa tepat sama dengan luminansi `PRINT_INK` itu sendiri: judul dinding adalah
benda paling terang di kanvas, dan nilainya sekarang ditentukan oleh konstanta tinta, bukan oleh lampu.

## Catatan jujur

Putaran kedua (kartu `0xf4efe4` → `PRINT_PAPER`) hampir tidak mengubah angka: muka kartu "Browser"
dibuat oleh `exhibits/kit.ts` sebagai `MeshStandardMaterial` putih dengan peta, bukan oleh kotak
`0xf4efe4`. Perubahan itu tetap menurunkan tepi kotaknya, tetapi bukan sumber puncak.

## Risiko yang tercatat

- Menurunkan puncak lebih jauh hanya mungkin dengan menurunkan `PRINT_INK` lagi (mis. `#c2d2e2`,
  sekitar 200). Kontrasnya masih ±9,5:1, tetapi itu keputusan desain, bukan lagi soal silau.
- Pada 390 px judul dinding terpotong di tepi kanan karena bidang cetaknya lebih lebar daripada
  frustum ponsel. Itu masalah keterbacaan terpisah, belum dikerjakan.
