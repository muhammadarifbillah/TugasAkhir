# Lorong Bukti — Stasiun 5 jadi galeri enam podium (desain)

Status: draf, menunggu persetujuan · Lokasi kode: `src/components/landing/lorong/`

## Maksud

Tahap 5 (Serah Terima) menyerahkan enam hasil (`DELIVERABLE_FILES` di `facts.ts`):
Manual Book, Laporan ISO 27001, Matriks keterlacakan, Kode sumber (ZIP), Repo GitHub, Lencana publik.
Sekarang hanya Manual Book yang punya podium dan buku 3D yang bisa dibuka (`book.ts`); lima lainnya
hanya benda di rak (`exhibits/serah-terima.ts`) yang memunculkan kartu teks.

Pengguna ingin **setiap hasil punya podium dan bukunya sendiri**, persis seperti podium Manual Book
sekarang (lihat tangkapan layar di percakapan: podium baja miring, buku sampul gelap "Manual Book").
Rasanya seperti museum: pengunjung berdiri di depan satu podium, membuka buku, membalik halaman.

## Tujuan

- Enam podium di stasiun 5: tiga di dinding kiri (Manual, ISO, Matriks), tiga di dinding kanan (ZIP, Repo, Lencana).
- Tiap podium membawa satu buku 3D dengan sampul sendiri (judul, jenis berkas, nama berkas, warna jenis).
- Tiap buku bisa dibuka, dibalik (klik, seret, ← →, tombol), dan ditutup — perilaku yang sama dengan Manual Book sekarang.
- Isi halaman dokumen (ISO, Matriks) mengikuti judul bagian yang benar-benar ditulis generator di `src/lib/docs.ts`,
  dan dijaga tes seperti tes Manual Book yang sudah ada.

## Bukan tujuan

- Tidak menambah stasiun; penghitung tetap "/05", `STATION_STOPS` dan panjang scroll tidak berubah.
- Tidak mengubah stasiun 1–4, film, atau landing utama di luar komponen lorong.
- Tidak ada unduhan berkas sungguhan dari dalam buku.
- Tidak ada tombol "buku berikutnya" antarpodium; pindah buku = tutup lalu klik podium lain.

## Anti-tujuan (gagal walau "jalan")

- Tiga podium berjejer tapi tidak muat di layar saat menengok kiri/kanan (terpotong) di 1280×720.
- Buku terbuka menutupi teks HUD, atau kamera menembus podium sebelah.
- Isi buku ISO/Matriks mengarang isi yang tidak ditulis generator asli. Judul bab boleh berasal dari judul
  bagian **atau** isi `docs.ts` (mis. "Implemented Controls" dari baris "Controls implemented", "Disclaimer"
  dari kutipan penutup); tes hanya mewajibkan tiga judul bagian sungguhan per buku seperti di bawah.
- Frame rate turun jelas karena enam buku (tekstur kanvas dibuat sekali, bukan per frame).

## Pendekatan (dipilih: 1)

1. **Galeri 6 podium di stasiun 5 (dipilih).** Rak kanan diganti tiga podium; kiri jadi tiga podium.
   Paling museum, struktur 5 tahap utuh. Biaya: animasi rak (gembok, kubus ZIP, lencana berputar) hilang.
2. Satu podium, buku berganti dari rak. Perubahan terkecil, tapi tidak "satu-satu" — ditolak.
3. Ruang arsip sebagai stasiun ke-6. Paling lega, tapi mengubah alur 5 tahap NIST, scroll, dan tes — ditolak.

## Keputusan

### Tata letak
- `room.ts`: podium yang ada dijadikan fungsi pembuat; enam podium di `x = ±(EXHIBIT_X + 0.3)`,
  `z = STATION_Z[4] + {+3.3, 0, −3.3}`. Urutan dari dekat pintu masuk ke ujung: kiri Manual → ISO → Matriks,
  kanan ZIP → Repo → Lencana. Podium kanan dicerminkan (miring ke arah jalur).
- `exhibits/index.ts`: stasiun 5 menjadi `[null, null]`; `serahTerimaRight` dan berkasnya dihapus
  (berikut impor/kode yang hanya dipakai di sana).
- Tiap podium diberi plakat kecil di depan alas: nomor (01–06) + nama hasil dari `COPY[lang].scene.deliverables`.

### Buku
- `createBook(pages)` menerima isi: `{ cover: Paint, faces: [Paint, Paint][] }`. Struktur tetap 4 lembar
  (sampul + daftar isi, 5 bab, catatan) sehingga `BOOK_SPREADS = 4`, kontrol, dan `keyAction` tidak berubah.
- `panels/book-pages.ts` menjadi data-driven: satu definisi per buku
  `{ id, file, kind, tint, title, chapters: { title, lines[] }[5], notes[] }`; pelukis sampul/daftar isi/bab/catatan
  memakai definisi itu. Manual Book memakai `MANUAL_CHAPTERS` yang sudah ada (tampilannya tidak berubah).
