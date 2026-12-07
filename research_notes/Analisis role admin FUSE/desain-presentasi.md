# Desain Visual, Desain Interaksi, dan Presentasi Data — Konsol Admin FUSE

Catatan riset untuk penulis laporan. Semua temuan di bawah berasal dari repositori ini
(`C:\Users\Arif\Downloads\TugasAkhir`) dan dari instance admin yang berjalan lokal di
`http://localhost:3001`, diperiksa pada 2026-12-03.

**Cara membaca bukti**

- `VERIFIED` = dikonfirmasi dari kode (path:line) dan/atau diukur di DOM/screenshot.
- `JUDGMENT` = penilaian desain yang tidak bisa dibuktikan sebagai bug; tetap disertai alasan.
- Kutipan eksternal diberi tautan; klaim internal diberi `path:line`.

**Metode & material**

- Baca kode: seluruh halaman `src/app/[lang]/admin/(panel)/*`, `src/components/admin/*`,
  `src/components/admin/admin.css`, `src/lib/admin-{data,query,labels}.ts`,
  `src/lib/project-stats.ts`, `src/app/globals.css`, `src/dictionaries/{en,id}.json`.
- Screenshot (disimpan di folder ini): `shot-overview-light-1440.png`,
  `shot-overview-dark-1440.png`, `shot-overview-dark-7days-1440.png`,
  `shot-overview-id-light-1440.png`, `shot-overview-dark-390.png`,
  `shot-overview-mobile-chart-390.png`, `shot-users-light-1440.png`,
  `shot-users-table-light.png`, `shot-users-dark-390.png`,
  `shot-projects-light-1440.png`, `shot-security-light-1440.png`,
  `shot-usage-light-1440.png`, `shot-audit-light-1440.png`,
  `shot-user-detail-light-1440.png`, `shot-chart-tooltip-clip.png`.
- Pengukuran DOM (kontras dihitung dari warna ter-render via canvas; ukuran via
  `getBoundingClientRect`): lihat angka di tiap bagian.
- Read-only: tidak ada form yang dikirim, tidak ada CSV yang diunduh, tidak ada data diubah.
  Satu-satunya perubahan keadaan adalah preferensi tema `localStorage` untuk berpindah
  light/dark.

**Singkatan path** (semua di bawah `src/`)

- `layout.tsx` = `app/[lang]/admin/(panel)/layout.tsx`; `root layout` = `app/[lang]/layout.tsx`
- `page.tsx` = `app/[lang]/admin/(panel)/page.tsx` (overview)
- `users/page.tsx`, `users/[id]/page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx`,
  `security/page.tsx`, `usage/page.tsx`, `audit/page.tsx` = halaman di
  `app/[lang]/admin/(panel)/…`
- `admin.css` = `components/admin/admin.css`; `filter-bar.tsx`, `sort-header.tsx`,
  `pager.tsx`, `status-badge.tsx`, `audit-details.tsx`, `format.ts` =
  `components/admin/…`
- `globals.css` = `app/globals.css`; `admin-data.ts`/`admin-query.ts`/`admin-labels.ts` =
  `lib/…`

---

## 1. Arsitektur informasi & navigasi

### Takeaway
Struktur 6 halaman sudah benar dan sesuai pertanyaan admin (orang → proyek → temuan →
pemakaian → jejak). Yang masih terasa "template admin terpisah" bukan strukturnya,
melainkan bingkai: sidebar + topbar yang tidak membawa konteks halaman, dan satu judul
yang diulang dua kali.

### Temuan
- `VERIFIED` Navigasi adalah 6 link datar tanpa grup: Overview, Users, Projects, Security,
  AI usage, Audit log (`src/app/[lang]/admin/(panel)/layout.tsx:32-39`,
  `src/components/admin/admin-nav.tsx:14-21`). Tidak ada sub-navigasi; halaman detail hanya
  punya link "← Back to users/projects" (`users/[id]/page.tsx:35-37`,
  `projects/[id]/page.tsx:53-55`).
- `VERIFIED` Item aktif ditandai `aria-current="page"` dan warna `--primary`
  (`admin-nav.tsx:44`; `admin.css:23-27`) — pola yang benar.
- `VERIFIED` Topbar hanya berisi email + tombol Sign out, tanpa judul halaman, breadcrumb,
  pencarian, atau pengalih tema (`layout.tsx:51-63`). Di 1440px, topbar memakan ~56px tinggi
  untuk dua elemen.
- `VERIFIED` Judul halaman overview adalah "Admin console"/"Konsol admin" — string yang sama
  dengan label produk di sidebar, sehingga tampil dua kali dalam satu layar
  (`page.tsx:135`; `layout.tsx:46`; terlihat di `shot-overview-light-1440.png`).
- `VERIFIED` Konsol tidak punya kontrol tema sendiri. `ThemeProvider` global memakai
  `defaultTheme="dark"` + `enableSystem` (`src/components/theme-provider.tsx:14`), dan tidak
  ada `ThemeToggle` di layout admin — admin harus keluar ke aplikasi utama untuk berganti tema.
- `VERIFIED` Pada mode `adminOnly` (instance produksi admin), seluruh shell admin berada di
  dalam `<main id="main">` (`src/app/[lang]/layout.tsx:109-126`), jadi landmark `main`
  mencakup sidebar dan skip-link `#main` mendarat di navigasi, bukan di konten.
- `JUDGMENT` Pengelompokan yang lebih informatif untuk 6 item ini adalah memisahkan "orang &
  proyek" (Users, Projects) dari "risiko & bukti" (Security, Audit) dan "biaya" (AI usage),
  atau setidaknya memberi label grup; sekarang bobot visual keenam item identik.
- `JUDGMENT` Navigasi tidak punya penanda jumlah/urgency (mis. 3 temuan kritis) padahal angka
  itu sudah tersedia di overview — ini bukan fitur baru, hanya penyajian data yang sudah ada.

---

## 2. Warna, tipografi, elevasi, ikon

### Takeaway
Palet sudah menyatu dengan produk (champagne/midnight, `--secondary` sidebar, `--primary`
aksen) dan light/dark sama-sama koheren secara token. Masalahnya bukan palet, melainkan
**pemakaian token yang saling meniadakan**: `--info` di mode terang sama dengan
`--muted-foreground`, sehingga badge peran dan tingkat keparahan kehilangan pembeda; dan
warna hijau dipakai untuk "low severity" padahal token sendiri melarangnya.

