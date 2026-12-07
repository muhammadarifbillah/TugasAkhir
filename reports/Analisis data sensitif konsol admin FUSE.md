# Data pribadi di konsol admin FUSE: apa yang benar-benar perlu diketahui admin

**Disusun 4 Desember 2026**

## Ringkasan eksekutif

Konsol admin FUSE adalah alat read-only dengan satu role `admin` (`src/lib/admin.ts`). Setelah perbaikan risiko dan UI sebelumnya, masalah yang tersisa bukan otorisasi, melainkan permukaan data. Admin masih bisa melihat lebih banyak data pribadi dan data teknis user daripada yang dibutuhkan untuk menjalankan konsol.

Tiga kelompok yang paling berisiko:

1. Ekspor CSV audit memuat alamat IP dan JSON `details` mentah untuk semua aktor. Ini data pribadi dalam jumlah massal, dan file yang sudah diunduh tidak bisa ditarik kembali.
2. Detail user menampilkan `keyMasked`, `label` API key, nama model, dan nama user. Masked key masih merupakan sidik jari kredensial. Label adalah catatan bebas yang ditulis user.
3. Detail temuan menampilkan judul, tool, `filePath:line`, dan CWE/OWASP lintas proyek. Ini peta kerentanan kode user, bukan informasi yang dibutuhkan operator untuk menghitung kesehatan platform.

Keputusan yang dipilih: hapus permanen dari sumber data dan tampilan. Bukan "buka dengan alasan", bukan pemisahan role baru. Yang tersisa untuk admin: email, agregat, status, dan waktu.

## Metode

Analisis ini read-only. Tidak ada kode aplikasi, database, atau migrasi yang diubah. Basisnya adalah working tree 4 Desember 2026:

- `src/lib/admin-data.ts` untuk semua query dan bentuk data yang dikirim ke halaman.
- `src/app/[lang]/admin/(panel)/**/page.tsx` untuk kolom yang benar-benar dirender.
- `src/app/[lang]/admin/(panel)/export/download/route.ts` untuk isi CSV.
- `src/app/api/keys/route.ts` untuk detail audit saat key ditambahkan.
- `prisma/schema.prisma` untuk memastikan field mana yang ada di database.

Tidak ada pengukuran runtime baru di laporan ini. Semua angka dan perilaku yang disebut berasal dari kode, bukan dari estimasi.

## Permukaan data saat ini

| Area | Field yang terlihat admin | Sumber | Verdict |
|---|---|---|---|
| Daftar user | email, nama, role, jumlah proyek, token, last active, joined, jumlah key aktif/total | `userRows` | Email dan agregat dipertahankan. Nama dihapus |
| Detail user, identitas | email, nama, joined, last active, sumber auth, jumlah key, jumlah model, jumlah chat/pesan, bahasa | `userDetail` | Email dan agregat dipertahankan. Nama dihapus. Handle GitHub hanya dikirim sebagai boolean |
| Detail user, API key | provider, `keyMasked` (`sk-proj-...a8f1`), `label`, status, created | `userDetail` | `keyMasked` dan `label` dihapus. Provider, status, created dipertahankan |
| Detail user, model | provider, `modelName`, default | `userDetail` | `modelName` dihapus. Provider dan status default dipertahankan |
| Detail user, temuan | hitungan severity, 5 temuan terbaru berisi judul, tool, proyek, waktu | `userDetail` | Daftar temuan dihapus. Hitungan severity dipertahankan |
| Detail user, audit | aksi, waktu, IP, JSON `details` | `userDetail` | IP dan `details` dihapus. Aksi dan waktu dipertahankan |
| Daftar proyek | nama, owner email, status, tahap, skor, jumlah temuan, status scan, updated | `adminProjectRows` | Dipertahankan |
| Detail proyek | nama, deskripsi, owner email, status, versi, template, stack, targets, skor, tahap | `projectDetail` | Deskripsi dihapus. Sisanya dipertahankan |
| Detail proyek, temuan | hitungan severity, 10 temuan berisi judul, tool, file:line, CWE/OWASP | `projectDetail` | Daftar temuan dihapus. Hitungan severity dipertahankan |
| Detail proyek, deliverable | judul, tipe, versi, `githubRepoUrl`, `filePath`, created | `projectDetail` | URL repo dan path file dihapus. Judul, tipe, versi, created dipertahankan |
| Detail proyek, revisi | versi, status, `githubBranch`, `githubPrUrl`, created | `projectDetail` | Branch dan URL PR dihapus. Versi, status, created dipertahankan |
| Detail proyek, aktivitas | aksi, waktu, IP, JSON `details` | `projectDetail` | IP dan `details` dihapus |
| Security global | severity, judul, proyek, tool, file:line, CWE/OWASP, waktu | `securityRows` | Diganti agregat: severity, proyek, jumlah, waktu terakhir |
| Audit global | waktu, aksi, email aktor, target dari `details`, IP, JSON `details` | `auditRows` | Target, IP, dan `details` dihapus. Waktu, aksi, email dipertahankan |
| Overview | top user (email), proyek terbaru (owner email), aktivitas terbaru + JSON `details` | `page.tsx` | Kolom `details` dihapus |
| Ekspor CSV | users: email, nama, role, proyek, token, joined, key, last active; audit: waktu, aksi, email, IP, `details`; projects: nama, owner, status, tahap, skor, temuan, scan, updated | `export/download/route.ts` | Nama dihapus dari users. IP dan `details` dihapus dari audit. Projects tidak berubah |

