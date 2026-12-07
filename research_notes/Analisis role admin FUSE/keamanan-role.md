# Desain, Enforcement, dan Tata Kelola Role Admin FUSE

Catatan ini disusun dari pembacaan kode (read-only) pada working tree `C:\Users\Arif\Downloads\TugasAkhir`, commit terakhir `b4461e1`, dengan dev server berjalan. Tidak ada kode, konfigurasi, database, atau migrasi yang diubah; tidak ada uji destruktif atau upaya eskalasi hak akses. Konvensi sitasi: fakta kode ditulis sebagai `path:baris` (dapat diverifikasi langsung), fakta standar memakai URL. Setiap sub-bab memisahkan **observasi langsung dari kode** (Cited Findings) dan **inferensi** (Inferences); hal yang tidak dapat dipastikan masuk Gaps.

Versi rujukan yang dipakai: OWASP ASVS 5.0 (final, 2025; dokumen `5.0/en` di repo ASVS, diakses Desember 2026), OWASP Authorization Cheat Sheet (revisi master, mengacu OWASP Top 10:2025 A01), OWASP Top 10:2025, NIST SP 800-53 Rev. 5 (Sep 2020, termasuk pembaruan s.d. 2026), ISO/IEC 27001:2022 Annex A, Auth.js v5 (`next-auth 5.0.0-beta.32`), Next.js 16.3.1, Prisma 7.9.1.

Ringkasan lima temuan yang paling material (rincian di bawah): (1) role **tidak** disimpan di JWT sehingga demosi langsung berlaku — ini desain yang benar; (2) enforcement admin hanya ada di satu layout, sementara setiap page admin tidak memeriksa apa pun sendiri; (3) gerbang `ADMIN_ONLY` tidak mencakup `/api/**` sehingga instance 3001 secara teknis melayani seluruh API aplikasi, bukan "hanya konsol"; (4) tidak ada satu pun aksi admin yang tercatat di audit — termasuk ekspor CSV dan logout dari konsol; (5) tidak ada mekanisme pencabutan sesi, MFA, rate limit login, maupun pemisahan tugas auditor vs operator.

## 1. Dari mana role dibaca, apakah JWT basi bisa mempertahankan akses admin, dan bagaimana instance admin diisolasi?

### Takeaway
Role **tidak pernah** masuk ke token. Otorisasi admin dilakukan dengan membaca kolom `users.role` dari Postgres pada setiap request halaman, sehingga JWT basi tidak bisa mempertahankan akses admin setelah demosi. Kelemahannya bukan pada token, melainkan pada *titik* pemeriksaan: hanya layout yang memeriksa, dan isolasi instance admin hanyalah kontrol saat development karena `ADMIN_ONLY` tidak memblokir `/api/**` dan instance 3001 tidak ada di stack produksi.

### Cited Findings

**Sumber role**
- Strategi sesi adalah JWT: `session: { strategy: "jwt" }` — `src/auth.ts:36`.
- Callback `jwt` hanya menyalin `token.sub`, `token.githubUsername`, dan (saat login GitHub) menyimpan token OAuth terenkripsi ke DB; **tidak ada** `token.role` — `src/auth.ts:122-149`.
- Callback `session` hanya menambahkan `session.user.id` dan `githubUsername` — `src/auth.ts:151-157`. Artinya `session.user.role` tidak pernah ada, dan tidak ada kode yang membacanya.
- Satu-satunya definisi role ada di DB: `role String @default("developer")` tanpa enum/CHECK — `prisma/schema.prisma:109`. Nilai `admin` hanya diberikan oleh seed (`prisma/seed.ts:128-155`, khususnya `140` dan `149`); tidak ada kode aplikasi lain yang menulis `role` (grep `updateUserRole`/`role: "admin"` hanya menemukan `prisma/seed.ts`).
- Pembanding role bersifat exact-match, tanpa trim/case-fold: `isAdmin(role) { return role === "admin" }` — `src/lib/admin.ts:14-16`, diuji dengan `"Admin"`, `" admin"`, `"administrator"`, `""` di `src/lib/admin.test.ts:6-10`.
- Pemeriksaan otoritatif di layout: `auth()` → jika tidak ada `session.user.id` redirect ke login; lalu `prisma.user.findUnique({ select: { role: true } })` dan `if (!isAdmin(user?.role)) redirect(...)` — `src/app/[lang]/admin/(panel)/layout.tsx:19-28`. Komentar kode menyatakan sendiri tujuannya: “a stale JWT can never keep admin access after a demotion” (`layout.tsx:22-23`).
- Halaman login admin memakai pemeriksaan yang sama dan me-redirect admin yang sudah login ke panel — `src/app/[lang]/admin/login/page.tsx:22-30`.
- Validasi ulang user yang dihapus: callback `jwt` melakukan `findUnique` ketika `trigger === "signIn" || !token.emailVerified`, dan `return null` bila baris user tidak ada — `src/auth.ts:124-133`.