### Temuan
- `VERIFIED` Light: `--muted-foreground #445161`, `--info #445161`, `--border #5D6E82`
  (`globals.css:27-60`). Dark: `--info #A9B6C4` = `--muted-foreground` (`globals.css:127-147`).
  Artinya varian badge `info` dan `muted` menghasilkan keluarga warna yang sama.
- `VERIFIED` Badge peran: `admin → variant "info"`, `developer → variant "muted"`
  (`src/lib/admin-labels.ts:100-102`; `status-badge.tsx:31-33`). Di light, "Admin" =
  `#445161` @15% di atas kartu ≈ `rgb(223,221,219)`, "Developer" = `#E4DDD2` `rgb(228,221,210)`
  — kontras latar Admin vs Developer = **1.00:1** (diukur, praktis identik secara luminance);
  secara visual kedua pil sama (`shot-users-table-light.png`). Ini satu-satunya pembeda hak
  akses di daftar pengguna, karena kontrol ubah peran sudah dihapus.
- `VERIFIED` Halaman Security memetakan `low → "green"`
  (`security/page.tsx:50`) dan memakai ikon `ShieldCheck` untuk low (`security/page.tsx:51`),
  sementara `globals.css:54-55` menyatakan `--info` "never green, so 'low' never reads as
  'safe'", dan `SeverityBadge("low")` = `muted` abu-abu (`admin-labels.ts:77-88`). Satu
  konsep, tiga encoding berbeda di satu layar (`shot-security-light-1440.png`).
- `VERIFIED` Light: `--border #5D6E82` di atas kartu `#FAF6F0` = **4.85:1** untuk border kartu
  dan input (diukur). Ini sangat kuat untuk hairline 1px (design system umum memakai
  ~1.3–1.6:1 untuk border dekoratif), sehingga kartu, filter bar, dan select terbaca seperti
  wireframe. Garis pemisah baris tabel justru lebih lembut: `--border` 55% → **2.13:1**
  terkomposit (diukur), kadar yang wajar untuk pemisah baris.
- `VERIFIED` Segmen "completion" pada chart = `color-mix(primary 38%, card)`
  (`admin.css:308-310`). Kontras terhadap kartu: **2.64:1 (light)** dan **1.99:1 (dark)**
  (diukur). Batas atas segmen ini adalah nilai total batang, jadi ini persis objek grafis
  yang harus ≥3:1 menurut WCAG 1.4.11.
- `VERIFIED` Tipografi: tabel 13px (`0.8125rem`), header tabel 11px uppercase + tracking
  `0.07em`, meta 11px, label chart 10px, sumber skor 10px
  (`admin.css:123-130, 208-225, 316-320`; `projects/page.tsx:169`).
- `VERIFIED` Angka memakai `font-variant-numeric: tabular-nums` di stat value
  (`admin.css:136`), tetapi **tidak** di sel tabel umum — hanya sebagian sel yang menambahkan
  `tabular-nums` manual (`users/page.tsx:165,171`; `projects/page.tsx:141`).
- `VERIFIED` Elevasi: kartu memakai border 1px + dua shadow sangat tipis
  (`admin.css:57-65`), stat card punya hover lift `translateY(-2px)` + border accent
  (`admin.css:82-86`), tapi stat card di overview/usage adalah `<div>`, bukan link
  (`page.tsx:151`; `usage/page.tsx:70`) sementara kartu yang tampak identik di Security
  adalah `<Link>` (`security/page.tsx:70-75`). Animasi hover pada elemen non-interaktif
  adalah janji affordance yang tidak ditepati.
- `JUDGMENT` Ikon tone (blue/green/amber/red) di stat card tidak memetakan makna: "Projects
  in progress" memakai ikon pulse hijau (terbaca "sehat"), "Tokens" memakai amber, "Projects"
  memakai `--info` yang abu-abu di light. Warna dekoratif mengambil jatah warna status.
- `JUDGMENT` Di dark, sidebar dan konten memakai latar yang sama (`--background`), hanya
  dipisah border; di light sidebar `--secondary` beige lebih terbaca sebagai region. Hierarki
  region jadi lebih lemah di tema gelap (`shot-overview-dark-1440.png` vs
  `shot-overview-light-1440.png`).

---

## 3. Layout & hierarchy

### Takeaway
Grid 6 KPI → chart 2/3 + attention 1/3 → dua kolom untuk ranking/funnel dan dua kolom untuk
tabel adalah pola yang wajar. Dua masalah nyata: (a) paruh bawah memaksa tabel 713px ke dalam
kartu 554px sehingga kolom terakhir terpotong di desktop 1440, dan (b) area kosong besar di
kartu chart membuat chart kehilangan bobot sebagai elemen utama.

### Temuan
- `VERIFIED` Di 1440×1000, tabel "Recently updated projects" membutuhkan **713px** di dalam
  kartu **554px** (diukur `scrollWidth` vs `clientWidth`); kolom "Security score" dan
  "Updated" berada di luar pandangan dan hanya bisa dicapai dengan scroll horizontal tanpa
  petunjuk (`page.tsx:298-345`; `admin.css:57-65` `overflow:hidden` pada kartu + `overflow-x-auto`
  pada section). Terlihat di light dan dark, EN dan ID.
- `VERIFIED` Tinggi chart 11rem dengan padding atas 1.25rem (`admin.css:274-280`) di dalam
  kartu yang juga memuat judul dan legenda; pada data dengan satu puncak, ±45% area kartu
  kosong (`shot-overview-light-1440.png`, `shot-usage-light-1440.png`).
- `VERIFIED` KPI grid overview: 1 kolom → 2 kolom pada 420px → 3 kolom pada `md` → 6 kolom
  pada `2xl` (`page.tsx:147`). Pada 1440 (di bawah `2xl` = 1536) tampil 3×2, sehingga baris
  kedua KPI berisi "Average security score / Last 30 days / Critical findings" — tiga metrik
  yang tidak sejenis berdampingan tanpa pemisah semantik.
