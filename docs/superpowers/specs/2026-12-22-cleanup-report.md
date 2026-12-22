# Laporan berkas dan kode tak terpakai (T14a)

Tanggal: 22 Desember 2026 · Branch `feat/satu-siklus` · HEAD saat analisis: `fe926dc`

Laporan ini hanya analisis. Belum ada yang dihapus. Pemilik menyetujui daftar dulu; setelah itu hanya kelompok
**YAKIN** yang dihapus, satu commit per kelompok, dan setiap commit diikuti `npx vitest run`, `npm run typecheck`,
`npm run lint` yang hijau. Kelompok **RAGU** menunggu jawaban pemilik.

Cakupan: semua berkas yang dilacak git, ditambah daftar (nama dan ukuran saja) sisa berkas yang tidak dilacak atau
diabaikan di akar repo. Tidak dianalisis: `LaporanTA/`, `docs/`, `.superpowers/`, `node_modules/`, `.git/`, isi `.env*`.

## Cara memeriksa

1. **knip** (`npx knip@5`, sekali jalan, tidak masuk `package.json`), tiga kali:
   - mode biasa dengan titik masuk: rute App Router (`page`, `layout`, `route`, `loading`, `error`, `not-found`,
     `template`, `opengraph-image`, `sitemap`, `robots`, `manifest`), `src/proxy.ts`, `src/auth.ts`, `scripts/**`,
     `prisma/seed.ts`, `prisma.config.ts`, `next.config.ts`, `vitest.config.ts`, dan semua `*.test.ts`;
   - mode `--production` tanpa test sebagai titik masuk, untuk menemukan berkas yang **hanya** dipakai test;
   - hasil knip hanya kandidat.
2. **git grep** untuk setiap kandidat: nama berkas, jalur impor (`@/…` dan relatif), `import()` dinamis, jalur yang
   dirakit dari string, test yang membaca sumber (`readFileSync`), kelas CSS, serta `package.json`, `Dockerfile`,
   `docker-compose*.yml`, `.github/workflows/ci.yml`.
3. **Kamus**: skrip sekali pakai meratakan `en.json` dan `wizard-help.en.json`, lalu mencari setiap nama kunci sebagai
   kata di semua sumber non-test; hasilnya dicek lagi dengan `git grep -F` per kunci. Akses dinamis (`dict.x[id]`,
   `Object.values(...)`) diperiksa terpisah; tidak ada akses kunci dengan template string.
4. **CSS**: skrip sekali pakai mengambil semua selektor kelas dan variabel `--…` dari `src/app/globals.css`, lalu
   mencari pemakainya di semua `src/**/*.{ts,tsx,css}` non-test (termasuk utilitas Tailwind `bg-…` untuk token `@theme`).
5. **Aset `public/`**: untuk setiap berkas (atau keluarga berkas) dicari cara jalurnya dibentuk di kode.

Bukti "dua pemeriksaan independen" di bawah = knip (alat 1) + git grep/skrip (alat 2).

---

## A. YAKIN

Semua berkas di bawah dilacak git (bisa dipulihkan dengan `git checkout`), tidak punya pemakai menurut knip mode
produksi **dan** git grep, dan penghapusannya tidak mengubah apa pun yang dilihat pengguna atau build. Yang ikut
berubah hanya test yang menguji kode mati itu sendiri.

### Y1. Galeri landing mati (#7): `gallery/*`, `hero/*`, `fuse-waves`

| Berkas | Ukuran |
|---|---|
| `src/components/landing/gallery/category-viewer.tsx` | 18,1 KB |
| `src/components/landing/gallery/gallery-logic.ts` | 4,5 KB |
| `src/components/landing/gallery/gallery-provider.tsx` | 1,9 KB |
| `src/components/landing/gallery/hero-wall.tsx` | 8,1 KB |
| `src/components/landing/gallery/template-shelf.tsx` | 9,0 KB |
| `src/components/landing/gallery/{category-viewer,gallery-logic,hero-wall,template-shelf}.test.ts` | 71,5 KB |
| `src/components/landing/hero/{hero-backdrop,hero-floor,hero-grass,hero-section}.tsx`, `hero.css` | 12,5 KB |
| `src/components/landing/hero/hero.test.ts` | 19,7 KB |
| `src/components/landing/fuse-waves.tsx`, `fuse-waves.test.ts` | 4,2 KB |

