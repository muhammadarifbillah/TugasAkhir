# FUSE

FUSE (sebelumnya ShieldForge, lalu Saksi) adalah generator website berbasis AI dengan alur Secure SDLC lima tahap:

1. Analysis and Requirements
2. Design and Architecture
3. Secure Development
4. Security Testing and Audit
5. Handover and Deliverables

Setiap tahap menggunakan NIST SP 800-218 sebagai panduan, memetakan kontrol ke ISO 27001:2022 Annex A, dan menyimpan audit trail. Laporan ISO yang dihasilkan bersifat konsep, bukan sertifikasi formal.

## Teknologi

- Next.js App Router dan React
- TypeScript
- PostgreSQL
- Prisma ORM 7 dengan `@prisma/adapter-pg`
- Auth.js dengan GitHub OAuth atau akun dev lokal
- Vercel AI SDK untuk provider AI
- `@react-pdf/renderer` untuk PDF
- Tailwind CSS dan komponen UI lokal

## Persiapan

Persyaratan:

- Node.js 22 atau lebih baru (Vercel AI SDK 7 mensyaratkan Node ≥ 22)
- Docker Desktop
- PostgreSQL melalui container Docker
- API key AI jika ingin menjalankan chat AI nyata

Install dependensi:

```bash
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi minimal:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/secure_sdlc?schema=public
AUTH_SECRET=replace-with-a-long-random-secret
ENCRYPTION_MASTER_KEY=replace-with-a-32-byte-hex-key
```

`ENCRYPTION_MASTER_KEY` wajib berupa kunci acak untuk lingkungan produksi. Jangan gunakan nilai placeholder.

### AI default (opsional, berguna untuk demo)

Tanpa konfigurasi BYOK di halaman Pengaturan, aplikasi memakai model default dari env:

```env
DEFAULT_AI_PROVIDER=gemini
DEFAULT_AI_MODEL=gemini-flash-latest
DEFAULT_AI_API_KEY=your-gemini-api-key
```

`DEFAULT_AI_API_KEY` hanya dibaca dari `.env` dan tidak pernah di-commit. Katalog berisi 26 provider (termasuk server lokal seperti Ollama tanpa key dan endpoint kustom yang kompatibel dengan OpenAI); daftar lengkapnya ada di Panduan dalam aplikasi dan di `src/lib/ai/provider-catalog.ts`.

Endpoint kustom dan base URL yang diisi pengguna hanya boleh mengarah ke alamat publik lewat https. Untuk server model di jaringan sendiri (localhost, 10.x, 192.168.x), operator server bisa mengisi `ALLOW_LOCAL_AI_ENDPOINTS=true`; alamat link-local (169.254.x termasuk metadata cloud, fe80::) tetap ditolak. Biarkan `false` di server bersama.

Catatan: model Gemini lawas seperti `gemini-2.5-flash` sudah tidak tersedia untuk pengguna baru; gunakan alias `gemini-flash-latest` atau model yang tampil pada daftar model akunmu.

## Menjalankan Lokal

Jalankan database yang sudah dibuat:

```bash
docker start secure-sdlc-db
```

Jika container belum ada, buat dengan:

```bash
docker run --name secure-sdlc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=secure_sdlc -p 5432:5432 -d postgres:16-alpine
```

Atau gunakan PostgreSQL lokal dengan `DATABASE_URL` yang sesuai.

Buat Prisma Client, lalu jalankan migrasi dan seed:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Jalankan aplikasi:

```bash
npm run dev
```

Buka `http://localhost:3000`. Jika GitHub OAuth belum dikonfigurasi, gunakan akun dev lokal yang tersedia di halaman login saat mode development.

## GitHub OAuth dan Push

Untuk login GitHub, isi:

```env
AUTH_GITHUB_ID=...
AUTH_GITHUB_SECRET=...
```

Push ke GitHub memakai OAuth token tersimpan atau Personal Access Token yang ditempel di halaman Pengaturan (izin `repo`). Untuk fine-grained token, izin yang dibutuhkan adalah **Contents: Read and write**, **Workflows: Read and write** (proyek selalu membawa `.github/workflows/security.yml`), **Pull requests: Read and write**, dan **Administration: Read and write** bila ingin membuat repository baru. Cara kerjanya:

- Repository baru dibuat bila belum ada; satu commit per tahap yang sudah selesai.
- Repository yang sudah ada tidak pernah ditimpa: FUSE menulis ke work branch (mis. `fuse/v1.0`) di atas branch default lalu membuka Pull Request. Selama PR itu masih terbuka, push berikutnya melanjutkan branch dan PR yang sama.
- Repo pertama yang di-push menjadi repo proyek.
- Simpan otomatis per tahap hanya berjalan setelah pengguna menyetujuinya untuk repo itu; saklarnya ada di tab Hasil akhir dan bisa dimatikan kapan saja. Melepas repo menghentikan simpan otomatis.

Token disimpan terenkripsi AES-256-GCM dan tidak dikirim kembali ke browser. Menghapus token di Pengaturan menghentikan push dan simpan otomatis sampai token ditempel lagi.

## Bahasa dan Output AI

Antarmuka mendukung Bahasa Inggris dan Bahasa Indonesia. Bahasa dipilih melalui switcher dan disimpan pada cookie `NEXT_LOCALE`.

Bahasa output AI dan dokumentasi dipilih saat membuat proyek melalui `outputLanguage`.

## Endpoint Utama

- `POST /api/projects` membuat proyek baru dari wizard tujuh langkah; pilihannya tersimpan sebagai brief, dan Tahap 1 masih kosong
- `POST /api/projects/:id/analysis/brief` mengisi Tahap 1 dari brief ("Gunakan brief") atau menerapkan perubahan brief setelah pengesahan, tanpa AI
- `POST /api/projects/:id/analysis` memeriksa brief dengan AI (opsional); hasilnya berupa usulan dan temuan, brief tidak berubah
- `POST /api/projects/:id/analysis/proposal` menerima atau mengabaikan usulan AI
- `DELETE /api/projects/:id/analysis/additions` menghapus tambahan dari usulan yang sudah diterima
- `POST /api/chat` menjalankan prompt pada tahap aktif
- `POST /api/chat/reparse` mem-parse ulang JSON dari respons AI terakhir (pemulihan saat model tidak mengembalikan JSON)
- `POST /api/artifacts/apply` menerapkan perbaikan satu file hasil "Apply" pada diff
- `PATCH /api/projects/:id` memperbarui proyek: Ubah brief, pengesahan Tahap 1, atau `badgePublic`
- `POST /api/stages/complete` menyelesaikan tahap — hanya jika kriteria selesai tahap terpenuhi dan semua tahap sebelumnya selesai; Tahap 1 dari brief juga harus sudah disahkan (`409 REVIEW_REQUIRED`), dan syarat minimal tiga rekomendasi berlaku untuk Tahap 2 sampai 5 serta proyek lama tanpa brief di Tahap 1
- `POST /api/github/push` push source code ke GitHub
- `POST /api/revisions` membuat revisi baru (hanya untuk proyek `completed`)
- `PATCH /api/revisions/:id` merge atau cancel revisi
- `GET /api/export/doc` mengunduh Manual Book atau laporan ISO PDF/Markdown (hanya jika semua tahap selesai)
- `GET /api/export/doc?type=traceability` mengunduh matriks ketertelusuran requirement → NIST/ISO → file (Markdown)
- `GET /api/export/zip` mengunduh source bundle
- `GET /api/export/artifacts` mengunduh code artifacts antar-tahap
- `GET /api/badge/:projectId` badge publik — hanya untuk proyek `completed` **dengan opt-in `badgePublic`**
- `PATCH /api/projects/:id/artifacts` menyimpan hasil edit kode + snapshot
- `POST /api/projects/:id/snapshots/:snapshotId/restore` memulihkan source dari snapshot
- `POST /api/projects/:id/design/generate` menghasilkan mockup UI (HTML) dari prompt
- `PATCH /api/projects/:id/design` menyimpan desain (`designScreens`)
- `PATCH /api/projects/:id/finalize` menandai proyek "fix"
- `POST` / `DELETE /api/projects/:id/database` membuat / menghapus database persisten
- `POST` / `DELETE /api/run/:projectId` menjalankan / menghentikan app hasil generate di Docker
- `GET /api/run/:projectId/status` status + statistik container
- `GET /api/run/:projectId/logs/stream` log container (SSE)
- `POST /api/projects/:id/scan` menjalankan pemindaian keamanan nyata (Semgrep SAST + Trivy vulnerability/secret/misconfig + audit dependency) di container Docker, menyimpan temuan dan skor keamanan deterministik
- `GET /api/projects/:id/scan` temuan pemindaian terakhir + ringkasan
- `GET /api/projects/:id/traceability` matriks ketertelusuran requirement → NIST/ISO → file kode (data untuk panel UI)