**Isolasi instance admin**
- Flag instance: `adminOnly = process.env.ADMIN_ONLY === "1"` — `src/lib/admin.ts:8`.
- Gerbang di proxy: bila `adminOnly` dan path bukan admin → redirect ke `/{locale}/admin`; bila bukan `adminOnly` dan path admin → `404` teks “The admin console runs on its own instance.” — `src/proxy.ts:101-113`.
- Pola path admin: `/^\/[a-z]{2}\/admin(?:\/|$)/` — `src/lib/admin.ts:19-20`; locale yang tersedia hanya `["en","id"]` — `src/lib/i18n.ts:11`.
- Script instance kedua: spawn `npm run dev -p 3001` dengan `NEXT_DIST_DIR=.next-admin`, `ADMIN_ONLY=1`, `NEXTAUTH_URL=http://localhost:3001` — `scripts/dev-admin.mjs:9-17`; `distDir` membaca `NEXT_DIST_DIR` — `next.config.ts:26-28`.
- Matcher proxy: `["/((?!_next|api|favicon.ico|opengraph-image|.*\\..*).*)"]` — `src/proxy.ts:144-148`. Artinya seluruh `/api/**` **tidak pernah** melewati proxy, sehingga cabang `adminOnly` di atas tidak berlaku untuk API.
- Stack produksi hanya melayani `app:3000`: `Caddyfile` (`reverse_proxy app:3000`), `docker-compose.prod.yml`, `Dockerfile`, dan `DEPLOY.md` tidak memuat `admin`, `3001`, atau `ADMIN_ONLY` sama sekali (grep seluruh file tersebut nol hasil). `ADMIN_ONLY` juga tidak ada di `.env.example`.

### Inferences
- Karena role tidak ada di token, **demosi berlaku pada request halaman berikutnya** dan **promosi juga langsung berlaku**; tidak ada “role basi” dalam arti kriptografis. Ini memenuhi semangat ASVS 5.0 V8.3.2 (“changes to values on which authorization decisions are made are applied immediately”) — [ASVS V8](https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x17-V8-Authorization.md).
- Risiko yang tersisa bukan token, melainkan **layout-only enforcement**: seluruh page admin (`users`, `users/[id]`, `projects`, `projects/[id]`, `security`, `usage`, `audit`, `page.tsx`) tidak memanggil `auth()` atau `isAdmin` sendiri (diverifikasi: tidak ada `auth`/`prisma.user` di file-file page tersebut; data diambil lewat `src/lib/admin-data.ts`, kecuali `usage/page.tsx` yang memanggil `prisma` langsung). Pada App Router, layout yang sama tidak dirender ulang saat navigasi client-side antar halaman dalam group yang sama; payload RSC halaman baru tetap diambil. Karena itu, admin yang didemosi saat panel masih terbuka **kemungkinan** masih dapat membuka halaman lain di panel lewat navigasi internal sampai full reload. Ini inferensi dari perilaku layout caching Next.js, bukan hasil uji; perlu diverifikasi (lihat Gaps). Pagar yang pasti: reload penuh, dan route `export` selalu memeriksa DB sendiri.
- `src/lib/admin-data.ts` adalah modul data **tanpa** pemeriksaan otorisasi internal; ia aman hanya selama pemanggilnya adalah page yang sudah dijaga layout. Ini bertentangan dengan anjuran “enforce authorization rules at a trusted service layer” (ASVS 5.0 V8.3.1) dan “validate permissions on every request” — [OWASP Authorization Cheat Sheet](https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Authorization_Cheat_Sheet.md).
- Instance 3001 **tidak** “hanya melayani konsol”: karena matcher mengecualikan `api`, semua route `/api/**` (projects, keys, chat, export aplikasi, dsb.) tetap dilayani di 3001 dengan sesi yang sama. Komentar `src/lib/admin.ts:5-7` dan `src/proxy.ts:102` karena itu tidak akurat secara teknis.
- Cookie sesi tidak di-scope per port (RFC 6265): sesi developer yang login di `localhost:3000` juga sah di `localhost:3001`. Jadi di 3001, user non-admin bisa memakai API (bukan halaman admin). Dampaknya kecil selama 3001 tidak diekspos; menjadi besar bila instance admin dipublikasikan.
- CSRF lintas port tertahan oleh pemeriksaan `Origin` yang membandingkan `host` **termasuk port** — `src/lib/validate-csrf.ts:17-31`; jadi memindahkan request ke port lain tidak melewati proteksi CSRF route API yang memanggil `validateCsrfRequest`.
- Isolasi admin saat ini adalah **kontrol development-only**. Tidak ada bukti konfigurasi produksi yang menjalankan instance admin terpisah, sehingga Di produksi konsol admin tidak tersedia (konsisten dengan `404` di instance normal) — konsol hanya hidup di mesin developer.
- Karena `isAdminPath` hanya menerima locale dua huruf, penambahan locale tiga huruf (mis. `fil`) di masa depan akan **melewati** kedua gerbang sekaligus (`adminOnly` dan 404-di-3000) tanpa error.
- `!token.emailVerified` selalu benar karena `emailVerified` tidak pernah diset ke token, sehingga validasi ulang user berjalan pada setiap pemanggilan `auth()`. Efeknya benar (user terhapus langsung kehilangan sesi), tetapi mekanismenya **aksidental**: bila suatu saat `emailVerified` diisi ke token, pembatalan sesi untuk user terhapus berhenti tanpa ada yang menyadari.

