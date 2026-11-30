# FUSE — Analisis Landing & Arah 3D "Lorong Bukti"

> 29 November 2026 · pengganti arah `2026-11-26-landing-dashboard-3d`
> Status: prototipe di `/lab/lorong`, halaman asli belum disentuh
>
> **Koreksi (v2):** klaim "12 keluaran" di dokumen ini tidak ada di produk. Keluaran nyata = 6
> (Manual Book, laporan ISO 27001, matriks keterlacakan, ZIP sumber, repo GitHub, lencana publik).
> Lihat `desain-v2-ruang-tahap.md` dan `src/components/landing/lorong/facts.ts`.

---

## 1. Apa itu FUSE

FUSE adalah **studio website berbasis AI yang hanya meloloskan kode bila ada buktinya**.

Pengguna memilih jenis website (toko online, kursus, company profile, dashboard, portfolio, dll), lalu AI menulis kodenya. Yang membedakan FUSE dari generator lain: kode itu tidak langsung tayang. Ia harus melewati **lima gerbang Secure SDLC yang dijaga di server**:

| # | Gerbang | NIST SSDF | ISO 27001:2022 Annex A | Artefak |
|---|---|---|---|---|
| 01 | Analisis & Kebutuhan | PO.1.1 | A.5.1, A.5.8 | daftar kebutuhan + batas sistem |
| 02 | Desain & Arsitektur | PW.1.1 | A.8.26, A.8.27 | model ancaman, diagram arsitektur |
| 03 | Pengembangan Aman | PW.5.1 | A.8.28 | kode + catatan praktik aman |
| 04 | Pengujian & Audit | PW.8.1 | A.8.29 | hasil pemindai, temuan, perbaikan |
| 05 | Serah Terima | PS.3.1 | A.8.13, A.8.10 | 12 keluaran, laporan, serah terima |

Angka nyata yang boleh diklaim (semua dari kode, `src/lib/landing-facts.ts`):

- 5 gerbang, **26 sub-langkah**, **42 task NIST SSDF** unik
- skor keamanan 0–100 (bobot di `src/lib/scanner/score.ts`), gerbang bisa **memblokir**
- 12 keluaran di gerbang 5, 12 provider AI, 2 bahasa
- laporan ISO yang dihasilkan **konsep, bukan sertifikasi formal** — ini harus ditulis, bukan disembunyikan

Produknya juga jujur soal batas: pemindai tidak menangkap semua kelas kerentanan, laporan bukan audit pihak ketiga, kode tetap harus ditinjau manusia.

## 2. Nilai jual (dan kenapa orang mau bayar)

1. **Bukti, bukan janji.** Setiap gerbang meninggalkan artefak yang bisa dibuka: siapa, kapan, aturan mana, temuan apa.
2. **Gerbang memblokir.** Bukan checklist yang bisa dilewati. Skor turun, rilis tertahan sampai diperbaiki.
3. **Bahasa audit yang sudah jadi.** NIST SSDF + ISO 27001 dipetakan otomatis; tidak perlu menyusun crosswalk sendiri.
4. **Cepat tanpa kehilangan jejak.** AI menulis dalam menit; jejak keputusannya tetap ada berbulan-bulan kemudian.
5. **Bisa diserahkan ke klien.** 12 keluaran siap masuk dokumen penawaran / due diligence.

Pembeda terhadap v0 / Lovable / Bolt: mereka berhenti di "kode jalan". FUSE berhenti di "kode jalan **dan** bisa dipertanggungjawabkan".

## 3. Sudut pandang pengguna: yang dicari saat pertama mendarat

Pertanyaan berurutan di kepala pengunjung, dan blok yang menjawabnya:

| # | Pertanyaan | Blok landing |
|---|---|---|
| 1 | "Ini apa?" | Hero: satu kalimat klaim + satu kalimat cara kerja |
| 2 | "Bedanya apa dengan AI builder lain?" | Hero: strip bukti (5 gerbang, 26 langkah, 42 task) + gerbang yang memblokir |
| 3 | "Bagaimana cara kerjanya?" | **Lorong 3D**: 5 gerbang, kamera bergerak maju, satu bab per gerbang |
| 4 | "Hasilnya apa?" | 12 keluaran (rak dokumen di ujung lorong + daftar) |
| 5 | "Bisa dipercaya?" | pemindai nyata (Semgrep, Trivy), skor, contoh temuan |
| 6 | "Ada batasnya?" | blok batasan eksplisit + FAQ |
| 7 | "Mulai dari mana?" | CTA tunggal, dua jalur: mulai proyek / lihat template |

Yang **tidak** dipakai: testimoni palsu, logo klien, penghargaan, blog. Tidak ada buktinya, dan produk ini menjual bukti.

## 4. Kenapa arah isometrik kemarin gagal

Bukan soal eksekusi, soal genre. Isometrik 2:1 adalah **diagram** — tidak ada titik hilang, tidak ada skala, tidak ada cahaya. Mata membacanya sebagai denah teknis, bukan tempat. Ditambah 60 balok tanpa tekstur, hasilnya "deretan kotak", bukan ruang.

Yang membuat sebuah ruang terbaca sebagai 3D:

- **perspektif dengan titik hilang** (kamera, bukan proyeksi paralel)
- **oklusi + kabut**: benda jauh memudar, benda dekat memotong pandangan
- **paralaks**: bergerak sedikit → lapisan berbeda bergeser berbeda
- **cahaya yang punya sumber** dan jatuh di permukaan
- **skala manusia**: ada ambang, pegangan, lampu setinggi mata