**Jumlah: 17 berkas, 149,7 KB.**

Bukti:
- knip `--production`: semua berkas di atas "Unused files". Satu-satunya pengimpor `gallery/*` adalah
  `hero/hero-section.tsx` (juga mati) dan test-nya sendiri.
- git grep `HeroSection|HeroWall|GalleryProvider|TemplateShelf|CategoryViewer|FuseWaves` di `src/app`: tidak ada.
  `src/app/[lang]/page.tsx` memakai `LorongSuite` sebagai hero (diuji `fuse-waves.test.ts`: "not.toContain('<HeroSection')").

Ketergantungan yang sudah dicek (tidak putus):
- **Halaman kredit** (`src/app/[lang]/credits/page.tsx`) memakai `PHOTO_CATEGORIES`, `templatesFor` dari
  `src/lib/site-templates.ts` dan `dict.templates.*`. Tidak menyentuh komponen galeri. Tidak menampilkan gambar.
- **Empty state dasbor** (`src/components/dashboard/dashboard-empty.tsx`) memakai `SITE_TEMPLATES` langsung.
- **Kartu jenis di wizard** (`src/components/new-project-dialog.tsx`) memakai `templatesFor(...)[0].pages[0].thumb`.
- **Footer** memakai `landing.gallery.specScanner` (`src/components/site-footer.tsx:169`, `src/lib/footer-copy.ts`).
  Kunci ini **tetap**.

Ikut dihapus dalam commit yang sama:
- Kamus (`id.json` dan `en.json`): `landing.gallery.*` kecuali `specScanner` (38 kunci), seluruh `landing.shelf`
  (15 kunci), `categories.galleryLabel` (1). Jumlah 54 kunci per bahasa.
- `src/app/globals.css` sekitar baris 1926–1934: `@keyframes gallery-focus` dan `.gallery-carousel-item`
  (satu-satunya pemakai `hero-wall.tsx`).

Test yang harus berubah:
- Hapus: 4 test galeri, `hero/hero.test.ts`, `fuse-waves.test.ts` (urutan halaman sudah dijaga `landing-ia.test.ts`).
- `src/lib/palette-guard.test.ts`: buang jalur `landing/hero/`, `gallery/hero-wall.tsx`, `template-shelf.tsx`,
  `category-viewer.tsx`, `fuse-waves.tsx` (baris 36, 163, 171–172) dan blok `heroDir` yang membaca folder
  `hero/` (akan error bila folder hilang).
- `src/lib/site-categories.test.ts:146`: buang `str("galleryLabel")`.
- `src/components/landing/landing-ia.test.ts` `FINAL_KEYS`: buang `"shelf"` (`"gallery"` tetap karena `specScanner`).

Efek: tidak ada yang berubah untuk pengguna; landing sudah tidak memuat galeri sejak 30 Nov.

Perhatian: komentar di `fuse-waves.test.ts` mencatat *"Owner decision 2026-11-30: … the template wall stays in the
repo, unused."* Plan 22 Des (#7) memasukkan galeri ke pembersihan, jadi keputusan lama ini dianggap diganti. Mohon
pemilik menegaskan sekali lagi saat menyetujui laporan.

Commit usulan: `chore(cleanup): hapus galeri landing mati beserta kunci kamus dan test-nya`

### Y2. Komponen landing lama lain tanpa pemakai + kit anatomy