### Gaps
- Perilaku pasti navigasi client-side setelah demosi (apakah payload RSC halaman benar-benar dirender tanpa layout) tidak diuji karena batasan read-only; perlu uji manual di devtools dengan dua akun.
- Tidak ada dokumentasi arsitektur yang menyatakan instance admin memang tidak untuk produksi; niat itu hanya tersirat dari `scripts/dev-admin.mjs`.

## 2. Route dan server action mana yang dilindungi, dan apakah setiap jalur data admin diperiksa di server?

### Takeaway
Delapan halaman panel dilindungi oleh satu layout; satu route handler (`/admin/export`) memeriksa sendiri; halaman login memang publik. Tidak ada server action admin yang tersisa selain `signOut`. Semua jalur data melewati `admin-data.ts` yang tidak menjaga dirinya sendiri, sehingga jaminan keamanan bergantung pada disiplin “setiap page berada di bawah layout”, bukan pada batas kepercayaan yang eksplisit.

### Cited Findings
- Daftar berkas admin lengkap: `login/page.tsx` (publik, di luar group `(panel)`), `(panel)/layout.tsx`, `(panel)/page.tsx`, `audit/page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx`, `security/page.tsx`, `usage/page.tsx`, `users/page.tsx`, `users/[id]/page.tsx`, dan `(panel)/export/route.ts`.
- Satu-satunya route handler admin: `src/app/[lang]/admin/(panel)/export/route.ts`; ia memeriksa sesi (`401`) lalu role dari DB (`403`) — baris `17-24`. Ini diperlukan karena route handler tidak mewarisi layout.
- Route handler lain di aplikasi tidak menyentuh data admin: tidak ada route `/api/admin/**` (hanya `api/...` biasa), dan `admin-data.ts` hanya diimpor oleh page admin (grep pemanggil).
- Server action di area admin hanya `signOut` inline di layout (`layout.tsx:53-58`) dan di halaman login (`login/page.tsx:46-52`); keduanya tidak melakukan operasi data dan tidak memerlukan cek role.
- UI/action perubahan role sudah tidak ada: tidak ada `use server` untuk mutasi role, tidak ada penulisan `role` di `src/`, sisa yang tertinggal adalah nilai enum `UPDATE_ROLE` (`prisma/schema.prisma:89`), label (`src/lib/admin-labels.ts:30,54,71`), preset link “role changes” (`(panel)/page.tsx:233-238`), query riwayat role (`src/lib/admin-data.ts:456-466`), dan filter audit.
- Page admin memanggil Prisma langsung tanpa lapisan API: `users/page.tsx:37`, `users/[id]/page.tsx:24`, `audit/page.tsx:40`, `security/page.tsx:29-33`, `usage/page.tsx:11-29`, `(panel)/page.tsx:42-64`.
- Query mentah memakai tagged template berparameter; `Prisma.raw` hanya untuk fragmen konstan (`SCORE_SQL`, `SCORE_SOURCE_SQL`, `SCANNED_SQL`) — `src/lib/admin-data.ts:143-161`; nilai dari query string masuk sebagai parameter (`ILIKE ${like}`, `p.status = ${status}`) — `admin-data.ts:186-222`.
- Normalisasi input query string: `q` dipotong 100 karakter, `page` dibatasi 10.000, `sort` harus ada di whitelist, `dir` hanya `asc|desc`, filter hanya key yang dideklarasikan — `src/lib/admin-query.ts:39-69`.
- ID yang tidak ada → `notFound()` (`users/[id]/page.tsx:25`), bukan pesan berbeda.
- Tidak ada `error.tsx`, `loading.tsx`, atau `actions.ts` di pohon `src/app/[lang]/admin`.

### Inferences
- Cakupan proteksi **lengkap untuk full page load**: setiap halaman panel berada di group `(panel)` sehingga layout berjalan, dan tidak ada halaman admin di luar group itu kecuali `login` (publik by design).
- Cakupan **tidak** lengkap untuk navigasi client-side di dalam panel (lihat Q1) dan untuk konsumsi ulang `admin-data.ts` dari konteks lain. Jika kelak ada route handler atau server action baru yang memanggil `userDetail()`/`auditRows()`, tidak ada pengaman yang otomatis.
- Tidak ada server action admin berarti permukaan CSRF untuk aksi admin saat ini nol; risiko CSRF hanya relevan pada route API aplikasi biasa.
- Risiko SQL injection pada query admin rendah: seluruh input pengguna masuk sebagai parameter, dan fragmen `Prisma.raw` adalah string konstan tanpa interpolasi.
- `notFound()` untuk ID tidak valid membuat enumerasi ID tidak memberi sinyal tambahan (semua ID `cuid`, tidak sekuensial).
- Karena role change hanya bisa lewat SQL, “admin” sekarang praktis **read-only console**; ini mengurangi risiko operasional tetapi memindahkan otorisasi perubahan role ke luar aplikasi (tidak ada jejak audit aplikasi sama sekali untuk perubahan role baru).

### Gaps
- Tidak ada uji otomatis yang memverifikasi bahwa setiap halaman baru di bawah `admin/` otomatis terlindungi. `src/lib/route-guards.test.ts` hanya memeriksa route API (rate limit + audit), bukan otorisasi admin; `src/lib/admin.test.ts` hanya menguji fungsi murni.
- Tidak dapat dipastikan (tanpa menjalankan) apakah Next 16.3.1 merender ulang layout pada navigasi; lihat Q1.

