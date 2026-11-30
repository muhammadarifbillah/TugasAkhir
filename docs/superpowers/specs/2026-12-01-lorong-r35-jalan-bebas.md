# Lorong R35: jalan bebas — W selalu ke arah pandang

Tanggal: 2026-12-01 · Halaman: `/[lang]/lab/lorong` · Status: perbaikan bug yang dilaporkan pemilik

## Keluhan

> "Saat user melihat kiri, lalu saat mau maju ketika klik W malah menjadi auto kameranya mengarah ke
> tahap berikutnya. Buat sebebas mungkin: W maju, A kiri, D kanan, S belakang, mau kamera hadap mana
> pun ketika klik W maka akan maju. WASD dan tombol keyboard atas bawah kanan kiri."

## Bukti (browser 1440×900, dev)

| Langkah | `yaw` | `scrollTop` |
|---|---|---|
| di tahap 1 | 0 | 912 |
| panah kiri (menoleh kiri) | **−90°** | 912 |
| tahan `W` 0,9 s | **0°** ← dipaksa balik | 1191 (+279 px) |
| panah kanan lalu tahan tombol **Maju** | **0°** ← dipaksa balik | +277 px |

## Akar masalah

Dua tempat memaksa kepala kembali ke depan setiap kali berjalan:

- `lorong-suite.tsx:93` `startWalk()` memanggil `setLook(0)` tanpa syarat, jadi **semua** input maju
  (W, S, ↑, ↓, tombol Maju/Mundur) memutar `yawTarget` ke 0 — yaitu menghadap tahap berikutnya.
- `lorong-suite.tsx:84` `goTo()` juga memanggil `setLook(0)`, sehingga tap Maju/Mundur ikut berputar.

Akar kedua: arah gerak tidak mengikuti pandangan. `step` selalu menambah `p` (sumbu koridor) dan
`strafe` selalu menggeser `x` (sumbu melintang), berapa pun `yaw`-nya. Jadi W tidak mungkin berarti
"ke arah yang saya lihat" walau `setLook(0)` dicabut.

## Perilaku yang diminta

WASD **dan** panah bergerak relatif ke arah pandang; menoleh dipindahkan ke Q/E (dan seret mouse,
dan tombol Kiri/Kanan di layar tetap menoleh).

| `yaw` (pandangan) | W | S | A | D |
|---|---|---|---|---|
| 0° (menghadap koridor) | maju | mundur | geser kiri | geser kanan |
| +90° (dinding kanan) | geser kanan | geser kiri | maju | mundur |
| −90° (dinding kiri) | geser kiri | geser kanan | mundur | maju |
| 180° (menoleh ke belakang) | mundur | maju | geser kanan | geser kiri |

Zona mati ujung lorong: penyerahan scroll ke halaman hanya terjadi bila dorongan benar-benar menyusuri
koridor (`|along| > 0,5`). Menghadap dinding samping memberi `along ≈ 0`, jadi W tetap menggeser dan
tidak boleh membatalkan tombol yang ditahan.

Menekan W **tidak** mengubah `yaw`. Hanya Q/E, seret, tombol Kiri/Kanan, dan rel tahap yang mengubahnya.

## Angka

Proyeksi masukan (derajat bebas tetap dua: `p` sepanjang koridor, `x` melintang):

```
along  = f·cos(yaw) − s·sin(yaw)      f = masukan maju (−1..1), s = masukan samping (−1..1)
across = f·sin(yaw) + s·cos(yaw)      |(along, across)| = |(f, s)|  (rotasi murni)
```

Diagonal (W+D) dinormalkan ke panjang 1 supaya tidak lebih cepat daripada satu tombol.

`walk()`/`strafe()` menerima `dir: number` (bukan hanya −1|0|1) agar komponen pecahan (mis. 0,707)
tetap memberi kecepatan penuh yang terbagi dua sumbu.

Tap Maju/Mundur: `TAP_STEP` (0,02 progress = 2 m) dipakai juga sebagai `TAP_METRES = 2`, supaya tap
melintang menempuh jarak yang sama dengan tap memanjang.

## Bukan sasaran

- Geometri, lampu, panel perbatasan, ambang, buku/podium, palet.
- Batas geser `LATERAL_MAX` 2,8 m (dari R33) — tidak berubah.
- Rel tahap: tetap meluncur ke tahap yang dipilih dan tetap menoleh ke depan, karena itu lompatan
  yang disengaja, bukan berjalan.
- Kecepatan `WALK_SPEED`/`STRAFE_SPEED` — tidak diubah.

## Batasan

- Hanya `src/components/landing/lorong/**`; tanpa dependensi baru; tanpa `backdrop-blur`.
- Aksesibilitas tidak boleh turun: menoleh harus tetap bisa tanpa mouse (Q/E), dan tombol layar tetap
  punya `aria-pressed` + fokus.
- `prefers-reduced-motion`: tidak ada gerak otomatis; gerak yang dipicu pengunjung tetap jalan, dan
  kamera melompat ke `yawTarget` tanpa easing.
- `npm run verify` hijau; tanpa `npm run build` di root.