## Editor, Run, Desain, dan Database

- **Editor kode editable** — panel kode studio memakai Monaco **self-hosted** (tanpa CDN); bisa diedit dan disimpan per file atau **Save All**, tiap simpan membuat snapshot.
- **Snapshot restore** — kembalikan source ke versi sebelumnya dari daftar Versions.
- **Run app (Docker sandbox)** — jalankan hasil generate multi-stack (Node/Next, Python, PHP, Go, static) di container dengan limit resource (`--cap-drop ALL`, `no-new-privileges`, seccomp default, `--tmpfs`, dan root filesystem read-only untuk stack non-Node); port dipublikasikan **hanya ke loopback** (`RUNNER_BIND_HOST`, default `127.0.0.1`), tiap run memakai network privat sendiri, dan kredensial DB throwaway diacak per run. Preview di popup gaya VS Code (Desktop/Tablet/Mobile), log live (SSE), statistik CPU/RAM.
- **Database** — DB throwaway saat Run; DB persisten setelah proyek ditandai "Fix" (connection string terenkripsi).
- **Design Studio (ala Google Stitch)** — popup generator UI berbasis prompt: jelaskan layar → AI menghasilkan mockup HTML high-fidelity (statis, dirender di iframe sandbox) → **Refine** dengan prompt lanjutan → **Keep** untuk menyimpan. Desain terpilih menjadi acuan tahap Development.
- **ERD berkardinalitas** — relasi 1:1 / 1:N / M:N.
- **Security scanning nyata** — tahap Testing dapat menjalankan Semgrep (SAST), Trivy (vulnerability/secret/misconfig), dan audit dependency di container; temuan dipetakan ke NIST/ISO dan **security score dihitung deterministik** (bukan estimasi AI).
- **Traceability requirement → kode** — requirement keamanan ber-ID (`REQ-SEC-*`) dilacak ke rekomendasi, file kode, NIST dan ISO; diekspor sebagai `docs/TRACEABILITY-MATRIX.md`. Proyek lama (Analysis sebelum fitur ini) dapat di-backfill dengan `npm run db:backfill-requirements`.
- **Audit log** di `/settings/audit` dan **manajemen database** di `/settings/databases`.
- **Tema & PWA** — light/dark, motif CSS ringan, manifest + service worker.

### Menjalankan app hasil generate
1. Buka tahap **Development** → klik **Run**. Container akan `install` lalu `start`.
2. Preview muncul di popup; log live di panel Terminal; kontrol ukuran perangkat tersedia.
3. Menutup popup menghentikan container (juga auto-stop setelah `RUN_TTL_MINUTES` menit idle, default 60).

## Deploy dengan Docker

Container `app` selalu berjalan dengan `NODE_ENV=production` dan menjalankan migrasi (`prisma migrate deploy`) serta seed master data sebelum start. Seed membuat akun admin dan gagal bila `ADMIN_PASSWORD` kosong, jadi variabel itu wajib di kedua stack.

### Stack lokal (`docker-compose.dev.yml`, port 3000)

```bash
cp .env.example .env   # isi AUTH_SECRET, ENCRYPTION_MASTER_KEY, ADMIN_PASSWORD
docker compose -f docker-compose.dev.yml up --build
```

Buka `http://localhost:3000` dan masuk dengan akun admin dari `ADMIN_EMAIL` (bawaan `admin@shieldforge.local` di `.env.example`) dan `ADMIN_PASSWORD`. Akun dev tidak tersedia di stack ini karena berjalan dalam mode production. Database memakai password bawaan `postgres` dari file compose.