## 3. Apa yang bisa dibaca/diekspor admin; apakah ada secret, API key, PII, atau data lintas tenant?

### Takeaway
Admin dapat melihat **seluruh PII platform**: email, nama, username GitHub, alamat IP audit, daftar proyek, temuan keamanan beserta `file:line`, serta pemakaian token per user. Tidak ada secret yang terekspos: API key hanya versi masked, token OAuth GitHub dan ciphertext key tidak pernah di-`select`. Tidak ada batas tenant karena model datanya memang platform-wide; admin adalah “super viewer” untuk semua workspace.

### Cited Findings
**Yang ditampilkan/di-query**
- Daftar user: email, nama, role, jumlah proyek, token, `lastActive`, tanggal join, rasio key aktif — `src/lib/admin-data.ts:253-262`, dirender di `users/page.tsx:130-197`.
- Detail user: `email`, `name`, `role`, `createdAt`, `preferredLanguage`, `passwordHash` **hanya** dikonversi jadi boolean `hasPassword` (`admin-data.ts:377,481`), `githubUsername`, daftar key `{ providerCode, keyMasked, label, isActive, createdAt }` (`admin-data.ts:379-389`), model, jumlah chat/pesan, audit 20 baris (`admin-data.ts:449-454`), temuan keamanan 5 terbaru, usage, dan riwayat role (`admin-data.ts:456-466`).
- Detail proyek memuat `globalSpec` penuh (`admin-data.ts:713`) tetapi halaman hanya memakainya untuk skor (`projects/[id]/page.tsx:30`); isi `globalSpec` tidak dirender.
- Audit page menampilkan aktor, target, IP, dan `details` JSON — `audit/page.tsx:116-163`; `AuditDetails` merender nilai primitif (React meng-escape, tidak ada `dangerouslySetInnerHTML`).
- Halaman usage: agregat token per model, per source, dan rasio key aktif per provider — `usage/page.tsx:11-29`.

**Yang tidak diekspos**
- `UserApiKey.keyEncrypted` tidak pernah di-`select` (hanya `keyMasked`) — `prisma/schema.prisma:179-192` vs `admin-data.ts:380-387`.
- `User.githubAccessTokenEncrypted` dan `Account.access_token` tidak pernah di-`select` oleh kode admin; token GitHub hanya ditulis terenkripsi saat login (`src/auth.ts:135-147`).
- Tidak ada halaman admin yang menampilkan `AUTH_SECRET`, `ENCRYPTION_MASTER_KEY`, `DATABASE_URL`, atau key provider AI (`DEFAULT_AI_API_KEY`) — variabel tersebut hanya dibaca server-side (`src/auth.ts`, `src/lib/crypto.ts`).

**Ekspor CSV**
- Route: `src/app/[lang]/admin/(panel)/export/route.ts`; tiga tipe: `audit`, `users`, `projects` (`33-114`), batas 5.000 baris (`10-11`), nama file menyertakan tanggal (`116`), `cache-control: no-store` (`121`).
- Kolom audit: waktu, aksi, email aktor, IP, `JSON.stringify(details)` — `42-51`. Kolom user: email, nama, role, proyek, token, join, rasio key, last active — `60-81`. Kolom proyek: nama, owner, status, stage, skor, jumlah findings, status scan, update — `90-111`.
- Escaping CSV anti formula-injection (`= + - @ tab CR` diprefiks apostrof) dan quoting standar — `src/lib/admin-csv.ts:7-12`.

### Inferences
- Permukaan kebocoran terbesar bukan API key, melainkan **kombinasi email + IP + aktivitas** pada ekspor `type=audit`: itu cukup untuk profiling individu dan korelasi lintas pengguna, dan saat ini bisa diunduh tanpa jejak.
- `keyMasked` (contoh format `sk-proj-...a8f1`) tetap merupakan metadata sensitif: cukup untuk mengidentifikasi provider dan sebagian identitas key, tetapi tidak untuk autentikasi.
- “Cross-tenant” dalam arti ASVS 5.0 V8.4.1 tidak persis berlaku: aplikasi tidak memiliki model tenant/organisasi, hanya kepemilikan proyek per user; admin memang dimaksudkan melihat semua. Yang tidak ada adalah pembatasan **field-level** (V8.2.3) — misalnya seorang admin support tidak bisa melihat findings keamanan user lain. Semua atau tidak sama sekali.
- Karena `globalSpec` diambil utuh ke server component, bila kelak ada perubahan rendering yang menampilkan blob tersebut, ia bisa memuat prompt AI, ringkasan requirement, dan metadata internal — bukan secret, tetapi data internal user.
- Ekspor adalah `GET` tanpa token CSRF; `SameSite=Lax` mengizinkan top-level navigation membawa cookie, sehingga situs lain bisa memicu unduhan CSV bagi admin yang sedang login. Dampaknya rendah (responden tidak bisa membaca isi respons lintas origin), tetapi tetap merupakan aksi tanpa audit.

### Gaps
- Tidak diperiksa apakah `globalSpec`/`languagePlan` pernah memuat materi rahasia user (mis. isi `.env` yang diunggah ke studio); perlu sampling data nyata (tidak dilakukan karena read-only).
- Tidak ada klasifikasi data resmi (PII vs metadata) di repo, sehingga tidak bisa dinilai apakah retensi/redaksi yang ada “cukup” menurut kebijakan organisasi.

