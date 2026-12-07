# Model Data, Metrik, dan Skalabilitas Konsol Admin FUSE

Catatan ini menjawab pertanyaan riset tentang angka yang ditampilkan `/admin`: dari mana asalnya, apa yang tidak terlihat, di mana bisa salah hitung, seberapa lengkap audit-nya, data pribadi apa yang ikut terekspos, dan kapan query-nya mulai lambat.

**Metode.** Semua bukti kode adalah pembacaan source (`src/**`, `prisma/**`) tanpa perubahan. Angka runtime berasal dari query `SELECT` read-only ke database pengembangan pada 2 Desember 2026 sekitar 19:22 UTC (host di UTC+7). Tidak ada `npm run build`, tidak ada migrasi, tidak ada penulisan data. Angka runtime adalah **snapshot**, bukan benchmark: dataset-nya kecil (5 user, 6 project), jadi tidak ada klaim performa absolut di sini.

## 1. Bagaimana setiap metrik didefinisikan: numerator, denominator, window, freshness, dan sumbernya?

### Takeaway

Sebagian besar metrik punya definisi eksplisit di SQL, tetapi **window-nya tidak seragam** dan **sumbernya bercampur**: angka total token dihitung dari dua tabel berbeda (`messages.promptMeta` dan `ai_usage`), sementara tabel rincian per model/hasil hanya membaca `ai_usage`. Akibatnya headline dan rincian tidak bisa direkonsiliasi oleh pembaca. Definisi skor keamanan pun berbeda antara dashboard user dan konsol admin.

### Cited Findings

- Total token per hari dihitung dari `messages.promptMeta->'usage'`, digabung `UNION ALL` dengan agregat `ai_usage`, lalu di-`date_trunc('day')` dan di-`GROUP BY` — `src/lib/admin-data.ts:31-59`. Rincian per model dan per source hanya dari `ai_usage` — `src/lib/admin-data.ts:84-100`.
- `usageByUser` dan `topUsersByTokens` memakai pola yang sama: `messages` + `ai_usage` di-`UNION ALL`, lalu `SUM` — `src/lib/admin-data.ts:62-82`, `998-1021`.
- Halaman usage menampilkan total 30 hari yang **hardcoded**, bukan mengikuti filter `days` — `src/app/[lang]/admin/(panel)/usage/page.tsx:9-33`; tabel per model/source di halaman yang sama hanya membaca `ai_usage` (baris 13-23).
- Overview memakai `query.days` untuk kartu total (`src/app/[lang]/admin/(panel)/page.tsx:40`), tetapi grafiknya selalu 14 hari (`recentDayKeys(14)`, baris 68) — label window di kartu dan isi grafik bisa berbeda.
- Skor keamanan rata-rata: `COALESCE(scanScore, securityScore)` diambil dari `projects` — `src/lib/admin-data.ts:128-140` dan `SCORE_SQL` di `143-151`; hanya project yang punya salah satu nilai yang masuk hitungan.
- Dashboard user memakai jalur berbeda: `getScoreInfo` melakukan clamp 0-100, pembulatan, dan menghitung `stale` — `src/lib/project-stats.ts:10-62`. SQL admin tidak melakukan clamp.
- Funnel stage menghitung `COUNT(*)` per `stage` tanpa window waktu (`src/lib/admin-data.ts:1024-1042`); attention counts juga tanpa window (`1052-1069`), jadi "4 project tanpa skor" adalah kondisi saat ini, bukan tren.
- Data usage hanya ditulis untuk sebagian fitur: `recordAiUsage` dipanggil di design, design-plan, dan stack (`src/lib/ai/usage.ts`), sedangkan chat menyimpan usage di `Message.promptMeta` (`src/lib/ai/engine.ts:282-292`, `515-527`).

### Inferences

- Karena rincian per model hanya membaca `ai_usage`, angka rincian **tidak akan pernah** menjumlah ke headline selama chat masih menulis usage ke `messages`. Pada snapshot ini `ai_usage` hanya berisi 1 baris (`design`, 1.000 token) dari total 30 hari ≈ 141.499 token — sekitar 0,7%.
- `stale` tidak pernah ditampilkan di konsol admin, padahal itu satu-satunya sinyal yang membedakan "skor bagus" dari "skor bagus dua bulan lalu".
- Funnel tanpa window membuat `stage` lama ikut terhitung, sehingga konversi antar stage bukan kohort.

### Gaps