| Berkas | Ukuran |
|---|---|
| `src/components/landing/architecture-strip.tsx` | 16,8 KB |
| `src/components/landing/chassis-frame.tsx` | 2,0 KB |
| `src/components/landing/count-up.tsx` | 1,5 KB |
| `src/components/landing/deliverables-showcase.tsx` | 23,5 KB |
| `src/components/landing/landing-command-dock.tsx` | 19,4 KB |
| `src/components/landing/landing-motion.tsx` | 1,1 KB |
| `src/components/landing/outputs-studio.tsx` | 3,2 KB |
| `src/components/landing/problem-section.tsx` (yang di akar `landing/`, bukan `sections/`) | 1,8 KB |
| `src/components/landing/product-preview.tsx` | 25,5 KB |
| `src/components/landing/reveal.tsx` | 0,8 KB |
| `src/components/landing/sections/iso-figures.tsx` | 4,8 KB |
| `src/components/landing/use-ambient-motion.ts` | 0,6 KB |
| `src/components/landing/lorong/deliverable-3d.tsx` | 17,7 KB |
| `src/components/landing/books/book-list.ts`, `book-shelf.tsx`, `books.test.ts` | 44,6 KB |
| `src/components/landing/loop/gate-loop.tsx`, `loop-geometry.ts`, `gate-loop.test.ts` | 34,2 KB |
| `src/components/landing/flagship-upgrades.test.ts` | 5,5 KB |
| `src/lib/carousel.ts` | 0,2 KB |
| `src/components/iso/iso-kit.ts`, `react/draw.tsx`, `react/live.tsx`, `iso.css`, `LICENSE` | 57,5 KB |

**Jumlah: 26 berkas, 260,6 KB.**

Bukti:
- knip `--production`: semuanya "Unused files" (kecuali `iso.css`/`LICENSE`, yang bukan modul).
- git grep nama komponen dan jalur (`ArchitectureStrip`, `ChassisFrame`, `CountUp`, `DeliverablesShowcase`,
  `LandingCommandDock`, `LandingMotion`, `OutputsStudio`, `ProductPreview`, `Reveal`, `iso-figures`,
  `useAmbientMotion`, `deliverable-3d`, `BookShelf`, `GateLoop`, `carousel`, `components/iso`, `iso.css`) di kode
  non-test: tidak ada pemakai, juga tidak ada `import()` dinamis. `carrier.test.ts` bahkan menegaskan
  `landing-motion` tidak dipasang lagi.
- Unduhan CSV matriks yang masih hidup ada di `src/components/landing/matrix-download.tsx` (dipakai halaman), jadi
  `gate-loop.tsx` dan `landing-command-dock.tsx` bukan satu-satunya sumbernya.

Ikut dihapus:
- Kamus: seluruh `landing.books` (40 kunci), `landing.figure` (1), `landing.pills` (6), `landing.loop.stationLabel`
  dan `landing.loop.total` (2). Jumlah 49 kunci per bahasa. Kunci `landing.loop` lain tetap (dipakai `page.tsx`).

Test yang harus berubah:
- Hapus: `books.test.ts`, `gate-loop.test.ts`, `flagship-upgrades.test.ts`.
- `carrier.test.ts`: buang blok `describe("anatomy kit")`.
- `landing-ia.test.ts`: buang bagian `ProductPreview` di "kept landing components", it "product preview bezel …",
  ekspektasi `gate-loop`/`book-shelf`/`| M12 |`/`| M13 |` pada blueprint, dan `"books"`, `"figure"`, `"pills"` dari
  `FINAL_KEYS` (termasuk cek kunci `pills` di baris 147).
- `lorong/lazy-mount.test.ts`, `lorong/scanner-fps.test.ts`: buang `deliverable-3d.tsx` dari daftar berkas.
- `src/lib/brand-name.test.ts`: cek nama `fuse-matriks-nist-iso.csv` dipindah ke `matrix-download.tsx`.
- `DESIGN-BLUEPRINT.md`: perbarui baris lisensi kit anatomy, baris `clay-section`, dan baris M12/M13 (dibaca test).