## 4. Seberapa lengkap audit trail; aksi mana yang tercatat, dan bisakah audit dirusak?

### Takeaway
Audit trail mencatat aksi **pengguna biasa** dengan cukup rapi, tetapi **nol** aksi admin: membuka halaman, memfilter, dan mengunduh CSV tidak menghasilkan baris audit, dan logout dari konsol melewatkan `LOGOUT` yang justru ditulis oleh header aplikasi utama. AuditLog adalah tabel Postgres biasa tanpa proteksi append-only, tanpa hash chain, dan aktor bisa menjadi `NULL` bila user dihapus; `writeAudit` juga menelan semua error.

### Cited Findings
- Penulis audit: `writeAudit(userId, action, details, ip)` → `prisma.auditLog.create`, seluruh exception ditelan (`catch {}`) — `src/lib/audit.ts:4-22`.
- Isolasi IP: hanya dipercaya bila `TRUSTED_PROXY === "1"`; jika tidak, `ipAddress` selalu `null` — `src/lib/audit.ts:31-45`. `.env.example:14` menyarankan `TRUSTED_PROXY="1"` untuk stack produksi di belakang Caddy.
- Skema: `AuditLog { id, userId?, action AuditAction, ipAddress?, details Json?, createdAt }`, indeks pada `userId`, `createdAt`, `(action, createdAt)`; relasi `user ... onDelete: SetNull` — `prisma/schema.prisma:501-513`. Tidak ada kolom `actorRole`, `targetType`, `requestId`, `hash`, atau `prevHash`.
- Enum menyediakan 21 aksi termasuk `LOGIN`, `LOGOUT`, `REGISTER`, `UPDATE_ROLE` — `prisma/schema.prisma:68-90`.
- Audit login sukses: provider `dev` (`src/auth.ts:77`), `credentials` (`src/auth.ts:111`), `github` (`src/auth.ts:147`). Login gagal tidak diaudit: `authorize` mengembalikan `null` sebelum `writeAudit` (`src/auth.ts:97-109`).
- `LOGOUT` ditulis di header aplikasi utama (`src/components/header.tsx:71,109`) tetapi **tidak** di dua `signOut` milik konsol admin (`(panel)/layout.tsx:53-58`, `login/page.tsx:46-52`).
- Guard statis `src/lib/route-guards.test.ts:77-89` mewajibkan setiap route mutasi punya `rateLimited*` dan `writeAudit`, atau terdaftar dengan alasan; daftar pengecualian ada di `16-38`. Tidak ada aturan serupa untuk halaman admin.
- Aksi admin yang ada saat ini: baca (GET) halaman dan ekspor. `export/route.ts` tidak memanggil `writeAudit` sama sekali.
- Riwayat role di UI dibaca dari `audit_logs` dengan filter `action = UPDATE_ROLE` dan `details.targetUserId` — `admin-data.ts:456-466`; karena tidak ada penulis baru, tabel itu akan kosong untuk perubahan setelah penghapusan UI.

### Inferences
- Kesenjangan audit yang paling relevan secara forensik: **akses ke PII dan ekspor PII tidak tercatat**. Bila terjadi penyalahgunaan oleh admin, tidak ada bukti siapa yang membuka detail user mana atau mengunduh CSV kapan.
- Tidak adanya audit login gagal menghilangkan sinyal brute force; dikombinasikan dengan tidak adanya rate limit login (Q5), percobaan password tak terbatas juga tak terlihat.
- AuditLog dapat diubah/dihapus oleh siapa pun yang memegang `DATABASE_URL` (satu kredensial DB dipakai seluruh aplikasi, `src/lib/prisma.ts:8-11`), atau oleh aplikasi sendiri lewat Prisma Client; tidak ada revoke `UPDATE/DELETE` di level DB, tidak ada WORM, tidak ada pengiriman ke SIEM. Ini tidak memenuhi NIST SP 800-53 Rev. 5 **AU-9** (Protection of Audit Information) — [NIST SP 800-53 Rev. 5](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final).
- `onDelete: SetNull` berarti menghapus user menghapus **atribusi** aktor pada seluruh riwayatnya (baris dan `details` tetap ada). Untuk audit yang tahan sengketa, aktor seharusnya disimpan sebagai snapshot (email + id) di `details`.
- `writeAudit` yang menelan error membuat audit bersifat best-effort; ini trade-off sadar (komentar `audit.ts:20`) tetapi bertentangan dengan AU-2/AU-9 bila audit dianggap kontrol wajib: kegagalan penulisan tidak memicu alert apa pun.
- Review audit (AU-6) saat ini manual dan hanya melihat 30 hari terakhir secara default (`admin/audit/page.tsx:33-39`, default `defaultDays: 30`), tanpa baseline, tanpa alert threshold, tanpa retensi terdokumentasi (AU-11).

### Gaps
- Tidak dapat diverifikasi apakah database produksi memakai role DB terbatas (hanya `INSERT` untuk tabel audit); tidak ada file migrasi/GRANT di repo yang menunjukkan hal itu.
- Tidak ada data audit nyata yang diperiksa (read-only, dan tidak menjalankan query ke DB).

