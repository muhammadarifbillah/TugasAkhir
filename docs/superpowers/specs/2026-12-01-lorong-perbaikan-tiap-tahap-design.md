# Lorong Bukti — Perbaikan Desain & Komponen Tiap Tahap (Tahap 01–05, Tanpa Menyentuh Buku)

Tanggal: 2026-12-01 · Cabang: `feat/lorong-enam-podium` · Cakupan: `src/components/landing/lorong/**`

## Maksud & Latar Belakang

Buku 3D pada Tahap 05 (`book.ts` & `panels/book-pages.ts`) sudah memiliki kerajinan bentuk, tekstur permukaan, mekanika lipatan, dan tipografi permukaan yang matang. Sebaliknya, pameran di Tahap 01–04, properti ruang/podium di sekitar buku pada Tahap 05, serta kontrol HUD masih menyisakan:
1. Bug encoding (mojibake) pada tekstur 3D di `room.ts` (`RILIS â†’`, `â—€`, `Â°C`) dan teks pintu ujung yang belum mengikuti bahasa (`id`/`en`).
2. Objek pameran yang melayang tanpa penyangga fisik (kartu `REQ-SEC` tidak menyentuh rak, gembok `PII` tergeletak di lantai samping kotak, konsol AI berupa bola ikosahedron generik dengan teks melayang, perisai `prisma · $1` tanpa kaki, laser pindai tanpa rel gantri, `pip-audit` macet di udara, dial skor LED tanpa pedestal).
3. Ketimpangan komponen pendamping: `displayBoard` `STYLE` salah tempat di `desainRight` (bukan `desainLeft`), 4 pameran belum punya `displayBoard`, kontrol `playerBar` baru aktif di 4 dari 8 pameran beranimasi, sistem `hotspots` di `scene.ts` belum dipakai satu pun pameran, dan `scanOverlay` merah bocor ke film Tahap 03.
4. Di Tahap 05 (di luar komponen buku), podium penyangga buku (`buildLecterns`) masih berupa 3 balok polos tanpa bibir penahan buku (*book-stop lip*), portal ujung belum berbingkai arsitektural, dan belum ada CTA kontekstual saat pengunjung tiba di akhir lorong.

## Tujuan, Bukan Tujuan & Anti-Tujuan

### Tujuan
- Memperbaiki seluruh mojibake tekstur 3D dan melokalisasi portal rilis ujung lorong (`RILIS →` / `RELEASE →`).
- Mengangkat kerajinan geometri `plinth`, `displayBoard`, dekorasi ruang `buildDressing`, serta ke-8 pameran Tahap 01–04 agar setiap elemen berpijak secara mekanis (tidak melayang tanpa struktur) dan semua teks menempel pada permukaan panel/instrumen.
- Menyelaraskan kelengkapan tiap tahap: `displayBoard` pada seluruh 8 pameran Tahap 01–04, `playerBar` aktif pada seluruh 8 pameran Tahap 01–04, `hotspots` interaktif pada pameran Tahap 01–04 (`content.ts` + `exhibits/*.ts`), serta siluet silinder `cyl` pada layer basis data di film 3D Tahap 02 dan pembersihan `scanOverlay` merah dari film Tahap 03.
- Memperkaya geometri podium `buildLecterns` (bibir penahan buku, alas bertingkat, leher penyangga, plakat berbingkai), portal ujung lorong, dan CTA akhir di Tahap 05.

### Bukan Tujuan
- **TIDAK menyentuh `src/components/landing/lorong/book.ts` dan `src/components/landing/lorong/panels/book-pages.ts` sama sekali** (0 baris perubahan).
- Tidak mengubah `VIDEO_SIDE` (`[null, -1, -1, -1, null]`) agar vista pintu masuk Hero di `z = 20` dan galeri 6 podium + portal rilis di Tahap 05 tetap lapang tanpa terhalang layar gantung `4.0m × 2.34m`.
- Tidak menambah dependensi npm baru, tidak memakai `backdrop-blur`, dan tidak menyentuh berkas di luar `lorong` / `docs/superpowers`.

### Anti-Tujuan
- Perubahan geometri podium menggeser posisi/kemiringan buku atau merusak raycast `pickLectern` dan pose baca `readK`.
- Teks atau komponen baru melanggar batas luminansi `PRINT_INK` atau merusak kontras AA.
- Menjalankan `npm run build` di direktori kerja aktif (dilarang oleh `AGENTS.md`).

## Rincian Desain Per Bagian