Efek: tidak ada untuk pengguna. Catatan: `src/components/landing/motion.ts` **tetap**
(`LANDING_MOTION_QUERY` dipakai `section-entrance.test.ts` untuk menjaga CSS); ekspor `EASE` dan `stagger` di sana
jadi tak terpakai setelah Y1+Y2 dan bisa dibuang di commit yang sama.

Commit usulan: `chore(cleanup): hapus komponen landing lama tanpa pemakai dan kit anatomy`

### Y3. Kunci kamus yang tidak dibaca di mana pun

Diperiksa dua kali: skrip kata (nama kunci tidak muncul di sumber non-test) dan `git grep -F` per kunci (nol hasil di
kode produksi dan test, kecuali `landing-ia.test.ts` yang hanya memuat daftar nama kunci).

| Bagian | Kunci |
|---|---|
| `landing` | `problemEngine`, `studioHotspots`, `statStages`, `statNist`, `statSubsteps`, `statProviders`, `problemStatShow` |
| `admin` | `statTokens`, `ownerActivity` |
| `dashboard` | `onboardingTitle` |
| `auth` | `creatingAccount` |
| `settings` | `usageByDay`, `projectAdded`, `toggleTheme` |
| `studio` | `codeWorkspace`, `editSaved`, `viewReport`, `parseErrorWarning`, `noFilesHint`, `markFixed`, `unmarkFixed`, `markedFixed`, `unmarkedFixed`, `criteriaTitle`, `stageResults`, `actionSteps`, `stepLocked`, `frontendFilesTitle` |
| `deliverables` | `phPat` |
| `workspace` | `nextActionStep`, `moreSteps`, `openSecurityPanel`, `fixPrompt`, `paletteHint`, `buildModeHint` |
| `templatePages` | `invoice`, `open-store`, `pricing`, `wishlist` (tidak ada di `TEMPLATE_PAGE_IDS`; hanya muncul di `scripts/templates/*.json` lama) |

**Jumlah: 39 kunci per bahasa** (di `id.json` dan `en.json`). `wizard-help.*.json`: tidak ada kunci mati (semua
kunci bertanda hubung dibaca lewat id tema/palet/ciri).

Test yang harus berubah: `landing-ia.test.ts` `FINAL_KEYS` (buang 7 kunci `landing`).
Efek: tidak ada. `npm run check:dictionaries` tetap lulus karena dihapus dari kedua bahasa.

Commit usulan: `chore(cleanup): hapus kunci kamus yang tidak dibaca`

### Y4. Kelas dan variabel CSS tanpa pemakai di `src/app/globals.css`

Tidak dipakai sekarang (tidak ada di `.ts/.tsx/.css` lain, tidak dirakit dari string):
- Kelas: `stage-ramp`, `audit-ribbon`, `syn-emerald-card`, `syn-emerald-card-solid`, `syn-card-emerald-bright`,
  `wall-band`, `clay-hover`, `clay-chip`, `clay-btn`, `clay-btn-ghost`, `ledger-row`, `satin-banner`,
  `fuse-monolith`, `fuse-atelier-deck`, `fuse-framed-lifted`, `fuse-stage-wall`, `fuse-prism-beam`,
  `fuse-arch-crest`, `fuse-double-frame`, `fuse-index-badge`, `fuse-light-island`, `fuse-light-island-bright`,
  `fuse-spotlight`, `fuse-horizon-glow`, `footer-badge`, `footer-scanner-chip` (26 kelas, termasuk aturan
  `html[data-contrast="high"]` dan `prefers-reduced-motion` miliknya).
- Variabel: `--dur-slow`, `--corak-snow`, `--corak-field-ink`, `--corak-field-steel`, `--corak-field-accent`,
  `--corak-field-line`, `--room-wall`, `--surface-canvas`, `--surface-elevated`, `--surface-header-gradient`,
  `--surface-hairline-gradient`, `--fuse-bg`, `--clay-glow`, `--fuse-surface-sunken` (14 variabel).

Jadi tak terpakai setelah Y1+Y2: kelas `font-narrow`, `clay-card`, `clay-pill`; variabel `--clay-bg`, `--clay-bg-2`,
`--clay-tint`, `--clay-figure-from`, `--clay-figure-to`.

