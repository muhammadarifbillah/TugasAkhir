# Plan perbaikan konsol admin FUSE

Basis: `reports/Analisis role admin FUSE.md`, sesi verifikasi 4 Des 2026 (620 test lulus, migrasi `sessionVersion` terpasang), dan `DESIGN-BLUEPRINT.md` (Archivo, primary `#2f5e9e`, stage temper, radius 6/8/12, tema terang dan gelap).

Design Read: konsol admin internal read-only untuk operator FUSE, memakai sistem token produk sendiri, dial **ENERGY 1 / RHYTHM 2 / MOTION 1**. Alasannya: ini alat kerja padat data, bukan halaman pemasaran, jadi hierarki tenang dan gerak seperlunya. RHYTHM 2 karena daftar (users, projects, security, usage, audit) memang satu pola tabel, sementara overview dan dua halaman detail sudah berbeda komposisi.

Urutan kerja: Bagian A dulu (menutup risiko), lalu Bagian B (UI dan layout). Setiap item berdiri sendiri dan bisa diverifikasi sendiri.

---

## Bagian A: menutup risiko yang tersisa

### A1. Cek Origin pada unduhan ekspor (CSRF)
Sekarang: `POST /admin/export/download` hanya butuh cookie sesi, jadi situs lain bisa memicu unduhan dan menulis baris audit dengan alasan palsu.

- File: `src/app/[lang]/admin/(panel)/export/download/route.ts`
- Ubah: tolak 403 kalau header `origin` ada dan host-nya bukan host request; kalau `origin` tidak ada (klien non-browser), izinkan hanya bila `sec-fetch-site` kosong atau `same-origin`.
- Terima: POST dari origin lain menghasilkan 403 dan tidak menulis audit; POST dari halaman konsol tetap menghasilkan CSV.

### A2. Allowlist route auth di instance admin
Sekarang: `/api/**` diblokir kecuali seluruh `/api/auth/*`, sehingga `POST /api/auth/register` ikut terbuka di port admin.

- File: `src/proxy.ts`
- Ubah: ganti pengecualian `/api/auth/` dengan daftar path yang benar-benar dipakai konsol: `auth/session`, `auth/providers`, `auth/csrf`, `auth/callback/*`, `auth/signout`.
- Terima: di 3001 `POST /api/auth/register` 404, `auth/session` 200, login/logout jalan; di 3000 register tetap jalan.

### A3. Bukti pencabutan sesi
Sekarang: logika banding `sessionVersion` ada di dalam callback `jwt`, belum punya test.

- File baru: `src/lib/session-version.ts` berisi satu fungsi murni (token belum punya versi = terima, versi sama = terima, beda = tolak).
- File: `src/auth.ts` memakai fungsi itu; `src/lib/session-version.test.ts` menguji tiga kasus.
- Terima: test lulus; komentar di `auth.ts` tetap menyebut SQL pencabutan. Batas: test membuktikan perbandingan, bukan pembacaan DB. Verifikasi ujung ke ujung butuh login akun non-admin (langkah manual di catatan).

### A4. Rate limit login: bukti untuk `rateLimitedAny`
- File: `src/lib/rate-limit.test.ts`
- Tambah: kasus bucket email mentok lebih dulu, bucket IP mentok lebih dulu, dan bucket yang tidak terkait tidak terpengaruh.
- Terima: test baru lulus tanpa mengubah implementasi.

### A5. Catatan operasional yang masih menggantung
- File: `reports/Analisis role admin FUSE.md`, bagian catatan.
- Isi: (1) rate limit in-memory, reset saat restart, hanya benar untuk satu instance; (2) kolom IP kosong kecuali `TRUSTED_PROXY=1`; (3) SQL pencabutan sesi; (4) MFA ditunda beserta alasan dan syarat desainnya (enrolment, recovery, uji ulang alur auth).
- Terima: satu halaman, tanpa kode.