### 1. Sistemik Ruang, Kit Pameran & Kontrol Player (`room.ts`, `scene.ts`, `copy.ts`, `facts.ts`, `exhibits/kit.ts`)
- **`room.ts`**:
  - Bersihkan seluruh karakter mojibake (`RILIS â†’`, `â—€`, `Â°C`, serta komentar).
  - `buildRoom(scene, releaseLabel)` menerima label terlokalisasi (`copy.ui.releaseExit`: `"RILIS →"` / `"RELEASE →"`) dan membangun portal ujung berbingkai baja (kusen kiri-kanan, balok ambang atas dengan aksen temper-5, pelat ambang lantai).
  - `buildBackdrop`: sesuaikan lebar kanvas dinding menjadi `3.6m` (`960 × 235`) agar proporsional di frustum sempit `390px`.
  - `buildDressing`: ganti semak `IcosahedronGeometry` kasar dan kubus kayu polos dengan tiang konduit vertikal baja dan peti arsip baja berpengunci yang serasi dengan tema ruang uji.
- **`exhibits/kit.ts`**:
  - `plinth(width, depth, tint)`: tambahkan rok alas bertingkat (*stepped base skirt*) dan 4 baut sudut di tepi dek dengan tetap menjaga tinggi dek `~0.24` dan `userData.plinth = true`.
  - `displayBoard(w, h, tint, draw, side = 1)`: tambahkan bingkai bezel baja gelap, penjepit atas beraksen warna tahap, dan sepasang kaki penyangga berpengaku silang; dukung parameter `side` (`1 | -1`).
- **`facts.ts` & `content.ts`**:
  - `PLAYER_SIDES`: aktifkan pada seluruh 8 pameran beranimasi Tahap 01–04 (`[[-1, 1], [-1, 1], [-1, 1], [-1, 1], []]`), tetap kosong di Tahap 05.
  - `REQUIREMENT_IDS`: tambahkan properti `iso` (`A.8.26`, `A.8.28`, `A.8.28`, `A.5.8`) dari kontrol ISO 27001 produk.
  - `HOTSPOTS` di `content.ts`: sediakan penjelasan dwibahasa (`id` & `en`) untuk hotspot pameran Tahap 01–04 (`req-rack`, `pii-vault`, `ui-plan`, `stride-gate`, `run-manifest`, `param-gate`, `code-scanner`, `score-gauge`) yang dicari lewat `artifactOf(lang, id)` tanpa mengubah urutan/panjang `ARTIFACTS` (6 keluaran).

### 2. Tahap 01 — Analisis & Kebutuhan (`exhibits/analisis.ts`)
- **`analisisLeft`**:
  - Konsol Brief Proyek miring bertiang baja di sisi kiri menggantikan kotak gelembung melayang.
  - Rak Indeks Kebutuhan berbingkai dua rel baja beralur tempat 4 kartu `REQ-SEC-001..004` meluncur masuk dan terduduk; tiap kartu serta `displayBoard` menampilkan `NIST` **dan** `ISO`; status selesai dipasang pada papan header rak; aktifkan durasi plakat `12s` dan hotspot `req-rack`.
- **`analisisRight`**:
  - Tiga kontainer klasifikasi (`PUBLIC`, `SENSITIVE`, `PII`) beralas baki baja. Kontainer `PII` dilengkapi tutup brankas berengsel + palang pengunci + gembok langsung di atas tutup `PII` (bukan gembok tergeletak di lantai samping).
  - Konsol Stack Rekomendasi berdiri di atas tiang belakang dengan 3 jalur konduktor dari kontainer menuju 4 slot modul (`Next.js`, `PostgreSQL`, `Prisma`, `Vercel`).
  - Tambahkan `displayBoard` `DATA & STACK`, durasi plakat `11s`, dan hotspot `pii-vault`.

### 3. Tahap 02 — Desain & Arsitektur (`exhibits/desain.ts`, `content.ts`, `reel/struktur-plan.ts`, `reel/struktur.ts`)
- **`desainLeft`**:
  - Pindahkan `displayBoard` `STYLE` ke `desainLeft`.
  - Ganti ikosahedron "AI Orb" dengan **Konsol `uiPlan` (Peran & Rute)** bertiang di kiri plinth; beri leher & alas kaki monitor pada bingkai desktop serta bilah status bawah untuk label `savedHtml`; ganti emoji `☕` di kanvas navbar dengan gambar cangkir vektor geometris; daftarkan hotspot `ui-plan`.
- **`desainRight`**:
  - Tambahkan `displayBoard` `STRIDE` khusus pemodelan ancaman.
  - Bangun **Gerbang Fisik Batas Kepercayaan** (dua tiang baja di plinth, pita ambang batas di dek, perisai transparan berbingkai, dan balok lintel bertuliskan `batas kepercayaan` / `trust boundary`).
  - Pasang ke-4 baris ancaman & mitigasi STRIDE di dalam **Papan Matriks Telemetri STRIDE** bertiang belakang dengan indikator status per baris; selaraskan kalimat `DETAILS[lang][1].right` di `content.ts`; daftarkan hotspot `stride-gate`.