## 5. Kesenjangan operasional: provisioning/deprovisioning, last-admin lockout, pencabutan sesi, MFA, rate limit, CSRF, kebocoran error, risiko dependensi/konfigurasi

### Takeaway
Tata kelola admin bergantung pada satu skrip seed dan akses SQL langsung. Tidak ada alur provisioning terukur, tidak ada pengaman “admin terakhir”, tidak ada pencabutan sesi, tidak ada MFA, dan login tidak di-rate-limit. Kontrol yang ada (CSP nonce, header keamanan, CSRF double-submit, rate limit in-memory untuk API) cukup baik untuk aplikasi biasa tetapi tidak dirancang untuk melindungi akun paling berkuasa di sistem.

### Cited Findings
- **Provisioning**: hanya `seedAdmin()`; email default `admin@shieldforge.local`, password dari `ADMIN_PASSWORD`, wajib di produksi (`throw` bila kosong), dan seed ulang hanya “memastikan” role tanpa menimpa password — `prisma/seed.ts:128-155` (`129`, `130-136`, `140`, `149`).
- **Deprovisioning**: tidak ada UI/aksi; hanya `UPDATE users SET role=...`. Tidak ada kolom `disabledAt`, `status`, atau `sessionVersion` di `User` (`prisma/schema.prisma:94-121`).
- **Last-admin lockout**: tidak ada pemeriksaan jumlah admin di mana pun (grep `role` hanya menemukan filter/query, bukan guard).
- **Pencabutan sesi**: strategi JWT, tanpa blocklist (tidak ada model `Session` yang dipakai; `session.strategy = "jwt"` di `src/auth.ts:36`), dan tidak ada aksi “sign out everywhere”. Auth.js mendokumentasikan bahwa JWT **tidak bisa** di-expire sebelum masa berlakunya tanpa blocklist sisi server — [Auth.js Session strategies](https://authjs.dev/concepts/session-strategies).
- **MFA**: tidak ada TOTP/WebAuthn/passkey di repo; provider yang aktif: GitHub OAuth (opsional, hanya bila `AUTH_GITHUB_ID/SECRET` ada — `src/auth.ts:15-17,38-57`), credentials email+password (**selalu aktif**, `src/auth.ts:88-119`), dan dev provider tanpa kredensial (hanya non-production, `src/auth.ts:29,58-87`).
- **Rate limit**: implementasi in-memory, per-proses, dengan komentar eksplisit “not shared across multiple server instances” — `src/lib/rate-limit.ts:1-8`. Dipakai di `/api/auth/register` (`5 kali / 10 menit / IP`, `src/app/api/auth/register/route.ts:21-27`) dan route mutasi lain; **tidak** dipakai di jalur login (`authorize` di `src/auth.ts:96-118`).
- **Kebijakan password**: minimal 8 karakter (`register/route.ts:12`), bcrypt cost 12 (`register/route.ts:52`); tidak ada cek password umum, tidak ada rotasi, tidak ada lockout.
- **CSRF**: double-submit cookie `csrf_token` (non-HttpOnly, `SameSite=Lax`, 1 jam) diterbitkan proxy — `src/proxy.ts:11-12,131-139`; validasi membandingkan header `x-csrf-token` dengan cookie secara constant-time — `src/lib/csrf.ts:34-57`; ditambah cek `Origin` vs `Host` — `src/lib/validate-csrf.ts:17-31`. Di non-production, validasi **dilewati** bila cookie tidak ada — `src/lib/validate-csrf.ts:55-63`. `/api/auth/**` dan `/api/badge/**` dikecualikan (`csrf.ts:69-75`).
- **Error**: `notFound()` untuk entitas hilang; tidak ada `error.tsx` admin sehingga error tak tertangani jatuh ke error boundary Next (di dev menampilkan stack trace).
- **Konfigurasi produksi**: proxy mengembalikan `503` di produksi bila OAuth GitHub tidak dikonfigurasi (`src/proxy.ts:75-81`, `src/auth.ts:31-32`) — padahal provider credentials selalu aktif sehingga deployment password-only sebenarnya bisa berjalan.
- **Header keamanan**: HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, COOP, Permissions-Policy — `next.config.ts:8-22`; CSP dengan nonce per request dan `object-src 'none'`, `frame-ancestors 'none'` — `src/proxy.ts:36-59`.
- **Build/type safety**: `typescript: { ignoreBuildErrors: true }` — `next.config.ts:31`; `npm run build` tidak menjalankan typecheck/lint, hanya `prebuild` copy Monaco (`package.json:9-11`); gate `npm run verify` ada (`package.json:18`) tetapi harus dipanggil manual/CI.
- **Dependensi kritis**: `next-auth ^5.0.0-beta.32` (beta) — `package.json:60`; `next 16.3.1`, `@prisma/client 7.9.1`, `bcryptjs 3.0.3`.

### Inferences
- Provisioning/deprovisioning belum memenuhi **AC-2** (Account Management: review berkala, disable, notifikasi) maupun ISO/IEC 27001:2022 **A.5.18 Access rights** dan **A.8.2 Privileged access rights** (judul kontrol; teks penuh berbayar) — [NIST SP 800-53](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final), [ISO/IEC 27001:2022](https://www.iso.org/standard/27001).
- Tanpa `sessionVersion`/blocklist, deprovisioning admin yang efektif hanya terjadi pada **halaman** (karena role dibaca per request). Sesi JWT yang sudah dipegang tetap sah untuk seluruh API aplikasi hingga 30 hari (default umur sesi Auth.js), dan tidak ada cara administratif memutusnya — bertentangan dengan ASVS 5.0 **V7.4.2** (terminate semua sesi saat akun dinonaktifkan/dihapus) dan **V7.4.5** (admin dapat mengakhiri sesi user).
- Tidak adanya MFA pada akun dengan akses baca seluruh PII bertentangan dengan ASVS 5.0 **V8.4.2** (akses ke antarmuka administratif butuh beberapa lapis: verifikasi identitas berkelanjutan, postur perangkat, analisis risiko kontekstual) dan dengan semangat **AC-6** Least Privilege serta **A.8.5** secure authentication.
- Login tanpa rate limit + tanpa audit kegagalan + password minimal 8 karakter = permukaan credential stuffing/brute force yang tidak terdeteksi. Rate limiter yang ada pun tidak akan berfungsi bila aplikasi diskalakan >1 instance.
- `503` produksi saat OAuth tidak diset adalah contoh “fail closed yang salah sasaran”: ia memblokir deployment yang valid (password-only) dan memaksa OAuth GitHub untuk semua user, padahal OAuth memberi scope `repo` (`src/auth.ts:44`) — izin yang jauh lebih besar dari kebutuhan aplikasi dan memperbesar dampak bila token OAuth dicuri.
- `ignoreBuildErrors: true` berarti kesalahan tipe (termasuk pada jalur otorisasi) tidak menggagalkan build; hanya `npm run verify` yang menangkapnya. Ini risiko konfigurasi, bukan kerentanan langsung.
- `next-auth` beta pada jalur autentikasi adalah risiko supply-chain/API drift: perilaku `auth()`, cookie, dan callback dapat berubah antar beta.
- Dev provider tanpa kredensial (`src/auth.ts:64-76`) tidak berbahaya untuk admin (ia hanya membuat akun developer), tetapi ia membuat halaman login instance admin di dev dapat dipakai siapa pun yang menjangkau port 3001 untuk memperoleh sesi developer — dan sesi itu sah untuk API di instance tersebut.
- Kebocoran error: karena tidak ada `error.tsx` dan pesan `notFound()` seragam, risiko information disclosure lewat UI rendah; risiko utama ada pada log server (Prisma error bisa memuat potongan query/nilai) — tidak diverifikasi.

### Gaps
- Tidak tersedia dokumentasi kebijakan sesi (timeout, jumlah sesi paralel) yang diminta ASVS 5.0 V7.1.1/V7.1.2; tidak dapat dinilai apakah default 30 hari “disetujui” atau hanya default framework.
- Tidak diperiksa apakah CI benar-benar menjalankan `npm run verify` (file `.github/workflows` tidak ditelaah dalam sesi ini).
- Tidak ada bukti audit dependensi (SBOM/`npm audit`) terjadwal; repo punya modul SBOM untuk proyek yang digenerate, bukan untuk aplikasi ini.

## 6. Apakah satu role admin cukup, atau perlu separation of duties; apa perubahan terkecil yang memberi perbaikan material?

### Takeaway
Satu role cukup untuk **fungsionalitas** saat ini karena konsol sudah read-only, tetapi tidak cukup untuk **tata kelola**: satu orang yang bisa membaca seluruh PII sekaligus (kelak) mengubah role berarti operator dan auditor adalah entitas yang sama. Perubahan terkecil yang benar-benar material bukan menambah role, melainkan (a) memindahkan cek admin ke satu helper yang dipanggil setiap page, dan (b) mencatat akses/ekspor admin ke audit. Pemisahan `auditor` vs `support` baru layak setelah dua hal itu ada.

### Cited Findings
- Hanya ada dua nilai role yang dikenal UI: `admin` dan `developer` (`users/page.tsx:60-65`, `src/lib/admin-labels.ts`), tetapi kolomnya `String` bebas (`prisma/schema.prisma:109`) sehingga nilai lain bisa ada dan akan tampil sebagai badge netral tanpa crash (rencana eksplisit: `docs/superpowers/plans/2026-12-02-admin-tracking.md:63`).
- Hak akses melekat pada **satu** pemeriksaan: `isAdmin(user.role)` di layout; tidak ada konsep permission, scope, atau aksi terpisah (`src/lib/admin.ts`, `layout.tsx:28`).
- Audit dan operasi ada di konsol yang sama: nav berisi overview, users, projects, security, usage, audit — `(panel)/layout.tsx:32-39`. Siapa pun yang bisa membuka audit juga bisa membuka detail user.
- Perubahan role tidak lagi dimungkinkan dari aplikasi (tidak ada penulis `role` selain seed), sehingga **tidak ada** fungsi admin yang mengubah state saat ini — seluruh konsol adalah baca + ekspor.
- Rencana awal menyebut “The only write stays `updateUserRole`” dan “CSV export … out of scope” — `docs/superpowers/plans/2026-12-02-admin-tracking.md:22`; keduanya sudah tidak sesuai kondisi kode sekarang (export ada, update role hilang).
- ASVS 5.0 V8.4.2 menuntut akses ke antarmuka administratif memakai beberapa lapis kontrol; NIST SP 800-53 **AC-5** (Separation of Duties) dan **AC-6** (Least Privilege) adalah kontrol yang relevan; ISO/IEC 27001:2022 **A.5.15/A.5.18/A.8.2** mencakup access control, access rights, dan privileged access.
- OWASP Authorization Cheat Sheet menyarankan deny-by-default, validasi izin pada **setiap** request, penempatan cek di server/trusted layer, serta pengujian unit/integration untuk logika otorisasi — [OWASP Authorization Cheat Sheet](https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Authorization_Cheat_Sheet.md).

### Inferences
- **SoD saat ini rendah risikonya** karena tidak ada aksi tulis; risiko utama adalah **kerahasiaan** (siapa boleh melihat PII siapa), bukan integritas. Menambah role `auditor` tanpa menutup gap audit hanya menambah kompleksitas tanpa kontrol baru yang berarti.
- Urutan perbaikan dengan rasio dampak/biaya terbaik:
  1. **Satu helper `requireAdmin()`** (mis. di `src/lib/admin.ts`) yang memanggil `auth()` + query role dan me-redirect/`notFound`, lalu dipanggil di **setiap** page panel (8 file) — menutup celah layout-only dan navigasi client-side, sesuai ASVS 8.3.1 dan “validate on every request”. Ini juga membuat `admin-data.ts` tidak lagi menjadi satu-satunya penentu.
  2. **Audit akses dan ekspor**: satu `writeAudit(userId, "EXPORT_DATA", { type, rows, filters }, requestIp(request))` di `export/route.ts` sebelum mengembalikan CSV, dan `writeAudit(..., "LOGOUT")` di dua `signOut` konsol. Tidak perlu enum baru bila memakai `UPDATE_PROJECT`-style; tetapi menambah nilai enum `EXPORT_DATA`/`VIEW_ADMIN` lebih jujur (satu migrasi).
  3. **Pencabutan sesi**: kolom `sessionVersion Int @default(0)` pada `User`, salin ke token saat sign-in, bandingkan di callback `jwt` (satu query yang sudah ada di `src/auth.ts:127-133`), dan naikkan nilainya saat demosi/disable. Ini memberi efek “sign out everywhere” tanpa berpindah ke database session.
  4. **Rate limit login + audit kegagalan**: panggil `rateLimitedByIp` di dalam `authorize` sebelum `bcrypt.compare`, dan tulis `LOGIN_FAILED`.
  5. **MFA untuk admin**: TOTP atau passkey; ini yang paling mahal, jadi dilakukan terakhir setelah 1–4.
- Pemisahan tugas yang proporsional: dua peran baca — `admin` (users/projects/usage) dan `auditor` (audit/security saja) — dengan `isAdmin` diperluas menjadi `canAccess(role, area)`. Ini hanya layak bila audit akses sudah ada, karena tanpa itu tidak ada yang diaudit oleh auditor.
- Menghapus `UPDATE_ROLE` dari enum/label/preset link akan menghilangkan UI yang sekarang pasti kosong (`(panel)/page.tsx:233-238`) dan mengurangi kebingungan; tetapi menghapus nilai enum butuh migrasi dan berisiko ke data lama — biarkan, cukup tandai sebagai legacy.

### Gaps
- Tidak ada kebutuhan bisnis tertulis (jumlah admin, siapa boleh melihat PII) sehingga “cukup atau tidak” untuk SoD bersifat penilaian, bukan verifikasi terhadap requirement.
- Dampak penambahan `sessionVersion` terhadap performa (satu query per request) belum diukur; saat ini `auth()` sudah melakukan satu query user per request karena kondisi `!token.emailVerified` selalu benar, sehingga kolom itu bisa digabung ke query yang sama tanpa biaya tambahan — tetapi ini belum diuji.

## 7. Mana temuan yang merupakan observasi langsung dari kode, dan mana yang inferensi?

**Observasi langsung (dapat dibuktikan dari kode):** role dibaca dari DB dan tidak ada di JWT; layout adalah satu-satunya pagar halaman; `export/route.ts` memeriksa sendiri; matcher proxy mengecualikan `/api`; instance admin hanya ada di script dev dan tidak di stack produksi; tidak ada penulis `role` selain seed; tidak ada audit untuk aksi admin maupun ekspor; `writeAudit` menelan error; `AuditLog` tanpa proteksi tamper dan `onDelete: SetNull`; tidak ada MFA, rate limit login, atau mekanisme pencabutan sesi; `LOGIN` dicatat tetapi `LOGIN` gagal dan `LOGOUT` konsol tidak; API key hanya masked; `globalSpec` diambil tetapi tidak dirender; `ignoreBuildErrors: true`; `next-auth` beta.

**Inferensi (perlu validasi):** navigasi client-side setelah demosi masih dapat merender halaman; cookie lintas port membuat sesi 3000 sah untuk API di 3001; instance 3001 melayani seluruh API; `!token.emailVerified` adalah mekanisme aksidental; dampak `Origin`-check menutup CSRF lintas port; risiko supply-chain dari beta auth.

**Tidak ditemukan bukti** bahwa ada endpoint/admin path yang sepenuhnya tanpa cek (selain halaman login yang memang publik); tidak ditemukan kebocoran ciphertext API key/OAuth token ke UI admin.
