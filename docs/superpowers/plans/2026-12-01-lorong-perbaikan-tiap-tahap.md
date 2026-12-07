# Perbaikan Desain & Komponen Tiap Tahap Lorong Bukti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans with superpowers:test-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyelaraskan kualitas desain visual, konstruksi mekanis 3D, kelengkapan papan artefak, kontrol video player, hotspot interaktif, dan kebersihan tekstur di Tahap 01–05 Lorong Bukti tanpa menyentuh komponen buku Tahap 05 (`book.ts` & `panels/book-pages.ts`).

**Architecture:** `room.ts` dan `exhibits/kit.ts` menyediakan kerangka ruang bebas-mojibake, podium berbibir penahan, serta komponen `plinth`/`displayBoard` bergaya instrumen museum. `facts.ts` dan `content.ts` menyatukan metadata ISO per kebutuhan, kontrol player untuk 8 pameran Tahap 01–04, serta kamus hotspot dwibahasa. Masing-masing berkas `exhibits/*.ts` dan `reel/*` diperbarui per tahap agar seluruh komponen berpijak secara fisik dan sinkron dengan narasi produk.

**Tech Stack:** TypeScript, Three.js 0.187, React 19, Next.js 16, Tailwind CSS v4, Vitest 3.

**Spec:** `docs/superpowers/specs/2026-12-01-lorong-perbaikan-tiap-tahap-design.md`

## Global Constraints

- **JANGAN PERNAH menyentuh `src/components/landing/lorong/book.ts` atau `src/components/landing/lorong/panels/book-pages.ts`** (0 byte perubahan).
- Jangan menyentuh berkas di luar `src/components/landing/lorong/**`, `src/app/api/lorong-reel/route.ts`, `src/app/[lang]/lab/lorong/reel/page.tsx`, dan `docs/superpowers/**` (biarkan perubahan tidak terkait di `dashboard/` dan `studio/` tetap apa adanya).
- Jangan menjalankan `npm run build` di direktori kerja aktif (`AGENTS.md`); gunakan `npm run verify`.
- Tanpa dependensi baru, tanpa `backdrop-blur`, dan jaga `PRINT_INK` (`#d3e0ec`) agar tetap lolos batas luminansi & kontras.
- Pertahankan `VIDEO_SIDE = [null, -1, -1, -1, null]` supaya vista pintu masuk Hero dan galeri 6 podium Tahap 05 tidak terhalang layar gantung.

## Review Focus

- `book.ts` dan `panels/book-pages.ts` harus 100% tidak berubah, dan posisi/orientasi `LECTERNS` di `room.ts` tidak boleh menggeser buku atau mematahkan raycast `pickLectern`.
- Tidak boleh ada karakter mojibake (`/[ÃÂâÏ]/`) tersisa di seluruh berkas sumber `src/components/landing/lorong/**`.
- `ARTIFACTS[lang]` di `content.ts` harus tetap panjang 6 sesuai urutan `DELIVERABLE_FILES`, sementara `artifactOf(lang, id)` harus bisa mengembalikan baik artefak serah terima maupun hotspot pameran Tahap 01–04 di kedua bahasa (`id` dan `en`).
- Semua 8 pameran di Tahap 01–04 harus menjaga `duration === loop(time, duration)` (dipagari tes `lorong.test.ts`), mendaftarkan minimal 1 `hotspot` valid, memiliki `displayBoard`, dan mengaktifkan `hasPlayer`.
- `struktur-plan.ts` tetap mempertahankan 9 part ber-ID unik (`layer-0..2`, `chip-0-0..chip-2-1`) pada kurva waktu yang sama sambil memakai `shape: "cyl"` untuk komponen basis data.

---

### Task 1: Ruang Bebas Mojibake, Portal Rilis, Kit Plinth/Board, Player Merata & Kamus Hotspot