- **Film Tahap 02 (`struktur-plan.ts` & `struktur.ts`)**:
  - Gunakan `shape: "cyl"` pada 2 komponen basis data (`chip-2-0` tabel, `chip-2-1` indeks) dengan posisi label menyesuaikan jari-jari silinder dan cincin aksen halus, sambil mempertahankan 9 ID komponen serta kurva waktu `strukturAt(t)`.

### 4. Tahap 03 — Pengembangan Aman (`exhibits/pengembangan.ts`, `reel/film.ts`, `reel/board-analysis.ts`)
- **Film (`reel/film.ts` & `reel/board-analysis.ts`)**:
  - Hentikan pemanggilan `scanOverlay(f)` pada Tahap 03 (`boardBuild`) agar pita merah `SCAN %` tidak bocor ke tahap pengembangan; sediakan juga modul `board-analysis.ts` (`FilmStage = 1 | 2 | 3 | 4 | 5`) untuk kelengkapan perekam dev tanpa mengubah `VIDEO_SIDE`.
- **`pengembanganLeft`**:
  - Beri penyangga workstation pada editor kode dan tambahkan lapisan teks kode aman yang terbaca (`argon2`, `findFirst({ where })`, `httpOnly`) di atas baris token.
  - Bungkus 6 berkas wajib dalam **Bingkai Kaset Artefak** di kiri plinth dengan **Klem Segel Mekanis Atas** (`✓ .securesdlc/run.json`) yang turun mengunci tumpukan saat `run.json` mendarat.
  - Tampilkan jendela **Live Sandbox Preview (`/login`)** sebagai panel pratinjau pendamping di sisi kanan depan editor tanpa menghilangkan kode editor; daftarkan hotspot `run-manifest`.
- **`pengembanganRight`**:
  - Bangun **Stasiun Gerbang Filter Parameter (`prisma · $1`)** bertiang ganda di tengah plinth, lengkap dengan pipa jalur request/parameter, baki penampung serpihan injeksi di lantai bawah gerbang, dan panel layar status di atas gerbang.
  - Tambahkan `displayBoard` `PW.5.1` (perbandingan query rawan vs berparameter), durasi plakat `10s`, dan hotspot `param-gate`.

### 5. Tahap 04 — Pengujian & Audit (`exhibits/pengujian.ts`)
- **`pengujianLeft`**:
  - Pasang **Rel Jembatan Gantri** depan-belakang di atas plinth sehingga kepala pemindai laser berjalan di atas rel fisik.
  - Bangun **Landasan Parkir (*Docking Pad*)** di sudut kanan plinth untuk memarkir unit `pip-audit · dilewati` secara fisik (tidak melayang diam di udara), dan lengkapi 3 pemindai aktif dengan lengan rotor + kerucut sorot pindai.
  - Tambahkan `displayBoard` `SCAN` dan hotspot `code-scanner`.
- **`pengujianRight`**:
  - Topang dial skor 60-LED dengan **Casing Bezel & Kaki Pedestal Baja** di atas plinth, pasang **Pelat Rumus Eksplisit** (`100 − (20·C + 10·H + 4·M + 1·L)`) serta bingkai header angka awal `100`, lengkapi `displayBoard` `AUDIT` dengan rumus bobot, aktifkan durasi plakat `12s`, dan daftarkan hotspot `score-gauge`.

### 6. Tahap 05 — Podium, Portal & HUD (`room.ts`, `lorong-suite.tsx`, `copy.ts`) — *Buku Tidak Disentuh*
- **`buildLecterns` (`room.ts`)**: pertahankan koordinat `LECTERNS` dan kemiringan meja `0.42 rad` agar posisi ke-6 buku tetap identik; tambahkan alas bertingkat ber-stud kuningan, kerah leher tiang, **bibir penahan buku (*book-stop ledge*) beraksen kuningan** di tepi bawah meja miring, dan plakat nomor `01–06` berbingkai ganda.
- **HUD Tahap 05 (`lorong-suite.tsx`, `copy.ts`)**: tampilkan tombol CTA kontekstual (`Mulai proyek` + `Lihat 6 keluaran ↓`) pada kartu stasiun Tahap 05 saat menghadap depan, serta rapikan jarak vertikal kartu samping dan deretan tombol podium untuk layar pendek.

## Verifikasi
- `book.ts` dan `panels/book-pages.ts` memiliki `git diff` kosong.
- Seluruh tes baru dan lama lulus (`npx vitest run src/components/landing/lorong` & `npm test`), `npm run typecheck` bersih, `npx eslint src/components/landing/lorong` bersih, `npm run check:dictionaries` bersih (`npm run verify`).