Tidak dikerjakan: index gabungan `(userId, action, createdAt)` untuk dedupe `VIEW_ADMIN`. Index `userId` dan `(action, createdAt)` sudah ada dan cukup sampai tabel audit berukuran ratusan ribu baris.

---

## Bagian B: UI dan layout

Temuan diurutkan menurut aturan antislop. Setiap perbaikan menyebut file dan cara membuktikannya.

### B1. Em dash sebagai placeholder (R-02, hard gate)
Tersebar di 9 file: `admin/(panel)/page.tsx`, `users/page.tsx`, `users/[id]/page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx`, `security/page.tsx`, `usage/page.tsx`, `audit/page.tsx`, dan `components/admin/audit-details.tsx`. Semuanya pola fallback untuk nilai kosong yang dicetak sebagai em dash.

- Ubah: satu key baru `admin.noValue` (en `None`, id `Tidak ada`), dipakai untuk sel kosong; untuk skor pakai key yang sudah ada bila ada, kalau tidak `noValue`.
- Terima: `grep` em dash di `src/app/[lang]/admin` dan `src/components/admin` kosong, jumlah key en dan id sama.

### B2. Target sentuh 44px (R-03)
`filterInputClass` memakai `h-8` (32px) dan tombol filter `size="sm"`.

- File: `src/components/admin/filter-bar.tsx`
- Ubah: `h-11 text-sm sm:h-9 sm:text-xs` pada input, tombol submit dan reset `className="min-h-11 sm:min-h-9"`.
- Terima: di 390px semua kontrol terukur minimal 44px, tidak ada overflow horizontal.

### B3. Kursor pada kontrol (R-39)
Tombol bawaan Tailwind v4 memakai kursor default.

- File: `src/components/admin/admin.css`
- Tambah satu aturan dasar: `a[href], button:not(:disabled), select, summary` = `cursor-pointer`; `:disabled` = `not-allowed`.
- Terima: tombol Sign out, Apply, Reset, Download menampilkan kursor tangan.

### B4. Semantik heading (R-39)
`h1` memuat badge di dalamnya, jadi nama aksesibelnya "Users5", "Projects6", "Audit log92", "admin@shieldforge.localAdmin".

- File: `users/page.tsx:47`, `projects/page.tsx:41`, `security/page.tsx:57`, `audit/page.tsx:56`, `users/[id]/page.tsx:46`, `projects/[id]/page.tsx:59`
- Ubah: pindahkan `.admin-count` dan badge role menjadi saudara `h1` di dalam pembungkus yang sama; `h1` hanya berisi teks judul.
- Terima: `document.querySelector('h1').textContent` bersih di enam halaman.

### B5. Enam warna statistik tanpa hierarki (R-29, R-01)
Overview mewarnai setiap tile dengan hue berbeda (primary, info, success, warning, danger) sehingga tidak ada yang menonjol.

- File: `src/app/[lang]/admin/(panel)/page.tsx:81-110`, plus tiga tile di `usage/page.tsx:53-57` (prompt, completion, total diberi tiga hue padahal tidak ada beda makna).
- Ubah: semua tone jadi `primary` (satu aksen); tile `critical` memakai `danger` hanya saat nilainya lebih dari 0. Warna jadi sinyal, bukan dekorasi. Tile severity di `security/page.tsx` tetap berwarna karena di sana hue memang skala status.
- Terima: overview hanya memakai aksen primary plus merah saat ada temuan kritis; angka lain tetap terbaca.

### B6. Affordance palsu pada tile statistik (R-39)
`.admin-stat:hover` mengangkat tile yang bukan tautan di overview.

- File: `src/components/admin/admin.css:87`
- Ubah: batasi hover lift ke `a.admin-stat` (dipakai di security/usage), bukan `div.admin-stat`.
- Terima: hover di overview tidak menggeser tile, hover di tile tautan tetap.

