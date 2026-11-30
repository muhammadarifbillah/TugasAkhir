# R36 — gerak kamera mulus di Lorong Bukti

**Tanggal:** 2026-12-01 · **Status:** selesai, merge ke `feat/lorong-enam-podium`

## Keluhan

Pengunjung menilai gerak kamera tidak halus saat berjalan menelusuri lorong.

## Pengukuran sebelum

Semua angka dari sampling `requestAnimationFrame` di browser (Edge, GPU Intel Iris Plus, 1440×900),
bukan dari penghitung fps internal aplikasi (penghitung itu tidak konsisten dengan sampling rAF).

| Keadaan | median frame | fps | frame terpanjang |
|---|---|---|---|
| diam | 16,7 ms | 60 | — |
| tahan **W** | 33,3 ms | **30** | 1.049 ms |
| tahan **D** | 16,7 ms | 60 | 50 ms |
| tahan **Q** | 16,7 ms | 60 | 1.200 ms |

Hanya jalur maju yang mahal. Setiap frame menulis `Lenis.scrollTo(immediate)`, yang memicu event
scroll → `ScrollTrigger.update` → `apply()` → React `setState`, penuh setiap frame.

Lompatan kamera: Δz rata-rata 0,217 m/frame tetapi satu frame melompat **1,42 m**. Penyebabnya
`ease(0.07)` dengan `dt` dibatasi 0,25 s, jadi satu frame panjang menutup 66 % jarak.

Stall: 3 video diputar bersamaan (radius 14 m, stasiun berjarak 20 m) → 10 stall >80 ms, 4.482 ms
hilang.

## Perubahan

1. `facts.ts` `playingStage()` + `PLAY_RADIUS = 9` — hanya panggung terdekat yang memutar film.
   Video yang berhenti menyimpan frame terakhirnya, jadi dinding tidak menjadi hitam.
2. `facts.ts` `chase()` — langkah kamera dibatasi satu frame 30 Hz. Untuk `dt ≤ 1/30` hasilnya
   identik dengan `ease(0.07)` lama, jadi rasa di frame normal tidak berubah.
3. `lorong-suite.tsx` — berjalan tidak lagi menulis posisi scroll; kamera digerakkan langsung, dan
   scroll disinkronkan satu kali saat jalan berhenti (lepas tombol, penjaga ujung, atau blur).
4. `facts.ts` `warmStage()` + `WARM_RADIUS = 34` — film mulai diunduh 34 m sebelum pengunjung tiba.
5. `scene.ts` — `renderer.compile()` setelah paint pertama, setelah semua objek sementara
   ditampilkan. Ini penyebab stall terbesar.

## Pengukuran sesudah

| | sebelum | sesudah |
|---|---|---|
| fps menahan W | 30 | **60** |
| lompatan kamera satu frame | 1,42 m | **0,41 m** |
| stall saat menelusuri stasiun | 10 stall / 4.482 ms | 4–8 stall / 0,6–1,0 s (berayun antar-jalan) |
| stall setelah kompilasi awal (A/B, jalur sama) | 8 stall / 3.650 ms | **0 stall / 0 ms** |
| program shader bertambah saat berjalan | 4 kali | 0 kali |

Bukti kompilasi shader: `renderer.info.programs` naik 40 → 46 pada frame yang sama dengan stall
1.483 ms; setelah `renderer.compile()` seluruh adegan, jalur yang sama tidak menghasilkan stall lagi.
Kompilasi memakan 223 ms sekali.

## Perilaku yang diverifikasi di browser

- W 3 detik memindahkan kamera (z −41 → −53), scroll ikut sinkron (1.367 → 2.789).
- Roda mouse tetap menggerakkan kamera; tap dan rel tahap tetap bekerja.
- Di ujung lorong, W tidak lagi menyerahkan scroll ke halaman.
- 1440, 1024, dan 390 px; reduced motion: berjalan bekerja, tanpa error, tanpa animasi otomatis.

## Risiko yang tercatat

- Biaya `renderer.compile()` di ponsel kelas bawah bisa 3–5× lebih besar (223 ms di desktop);
  itu dibayar sekali saat halaman dibuka, bukan di tengah jalan.
- Video masih penyumbang stall terbesar yang bisa diidentifikasi; stall sisa 0,2–1 detik muncul
  sesekali dan bervariasi antar-jalan.
- Celah yang ditemukan peninjau dan sudah ditutup: roda mouse saat berjalan bisa membatalkan seluruh
  jarak jalan (`apply` kini memeriksa `wasMoving`), dan tap maju/mundur saat A/D ditahan tidak
  menggerakkan kamera (`tap` kini menulis `progressRef` dan `scene.setProgress` langsung).