- Warna sampul per jenis mengikuti rak lama: Manual `#1a222c`→gradasi navy yang ada, ISO `#2f6f5e`,
  Matriks `#8b6c1f`, ZIP `#6b4226`, Repo `#1b2533`, Lencana `#2f6f5e` dengan cincin hijau `#5fbf8f`.
- Bahasa isi halaman: **Inggris**, sama seperti Manual Book sekarang dan berkas yang diekspor produk.

### Isi enam buku (5 bab masing-masing, ditaruh di `facts.ts` sebagai `BOOKS`)
| Buku | Bab |
|---|---|
| Manual Book | tetap `MANUAL_CHAPTERS` |
| ISO 27001 Compliance Report | Executive Summary · Crosswalk Matrix · Implemented Controls · Gap Analysis · Disclaimer |
| Traceability Matrix | Summary · Matrix · Source Files · Gaps & Issues · Review Note |
| Source Code (ZIP) | What's Inside · app/ · prisma/ · Config Files · Run It |
| GitHub Repo | Commits per Stage · run.json Snapshots · CI Pipeline · README & Badge · Replay an Audit |
| Public Badge | The Score · The Formula · Before & After · Status Colour · Embed It |

Isi baris diambil dari data contoh yang sudah ada: `REQUIREMENT_IDS` (ISO/Matriks), `SAMPLE_FINDINGS`,
`SCORE_BEFORE`/`SCORE_AFTER`, `SCAN_WEIGHTS` (Lencana), `CODE_FILES` dan nama ZIP (ZIP), lima tahap (Repo).
Bab ISO "Executive Summary", "Crosswalk Matrix", "Gap Analysis" dan bab Matriks "Summary", "Matrix",
"Gaps & Issues" harus ada di `docs.ts`; tes baru memeriksanya.

### Interaksi & kamera
- Di stasiun 5, menengok kiri/kanan menampilkan tiga podium sisi itu; kursor di atas podium/buku = pointer.
- Klik podium atau bukunya → buku itu menjadi **aktif**: kamera maju ke depan podium itu (pose baca yang sama
  seperti `readBook` sekarang, dihitung dari podium aktif), buku tertutup siap dibuka.
- Buku aktif menerima semua kontrol buku yang ada (klik/seret halaman, ← →, tombol Buka/Sebelumnya/Tutup/Berikutnya).
- Esc atau tombol "Kembali" (baru, di grup kontrol buku) melepas buku aktif: buku menutup, kamera kembali ke pose tengok.
  Berpindah stasiun atau menengok ke sisi lain juga melepasnya.
- **Jalan masuk tanpa mouse (keputusan pembangun-desain):** saat menengok ke satu sisi di stasiun 5, HUD
  menampilkan tiga tombol podium sisi itu (mis. "01 Manual Book", "02 Laporan ISO 27001", "03 Matriks keterlacakan"),
  bisa di-Tab dan diumumkan pembaca layar. Menekan tombol = sama dengan klik podium. `keyAction` tidak ditambah
  tombol angka. Ini menggantikan perilaku lama "← di stasiun 5 langsung membaca Manual Book".
- `atBook` di HUD diganti "ada buku aktif"; `bookLabel` memakai bab buku aktif, bukan `MANUAL_CHAPTERS` saja.
- Saat buku aktif, kartu samping menampilkan judul dan isi `ARTIFACTS[lang]` untuk buku itu (teks `content.ts`
  dipertahankan, jadi tetap dipakai).

### Teks yang ikut berubah
- `copy.ts` beats[4] kiri/kanan: judul "Dokumen" / "Sumber & bukti" (EN: "Documents" / "Source & proof"),
  catatan menyebut klik podium untuk membuka. `bookHint` menyebut Esc = kembali.
- `content.ts` `DETAILS[4]`: diganti penjelasan tiga podium per sisi (tetap lebih panjang dari catatan — tes ada).
- `lorong.test.ts`: tes rak lama yang tak relevan disesuaikan; tes baru: enam buku, urutan sama dengan
  `DELIVERABLE_FILES`, tiap buku 5 bab, bab ISO/Matriks ada di `docs.ts`.

## Diserahkan ke pembangun

- Ukuran pasti podium/plakat, jarak kamera baca, dan font plakat — asal tiga podium muat di 1280×720 saat menengok.
  Layar sempit/potret: tidak wajib memuat ketiga podium sekaligus (tombol podium di HUD jadi jalan masuk), tapi
  buku yang sedang dibaca harus muat utuh; cek satu tangkapan 390×844.
- Cara raycast podium (satu grup per podium berisi podium + buku sudah cukup).
- Isi baris per bab (3–5 baris pendek), selama bersumber dari data `facts.ts` di atas.
- Pembersihan kode `serah-terima.ts` yang tak terpakai.

## Verifikasi

`npm run typecheck`, eslint pada `src/components/landing/lorong`, `npm run test` hijau; tangkapan layar stasiun 5
menengok kiri, menengok kanan, dan satu buku terbuka (ISO) dari `/id/lab/lorong` pada dev server yang sudah jalan
(jangan `npm run build` — lihat AGENTS.md).