Catatan fitur **Run** & **Security Scan** di stack ini: keduanya mengeksekusi container lewat Docker daemon host (`/var/run/docker.sock`). Karena runner mem-bind-mount path sementara yang dibuat *di dalam* container `app`, host tidak melihat path itu, sehingga sandbox belum berjalan penuh dari dalam container. Untuk Run/Scan yang berfungsi penuh, jalankan FUSE langsung di host atau pakai stack server di bawah. Set `RUNNER_MODE=disabled` bila ingin menyembunyikan fitur tersebut.

### Stack server (`docker-compose.yml`, port 6001)

`docker compose up` menolak start bila salah satu variabel wajib kosong: `POSTGRES_PASSWORD` (huruf dan angka saja, karena ditempel ke `DATABASE_URL`), `AUTH_URL` (wajib https: cookie sesi diset `secure` di production, jadi login lewat http gagal), `AUTH_SECRET`, `ENCRYPTION_MASTER_KEY`, dan `ADMIN_PASSWORD`.

```bash
sudo mkdir -p /srv/shieldforge/scan   # app dan host memakai path scan yang sama
sudo docker compose up -d --build
```

Aplikasi hanya dipublikasikan ke loopback `127.0.0.1:6001`; reverse proxy di host (mis. nginx) meneruskan domain https ke port itu. Detail lain ada di komentar `docker-compose.yml` dan di `DEPLOY.md` (stack Caddy: `docker-compose.prod.yml`).

## Verifikasi

```bash
npm run verify   # typecheck + lint + dictionaries + unit test (Vitest)
npm run build
```

`npm run build` dan `npm run dev` memakai folder `.next` yang sama. Jangan menjalankan build di working copy yang sedang menjalankan `next dev`: hasil keduanya bercampur dan dev server mulai menjawab 404 untuk route yang ada. Jalankan build di CI atau di clone/worktree terpisah. Bila route dev terlanjur 404: hentikan dev server, hapus `.next`, lalu jalankan `npm run dev` lagi.

Tes yang menjalankan SQL nyata (merge `githubSync`, row lock, selesai tahap di bawah lock) hanya berjalan bila `TEST_DATABASE_URL` menunjuk ke PostgreSQL sekali pakai; tanpa variabel itu tes tersebut tampil sebagai *skipped*. Tes membuat dan menghapus schema sendiri. Jangan isi dengan `DATABASE_URL`; tes menolak alamat dengan aturan yang sama seperti tes browser di bawah.

Laporan cakupan tes (output di `coverage/`: teks, HTML, lcov):

```bash
npm run test:coverage
```

Uji end-to-end pemindai nyata (Semgrep + Trivy + audit) terhadap proyek contoh rentan — butuh Docker **dan** jaringan, jadi dijalankan terpisah dari suite unit:

```bash
npm run test:e2e
```

### Tes browser

Tes di `tests/browser/` membuka aplikasi sungguhan di Chromium, Firefox, dan WebKit: wizard proyek baru, Edit Brief, Tahap 1, dan chat. Tes memakai database PostgreSQL sendiri, server dev sendiri (port 3100, folder `.next-browser-test`), dan model AI tiruan di komputer ini; `npm run dev` di port 3000 boleh tetap berjalan. `AUTH_SECRET` dan `ENCRYPTION_MASTER_KEY` diambil dari `.env`.

Sekali saja, buat databasenya dan pasang browsernya:

```bash
docker exec secure-sdlc-db createdb -U postgres fuse_browser_test
npx playwright install chromium firefox webkit
```

Lalu isi `TEST_DATABASE_URL` di terminal (jangan di `.env`) dan jalankan. Sesuaikan user dan password dengan `DATABASE_URL`:

```bash
# macOS/Linux
export TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/fuse_browser_test?schema=public"
# Windows PowerShell
$env:TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/fuse_browser_test?schema=public"

npm run test:browser                               # semua, tiga browser
npm run test:browser -- wizard --project=chromium  # satu berkas, satu browser
```