- `VERIFIED` Halaman detail memakai pola yang konsisten dan enak dibaca: header + kartu
  identitas `dl` 3 kolom + kartu relasi (keys/models/projects) + aktivitas
  (`users/[id]/page.tsx:52-80, 82-195`; `shot-user-detail-light-1440.png`). Detail proyek
  memakai 3 KPI + `dl` 4 kolom + tabel tahap + dua kolom temuan/requirement
  (`projects/[id]/page.tsx:63-128`).
- `JUDGMENT` Untuk admin desktop-first, memilih satu kolom penuh untuk dua tabel paruh bawah
  (atau menyembunyikan kolom sekunder di breakpoint `xl`) lebih baik daripada scroll
  horizontal tersembunyi. Ini perbaikan layout, bukan fitur.
- `JUDGMENT` Hierarki judul sudah benar secara semantik (satu `h1` per halaman, `h2` per
  kartu), tetapi bobot visual `h1` 20px setara `h2` 14px + kartu ber-border kuat, sehingga
  judul halaman tidak mendominasi.

---

## 4. Tabel & data padat

### Takeaway
Tabel adalah bagian terkuat konsol: URL-state, sort lewat header, kolom progresif, dan
ringkasan mobile sudah dipikirkan. Tiga hal merusaknya: indikator sort tidak diekspos ke
screen reader, angka tidak di-align kanan, dan dua "meter" (skor proyek, ranking token)
tidak pernah menggambar isi — jadi encoding grafisnya nol.