**Files:**
- Modify: `src/components/landing/lorong/copy.ts`
- Modify: `src/components/landing/lorong/facts.ts`
- Modify: `src/components/landing/lorong/content.ts`
- Modify: `src/components/landing/lorong/room.ts`
- Modify: `src/components/landing/lorong/scene.ts`
- Modify: `src/components/landing/lorong/exhibits/kit.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces:
  - `COPY[lang].ui.releaseExit: string` (`"RILIS →"` / `"RELEASE →"`) & `COPY[lang].ui.releaseCta: string`
  - `REQUIREMENT_IDS[i]: { id: string; nist: string; iso: string }`
  - `hasPlayer(station, side)` -> `true` for `station` `0..3` & `side` `-1 | 1`, `false` for `station === 4`
  - `HOTSPOT_IDS` & `artifactOf(lang, id)` resolving both `ARTIFACTS` and `HOTSPOTS`
  - `buildRoom(scene: THREE.Scene, releaseLabel?: string): void`
  - `displayBoard(w, h, tint, draw, side?: 1 | -1): THREE.Group`

- [ ] **Step 1: Write failing tests in `lorong.test.ts`**
  Assert: (a) zero `/[ÃÂâÏ]/` mojibake across all `.ts`/`.tsx` files in `src/components/landing/lorong`; (b) `buildRoom` receives `copy.ui.releaseExit` and both languages define `releaseExit` & `releaseCta`; (c) `REQUIREMENT_IDS` carries non-empty `iso` codes; (d) `hasPlayer` returns `true` for all 8 stage `0..3` sides and `false` for stage `4`; (e) `artifactOf(lang, id)` resolves all 8 stage hotspot IDs (`req-rack`, `pii-vault`, `ui-plan`, `stride-gate`, `run-manifest`, `param-gate`, `code-scanner`, `score-gauge`) in both `id` and `en` while keeping `ARTIFACTS[lang]` at 6 items.
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong/lorong.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement room, kit, facts, copy, and hotspot dictionary updates**
  Fix mojibake & upgrade exit portal, dressing, and `3.6m` backdrop in `room.ts`; pass `copy.ui.releaseExit` in `scene.ts`; upgrade `plinth()` and `displayBoard(..., side)` in `exhibits/kit.ts`; update `PLAYER_SIDES` & `REQUIREMENT_IDS` in `facts.ts`; add `HOTSPOT_IDS`/`HOTSPOTS` in `content.ts`; add `releaseExit` & `releaseCta` in `copy.ts`.
- [ ] **Step 4: Run Vitest & Typecheck to verify GREEN**
  Run: `npx vitest run src/components/landing/lorong && npm run typecheck` -> Expected: PASS.

---

### Task 2: Tahap 01 — Konsol Brief, Rak Indeks `REQ-SEC` (+ ISO), Brankas `PII` Berpengunci & Konsol Stack

**Files:**
- Modify: `src/components/landing/lorong/exhibits/analisis.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `REQUIREMENT_IDS` (`.iso`), `displayBoard(..., side)`, `HOTSPOT_IDS` (`"req-rack"`, `"pii-vault"`).
- Produces: `analisisLeft` & `analisisRight` with grounded mechanical frames, `displayBoard` on both sides, `plaque` durations (`12`, `11`), and `hotspots`.

- [ ] **Step 1: Write failing tests in `lorong.test.ts`**
  Build `analisisLeft` and `analisisRight` in a test with `COPY.id.scene`: assert both return `hotspots` (`req-rack`, `pii-vault`), both include a `displayBoard`, `analisisLeft` paints `req.iso`, and `analisisRight` positions its lock mechanism over the PII bin (`x ≈ 1.6`, `y > 1.2`) rather than on the outer floor (`x > 2.1`).
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong/lorong.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `analisisLeft` and `analisisRight` in `exhibits/analisis.ts`**
  Build angled Brief Console + dual-rail slotted Requirement Rack + `NIST`/`ISO` badges + header readout in `analisisLeft`; build hinged/latched PII Vault lid + top padlock + Stack Architecture Console with 3 bin conduits + `DATA & STACK` `displayBoard` in `analisisRight`.