Bukti: skrip selektor/variabel + git grep per nama. `wall-band` dan `fuse-horizon-glow` hanya muncul di
`landing-design.test.ts` sebagai string **terlarang**, jadi aman.

Test yang harus berubah: `src/lib/palette-guard.test.ts:197` mengharuskan `.clay-btn` ada di wilayah `.landing`;
ganti dengan selektor lain yang masih ada atau buang item itu.
Efek: tidak ada perubahan tampilan.

Commit usulan: `chore(cleanup): buang kelas dan variabel CSS tanpa pemakai`

### Y5. Token palet lama di `src/lib/palette.ts`

Token yang heksnya (atau rgb-nya, atau `PALETTE.<nama>`) tidak dipakai kode hidup mana pun setelah Y1+Y2:
`harbor`, `mist`, `porcelain`, `accentGlow`, `vaultInk`, `vaultDeep`, `vaultSurface`, `vaultLine`, `travertine`,
`paper`, `slateInk`, `silverMist`, `brass`, `champagne` (14 token; `vaultLine` dan `travertine` bahkan sudah tidak
dipakai sekarang).

Bukti: skrip per token di semua `src/**/*.{ts,tsx,css,svg}`; pemakai yang tersisa hanya berkas Y1/Y2 dan
`books.test.ts`. Tidak ada test yang menyebut nama token ini (`contrast.test.ts` memakai token lain).
Efek: guard palet (`palette-guard.test.ts`) jadi lebih ketat; kode hidup tidak memakai heks ini, jadi tetap lulus.
Harus dikerjakan **setelah** Y1 dan Y2.

Commit usulan: `chore(cleanup): buang token palet yang tidak dipakai lagi`

### Y6. Dependensi tanpa impor

| Paket | Bagian | Bukti |
|---|---|---|
| `@radix-ui/react-separator` | dependencies | knip + git grep: tidak ada impor; tidak ada `ui/separator.tsx` |
| `@radix-ui/react-tabs` | dependencies | sama; tidak ada `ui/tabs.tsx` |
| `@radix-ui/react-tooltip` | dependencies | sama; tidak ada `ui/tooltip.tsx` |
| `date-fns` | dependencies | knip + git grep: tidak ada impor |
| `@types/bcryptjs` | devDependencies | `bcryptjs` 3.0.3 membawa tipe sendiri (`umd/index.d.ts`) |

Cara: `npm uninstall <5 paket>` (mengubah `package.json` dan `package-lock.json`; `postinstall` menyalin Monaco lagi).
Test: tidak ada. Efek: tidak ada; typecheck memastikan tipe bcryptjs tetap ada.

Commit usulan: `chore(deps): buang paket yang tidak diimpor`

### Y7. Sisa kecil di kode

- `src/lib/admin-data.ts`: fungsi `usageByUser` (baris 64) tidak dipanggil di mana pun (knip + git grep, satu-satunya
  kemunculan adalah definisinya). `usageBySource`/`usageByUserSplit` tetap (dipakai di berkas yang sama).
- `src/components/hero-banner-backdrop.tsx`: varian `settings` dan `profile` tidak dipakai lagi; satu-satunya
  pemanggil adalah `dashboard/page.tsx` dengan `variant="dashboard"`. Cabang `variant !== "dashboard"` (faset
  lensa) dan tipe `HeroBannerVariant` bisa disederhanakan. Tidak ada test yang menyentuhnya.

Efek: tidak ada. Commit usulan: `chore(cleanup): buang fungsi dan varian banner yang tidak dipakai`

---

## B. RAGU (perlu jawaban pemilik)

### R1. Halaman lab Lorong dan perekam film
- `src/app/[lang]/lab/lorong/page.tsx`, `src/app/[lang]/lab/lorong/reel/page.tsx`, `src/app/api/lorong-reel/route.ts`,
  dan `src/components/landing/lorong/reel/*` (9 berkas: `film`, `kit`, `board-*`, `struktur`, `struktur-plan`,
  `struktur.test`). **12 berkas, 75,5 KB.**