### Temuan
- `VERIFIED` `SortHeader` hanya merender ikon chevron dan `hover:text-foreground`
  (`sort-header.tsx:30-44`); tidak ada `aria-sort` di `<th>` dan tidak ada teks sr-only
  "sort ascending/descending". `grep aria-sort src` = 0 hasil. APG mensyaratkan `aria-sort`
  pada header kolom yang bisa diurutkan [Source](https://www.w3.org/WAI/ARIA/apg/patterns/table/).
- `VERIFIED` `.admin-table th { text-align: start }` (`admin.css:214-217`) dan sel angka
  tanpa align khusus; kolom Tokens, Findings, Projects, Stages semuanya rata kiri. GOV.UK
  menyarankan angka dibandingkan diratakan kanan [Source](https://design-system.service.gov.uk/components/table/).
- `VERIFIED` Meter skor proyek: `<span class="admin-score-track"><span class="admin-score-bar"
  style="width:100%">` (`projects/page.tsx:159-164`; `admin.css:520-538`). Diukur:
  lebar bar = **0px** untuk skor 100 dan 88, karena `.admin-score-bar` adalah `span` inline
  di dalam track non-flex sehingga `width`/`height` persentase tidak berlaku. Yang terlihat
  hanya track kosong (`shot-projects-light-1440.png`).
- `VERIFIED` Bar ranking "Top token users": `.admin-rank-bar` juga `span` inline dengan
  `width: {…}%` (`page.tsx:259-263`; `admin.css:468-481`); diukur **0×0** untuk kedua baris.
  Peringkat kehilangan satu-satunya encoding proporsionalnya; yang tersisa hanya angka.
- `VERIFIED` Kolom progresif bekerja: Users menyembunyikan Projects/Last activity (<sm),
  Tokens (<md), Joined (<lg), Keys (<xl) (`users/page.tsx:109-126`), dan menaruh ringkasan
  "• today · 0 Projects" di bawah email pada mobile (`users/page.tsx:147-157`). Audit
  mengulang waktu di bawah Action pada <md (`audit/page.tsx:127-129`). Di 390px tabel Users
  muat tanpa scroll (347px, diukur) — pola ini layak dipertahankan.
- `VERIFIED` Nama panjang dipotong tanpa cara membacanya: judul temuan `max-w-72 truncate`
  tanpa `title` dan tanpa halaman detail temuan (`security/page.tsx:157`); owner proyek
  `max-w-56 truncate` (`projects/page.tsx:132`); judul deliverable `max-w-56` (`projects/[id]/page.tsx:260`).
  Pada data nyata, tiga temuan tampil sebagai "yaml.github-actions.security.github-actions-mutable…"
  dan tidak ada tempat lain untuk membaca judul penuhnya (`shot-security-light-1440.png`).
- `VERIFIED` Kolom "Security findings" proyek: `scanned && findings===0 → "—"`, `!scanned →
  "Not scanned"` (`projects/page.tsx:177-197`). "—" berarti "bersih" sekaligus "tidak
  diketahui" — bertentangan dengan niat `securitySubtitle` yang menegaskan belum-discan ≠ bersih
  (`en.json:511`).
- `VERIFIED` Angka pada kolom "Tokens (30 days)" sebenarnya jendela 30 hari yang tidak bisa
  diubah dari halaman itu (`admin-query.ts:35` defaultDays 30; `admin-data.ts:244,249`), tetapi
  filter bar tidak punya kontrol rentang — labelnya benar, kontrolnya tidak ada. Halaman
  Security justru punya kontrol rentang dengan default "All" (`security/page.tsx:121-132`),
  Audit default 30 hari (`audit/page.tsx:86-97`).
- `VERIFIED` Tabel tanpa caption/`aria-label`; kartu dibungkus `<section aria-label>` sehingga
  konteksnya masih terbaca (`page.tsx:299`), tetapi tidak ada `<caption>` yang menjelaskan
  isi/rentang.
- `JUDGMENT` 13px body + 11px header uppercase + meta 10px adalah kepadatan yang wajar untuk
  admin yang memakai console tiap hari, tetapi menyulitkan pembaca insidental; NN/g
  menekankan tabel dipakai untuk perbandingan baris-per-baris, sehingga angka yang rata dan
  baris yang bisa dipindai lebih penting daripada jumlah kolom
  [Source](https://www.nngroup.com/articles/data-tables/).

---

## 5. Chart, funnel, ranking, dan framing KPI

### Takeaway
Ini area dengan gap terbesar antara "menampilkan data" dan "menjawab pertanyaan". Chart tidak
punya sumbu/unit dan menyembunyikan split prompt/completion yang dijanjikan legenda; funnel
bukan funnel (bukan kohort yang menyempit) dan urutannya alfabetis; KPI tidak menyebut
denominator atau jendela waktunya.

### Temuan
- `VERIFIED` Chart overview berjudul "Tokens, last 14 days" tetapi datanya diambil dengan
  `usageSeries(sinceDays(query.days))` (`page.tsx:40,48`) sementara 14 kolom selalu dirender
  dari `recentDayKeys(14)` (`page.tsx:68`). Dengan `?days=7`, hanya 7 hari yang di-query dan
  7 kolom pertama menjadi nol permanen — diukur: 14 kolom, hanya 1 kolom berisi
  (`shot-overview-dark-7days-1440.png`). Judul dan data tidak lagi cocok.
- `VERIFIED` Pemilih rentang 7/30/90 (`page.tsx:138-144`) hanya memengaruhi dua hal: nilai
  "tokens" dan "Top token users". Users, Projects, Projects in progress, Average security
  score, Critical findings, funnel, dan "Needs attention" mengabaikan `days`
  (`page.tsx:44-64`; `admin-data.ts:1052-1062` tanpa filter tanggal). Kontrol yang tampak
  global sebenarnya lokal.
- `VERIFIED` Label KPI token adalah `windowLabel` ("Last 30 days"/"30 hari terakhir") tanpa
  kata "tokens" dan tanpa satuan (`page.tsx:86`; `en.json:521`), sementara `statTokens`
  ("Tokens in 30 days", `en.json:360`) kini tidak dipakai di mana pun. Terlihat:
  "LAST 30 DAYS / 141,499".
- `VERIFIED` "Average security score 94" dihitung hanya dari proyek yang punya skor
  (`admin-data.ts:128-140`), sementara 4 dari 6 proyek tidak punya skor (dinyatakan sendiri
  oleh panel "Projects without a score 4"). Tidak ada `n=` atau "dari 2 proyek berskor" di
  kartu — pembaca wajar menganggap 94 mewakili 6 proyek.
- `VERIFIED` "Needs attention 10" adalah penjumlahan empat kategori yang saling tumpang tindih
  (`page.tsx:214`): satu proyek bisa dihitung sebagai "tanpa skor" dan "mandek 7 hari"
  sekaligus. Angka 10 tidak berarti 10 objek.
- `VERIFIED` Funnel "Projects by stage" diurutkan `ORDER BY stage` — yaitu alfabetis menurut
  nama tahap (`admin-data.ts:1039`). Urutan pipeline sebenarnya ada di `orderIndex`
  (`src/lib/stages.ts:22-25, 69-72, …`): Analysis → Design → Secure Development → Security
  Testing → Handover. Alfabetis menghasilkan Analysis → Design → **Handover** → Secure
  Development → Security Testing. Bar-nya juga diskalakan ke nilai maksimum, bukan ke total
  proyek (`page.tsx:288`), jadi baris pertama dan terakhir sama-sama 100% lebar
  (`shot-overview-dark-1440.png`).
- `VERIFIED` Proyek tanpa `project_stages` masuk ke grup `stage IS NULL` dan diberi label
  "All stages complete" (`admin-data.ts:1024-1041`; `page.tsx:282`). Proyek draft yang belum
  mulai dihitung "semua tahap selesai".
- `VERIFIED` Nama tahap funnel berasal dari DB (Inggris) dan tidak diterjemahkan: pada
  `/id/admin` label "Analysis & Requirements", "Design & Architecture", "Secure Development"
  muncul di tengah UI Indonesia (diukur via DOM; `shot-overview-id-light-1440.png`).
- `VERIFIED` Chart tidak punya sumbu Y, tick, atau satuan; nilai hanya lewat tooltip
  (`page.tsx:167-203`). Tooltip hanya berisi tanggal + total, sedangkan batang punya dua
  segmen dan legenda Prompt/Completion (`page.tsx:204-207`) — split yang dijanjikan legenda
  tidak bisa dibaca untuk hari tertentu. Carbon menempatkan axis title, tick, dan legend
  sebagai elemen wajib anatomi chart, dan menuntut judul yang menyatakan insight
  [Source](https://carbondesignsystem.com/data-visualization/chart-anatomy/).
- `VERIFIED` Tooltip adalah pseudo-element `::after` dengan `content: attr(data-tip)` di dalam
  kartu `overflow:hidden` (`admin.css:330-354`, `admin.css:61`); pada kolom terakhir tooltip
  terpotong di tepi kartu (diukur & difoto: `shot-chart-tooltip-clip.png`, teks
  "2026-12-02: 0" terpotong).
- `VERIFIED` Usage page: tiga KPI (Prompt/Completion/Tokens) semuanya 30 hari, tetapi hanya
  yang ketiga berlabel "(30 days)" (`usage/page.tsx:53-57`); halaman ini tidak punya pemilih
  rentang, sementara overview punya. Tabel "Usage by model" menampilkan baris
  provider "—" / model "—" tanpa penjelasan (`shot-usage-light-1440.png`).
- `VERIFIED` Total di Usage mencakup chat + Design Studio + stack pick (`admin-data.ts:31-59`),
  sedangkan tabel per-model/per-source hanya dari `ai_usage` (`usage/page.tsx:13-23, 84-86`).
  Hanya subtitle yang menjelaskan (`en.json:364`); pembaca yang membandingkan "141.499" dengan
  jumlah tabel melihat selisih 140.499 tanpa konteks di dekat tabel.
- `JUDGMENT` Funnel yang benar untuk data ini adalah distribusi stok per tahap (bukan funnel
  konversi), jadi label + bentuk batang sebaiknya "Projects by current stage" dengan total
  proyek sebagai denominator. Mengubah nama dan skala tidak butuh fitur baru.
- `JUDGMENT` NN/g menempatkan dashboard sebagai alat menjawab pertanyaan spesifik
  ("Apakah pemakaian naik?", "Apa yang perlu saya tangani?") dan memakai atribut preattentive
  untuk itu [Source](https://www.nngroup.com/articles/dashboards-preattentive/). Overview
  sekarang menjawab sebagian ("apa yang perlu perhatian") tetapi tidak menjawab tren: tidak
  ada delta, tidak ada pembanding periode, tidak ada "vs 30 hari sebelumnya".

---

## 6. Filter, sort, pagination, export

### Takeaway
Fondasinya bagus: semua state ada di URL, form GET biasa, dan filter mengembalikan hasil yang
konsisten. Yang hilang adalah umpan balik: filter tidak terlihat sebagai "aktif", menerapkan
filter menghapus urutan, dan pagination/ekspor tidak menjelaskan cakupannya.

### Temuan
- `VERIFIED` Filter bar adalah `<form method="get">` tanpa state klien
  (`filter-bar.tsx:22`); state URL bisa dibagikan dan di-bookmark (`admin-query.ts:1-5`).
  Ini keputusan yang benar dan sebaiknya dipertahankan.
- `VERIFIED` Form hanya mengirim field filter (`q, role, projects, auth, activity, provider`
  pada Users) tanpa `sort`/`dir` (`users/page.tsx:55-98`; diperiksa di DOM), jadi menekan
  "Apply" setelah mengurutkan kolom mengembalikan urutan ke default. Pagination justru
  mempertahankan sort karena `linkParams` memuat `sort`/`dir`.
- `VERIFIED` Tidak ada indikator filter aktif di luar nilai `<select>` itu sendiri; 6 select
  Users harus dibaca satu per satu untuk tahu apa yang sedang memfilter. "Reset" adalah link
  ghost tanpa border (`filter-bar.tsx:27-31`) di sebelah tombol "Apply" solid — dua affordance
  yang bobotnya tidak mencerminkan akibatnya (Reset menghapus semua konteks).
- `VERIFIED` Semua input filter 32px tinggi dan **12px** font (`filterInputClass`,
  `filter-bar.tsx:45-46`). Input teks di bawah 16px memicu auto-zoom di iOS Safari saat
  difokuskan — masalah nyata pada console yang katanya mendukung mobile.
- `VERIFIED` Pager merender `href` untuk halaman di luar rentang meski dinonaktifkan:
  `?page=0` di halaman 1 dan `?page=2` di halaman terakhir (diukur dari DOM
  `users`; `pager.tsx:36-57`). `aria-disabled` + `tabIndex=-1` mencegah keyboard, tetapi
  URL-nya tetap ada dan tetap bisa diaktifkan lewat klik kanan/AT tertentu.
- `VERIFIED` Pager menampilkan "1–5 of 5" dan "Page 1 of 1" (`pager.tsx:23-28`), teksnya
  lugas. Parameter `PAGE_SIZE = 50` (`admin-query.ts:7`) tidak pernah disebut di UI; admin
  tidak tahu mengapa hanya 50 baris tampil.
- `VERIFIED` Ekspor CSV mengambil filter yang aktif dan dibatasi 5000 baris tanpa peringatan
  (`export/route.ts:9, 30-33`). Tombol tetap aktif saat hasil 0 baris (hanya header).
- `VERIFIED` Cakupan ekspor tidak sama dengan tabel: ekspor proyek menambah kolom "Scan"
  tetapi tidak membawa `scoreSource`; ekspor user membawa ISO timestamp sementara tabel
  menampilkan tanggal terformat (`export/route.ts:55-100`). Bukan bug, tapi tidak ada
  dokumentasi kolom.
- `JUDGMENT` Menampilkan chip filter aktif dengan tombol hapus per chip akan menghemat satu
  baris kognitif besar tanpa mengubah arsitektur URL-state yang sudah ada.

---

## 7. State: loading, empty, error, nilai panjang

### Takeaway
Empty state sudah dipikirkan (komponen bersama, copy yang menjelaskan sebab), tetapi tidak
konsisten dipakai; loading state tidak ada sama sekali untuk console; dan 404 melempar admin
keluar dari shell-nya.

### Temuan
- `VERIFIED` `EmptyState` (ikon + judul + deskripsi + CTA) dipakai di Users, Projects,
  Security, Audit (`users/page.tsx:101`; `projects/page.tsx:84`; `security/page.tsx:136`;
  `audit/page.tsx:101`). Overview dan Usage memakai paragraf "No data yet." di dalam tabel
  (`page.tsx:336-342, 376-382`; `usage/page.tsx:147-153, 180-186`). Detail page memakai
  paragraf 12px ("No deliverables yet.") (`projects/[id]/page.tsx:246`). Tiga pola untuk
  keadaan yang sama.
- `VERIFIED` Security memakai `EmptyState` dengan deskripsi "No findings stored. The project
  may not have been scanned yet." (`security/page.tsx:136`) — copy yang tepat karena
  membedakan "tidak ada temuan" dari "belum discan". Pola ini tidak dipakai di tempat lain.
- `VERIFIED` Tidak ada `loading.tsx` di subtree admin, padahal `dashboard`, `projects`,
  `settings`, dan `studio/[projectId]/[stage]` memilikinya
  (`src/app/[lang]/{dashboard,projects,settings}/loading.tsx`). Navigasi antar halaman admin
  menahan halaman lama tanpa indikator apa pun sampai query SQL selesai.
- `VERIFIED` `notFound()` pada detail user/proyek dirender oleh `src/app/[lang]/not-found.tsx`
  (`users/[id]/page.tsx:25`; `projects/[id]/page.tsx:26`). Diuji dengan id palsu: shell admin
  hilang seluruhnya, muncul "Page not found" dengan tombol "Back to home" + "Back to
  dashboard" — dua jalan keluar yang salah untuk seorang admin.
- `VERIFIED` Nilai panjang: judul temuan dan nama model dipotong; email panjang di topbar
  memakai `truncate` (`layout.tsx:52`); judul proyek `max-w-36 lg:max-w-64 truncate`
  (`projects/page.tsx:119-125`). Hanya sebagian yang punya `title` (stage aktif
  `projects/page.tsx:145`, tanggal relatif `projects/page.tsx:200`); judul temuan tidak.
- `VERIFIED` Angka besar diformat locale-aware: `141,499` (en) vs `141.499` (id), tanggal
  `3 Dec 2026, 00:41` vs `3 Des 2026, 00.41` (`format.ts:3-11`; screenshot EN vs ID).
- `JUDGMENT` Empty state yang baik menjawab "mengapa kosong" dan "apa langkah berikutnya".
  Komponen `EmptyState` sudah mendukung `description` + `action`, tetapi sebagian pemakaian
  hanya mengirim `title` (Users/Projects/Audit), sehingga kehilangan kesempatan itu.

---

## 8. Aksesibilitas (WCAG 2.2 & ARIA APG)

### Takeaway
Fokus keyboard terlihat, `prefers-reduced-motion` dihormati, dan struktur heading benar.
Masalah utamanya: 14–30 tab stop untuk satu chart, status sort tidak diumumkan, target sentuh
di bawah 24px, dan dua objek grafis penting di bawah 3:1.

### Temuan
- `VERIFIED` Setiap kolom chart adalah `role="img" tabIndex={0}` dengan `aria-label`
  "YYYY-MM-DD: total" (`page.tsx:176-183`; `usage/page.tsx:94-101`). Overview punya 41 tab
  stop, 14 di antaranya chart (diukur). Tidak ada roving tabindex/arrow keys; APG
  merekomendasikan satu tab stop untuk komponen komposit dan navigasi panah di dalamnya.
- `VERIFIED` Chart tidak punya alternatif tekstual/tabel: `aria-label` per kolom hanya
  menyebut total, bukan split prompt/completion; tidak ada ringkasan "total 14 hari" atau
  tabel data tersembunyi.
- `VERIFIED` Tidak ada `aria-sort` pada header yang bisa diurutkan (`sort-header.tsx:30-44`),
  sehingga status urutan tidak tersedia untuk screen reader. Lihat APG Table Pattern
  [Source](https://www.w3.org/WAI/ARIA/apg/patterns/table/).
- `VERIFIED` Kontras grafis: segmen completion vs kartu 2.64:1 (light) / 1.99:1 (dark) —
  di bawah 3:1 untuk objek grafis yang diperlukan
  [Source](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- `VERIFIED` Kontras teks lolos: header tabel 7.38:1, badge Developer 6.0:1, badge Admin
  5.97:1 (dihitung dari komposit 15% di atas kartu), muted-foreground di atas kartu jauh di
  atas 4.5:1. Yang gagal bukan teks, melainkan pembeda antar-badge: latar Admin vs Developer
  1.00:1.
- `VERIFIED` Target sentuh: link email di baris tabel tinggi **20px** (diukur di 390px);
  tombol/select 32px; item nav mobile 53px. WCAG 2.2 SC 2.5.8 menetapkan minimum 24×24 CSS
  px [Source](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Link
  email adalah link mandiri (bukan inline dalam kalimat), jadi pengecualian "inline" tidak
  berlaku.
- `VERIFIED` Fokus terlihat: `.admin-shell a/button/select/input:focus-visible` outline 2px
  `--ring` + offset (`admin.css:540-547`); chart kolom punya outline sendiri
  (`admin.css:356-360`). Namun outline pada kolom chart membingkai seluruh tinggi kolom
  (156px) termasuk area kosong — terlihat janggal (`shot-chart-tooltip-clip.png`).
- `VERIFIED` `prefers-reduced-motion: reduce` mematikan animation/transition di seluruh
  `.admin-shell` (`admin.css:569-577`) — sesuai.
- `VERIFIED` Tooltip chart muncul hanya saat hover/focus dan hilang saat pointer/fokus pergi
  (`admin.css:330-354`), jadi tidak *hoverable* dan tidak *persistent*; WCAG 2.2 SC 1.4.13
  (AAA) mensyaratkan konten hover dapat di-dismiss, di-hover, dan bertahan.
- `VERIFIED` Tidak ada `aria-live`/`role="status"` di console; setiap filter/sort/pagination
  adalah navigasi halaman penuh, jadi pembacaan ulang bergantung pada screen reader
  mengumumkan pergantian halaman (bukan status message).
- `VERIFIED` Landmark: `<main id="main">` membungkus sidebar + konten pada mode admin
  (`src/app/[lang]/layout.tsx:109-126`), sehingga "Skip to content" melompat ke navigasi.
- `VERIFIED` Grafik memakai warna sebagai satu-satunya pembeda prompt vs completion
  (dua hue dari ramp yang sama). Legenda ada, tetapi tanpa pola/tekstur; SC 1.4.1 Use of
  Color relevan untuk pembaca low-vision/buta warna, dan kasus terburuknya adalah
  "completion" yang nyaris menyatu dengan latar.
- `JUDGMENT` 10px untuk label chart dan sumber skor berada di bawah ambang baca nyaman;
  tidak melanggar WCAG (tidak ada minimum ukuran font), tetapi menjadi beban pada layar
  1440 yang teks utamanya 13px.

---

## 9. Perilaku responsif

### Takeaway
Nav 3×2 dan kolom progresif adalah perbaikan yang tepat dan bekerja. Yang belum selesai:
grid KPI memilih 1 kolom di sebagian besar ponsel, tiga tabel masih overflow di dalam
kartunya pada 390px, dan chrome memakan hampir dua layar sebelum konten pertama.

### Temuan
- `VERIFIED` Nav mobile `grid-cols-3` dengan ikon di atas label, aktif = pil penuh
  (`admin-nav.tsx:35, 45`; `admin.css:23-27`). Diukur: nav 348×119px, tiap sel 113×57px —
  target sentuh memadai (`shot-overview-dark-390.png`).
- `VERIFIED` KPI overview: `grid-cols-1` lalu `min-[420px]:grid-cols-2`
  (`page.tsx:147`); Usage: `grid-cols-1 min-[420px]:grid-cols-3` (`usage/page.tsx:66`).
  Di 390/393/414px (ponsel umum) hasilnya **satu kolom**, jadi 6 kartu KPI = 6 baris penuh
  sebelum chart pertama; di 420px langsung 2 kolom. Breakpoint 420 tampak dipilih untuk
  menghindari kartu sempit, tetapi menghasilkan lompatan tata letak yang tidak perlu.
- `VERIFIED` Pada 390px, tiga tabel masih lebih lebar dari kartunya: Security 388 vs 347,
  Projects 367 vs 347, Usage 369 vs 347 (diukur `scrollWidth` vs `clientWidth`). Halaman
  sendiri tidak overflow (390 = 390), tetapi tabel butuh scroll horizontal di dalam kartu
  tanpa petunjuk visual.
- `VERIFIED` Tinggi konten pertama di 390: logo (24) + nav 2 baris (118) + topbar (56) +
  judul + subtitle + pemilih rentang ≈ 470px sebelum KPI pertama — lebih dari separuh layar
  844px untuk chrome (`shot-overview-dark-390.png`).
- `VERIFIED` Tabel Users di 390 memuat 2 kolom (Email, Role) + ringkasan "• today · 0 Projects"
  (`shot-users-dark-390.png`), dan Audit memindahkan waktu ke bawah Action — kedua pola ini
  bekerja dan tidak perlu diubah.
- `JUDGMENT` Menaruh pemilih rentang di baris judul (sudah dilakukan) tetapi menyembunyikan
  topbar email pada mobile akan menghemat satu blok; email admin jarang perlu terlihat
  terus-menerus.
- `JUDGMENT` Pada layar 1440×1000 (target desktop), tinggi konten efektif ~736px setelah
  topbar; overview butuh 4 layar scroll untuk mencapai tabel. Memadatkan paruh atas (chart
  lebih pendek, KPI 6 kolom mulai `xl` bukan `2xl`) akan menaikkan jumlah insight per layar.

---

## 10. Inkonsistensi label, copy, dan encoding (daftar periksa)

### Takeaway
Sebagian besar label akurat; yang bermasalah adalah label yang **tidak menyebut satuan,
denominator, atau jendela waktu**, plus sisa copy dari iterasi sebelumnya.

### Temuan
- `VERIFIED` "Critical findings 0" pada overview menghitung seluruh riwayat tanpa jendela
  waktu (`admin-data.ts:1052-1062`), padahal berada di samping pemilih 7/30/90 hari.
- `VERIFIED` Stat "Average security score" tanpa `n`/denominator (`page.tsx:83`;
  `admin-data.ts:128-140`).
- `VERIFIED` Stat token berlabel "Last 30 days" tanpa kata "tokens" (`page.tsx:86`);
  `statTokens` ("Tokens in 30 days") tidak terpakai lagi (`en.json:360`, `id.json:360`).
- `VERIFIED` "Projects by stage" bukan funnel dan urutannya alfabetis; proyek tanpa tahap
  diberi label "All stages complete" (`admin-data.ts:1024-1041`; `page.tsx:282`).
- `VERIFIED` Halaman Security default rentang "All"/seluruh riwayat
  (`security/page.tsx:30`), Audit default 30 hari (`audit/page.tsx:37`), Users token default
  30 hari tanpa kontrol (`admin-query.ts:35`), Overview default 30 hari
  (`page.tsx:38`). Empat halaman, tiga perilaku default berbeda.
- `VERIFIED` `colTokens` = "Tokens (30 days)" tetap benar untuk Users karena jendelanya
  memang dipatok 30 hari (`users/page.tsx:113`), tetapi label yang sama dipakai di Usage
  untuk kolom "total" pada tabel per-source (`usage/page.tsx:166`) sehingga terbaca seolah
  halaman Usage punya kontrol 30 hari (tidak ada).
- `VERIFIED` Audit "Target" menampilkan teks link generik "Projects" / "User"
  (`audit/page.tsx:141-158`), bukan nama entitas — 6 baris berturut-turut bisa berbunyi sama.
- `VERIFIED` Audit "Details" menampilkan chip `key=value` mentah: `provider=credentials`,
  `type=sbom`, `projectId=cmuq…` (`audit-details.tsx:8-29`; `shot-audit-light-1440.png`).
  Untuk pembaca non-teknis ini terbaca seperti debug dump, bukan data yang disunting.
- `VERIFIED` Detail proyek: status revisi memakai `humanize(revision.status)` sehingga tetap
  Inggris ("in progress") walau UI Indonesia (`projects/[id]/page.tsx:14-16, 307`); tipe
  deliverable dan template juga di-humanize, bukan diterjemahkan.
- `VERIFIED` "Chats / messages 9 / 66" pada detail user (`users/[id]/page.tsx:74`) memakai
  garis miring tanpa penjelasan; pembaca harus menebak mana pembilang.
- `VERIFIED` `dict.admin.ownerActivity` ("Owner activity") tidak dipakai di mana pun — sisa
  copy.
- `JUDGMENT` Judul "Needs attention" dengan angka 10 yang menjumlah kategori tumpang tindih
  (`page.tsx:214`) adalah contoh paling merugikan dari "angka tanpa definisi": ia terlihat
  seperti jumlah pekerjaan, padahal bukan.

---

## 11. Prioritas perubahan (nilai vs biaya, tanpa fitur produk baru)

Urutan di bawah hanya menyentuh CSS, markup, dan copy. Tidak ada perubahan skema data atau
alur produk.

### P0 — biaya kecil, nilai langsung terasa
1. **Perbaiki dua meter yang tidak pernah menggambar.** `.admin-score-bar` dan
   `.admin-rank-bar` butuh `display:block` (atau jadikan track `flex`). Satu deklarasi CSS
   mengembalikan dua encoding data (`admin.css:468-481, 520-538`). Bukti: lebar 0px terukur.
2. **Selaraskan chart dengan rentangnya.** Selalu query 14 hari untuk chart overview, atau
   ikat chart ke `days` dan ubah judulnya; tambahkan satuan ("tokens") di judul dan KPI
   (`page.tsx:40, 68-75, 86`).
3. **Beri angka konteks.** `n=` pada average score, "dari X proyek", dan definisi
   "Needs attention" (atau ganti dengan 4 baris tanpa total) (`page.tsx:83, 214`).
4. **Perbaiki urutan & label tahap.** Urutkan funnel menurut `orderIndex`, terjemahkan nama
   tahap lewat `dict.stages.<code>.name`, dan ubah label "All stages complete" agar tidak
   menyerap proyek tanpa tahap (`admin-data.ts:1039`; `page.tsx:282`).
5. **Ekspos status sort.** `aria-sort` + teks sr-only di `SortHeader`
   (`sort-header.tsx:30-44`).
6. **Ratakan kanan kolom angka** dan pakai `tabular-nums` konsisten (`admin.css:214-231`).
7. **Bedakan peran.** Ganti varian badge admin/developer agar berbeda hue atau tambahkan
   penanda teks; samakan warna "low severity" dengan aturan token (`--info`, bukan green)
   (`admin-labels.ts:100`, `security/page.tsx:50`).
8. **Hilangkan "—" ganda-arti** di kolom temuan proyek: "0" untuk bersih, "Not scanned"
   untuk belum discan (`projects/page.tsx:177-197`).
9. **Cegah kliping di 1440.** Di `xl`, jadikan dua tabel paruh bawah satu kolom penuh, atau
   sembunyikan kolom sekunder sampai tabel muat (`page.tsx:298-345`).
10. **Target sentuh & zoom iOS.** Jadikan seluruh baris tabel bisa diklik (stretched link)
    atau beri padding vertikal; naikkan font input filter ke ≥16px pada mobile
    (`admin.css:208-231`; `filter-bar.tsx:45`).
11. **Pertahankan sort saat filter diterapkan.** Tambahkan hidden `sort`/`dir` di
    `FilterBar` (`filter-bar.tsx:22`).
12. **404 & loading yang sadar konteks.** `not-found.tsx` khusus admin + `loading.tsx`
    dengan skeleton dan `role="status"` (meniru `dashboard/loading.tsx`).
13. **Perbaiki tooltip chart**: render di luar `overflow:hidden` atau gunakan label nilai
    permanen; sertakan split prompt/completion (`admin.css:57-65, 330-354`;
    `page.tsx:179`).

### P1 — biaya sedang, nilai struktural
14. **Satu pola chart yang aksesibel**: satu tab stop + panah kiri/kanan, ringkasan teks,
    dan tombol "lihat tabel" berisi angka yang sama. Ini sekaligus menghapus 14 tab stop.
15. **Filter yang terlihat**: chip filter aktif dengan tombol hapus, satu tombol Reset
    ber-border, dan penghitung hasil ("12 hasil") yang diumumkan (`filter-bar.tsx`).
16. **Audit yang bisa dibaca**: link Target memakai nama entitas; Details dirender sebagai
    daftar `key: value` berlabel manusiawi dengan disclosure untuk JSON mentah
    (`audit/page.tsx:141-162`; `audit-details.tsx`).
17. **Header halaman yang konsisten**: judul + count + aksi utama + rentang, plus pengalih
    tema di topbar; hapus duplikasi "Admin console"/"Konsol admin" (`page.tsx:135`;
    `layout.tsx:46`).
18. **Satu komponen empty state** untuk semua halaman, selalu dengan sebab + langkah
    berikutnya (`page.tsx:336`; `usage/page.tsx:147`; `projects/[id]/page.tsx:246`).
19. **Redam border permukaan**: turunkan `--border` untuk kartu/input (4.85:1 → ~1.5–2:1),
    sementara pemisah baris tabel (2.13:1) sudah tepat dan tidak perlu diubah
    (`globals.css:47-60`; `admin.css:57-65, 227-231`).

### P2 — biaya lebih besar, butuh keputusan desain
20. **Overview berbasis pertanyaan**: modul "Apa yang butuh tindakan?", "Apakah pemakaian
    naik?" dengan delta vs periode sebelumnya dan denominator. Ini menyentuh query, bukan
    hanya CSS.
21. **Kurangi warna dekoratif** pada ikon KPI; sisakan primary + skala severity supaya warna
    kembali bermakna.
22. **Rombak paruh bawah overview** menjadi satu tabel penuh + satu panel, bukan dua kartu
    setengah lebar yang memaksa kliping.

---

## 12. Verifikasi, penilaian, dan celah

### Terverifikasi dari kode dan/atau pengukuran
- Meter skor dan bar ranking 0px (`admin.css:468-481, 520-538`; diukur).
- Chart 14 hari vs query `days` (7 hari → 7 kolom nol) (`page.tsx:40,68`; diukur).
- Rentang hanya memengaruhi token + top users (`page.tsx:44-86`; `admin-data.ts:1052`).
- Label KPI tanpa satuan/denominator (`page.tsx:83-86, 214`).
- Funnel alfabetis, bukan pipeline; `NULL` = "All stages complete"
  (`admin-data.ts:1024-1041`).
- Nama tahap tidak diterjemahkan di `/id` (diukur via DOM).
- Badge Admin/Developer nyaris identik; low severity hijau vs token "never green"
  (`admin-labels.ts:100`; `security/page.tsx:50`; `globals.css:54`).
- Kliping tabel 713px dalam kartu 554px di 1440 (diukur).
- Tooltip chart terpotong di tepi kartu (foto).
- Tanpa `aria-sort`; 41 tab stop, 14 dari chart (diukur).
- Kontras segmen chart 2.64:1 / 1.99:1 (diukur).
- Link baris tabel 20px; input filter 12px (diukur).
- Tiga tabel overflow di 390px (388/367/369 vs 347, diukur).
- 404 detail melempar keluar dari shell admin (diuji).
- Tidak ada `loading.tsx` di subtree admin (struktur file).

### Penilaian (judgment) yang tidak bisa dibuktikan sebagai bug
- Sidebar dark menyatu dengan konten; border kartu 4.85:1 terlalu kuat untuk hairline
  permukaan.
- Topbar terlalu kosong; tidak ada konteks halaman.
- Kepadatan 13/11/10px terlalu kecil untuk pembaca insidental.
- Ikon KPI berwarna dekoratif; "Projects in progress" hijau menyiratkan sehat.
- Paruh bawah overview sebaiknya satu kolom.
- Breakpoint 420px untuk KPI terlalu tinggi untuk ponsel 390–414px.
- Chip filter aktif lebih baik daripada mengandalkan nilai select.

### Celah / belum terjawab
- **Perilaku loading nyata** tidak diukur pada koneksi lambat; kesimpulan "tanpa indikator"
  berasal dari tidak adanya `loading.tsx`/Suspense, bukan dari pengukuran waktu.
- **Data historis temuan**: apakah `security_findings` menumpuk antar-scan (sehingga daftar
  bisa memuat temuan lama) tidak diverifikasi; `securitySubtitle` mengklaim "scan terakhir".
  Ini memengaruhi apakah label "Findings" berarti "temuan aktif".
- **Kepadatan data nyata** hanya 5 user / 6 proyek / 3 temuan, jadi klaim tentang tabel
  panjang (mis. header hilang saat scroll, kolom sempit) adalah prediksi dari CSS, bukan
  observasi.
- **Zoom 200%** belum diuji secara visual; secara struktur layout runtuh ke breakpoint
  mobile sehingga kemungkinan besar reflow terpenuhi, tetapi tidak dikonfirmasi.
- **Perilaku screen reader nyata** (NVDA/VoiceOver) tidak diuji; temuan ARIA berasal dari
  markup dan snapshot aksesibilitas.
- **Instance produksi** tidak diperiksa; semua bukti dari instance lokal yang menjalankan
  mode `adminOnly`. Bila produksi memakai lebar/zoom berbeda, temuan kliping 1440 bisa
  bergeser.