- Tidak ada dokumentasi resmi definisi metrik di repo; definisi hanya bisa disimpulkan dari SQL. Plan `docs/superpowers/plans/2026-12-02-admin-tracking.md` menyebut sebagian definisi, tetapi sudah tidak sinkron dengan kode (misalnya klaim CSV export out of scope).
- Tidak ada tabel/`view` yang menjadi single source of truth untuk "token per window"; penjumlahan dilakukan ad hoc di setiap query.

## 2. Entitas dan kejadian apa yang tidak terlihat oleh konsol?

### Takeaway

Konsol mengukur **output** (pesan, token, temuan scan), bukan **kegagalan**. Yang tidak terlihat: percobaan login gagal, sesi, error AI/retry, biaya per request, project yang belum pernah discan sebagai entitas waktu, riwayat temuan, dan ekspor data. Ketiadaan ini bukan bug tampilan — datanya memang tidak pernah ditulis.

### Cited Findings

- Enum `AuditAction` tidak punya aksi kegagalan autentikasi maupun ekspor — `prisma/schema.prisma:68-90`; kode penulisan audit bersifat best-effort dan menelan error — `src/lib/audit.ts:10-21`.
- `ipAddress` selalu `NULL` karena `requestIp` hanya mengembalikan nilai bila `TRUSTED_PROXY=1` — `src/lib/audit.ts:31-36`; pada snapshot, seluruh 297 baris `audit_logs` ber-`ipAddress NULL`, dan `sessions` berisi 0 baris (strategi JWT).
- Scan menimpa temuan: `deleteMany` lalu `createMany` dalam satu transaksi — `src/app/api/projects/[id]/scan/route.ts`; hanya hasil scan terakhir yang ada, `findings.createdAt` = waktu insert scan terakhir.
- Usage untuk panggilan korektif/retry dan top-up tidak dicatat — `src/lib/ai/engine.ts` (hanya panggilan utama yang menulis `promptMeta.usage`).
- Funnel memakai `COUNT(*) ... GROUP BY stage` tanpa memperhitungkan project yang `stage`-nya `NULL` (`src/lib/admin-data.ts:1024-1042`).
- Snapshot: 5 user, 6 project (5 aktif), 10 chat, 76 pesan (38 assistant), 1 baris `ai_usage`, 3 findings (semua `medium`), 297 baris audit (115 dalam 30 hari); 4 dari 6 project tidak punya skor; hanya 2 project punya `scannedAt`.
- 112 dari 297 baris audit adalah `LOGIN` dari 4 aktor; hanya ada 1 `UPDATE_ROLE` (1 Des 2026) dan `details`-nya hanya memuat role baru, tanpa role lama.

### Inferences

- Tanpa `LOGIN_FAILED`, brute force dan credential stuffing tidak mungkin dideteksi dari dalam aplikasi, hanya dari log infrastruktur.
- Tanpa riwayat temuan, "security posture membaik" tidak bisa dibuktikan; yang bisa dibuktikan hanya "kondisi scan terakhir".
- Tanpa pencatatan retry AI, selisih antara biaya provider dan `SUM(tokens)` tidak bisa dijelaskan dari data aplikasi.
- Empat project tanpa skor kemungkinan besar adalah project yang belum pernah discan, bukan project yang gagal scan — keduanya tidak bisa dibedakan karena tidak ada status kegagalan.

### Gaps

- Tidak ada metrik latency/error rate AI, tidak ada queue/worker health, tidak ada data biaya per model.
- Tidak ada data historis untuk tren apa pun (hanya `audit_logs` yang bersifat append-only).
- Penyebab `emailVerified = NULL` pada semua user belum diverifikasi (apakah fitur verifikasi tidak dipakai atau memang gagal).

## 3. Di mana terjadi double counting, dan bagaimana zona waktu menggeser angka harian?

### Takeaway

Double counting bukan hipotesis: `messages` dan `ai_usage` bisa memuat usage untuk **pekerjaan yang sama**, dan query-nya menjumlahkan keduanya tanpa deduplikasi. Zona waktu menambah distorsi berbeda: `date_trunc('day', timestamptz)` mengelompokkan menurut zona sesi database (UTC), sedangkan UI memformat waktu ke zona lokal (UTC+7), sehingga baris di sekitar tengah malam masuk ke hari yang berbeda di grafik dan di tabel.

### Cited Findings