### B7. Tidak ada error state (R-27)
Panel punya `loading.tsx` tetapi tidak punya `error.tsx`, jadi kegagalan query jatuh ke error global.

- File baru: `src/app/[lang]/admin/(panel)/error.tsx` (client) dengan judul, satu kalimat, tombol `reset()`, memakai `dict.admin` + key baru `loadFailed`, `retry`.
- Terima: halaman error tampil saat query dipaksa gagal, tombol retry memuat ulang segmen.

### B8. Chart 14 tab stop (R-32)
Setiap batang punya `tabIndex={0}` dan `role="img"`, jadi keyboard user harus melewati 14 elemen.

- File: `page.tsx:184-225`
- Ubah: bungkus dengan `<figure>` dan satu `figcaption` ringkas (total dan hari puncak); batang jadi `aria-hidden` tanpa `tabIndex`; tambahkan tabel `sr-only` 14 baris berisi hari dan token sebagai sumber nilai.
- Terima: chart hanya satu titik fokus, pembaca layar tetap mendapat semua nilai.

### B9. Tipografi label filter (R-06)
Label filter 11px uppercase dengan tracking 0.1em, di bawah lantai 12px blueprint.

- File: `filter-bar.tsx:38`
- Ubah: `text-xs font-medium tracking-normal normal-case`; nilai input tetap 12px ke atas. `admin-stat-label` naik ke 12px, uppercase dipertahankan karena berfungsi sebagai label metrik yang berulang.
- Terima: label terbaca pada 1440px dan 390px, dan pasangan warna yang dipakai (muted-foreground di atas card) tetap lolos pemeriksaan kontras yang sudah ada.

### B10. Dua bahasa ikon (R-08)
Halaman ekspor memakai panah teks `→` dan `←`, sementara navigasi memakai ikon lucide.

- File: `src/app/[lang]/admin/(panel)/export/page.tsx:36,63`
- Ubah: `ChevronRight` dan `ArrowLeft` ukuran 16, `aria-hidden`.
- Terima: tidak ada lagi glyph panah teks di halaman ekspor.

### B11. Empty state tanpa jalan keluar (R-27)
Saat filter tidak menghasilkan baris, `EmptyState` hanya menampilkan judul.

- File: `users/page.tsx:103`, `projects/page.tsx`, `audit/page.tsx`, `security/page.tsx` (pola sama)
- Ubah: isi `description` (key baru `noMatch`) dan `action` tautan "Reset filter" ke `basePath`.
- Terima: filter mustahil (mis. `role=admin&projects=none`) menampilkan penjelasan dan tautan reset yang berfungsi.

### B12. Verifikasi tema dan lebar (R-34, R-03)
Bukan perubahan kode, tapi syarat selesai:

- 1440x900 dan 390x844, tema terang dan gelap, untuk 8 halaman admin.
- Tidak ada overflow horizontal, tidak ada teks terpotong, tidak ada error konsol.
- Semua kontrol diklik satu per satu: 6 nav, rentang 7/30/90, submit dan reset filter, sort header, pager, tautan detail, form ekspor (alasan pendek dan valid), Sign out.

---

## Kriteria selesai

- `npx tsc --noEmit` dan `npx eslint` pada `src/app/[lang]/admin`, `src/components/admin`, `src/auth.ts`, `src/proxy.ts` bersih.
- `npx vitest run --no-file-parallelism` lulus (620 test lama plus test A3 dan A4).
- `npm run check:dictionaries` melaporkan key yang sama di en dan id.
- Delivery Gate antislop dijalankan dan dilampirkan sebagai laporan PASS per item. Item yang tidak relevan ditandai N/A dengan alasan, bukan PASS palsu.

## Di luar lingkup

- MFA, ubah role, suspend, hapus user, reset API key. Konsol tetap read-only.
- Desain ulang shell, font baru, atau pustaka chart baru.
- Redis atau store terpusat untuk rate limit.
