# Lorong: jalan bebas, banner sebagai penanda tahap

Tanggal: 2026-11-30 · Halaman: `/[lang]/lab/lorong` · Status: menunggu persetujuan pemilik

## Maksud

Pemilik ingin lorong terasa seperti museum yang dijelajahi sendiri: pengunjung berjalan sejauh dan secepat yang ia mau,
berhenti di mana saja, menoleh ke mana saja. Tahap tidak lagi menahan langkah; tahap hanya ditandai banner yang
tergantung di lorong.

Pemicu: klik **Maju** sekarang memindahkan pengunjung satu tahap penuh (di laptop pemilik bahkan melompat seketika,
karena Windows "Animation effects" mati sehingga browser melaporkan `prefers-reduced-motion: reduce`).

## Sasaran

- Berjalan maju/mundur kontinu di sepanjang lorong, berhenti tepat di posisi pengguna berhenti.
- Tiga cara berjalan: scroll/trackpad, **tahan** tombol Maju/Mundur, **tahan** `↑/↓` atau `W/S`.
- Lima gerbang baja diganti banner kain tergantung dari plafon di posisi yang sama, bertuliskan tahap berikutnya
  ("TAHAP 3 · Pengembangan Aman"); sisi belakangnya tetap menunjukkan tahap sebelumnya.
- HUD (nomor tahap, judul, rel samping, teks tahap) mengikuti posisi pengunjung secara langsung.

## Bukan sasaran

- Berjalan ke samping, tabrakan dinding, WASD penuh, *pointer lock* (opsi B, ditolak).
- Mengubah pameran, video, buku, atau mode close-up.
- Membereskan hal lama di lorong yang tidak diminta (pemakaian `backdrop-blur`, teks di `copy.ts` alih-alih kamus).

## Anti-sasaran (gagal walau "jalan")

- Kamera masih ditarik ke tahap terdekat setelah pengguna berhenti.
- Tombol Maju sekali klik masih membawa pengunjung satu tahap penuh.
- Banner menghalangi pandangan atau terbaca sebagai pintu/gerbang.
- Pengunjung dengan *reduced motion* tidak bisa berjalan, atau mendapat gerak yang tidak ia picu sendiri.
- Di HP/layar sentuh lorong tidak bisa dijelajahi.

## Pendekatan

| Opsi | Ringkas | Keputusan |
|---|---|---|
| **A. Jalan bebas di rel lorong** | Snap dihapus, Maju/Mundur tekan-tahan, gerbang → banner, HUD mengikuti posisi | **Dipilih pemilik (2026-11-30)** |
| B. Jelajah bebas ala game | WASD + mouse look + tabrakan dinding | Ditolak: ±3× kerja, tidak jalan di HP, bentrok dengan halaman berbasis scroll, kurang ramah aksesibilitas |
| Tetap lompat per tahap, lebih pelan | Hanya ubah durasi | Tidak menjawab "kebebasan" |

## Rancangan (keputusan yang sudah diambil)

1. **Tanpa snap.** `lorong-suite.tsx`: hapus timer `snap` yang memanggil `nearestStop` setelah scroll berhenti.
2. **Tekan-tahan untuk berjalan.** Tombol Maju/Mundur: `pointerdown` mulai berjalan, `pointerup`/`pointerleave`/`pointercancel`
   berhenti. Keyboard `ArrowUp/ArrowDown/W/S` (dan `PageUp/PageDown`) berjalan selama ditahan (`keydown` → mulai,
   `keyup` → berhenti; abaikan auto-repeat). Kecepatan tetap: satu tahap (Δprogress 0,2) kira-kira **3 detik**,
   percepatan/perlambatan singkat (±0,3 dtk) supaya tidak tersentak. Klik singkat tanpa tahan = melangkah sedikit
   (±0,02 progress), bukan satu tahap.
3. **Rel samping tetap lompat ke tahap.** Itu navigasi eksplisit "pergi ke tahap N", dengan glide yang ada sekarang.
4. **Klik di kanvas tidak lagi berjalan.** Zona `forward`/`back` di kanvas dihapus; kanvas = seret untuk menoleh, klik
   pameran untuk close-up, zona kiri/kanan/depan tetap. Zona `enter` di pintu masuk tetap.
5. **Banner menggantikan gerbang.** `room.ts`: `buildRoom` tidak lagi membangun portal baja; buat banner kain tergantung
   dari plafon di `STATION_Z[i] + GATE_OFFSET`, lebar ± separuh lorong, tinggi dasar banner di atas kepala (tidak
   menutup pandangan ke depan). Sisi depan (arah datang): "TAHAP n · judul" + warna `TEMPER[i]`. Sisi belakang:
   tahap sebelumnya (menggantikan `buildReturnPlate`; tetap bisa diklik untuk kembali ke tahap itu lewat glide rel).
   Efek "menyala saat didekati" pada strip gerbang pindah ke banner (tepi/pita warna).
6. **Posisi tahap.** `stationAt(p)` tetap dipakai untuk HUD, pameran aktif, video, dan buku (tahap = yang terdekat).
   Tidak ada lagi `pendingRef`/HUD "sedang berjalan ke tahap X"; pil di atas menampilkan judul tahap terdekat saat
   bergerak.
7. **Reduced motion.** Tidak ada lagi cabang "satu layar, kamera lompat". Lorong tetap 600svh dengan scroll **native**
   (tanpa Lenis, tanpa easing): kamera mengikuti posisi scroll pengguna apa adanya (`setStill(true)` tetap — tanpa
   speed lines, FOV, bob, dan video tetap diam). Tekan-tahan berjalan juga tersedia (gerak dipicu pengguna).
   Rel samping pada mode ini melompat langsung (tanpa glide).
8. **Fungsi murni + uji.** `facts.ts`: `walk(p, dir, dt, speed)` → progress baru, di-clamp 0..1. `nextStop` dan uji
   "snaps a flick"/`nextStop` di `lorong.test.ts` dihapus/diganti uji `walk` (arah, clamp, dt 0, kecepatan 3 dtk/tahap).

## Batasan

- Kode lorong (`src/components/landing/lorong/**`, `src/app/[lang]/lab/**`) belum ter-commit dan sedang dikerjakan
  sesi lain (terakhir diubah 2026-11-30 15.39). Sebelum mulai: tunggu sesi itu selesai, lalu commit keadaan lorong
  sekarang sebagai titik awal, baru dikerjakan di worktree Mandor.
- Tanpa dependensi baru; Lenis/GSAP yang sudah dipakai lorong tetap.
- `npm run verify` hijau; tidak ada `npm run build` di root repo.
- Teks baru (mis. "Tahan untuk berjalan") di `copy.ts` untuk `id` dan `en`, mengikuti pola lorong.

## Diserahkan ke pembangun

- Bentuk banner (kain bergelombang sederhana vs panel datar), tipografi, dan animasi ayun kecil saat dilalui
  (hanya bila motion diizinkan).
- Cara menggerakkan scroll saat tekan-tahan (mis. `lenis.scrollTo(..., { immediate: true })` per frame atau
  `main.scrollTop` langsung pada mode reduced).
- Teks petunjuk HUD bawah yang baru.