- Penggabungan tanpa dedup: `messages` + `ai_usage` di-`UNION ALL` lalu `SUM` — `src/lib/admin-data.ts:31-59` (harian), `62-82` (per user), `998-1021` (top user). Tidak ada kolom kunci (mis. `requestId`) yang bisa dipakai untuk mendeteksi baris ganda.
- `recordAiUsage` dipanggil untuk design/design-plan/stack (`src/lib/ai/usage.ts`), sementara chat menulis ke `promptMeta` (`src/lib/ai/engine.ts:282-292`); keduanya bisa terjadi dalam satu alur kerja yang sama.
- Pengelompokan harian memakai `date_trunc('day', "createdAt")::date` — `src/lib/admin-data.ts:39-46`; tidak ada `AT TIME ZONE`.
- PostgreSQL menyimpan `timestamptz` sebagai UTC dan mengonversi ke zona sesi saat ditampilkan; `date_trunc` bekerja pada nilai yang sudah dikonversi ke zona sesi — [PostgreSQL: Date/Time Types](https://www.postgresql.org/docs/current/datatype-datetime.html), [PostgreSQL: Date/Time Functions and Operators](https://www.postgresql.org/docs/current/functions-datetime.html).
- Zona sesi database pada snapshot: `TimeZone = UTC`; host berjalan di UTC+7 (Asia/Jakarta).
- Dampak terukur pada snapshot: 17 dari 38 pesan assistant dan 133 dari 297 baris audit berada pada tanggal kalender UTC yang berbeda dengan tanggal WIB-nya.
- Filter window memakai `since = now - days` (`sinceDays`), jadi batasnya bergeser mengikuti jam request, bukan batas hari; kartu "hari ini" karena itu tidak pernah sama dengan satu hari kalender penuh.

### Inferences

- Karena tidak ada `requestId`/`messageId` di `ai_usage`, risiko double count tidak bisa dibuktikan atau disangkal dari data; yang bisa dipastikan hanya bahwa query-nya **tidak punya mekanisme** untuk mencegahnya.
- Grafik 14 hari dan label window `days` di kartu akan terus terlihat "tidak nyambung" selama satu komponen memakai window dinamis dan komponen lain memakai 14 hari tetap.
- Untuk pengguna di WIB, aktivitas pukul 00:00-06:59 WIB akan tampil sebagai hari sebelumnya. Ini bukan kesalahan pembulatan, tapi pergeseran satu hari penuh pada sebagian data.
- Angka "hari ini" yang lebih kecil dari ekspektasi operator kemungkinan besar disebabkan batas `now - N days` yang memotong hari berjalan, bukan karena penurunan aktivitas.

### Gaps

- Belum ada keputusan produk apakah "hari" berarti UTC (konsisten dengan DB) atau zona pengguna; tanpa keputusan itu, perbaikan `AT TIME ZONE` hanya memindahkan inkonsistensi.
- Tidak ada data historis `ai_usage` yang cukup untuk mengukur berapa besar double count sesungguhnya (hanya 1 baris).

## 4. Seberapa lengkap audit trail untuk akuntabilitas tindakan admin?

### Takeaway

Audit trail mencatat **tindakan yang berhasil lewat kode aplikasi**, dan itu saja. Ia tidak mencatat kegagalan, tidak mencatat ekspor, tidak mencatat perubahan yang dilakukan langsung di database, dan tidak menyimpan nilai sebelum perubahan untuk role. Untuk pertanyaan "siapa mengubah apa, kapan, dari mana", jawabannya parsial: pelakunya ada, konteks perubahannya tidak.

### Cited Findings

- Penulisan audit bersifat best-effort: kegagalan insert tidak menggagalkan aksi — `src/lib/audit.ts:10-21`.
- `requestIp` mengembalikan `null` kecuali `TRUSTED_PROXY=1` — `src/lib/audit.ts:31-36`; snapshot: 297/297 baris `ipAddress NULL`.
- Enum aksi tidak memuat `EXPORT`, `LOGIN_FAILED`, atau perubahan konfigurasi — `prisma/schema.prisma:68-90`.
- Route export menulis CSV tanpa memanggil audit — `src/app/[lang]/admin/(panel)/export/route.ts:11-24`.
- `UPDATE_ROLE` yang ada hanya menyimpan role baru di `details` (snapshot: `{role:"developer",...}`), tanpa role lama; pembaca audit di `src/app/[lang]/admin/(panel)/audit/page.tsx` merender `details` apa adanya.
- Snapshot: 297 baris all-time, 115 baris dalam 30 hari, 112 di antaranya `LOGIN`; hanya 1 `UPDATE_ROLE`.
- Pencarian audit (`q`) hanya mencocokkan email aktor, bukan `details`/`targetId` — `src/lib/admin-data.ts:941-989`.
- Filter `details` JSONB memakai path operator tanpa index; PostgreSQL mendukung index GIN pada `jsonb` untuk query containment — [PostgreSQL: JSON Types](https://www.postgresql.org/docs/current/datatype-json.html).

### Inferences

- Rasio 112 login terhadap 1 perubahan role menunjukkan audit dipakai sebagai log aktivitas, bukan sebagai kontrol perubahan; nilainya untuk investigasi insiden rendah.
- Tanpa IP dan tanpa user agent, tidak ada cara membedakan admin yang sah dari token yang dicuri bila keduanya memakai akun yang sama.
- Perubahan role yang dilakukan lewat SQL manual (mungkin satu-satunya jalur saat ini) tidak menghasilkan audit sama sekali, sehingga "1 `UPDATE_ROLE`" bukan bukti bahwa hanya satu perubahan role pernah terjadi.
- Best-effort audit berarti audit trail bisa bolong tanpa alarm; tidak ada rekonsiliasi antara aksi dan baris audit.

### Gaps

- Tidak ada uji yang memverifikasi setiap aksi admin menghasilkan baris audit (tidak ada test yang memetakan route → aksi).
- Tidak ada retensi/rotasi audit, tidak ada proteksi append-only di level database (RLS mati pada `audit_logs`).
- Belum diverifikasi apakah `TRUSTED_PROXY` memang disengaja tidak diaktifkan di deployment, atau hanya terlewat di `.env` pengembangan.

## 5. Data pribadi apa yang terekspos, dan bagaimana kontrol ekspor?

### Takeaway

Batas PII-nya cukup disiplin di level query: password hash tidak pernah dikirim, hanya diubah menjadi boolean; kunci terenkripsi tidak pernah di-`select`; isi pesan (prompt user) tidak pernah dibaca konsol. Yang terekspos adalah **email, nama, metadata aktivitas, dan detail project**. Kontrol ekspornya lemah: tidak diaudit, tidak dibatasi laju, tidak punya batas eksplisit, dan memotong data secara diam-diam pada 5.000 baris.

### Cited Findings

- `passwordHash` hanya dikonversi menjadi boolean (`hasPassword`), bukan dikirim — `src/lib/admin-data.ts:180-282` (`userRows`), `367-516` (`userDetail`).
- `keyEncrypted` tidak pernah masuk `select` pada query admin; yang ada hanya `keyProviders`/`securityTools` berbasis nilai distinct — `src/lib/admin-data.ts:285-293`, `922-939`.
- `Message.content` tidak pernah dibaca query admin; hanya `promptMeta.usage` — `src/lib/admin-data.ts:31-59`, `62-82`.
- CSV export dilindungi role check di server (`src/app/[lang]/admin/(panel)/export/route.ts:17-24`), tetapi: batas `EXPORT_LIMIT = 5000` (baris 11) memotong tanpa pesan, tidak ada rate limit, tidak ada audit, dan tidak ada `type=security`.
- Formula injection dicegah: sel yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi prefiks `'` — `src/lib/admin-csv.ts:4-10`.
- Link export di halaman users tidak membawa parameter `days`, padahal kolom token berlabel 30 hari — `src/app/[lang]/admin/(panel)/users/page.tsx:41,113`.
- OWASP menyarankan agar log tidak memuat data sensitif dan agar akses ke log itu sendiri dikontrol — [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html); kegagalan logging/monitoring adalah kategori risiko tersendiri — [OWASP Top 10 A09:2021](https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/); pengelolaan log sebagai kontrol keamanan dibahas di [NIST SP 800-92](https://csrc.nist.gov/pubs/sp/800/92/final).

### Inferences

- Risiko utama bukan kebocoran hash, melainkan **enumerasi user**: satu kali export menghasilkan seluruh email, peran, jumlah project, dan volume token dalam satu file yang tidak tercatat siapa yang mengambilnya.
- Karena export tidak diaudit, investigasi "siapa mengunduh data user bulan lalu" tidak mungkin dijawab dari aplikasi.
- Pemotongan diam-diam pada 5.000 baris membuat file terlihat lengkap; operator bisa mengambil keputusan dari dataset yang terpotong tanpa menyadarinya.
- Detail project yang di-`select` penuh (termasuk `globalSpec`/`languagePlan`, yaitu source yang digenerate) memperbesar dampak bila akun admin disalahgunakan, meski bukan PII langsung.

### Gaps

- Tidak ada klasifikasi data (PII vs metadata) dan tidak ada kebijakan retensi untuk export yang sudah diunduh.
- Tidak ada kontrol tambahan (re-auth, MFA, atau approval) untuk aksi export.
- Belum ada bukti apakah file export pernah meninggalkan lingkungan aman; ini di luar jangkauan kode.

## 6. Kapan query admin mulai degradasi, dan klaim mana yang hanya berlaku saat runtime?

### Takeaway

Secara struktur, query admin akan degradasi lebih cepat daripada pertumbuhan datanya: beberapa pola tidak bisa memakai index yang ada, satu query membaca kolom besar, dan satu agregat bisa gagal total (500) bila tipe JSON tidak sesuai. Pada dataset sekarang semuanya cepat — itu fakta runtime, bukan jaminan arsitektur.

### Cited Findings

- Index `messages` hanya `(chatId, createdAt)` (`prisma/schema.prisma:352`) dan `ai_usage` hanya `(userId, createdAt)` (`497`); query window yang memfilter `createdAt` saja tidak punya prefix index yang cocok, sehingga planner cenderung sequential scan saat tabel membesar.
- Tiga index ditambahkan untuk kebutuhan admin — `prisma/migrations/20261202010000_admin_tracking_indexes/migration.sql` — tetapi tidak ada index untuk filter `details` JSONB, dan tidak ada index GIN di schema.
- `avgSecurityScore` melakukan cast `(scanScore)::numeric` lewat `COALESCE` **tanpa** penjaga `jsonb_typeof`, berbeda dari `SCORE_SQL` yang punya penjaga — `src/lib/admin-data.ts:128-151`; nilai string non-numerik akan melempar error dan menggagalkan halaman overview.
- `projectDetail` mengambil `globalSpec` dan `languagePlan` penuh — `src/lib/admin-data.ts:699-835` — kolom terbesar di tabel `projects`.
- `keyProviders` dan `securityTools` memakai `distinct` Prisma — `src/lib/admin-data.ts:285-293`, `922-939`; Prisma menyediakan `distinct` dan `groupBy` sebagai bagian dari query API — [Prisma: Aggregation, grouping, and summarizing](https://www.prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing).
- `auditRows` memfilter `details` dengan path JSONB dan `q` hanya pada email aktor — `src/lib/admin-data.ts:941-989`.
- Untuk memverifikasi rencana eksekusi, PostgreSQL menyediakan `EXPLAIN`/`EXPLAIN ANALYZE` — [PostgreSQL: Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html).

### Inferences

- Semua angka "cepat" di sesi ini adalah **runtime-only**: dataset 6 project dan 297 baris audit tidak akan memunculkan masalah planner. Klaim yang bisa dipertahankan hanya yang struktural (index tidak cocok, cast tanpa penjaga, kolom besar).
- `distinct` Prisma kemungkinan dieksekusi di sisi klien (mengambil baris lalu menyaring di memori) untuk sebagian kasus; ini **inferensi**, bukan kutipan dokumentasi, karena halaman docs yang terbaca tidak menyatakan detail eksekusinya. Untuk tabel kecil tidak masalah; untuk ratusan ribu baris menjadi masalah.
- Query `messages` tanpa prefix `chatId` akan menjadi bottleneck pertama karena tabel pesan tumbuh paling cepat (setiap percakapan menambah puluhan baris).
- Cast tanpa `jsonb_typeof` adalah bug laten yang tidak akan terlihat sampai ada project dengan `scanScore` non-numerik — kegagalannya bukan lambat, tapi halaman error.

### Gaps

- Tidak ada `EXPLAIN ANALYZE` yang dijalankan (dan tidak dijalankan di sini karena instruksi read-only tetap mengizinkan, tetapi dataset terlalu kecil untuk bermakna).
- Tidak ada data volume produksi, sehingga titik degradasi (mis. 100 ribu pesan) tidak bisa diestimasi dengan jujur.
- Perilaku `distinct` Prisma belum terverifikasi dari sumber primer; perlu dibaca ulang di dokumentasi/reference atau diuji dengan `query` logging.

## 7. Perbaikan terkecil dengan nilai tertinggi: mana yang harus didahulukan?

### Takeaway

Urutannya bukan "tambah metrik", tapi "hentikan angka yang menyesatkan". Tiga perbaikan pertama masing-masing hanya menyentuh satu fungsi atau satu komponen, dan langsung menghilangkan kelas kesalahan yang berbeda: hari yang salah, halaman yang error, dan kepercayaan berlebih pada skor lama.

### Cited Findings

- Keseragaman window: `usageSeries`/`securityRows` menerima `days`, tetapi overview memaksa grafik 14 hari (`src/app/[lang]/admin/(panel)/page.tsx:68`) dan halaman security mengabaikan `defaultDays: 30` saat parameter kosong (`src/app/[lang]/admin/(panel)/security/page.tsx:26-30`).
- Konsistensi sumber token: headline memakai union `messages`+`ai_usage` (`src/lib/admin-data.ts:31-59`), rincian hanya `ai_usage` (`84-100`).
- Pertahanan tipe skor: `SCORE_SQL` sudah punya penjaga tipe, `avgSecurityScore` belum (`src/lib/admin-data.ts:128-151`).
- Audit ekspor: tidak ada pemanggilan audit di `src/app/[lang]/admin/(panel)/export/route.ts`.
- Konteks perubahan role: `details` hanya memuat role baru (snapshot `UPDATE_ROLE`, 1 Des 2026); enum aksi di `prisma/schema.prisma:68-90`.
- Sinyal kesegaran sudah dihitung untuk dashboard user (`src/lib/project-stats.ts:10-62`) tetapi tidak dipakai konsol admin.
- Index window: `messages(chatId, createdAt)` (`prisma/schema.prisma:352`) dan `ai_usage(userId, createdAt)` (`497`).

### Inferences

- Perbaikan 1-4 dan 6 di bawah ini masing-masing < 20 baris dan tidak butuh migrasi; perbaikan 5 butuh satu nilai enum baru (migrasi kecil).
- Menampilkan "n dari m project punya skor" dan tanggal scan terakhir akan menurunkan angka yang terlihat, tetapi membuat sisanya bisa dipercaya — trade-off yang benar untuk alat operasional.
- Menambah metrik baru sebelum tiga perbaikan pertama selesai hanya menambah permukaan yang salah.

### Gaps

- Prioritas ini mengasumsikan konsol dipakai untuk operasi harian; bila dipakai untuk laporan eksternal, kebutuhan audit ekspor naik ke peringkat pertama.
- Belum ada pemilik produk yang memutuskan definisi "hari" (UTC vs WIB), sehingga perbaikan zona waktu berisiko menimbulkan perdebatan angka lama vs baru. Perlu satu keputusan tertulis sebelum implementasi.

### Daftar perbaikan (kecil → dampak)

1. **Satu definisi window.** Turunkan `days` dari `searchParams` di semua halaman, pakai `recentDayKeys(query.days)` di grafik overview, dan hapus default all-time di security. Dampak: label dan isi tidak lagi bertentangan.
2. **Penjaga tipe skor.** Salin pola `jsonb_typeof` dari `SCORE_SQL` ke `avgSecurityScore`. Dampak: mencegah 500 pada overview.
3. **Tampilkan coverage dan kesegaran.** Tambah "x/y project berskor" dan `scannedAt` terakhir di kartu skor, memakai `getScoreInfo` yang sudah ada. Dampak: skor 94 dari 2 project berhenti terlihat seperti skor seluruh sistem.
4. **Samakan sumber angka token.** Ubah rincian per model/source agar membaca union yang sama, atau beri label eksplisit "hanya `ai_usage`". Dampak: angka bisa direkonsiliasi.
5. **Audit ekspor.** Tambah nilai `EXPORT` pada enum, tulis audit di route export, dan kembalikan `truncated: true` bila kena 5.000 baris. Dampak: ekspor bisa dipertanggungjawabkan.
6. **Catat role lama.** Simpan `{from, to}` di `details` saat role berubah. Dampak: audit role menjadi bisa dibaca.
7. **Zona waktu eksplisit.** Ganti `date_trunc('day', "createdAt")` menjadi `date_trunc('day', "createdAt" AT TIME ZONE 'Asia/Jakarta')` setelah keputusan "hari" dibuat. Dampak: grafik cocok dengan jam yang dilihat admin.
8. **Index window.** Tambah index `(createdAt)` pada `messages` dan `ai_usage` bila `EXPLAIN` menunjukkan sequential scan pada volume nyata. Dampak: menjaga waktu muat saat data tumbuh; jangan dikerjakan sebelum ada bukti planner.