- Bukti: `reel/*` hanya diimpor halaman lab reel dan test. Video yang direkam sudah dihapus dan
  `lorong.test.ts` justru menegaskan folder `public/videos/lorong` tanpa `.webm`. Halaman lab bisa dibuka siapa saja
  di `/{lang}/lab/lorong` (noindex), rute API mati di produksi.
- Alasan ragu: alat pengembang yang mungkin masih dipakai tangan; terdokumentasi di `docs/`.
- Test yang ikut berubah bila dihapus: `lorong/lorong.test.ts` (impor `drawFilm`), `src/lib/route-guards.test.ts`
  (entri `lorong-reel` di baris 23 dan 35).
- Pertanyaan: masih perlu halaman lab dan perekam film?

### R2. Gambar template di `public/templates-local` yang tidak bisa dicapai pengguna
- Semua jalur dibentuk di `src/lib/site-templates.ts` (`/templates-local/<kategori>/<slug>/<halaman>.webp`,
  `…@thumb.webp`, `home@m.webp`). 330 berkas, 5.566 KB.
- **Bisa dicapai pengguna hari ini: 8 berkas, 49 KB**, yaitu thumbnail halaman pertama template pertama tiap
  kategori: `marketplace/pasar-padang/home@thumb`, `ecommerce/toko-bahari/home@thumb`, `lms/akademi-curug/home@thumb`,
  `saas/dasbor-senja/overview@thumb`, `clinic/klinik-samudra/home@thumb`, `company/studio-savana/home@thumb`,
  `news/kabar-fajar/home@thumb`, `api/dok-salju/intro@thumb`. Dipakai kartu jenis di wizard
  (`new-project-dialog.tsx`); tiga di antaranya juga di empty state dasbor (`company`, `ecommerce`, `lms`).
  Halaman kredit tidak memakai gambar.
- **Hanya lewat galeri mati: 322 berkas, ±5.517 KB** (semua 153 halaman penuh 1200×750, 145 thumbnail lain,
  24 `home@m` versi ponsel).
- Alasan ragu: T14 bagian #6 akan membuat ulang dan memotret ulang semua gambar ini; `site-templates.test.ts`
  memeriksa setiap berkas ada dengan ukuran yang benar; `Dockerfile` menyalin seluruh `public/` ke image.
- Pertanyaan: setelah galeri dihapus, cukup simpan thumbnail halaman pertama (dan berhenti membuat halaman penuh +
  versi ponsel), atau tetap simpan semua untuk dipakai nanti?

### R3. Logo PNG di `public/brand`
- `public/brand/fuse-logo-transparent.png` (25,3 KB), `fuse-logo-light-transparent.png` (24,2 KB). 2 berkas, 49,5 KB.
- Bukti: tidak ada rujukan di repo (kode, CSS, README, manifest). Ikon `fuse-icon-192/512.png` dipakai
  `src/app/manifest.ts` dan tetap.
- Alasan ragu: aset merek bisa dipakai di luar repo (laporan TA, slide, README di GitHub).
- Pertanyaan: dipakai di dokumen di luar aplikasi?

### R4. Skrip lama yang dijalankan manual
- `scripts/templates/` (`build-data.py`, `capture.py`, `test_capture.py`, `sources.json`, `capture-report.json`):
  alur lama yang memotret template open-source ke `public/templates/` (folder itu sudah tidak ada). Sudah digantikan
  `scripts/templates-local/`. **Bahaya:** `build-data.py` menulis ulang `src/lib/site-templates.ts` dengan format lama.
- `scripts/check-dictionaries.ts`: tidak dirujuk `package.json`; berisi 14 bahasa (`es`, `zh`, …) yang tidak ada,
  sudah digantikan `scripts/generate-dictionaries.ts`.