## 5. Arah baru: "Lorong Bukti"

Satu lorong, kamera berjalan maju, lima gerbang baja. Pembaca tidak melihat diagram — ia **berjalan menembus** proses audit.

```
        pintu masuk            gerbang 01  02  03  04  05        dinding ekspor
  ▷ kamera ──────────────────────[ ]──[ ]──[ ]──[ ]──[ ]──────────[ 12 slot ]
             dokumen (artefak) melayang 7 unit di depan kamera
```

- **Satu objek protagonis**: dossier tipis (2,2 × 3,0 unit) yang melayang di depan kamera, berisi baris dokumen dan stempel skor. Ia yang ditembuskan ke setiap gerbang.
- **Cahaya = warna temper baja.** Lima gerbang menyala dengan warna temper yang sama dengan lima tahap produk (straw 205 °C → grey 371 °C). Jadi warna bukan dekorasi: ia data.
- **Gerbang menutup dan membuka.** Tiap gerbang punya enam bilah blind yang berputar 90° membuka saat kamera mendekat. Gerbang tertutup = belum diperiksa.
- **Ujung lorong**: dinding 12 slot tempat 12 keluaran menyala satu per satu; dossier masuk ke slot tengah. Ini akhir cerita, sekaligus CTA.
- **Kabut + debu**: kedalaman terbaca karena yang jauh hilang, bukan karena digambar kecil.

### Teknik (murah, dan sengaja tidak fotorealistis)

Mengikuti pelajaran dari `itomdev.com` (Codrops, Jun 2026): ruang bisa dibangun dari **geometri datar + tekstur yang dibakar**, tanpa lampu nyata dan tanpa shadow map.

- `MeshBasicMaterial` + warna per permukaan (atas lebih terang, samping lebih gelap) → bayangan "dibakar", nol biaya GPU.
- Tanpa PBR, tanpa env map, tanpa postprocessing. Tidak ada kilau plastik yang bikin render amatir terlihat amatir.
- Kanvas tunggal, satu `WebGLRenderer`, ~90 objek, target 60 fps di laptop biasa.
- Teks di 3D (nomor gerbang, °C, wajah dokumen) digambar ke `CanvasTexture`.

## 6. Palet dari gambar referensi

Kartu palet `referensi/Warna/Colors Ideas.jpeg` — lima langkah, satu keluarga biru baja:

| Hex | Peran di landing |
|---|---|
| `#0A1931` | latar terdalam, kabut, `body` |
| `#1A3D63` | permukaan, panel, dinding lorong |
| `#4A7FA7` | garis, ikon, tautan, cahaya sekunder |
| `#B3CFE5` | teks sekunder, tepi logam, debu |
| `#F6FAFD` | teks utama, lampu, dokumen |

Kenapa cocok: ini **baja yang ditempa**, bukan neon. Lima langkahnya cukup untuk membangun kedalaman (gelap–tengah–terang) tanpa gradien ungu. Warna temper lima gerbang tetap memakai nilai produk (`--stage-1..5`, versi gelap: `#d9b45e #d08a4e #b394db #86ace0 #9cadbd`) supaya tiap gerbang bisa dibedakan sekilas.

Kontras teks: `#F6FAFD` di atas `#0A1931` ≈ 16:1; `#B3CFE5` di atas `#0A1931` ≈ 9,6:1 — keduanya lolos AA bahkan AAA untuk teks normal.

## 7. Stack & biaya

| Paket | Ukuran (gzip) | Kenapa |
|---|---|---|
| `three` 0.187 | ~185 KB | perspektif, kabut, kamera yang benar-benar bergerak |
| `gsap` 3.15 + ScrollTrigger | ~30 KB | koreografi scroll, intro, reveal |
| `lenis` 1.3 | ~4 KB | scroll halus, tanpa mengubah `scrollTop` jadi virtual |

Total tambahan ~220 KB gzip, dimuat **hanya** di halaman landing. Rute lain tidak terpengaruh (`dynamic import` di dalam `useEffect`).

Konsekuensi yang diterima: ini bukan halaman yang tampil instan di 3G. Karena itu empat lapis fallback tetap wajib saat promosi: (1) poster statis tanpa JS, (2) `prefers-reduced-motion` → pose diam di gerbang 3, (3) WebGL gagal → poster, (4) tab tidak aktif → `requestAnimationFrame` berhenti.

## 8. Struktur halaman

```
Hero (100svh, kanvas 3D aktif)
  H1: "Kode dari AI baru boleh tayang setelah lima gerbang."
  sub, dua CTA, strip bukti 5 / 26 / 42 / 91
Lorong (sticky, ±600svh scroll)
  bab 00 hero → 01..05 gerbang → 06 dinding ekspor
Masalah (45% kode AI tanpa uji — Veracode)
Yang Anda terima (12 keluaran)
Batasan (jujur)
CTA penutup
```

Mobile: tidak dirancang. Halaman ini untuk desktop ≥1280px; di bawah 1024px cukup tampil rapi, bukan dioptimalkan.

## 9. Ruang lingkup prototipe ini

Ada: lorong 3D, lima gerbang yang membuka, dossier, dinding 12 slot, koreografi GSAP + Lenis, lima bab DOM, palet di atas, fallback reduced-motion.

Belum: model gerbang yang lebih detail (baut, engsel, label templated), suara, posisi kamera per gerbang (auto-glance), promosi ke `/[lang]`, penghapusan hero lama.