## Yang sudah tidak terekspos

Baseline ini sudah benar dan tidak perlu diubah:

- `UserApiKey.keyEncrypted` tidak pernah dipilih.
- `User.githubAccessTokenEncrypted`, `User.passwordHash`, dan token akun tidak pernah dikembalikan ke halaman.
- Isi `Chat` dan `Message` tidak pernah dikirim; admin hanya melihat jumlah.
- `SecurityFinding.description`, `raw`, `isoControls`, dan `nistTask` tidak pernah dipilih.
- Akses ke detail user dan proyek sudah dicatat sebagai `VIEW_ADMIN` oleh `recordAdminView`.

## Keputusan revisi

| Pertanyaan | Pilihan | Konsekuensi |
|---|---|---|
| Bagaimana detail dibatasi | Hapus permanen | Field sensitif tidak pernah masuk payload Server Component. Tidak ada tombol reveal, tidak ada alasan yang perlu dicatat |
| PII identitas dan audit | Email saja | Nama, IP, dan JSON `details` hilang dari UI dan CSV. Email tetap untuk identifikasi dan akuntabilitas |
| Temuan keamanan | Hitungan saja | Tabel temuan per baris diganti agregat per proyek dan severity. Judul, tool, file:line, CWE/OWASP hilang |
| Detail teknis lain | Agregat saja | Key: provider dan status, tanpa masked/label. Model: provider dan default, tanpa nama. Proyek: tanpa deskripsi, URL repo/PR, dan path file |

## Risiko residual

Perubahan ini mengurangi paparan aplikasi, bukan menghapus data dari database.

- Baris `AuditLog.details` lama masih menyimpan label API key, email gagal login, dan ID proyek. Setelah UI dan ekspor berhenti membacanya, data itu tidak lagi terlihat dari konsol, tetapi tetap ada di database dan backup.
- CSV yang sudah diunduh sebelum perubahan tidak bisa ditarik.
- `VIEW_ADMIN` menyimpan IP admin. IP itu tidak lagi ditampilkan, tetapi tetap tersimpan untuk investigasi.
- Email tetap merupakan data pribadi. Email dipertahankan karena tanpa email admin tidak bisa mengidentifikasi akun atau menautkan audit ke orang.
- Tidak ada pemisahan role. Satu role `admin` tetap bisa melihat email dan agregat seluruh user.
- Akses langsung ke database atau backup melewati seluruh pembatasan ini.
- `githubRepoUrl` dan `githubPrUrl` berasal dari input user dan sebelumnya dirender sebagai tautan yang bisa diklik admin. Menghapusnya juga menghapus target klik yang tidak divalidasi. Kalau fitur tautan repo dikembalikan, validasi skema `https` dan host `github.com` lebih dulu.
- `label` API key tetap disimpan di `UserApiKey` dan tetap terlihat oleh pemilik key di halaman pengaturan. Itu di luar konsol admin dan tidak diubah.

## Temuan sampingan

`githubRepoUrl` dan `githubPrUrl` adalah URL yang dikendalikan user. Sebelum revisi ini, keduanya dirender sebagai `href` dengan `target="_blank"` dan `rel="noreferrer"`. React memblokir sebagian skema berbahaya, tetapi skema dan host tetap tidak divalidasi di server. Revisi ini menghapus tautan dari konsol. Jika nanti dikembalikan, validasi harus dilakukan di server, bukan hanya di tampilan.

## Kriteria penerimaan

- `src/lib/admin-data.ts` tidak lagi menyeleksi atau mengembalikan `keyMasked`, `label` key, `modelName`, nama user, `githubUsername` sebagai nilai, deskripsi proyek, `githubRepoUrl`, `githubBranch`, `githubPrUrl`, `filePath`, judul/tool/file/line/CWE/OWASP temuan, `ipAddress`, dan `details` audit mentah.
- Halaman admin hanya menampilkan email, agregat, status, dan waktu.
- CSV users tidak memuat nama. CSV audit hanya memuat waktu, aksi, dan email.
- Audit `ADD_API_KEY` tidak lagi menyimpan label key.
- Ada test penjaga yang gagal kalau salah satu field sensitif muncul kembali di sumber data, halaman, atau ekspor.
- `npx tsc --noEmit`, eslint pada file yang diubah, dan vitest penuh lulus.
- Kamus `en` dan `id` tetap memiliki jumlah key yang sama.