- `scripts/.qa-clone-project.ts`, `scripts/.restore-analysis.ts`: skrip basis data sekali pakai (berkas tersembunyi).
- **8 berkas, 85,7 KB.** Tidak ada test, CI, atau Docker yang memanggilnya (`Dockerfile` hanya menyalin `scripts/`).
- Pertanyaan: masih ada yang dijalankan tangan?

### R5. `ClaySection` dan animasi masuk judul (`[data-entrance]`)
- `src/components/landing/clay-section.tsx` (1,0 KB) tidak dipakai halaman mana pun; ia satu-satunya pemakai
  `data-entrance`, jadi blok CSS `@keyframes section-entrance` + `[data-entrance]` di `globals.css` juga tidak
  berpengaruh pada halaman hidup. Diuji `section-entrance.test.ts` (3,4 KB) dan didokumentasikan sebagai M2 di
  `DESIGN-BLUEPRINT.md`.
- Pertanyaan: animasi masuk judul mau dipasang ke bagian landing yang hidup, atau dibuang bersama komponennya?

### R6. Hasil kerja hari ini yang belum punya pemakai
- `game.levelMap` (kamus, dibuat commit `e683b84` hari ini) dan kelas `.px-button` di `globals.css` (dijaga
  `gamification.test.ts`, belum dipakai komponen). Mungkin disiapkan untuk task berikutnya.
- Pertanyaan: memang direncanakan dipakai?

### R7. Folder skill agen yang ikut dilacak git
- `.agents/skills/` (92), `.claude/skills/` (71), `.windsurf/skills/` (71), `skills-lock.json`. **235 berkas, 980,5 KB.**
- Bukan bagian aplikasi; tidak dirujuk kode, build, atau Docker.
- Pertanyaan: memang ingin disimpan di repo (dipakai alat AI di mesin lain), atau cukup lokal?

### R8. Sisa berkas tidak dilacak/diabaikan di akar repo (git tidak bisa memulihkannya)

| Berkas/folder | Isi | Ukuran | Catatan |
|---|---|---|---|
| `Proxmox.png` | 1 berkas | 296 KB | gambar lepas, 24 Sep |
| `dev-server.log` | 1 berkas | 4 KB | log lama, 7 Okt |
| `~$knologi-secure-sdlc.docx` | 1 berkas | 0,2 KB | berkas kunci Word yang tertinggal |
| `.playwright-mcp/` | 71 berkas | 3.253 KB | log konsol dan tangkapan layar Playwright |
| `coverage/` | 97 berkas | 1.813 KB | hasil `test:coverage` lama (24 Sep), dibuat ulang otomatis |
| `.next-admin/` | 594 berkas | 238.353 KB | keluaran `npm run dev:admin`, dibuat ulang otomatis |
| `referensi/` | 18 berkas | 4.288 KB | folder referensi desain pemilik |
| `public/videos/lorong/` | folder kosong | 0 KB | sisa video yang sudah dihapus |

Pertanyaan: boleh dihapus? (`referensi/` kemungkinan besar ingin disimpan.)

### R9. Ekspor yang hanya dipakai di berkasnya sendiri atau oleh test
knip mencatat sekitar 56 ekspor (dan 76 tipe) tanpa pengimpor di kode produksi, mis. `buttonVariants`,
`badgeVariants`, `CardFooter`, `DialogPortal`, `csrf.ts` (`CSRF_HEADER_NAME`), `pdf.tsx` (`build*Pdf`),
`result.ts` (`normalizeCategory`, `normalizeArtifactRecord`). Hampir semuanya **dipakai** di dalam berkasnya sendiri
atau oleh test; yang berlebih hanya kata `export`. Saran: biarkan (perubahan banyak, manfaat kecil).

---

## C. DIPAKAI (jangan dihapus nanti)

- `src/lib/palette.ts`: dasar guard palet (`findOffPalette` di `palette-guard`, `contrast`, `credits` test).
- `src/components/landing/motion.ts`: `LANDING_MOTION_QUERY` dipakai `section-entrance.test.ts` dan `motion.test.ts`.
- `tw-animate-css`, `tailwindcss`: diimpor `globals.css` (knip tidak membaca impor CSS). Variabel `--tw-enter-*`/
  `--tw-exit-*` dan aturan `.animate-ping` di `globals.css` mematikan animasi untuk `prefers-reduced-motion`.
