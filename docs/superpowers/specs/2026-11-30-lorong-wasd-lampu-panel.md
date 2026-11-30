# Lorong: WASD bebas, lampu fokus, dan panel gambaran tahap berikutnya

Tanggal: 2026-11-30 · Halaman: `/[lang]/lab/lorong` · Status: disetujui pemilik (permintaan langsung)

## Maksud

Pemilik meminta tiga hal setelah jalan bebas (R31):

1. "Belum leluasa, harusnya lebih bebas lagi dan pakai WASD juga bisa" — pengunjung bisa menggeser diri
   ke kiri/kanan lorong, bukan hanya maju-mundur di garis tengah.
2. "Lampu dibuat fokus ke setiap masing-masing konten jadi tidak silau" — pameran yang disorot, lorong
   tidak lagi terang merata; plafon dan dinding turun, sorotan sempit ke tiap konten.
3. "Lorongnya diperbagus, di setiap perbatasan antar tahapan dikasih isi yang menunjukkan gambaran
   tahapan selanjutnya" — di tiap batas tahap ada panel berisi ringkasan tahap berikutnya, bukan hanya
   banner nama.

## Sasaran

- **WASD penuh di lantai lorong.** `W`/`S` = maju/mundur (sudah ada), `A`/`D` = geser kiri/kanan sampai
  ±2 m dari dinding. Tombol `←/→` tetap menoleh; `A/D` tidak menoleh.
- **Geser halus**: percepatan/perlambatan 0,25 dtk, kecepatan 2,8 m/dtk, berhenti di batas tanpa
  menyentuh dinding atau podium.
- **Lampu fokus.** Sorotan tahap menyempit (sudut 0,62 → 0,42 rad, penumbra 0,6 → 0,9); cahaya pengisi
  lorong turun drastis (50 → 14); ambient hemisphere 0,9 → 0,35; `environmentIntensity` 0,62 → 0,3;
  panel plafon tidak lagi putih menyilaukan (0xe8f1fa → 0x8fa6bb) dan pantulannya 0,16 → 0,1; lampu
  latar pameran 22 → 12. Pameran tetap terang karena sorotan diarahkan ke kontennya.
- **Panel "selanjutnya" di tiap perbatasan.** Di `z = STATION_Z[i] + GATE_OFFSET`, dua panel di dinding
  kiri dan kanan (2,4 × 1,35 m, pusat 2,2 m) memuat: label "Selanjutnya", kicker + judul tahap
  berikutnya, dan tiga keping isi (artefak, sisi kiri, sisi kanan). Warna tahap berikutnya dipakai
  sebagai garis atas panel.
- **Ambang tahap di lantai.** Pita selebar lorong, 0,7 m, di z yang sama: pelat gelap, dua garis warna
  tahap, nomor tahap besar dicat di tengah. Terbaca dari ketinggian mata 2,65 m.
- Panel dan ambang menyala mengikuti jarak seperti banner (`edge.opacity = 0.2 + 0.8 * lit`).

## Bukan sasaran

- Pointer lock / mouse-look penuh ala game (merusak navigasi keyboard, sentuh, dan pembaca layar).
- Tabrakan fisik dengan pameran selain batas geser kiri/kanan.
- Mengubah isi, video, buku, atau enam podium.
- Menyentuh hero, halaman lain, atau kamus global.

## Anti-sasaran

- `A/D` ikut menoleh atau mengubah tahap.
- Geser menembus dinding, podium, atau melewati batas lorong.
- Lorong jadi gelap sampai teks/pameran tidak terbaca, atau plafon masih putih menyilaukan.
- Panel perbatasan menutupi pandangan ke depan atau menabrak banner.
- Reduced motion kehilangan geser (gerak yang dipicu pengunjung harus tetap ada).

## Rancangan

| Bagian | Berkas | Inti |
|---|---|---|
| Geser | `facts.ts`, `controls.ts`, `lorong-suite.tsx`, `scene.ts` | `strafe()` murni + `STRAFE_*`; `Action` baru `{type:"strafe"}`; loop rAF yang sama; `setStrafe(x)` di scene |
| Lampu | `scene.ts`, `room.ts` | konstanta `SPOT_ANGLE`/`SPOT_PENUMBRA`/`FILL_MAX`/`GLOW_MAX`; nilai ambient & plafon turun |
| Perbatasan | `room.ts`, `scene.ts`, `copy.ts` | `buildPreview()`, `buildThreshold()`; `ui.nextStage` (id/en) |

### Angka yang dipakai

```
STRAFE_SPEED = 2.8        // m/dtk
STRAFE_RAMP  = 0.25       // dtk ke kecepatan penuh / berhenti
STRAFE_MAX   = 5          // ±m dari garis tengah (HALF_W 7, sisa 2 m ke dinding)
SPOT_ANGLE   = 0.42       // rad (dari 0,62)
SPOT_PENUMBRA= 0.9        // dari 0,6
SPOT_MAX     = 64         // dari 88
FILL_MAX     = 14         // dari 50
GLOW_MAX     = 12         // dari 22
HEMI         = 0.35       // dari 0,9
ENV          = 0.3        // dari 0,62
```

Panel perbatasan memakai `copy.beats[i]` — sama dengan banner di z yang sama: perbatasan di
`STATION_Z[i] + GATE_OFFSET` adalah pintu masuk tahap `i + 1`, jadi isinya kicker, title, artifact,
left.title, right.title tahap itu. Kelima perbatasan memakai pola yang sama, tanpa teks baru.

## Batasan

- Hanya berkas di `src/components/landing/lorong/**`.
- `npm run verify` hijau; tanpa `npm run build` di root; tanpa dependensi baru.
- Teks baru di `copy.ts` untuk `id` dan `en`, kunci sama.
- Reduced motion: geser tetap jalan; tidak ada gerak otomatis baru.