Server tes menolak jalan bila `TEST_DATABASE_URL` kosong, nama databasenya tidak mengandung `test` atau sama dengan nama di `DATABASE_URL` (di host mana pun) atau lebih dari 63 karakter, atau alamatnya memuat `$` atau parameter yang bisa mengarah ke tempat lain, misalnya `host`. `DATABASE_URL` diperiksa dengan aturan alamat yang sama; tulis `$` di kata sandi sebagai `%24`. Migrasi dan seed dijalankan sendiri. Akun dan proyek buatan tes tertinggal di database itu; hapus databasenya bila ingin mulai dari kosong. WebKit mewakili mesin Safari, bukan Safari di macOS atau iOS.

Smoke test manual mencakup pergantian bahasa, parameter keamanan per tahap, security scan, traceability, export PDF/Markdown/ZIP, badge, revisi, audit log, dan halaman BYOK.

## Catatan Produksi

- Rate limiter saat ini berbasis memori proses tunggal. Untuk deployment multi-instance, pindahkan bucket ke Redis atau penyimpanan bersama.
- Chat AI nyata membutuhkan provider dan API key yang valid.
- Provider login `dev` hanya terdaftar saat `NODE_ENV` bukan production. Di production login memakai email dan password (akun admin dibuat oleh seed dari `ADMIN_EMAIL`/`ADMIN_PASSWORD`) atau GitHub OAuth bila dikonfigurasi; tanpa GitHub OAuth halaman login menampilkan pemberitahuan.
- Badge hanya membuka metadata untuk proyek `completed` yang di-opt-in pemiliknya (`badgePublic`).
- IP audit hanya mempercayai `x-forwarded-for` saat `TRUSTED_PROXY=1`.
- Laporan ISO adalah crosswalk konseptual untuk kebutuhan pengembangan dan tugas akhir, bukan bukti sertifikasi.
- Fitur **Run** membutuhkan host dengan Docker daemon yang aktif (server FUSE sendiri; user akhir tidak perlu Docker bila di-host).
- Fitur **Run** dan **Security Scan** juga membutuhkan Docker; pada host tanpa Docker (mis. serverless), set `RUNNER_MODE=disabled` agar fitur dilewati dengan rapi.
- Security score berasal dari pemindai nyata (Semgrep/Trivy/audit). Bila Docker tidak tersedia, skor tetap menunggu pemindaian, bukan ditebak AI.
- Pemindai membutuhkan **jaringan** selain Docker: Semgrep mengunduh ruleset dari registry dan Trivy mengunduh basis data kerentanan saat pertama kali dijalankan.
- Monaco dan font di-self-host: `scripts/copy-monaco.mjs` menyalin aset Monaco ke `public/monaco/vs` (dijalankan otomatis oleh `predev`/`prebuild`/`postinstall`).
- CSP memakai **nonce per-request** yang dibuat di `src/proxy.ts` (tanpa `'unsafe-inline'` untuk script).

## Nama warisan

Produk ini berganti nama menjadi Saksi pada 2026-11-26, lalu berganti nama menjadi FUSE pada 2026-11-27. Keluaran baru memakai nama FUSE; beberapa nama lama sengaja dipertahankan.

| Keluaran | ShieldForge | Saksi | FUSE | Status |
|---|---|---|---|---|
| CSV matriks | `shieldforge-matriks-nist-iso.csv` | `saksi-matriks-nist-iso.csv` | `fuse-matriks-nist-iso.csv` | unduhan lama tetap bernama lama |
| ZIP ekspor | `shieldforge-<id>.zip` | `saksi-<id>.zip` | `fuse-<id>.zip` | unduhan baru memakai nama baru |
| Default repo | `shieldforge-website` | `saksi-website` | `fuse-website` | repo lama tidak disentuh |
| Commit message | `via ShieldForge` | `via Saksi` | `via FUSE` | commit lama permanen |
| Header dokumen | `Generated by ShieldForge AI` | `Generated by Saksi` | `Generated by FUSE` | lampiran diregenerasi satu kali |
| Volume Docker | `shieldforge-db` (lokal), `db-data` (produksi) | (tetap) | (tetap) | permanen; rename mengosongkan data Postgres |
| Direktori clone | `shieldforge` | (tetap) | (tetap) | nama proyek Compose menjadi awalan volume |
| Email akun dev | `dev@shieldforge.local` | (tetap) | (tetap) | menggantinya melepas proyek uji akun dev |