- `gsap`: diimpor dinamis di `lorong-suite.tsx:489`. `dotenv`: `prisma.config.ts`, `prisma/seed.ts`.
  `docx`: `scripts/generate-docs.ts`.
- `--fuse-accent-text`: dijaga `contrast.test.ts` (setelah Y1 tidak dipakai komponen; biarkan bersama test-nya).
- `public/landing/*.jpg` (6 berkas, lewat `landing-data.ts` → `StudioSection`), `public/landing/footer-panorama.png`
  (`site-footer.tsx`), `public/brand/fuse-icon-*.png` (`manifest.ts`), `public/sw.js` (`pwa-register.tsx`).
- `public/monaco/`: tidak dilacak, disalin `scripts/copy-monaco.mjs` saat `predev`/`prebuild`/`postinstall`,
  dipakai `code-editor.tsx`.
- 8 thumbnail `public/templates-local` di R2.
- Kamus `templates.*` (24 deskripsi, halaman kredit), `wizard.themes.*`, `wizard.palettes.*` dan kunci bertanda hubung
  di `wizard-help` (dibaca lewat id), `landing.gallery.specScanner` (footer).
- `scripts/templates-local/*`, `copy-monaco.mjs`, `dev-admin.mjs`, `e2e-scan.ts`, `generate-dictionaries.ts`,
  `generate-docs.ts`, `backfill-requirements.ts`: semua dipanggil `package.json` atau CI.
- Dokumen di akar (`instrumen-*.md/.docx`, `teknologi-shieldforge.*` dibuat `npm run docs:tech`;
  `panduan-jalankan-app.docx`, `DESIGN-BLUEPRINT.md`, `DEPLOY.md`, `README.md`), `reports/`, `research_notes/`
  (22 berkas, 2.654 KB, catatan pemilik), `Caddyfile` (`docker-compose.prod.yml`), `CLAUDE.md`, `AGENTS.md`.
- Tidak dilacak tetapi dibuat otomatis: `.next/`, `src/generated/` (Prisma client, disalin `Dockerfile`),
  `next-env.d.ts`, `tsconfig.tsbuildinfo`.
- Tidak ditemukan berkas cadangan (`.bak`, `.orig`, `.old`, `~`) yang dilacak git.

---

## Urutan commit yang disarankan

1. Y1 galeri → 2. Y2 landing lama + kit anatomy → 3. Y3 kamus → 4. Y4 CSS → 5. Y5 token palet →
6. Y6 dependensi → 7. Y7 sisa kecil. Setiap langkah: `npx vitest run`, `npm run typecheck`, `npm run lint`,
`npm run check:dictionaries` hijau.

## Total

| Kelas | Berkas | Ukuran | Selain berkas |
|---|---|---|---|
| **YAKIN** (dihapus) | 43 berkas | 410,3 KB | 142 kunci kamus per bahasa (54 + 49 + 39), 30 kelas + 19 variabel CSS, 14 token palet, 5 paket npm, 1 fungsi, 1 varian komponen; ±12 berkas test/dokumen diedit |
| **RAGU** (dilacak git) | 581 berkas | ±6.712 KB | R1 12 · R2 322 · R3 2 · R4 8 · R5 2 · R7 235; plus 1 kunci kamus + 1 kelas CSS (R6) |
| **RAGU** (tidak dilacak) | 783 berkas + 1 folder kosong | ±248.007 KB | terbesar `.next-admin/` 238.353 KB |
| **DIPAKAI** | – | – | daftar C |

Tiga kelompok terbesar: R7 skill agen (980,5 KB dilacak), R2 gambar template tak terjangkau (±5.517 KB),
Y2 komponen landing lama + kit anatomy (260,6 KB). Di luar git: `.next-admin/` (238 MB).