- [ ] **Step 4: Run Vitest & Typecheck to verify GREEN**
  Run: `npx vitest run src/components/landing/lorong && npm run typecheck` -> Expected: PASS.

---

### Task 3: Tahap 02 — Konsol `uiPlan`, Tukar `displayBoard`, Gerbang Fisik STRIDE & Silinder Film 3D

**Files:**
- Modify: `src/components/landing/lorong/exhibits/desain.ts`
- Modify: `src/components/landing/lorong/content.ts`
- Modify: `src/components/landing/lorong/reel/struktur-plan.ts`
- Modify: `src/components/landing/lorong/reel/struktur.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`
- Test: `src/components/landing/lorong/reel/struktur.test.ts`

**Interfaces:**
- Consumes: `displayBoard(..., side)`, `HOTSPOT_IDS` (`"ui-plan"`, `"stride-gate"`).
- Produces: `desainLeft` (with `STYLE` board, `uiPlan` console, grounded monitor, vector cup icon, `ui-plan` hotspot), `desainRight` (with `STRIDE` board, grounded Trust Boundary gate, framed STRIDE matrix board, `stride-gate` hotspot), and `PARTS` in `struktur-plan.ts` using `"cyl"` on `chip-2-0` & `chip-2-1`.

- [ ] **Step 1: Write failing tests in `lorong.test.ts` & `struktur.test.ts`**
  Assert: (a) `desain.ts` contains no emoji `☕` and no `IcosahedronGeometry`; (b) both `desainLeft` and `desainRight` expose `hotspots` (`ui-plan`, `stride-gate`) and each has its own `displayBoard`; (c) `PARTS` in `struktur-plan.ts` uses `shape: "cyl"` for database parts `chip-2-0` and `chip-2-1`.
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong` -> Expected: FAIL.
- [ ] **Step 3: Implement Stage 02 exhibits, content alignment, and 3D film cylinders**
  Update `desain.ts`, `content.ts`, `struktur-plan.ts`, and `struktur.ts`.
- [ ] **Step 4: Run Vitest & Typecheck to verify GREEN**
  Run: `npx vitest run src/components/landing/lorong && npm run typecheck` -> Expected: PASS.

---

### Task 4: Tahap 03 — Kode Terbaca, Klem Segel Kaset `run.json`, Gerbang Pipa Anti-Injeksi & Perbaikan Film

**Files:**
- Modify: `src/components/landing/lorong/exhibits/pengembangan.ts`
- Modify: `src/components/landing/lorong/reel/film.ts`
- Modify: `src/components/landing/lorong/reel/kit.ts`
- Create: `src/components/landing/lorong/reel/board-analysis.ts`
- Modify: `src/app/[lang]/lab/lorong/reel/page.tsx`
- Modify: `src/app/api/lorong-reel/route.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `displayBoard(..., side)`, `HOTSPOT_IDS` (`"run-manifest"`, `"param-gate"`).
- Produces: `pengembanganLeft` & `pengembanganRight` with grounded frames, `displayBoard` on both sides, `14s`/`10s` plaques, `hotspots`; `FilmStage = 1 | 2 | 3 | 4 | 5` without red `scanOverlay` on Stage 3.

- [ ] **Step 1: Write failing tests in `lorong.test.ts`**
  Assert: (a) both `pengembanganLeft` and `pengembanganRight` expose `hotspots` (`run-manifest`, `param-gate`) and `displayBoard`s; (b) `film.ts` wires `board-analysis` for stage 1 and does not run `scanOverlay` on stage 3 or stage 4.
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong/lorong.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement Stage 03 exhibits and film updates**
  Upgrade `pengembanganLeft` (workstation stand, readable secure code overlay, slotted cassette frame + descending top seal clamp, side-mounted live `/login` preview) and `pengembanganRight` (stanchion-mounted parameterization gate + input/output pipes + shard quarantine tray + header status display + `PW.5.1` `displayBoard`); create `board-analysis.ts` and clean `scanOverlay` in `film.ts`.
- [ ] **Step 4: Run Vitest & Typecheck to verify GREEN**
  Run: `npx vitest run src/components/landing/lorong && npm run typecheck` -> Expected: PASS.

---

### Task 5: Tahap 04 — Rel Gantri Laser, Landasan Parkir `pip-audit`, Pedestal Dial Skor & Pelat Rumus

**Files:**
- Modify: `src/components/landing/lorong/exhibits/pengujian.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `displayBoard(..., side)`, `HOTSPOT_IDS` (`"code-scanner"`, `"score-gauge"`).
- Produces: `pengujianLeft` (gantry rails, docked `pip-audit` pad on plinth, quad-arm active drones with scan cones, `SCAN` `displayBoard`, `code-scanner` hotspot) & `pengujianRight` (pedestal-mounted score dial, explicit formula plate, header frame for `100`, `12s` plaque, `score-gauge` hotspot).

- [ ] **Step 1: Write failing tests in `lorong.test.ts`**
  Assert: both `pengujianLeft` and `pengujianRight` expose `hotspots` (`code-scanner`, `score-gauge`), both include a `displayBoard`, `pengujianLeft` parks the skipped drone on the low docking pad (`y < 1.5`) instead of mid-air (`y > 2.5`), and `pengujianRight` renders the penalty weight formula (`20` / `10` / `4` / `1`).
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong/lorong.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `pengujianLeft` and `pengujianRight` in `exhibits/pengujian.ts`**
  Add gantry rails, `pip-audit` docking station, drone outriggers + scan cones, `SCAN` `displayBoard`, dial pedestal + bezel, and formula plate.
- [ ] **Step 4: Run Vitest & Typecheck to verify GREEN**
  Run: `npx vitest run src/components/landing/lorong && npm run typecheck` -> Expected: PASS.

---

### Task 6: Tahap 05 (Tanpa Menyentuh Buku!) — Podium Berbibir Penahan, CTA Akhir Lorong & Verifikasi Menyeluruh

**Files:**
- Modify: `src/components/landing/lorong/room.ts`
- Modify: `src/components/landing/lorong/lorong-suite.tsx`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `COPY[lang].ui.releaseCta`, `LECTERNS` (unchanged coordinates & tilt).
- Produces: Upgraded `buildLecterns()` with book-stop lip, stepped base, neck collar, and double-framed plaque; Stage 5 forward-view CTA row (`Mulai proyek` + `Lihat 6 keluaran ↓`) and responsive HUD spacing; verified zero diff on `book.ts` & `panels/book-pages.ts`.

- [ ] **Step 1: Write failing tests in `lorong.test.ts`**
  Assert: (a) `buildLecterns` builds a `bookStop` ledge on every lectern while keeping `LECTERNS` positions identical; (b) `lorong-suite.tsx` renders `#hasil` (`releaseCta`) at Stage 5 (`i === 4`); (c) `book.ts` and `panels/book-pages.ts` remain untouched.
- [ ] **Step 2: Run Vitest to verify RED**
  Run: `npx vitest run src/components/landing/lorong/lorong.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `buildLecterns` upgrade in `room.ts` and Stage 05 CTA / HUD spacing in `lorong-suite.tsx`**
  Add stepped base + brass studs + column collar + `userData.bookStop` ledge + double-framed plaque to `buildLecterns`; add Stage 5 CTA links and short-screen spacing polish in `lorong-suite.tsx`.
- [ ] **Step 4: Run full project verification & fresh code review**
  Run: `npm run verify` (`typecheck`, `lint`, `check:dictionaries`, full `vitest run`) + verify `git diff src/components/landing/lorong/book.ts src/components/landing/lorong/panels/book-pages.ts` is empty.
