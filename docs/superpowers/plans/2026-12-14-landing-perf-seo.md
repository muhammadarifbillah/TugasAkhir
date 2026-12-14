# Landing Page — Perbaikan Lighthouse (SEO + TBT) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Naikkan skor Lighthouse landing page dari SEO 85 → 100 dan tekan Total Blocking Time dari 11–18 s (desktop) / 31,7 s (mobile) ke angka yang wajar, tanpa mengubah tampilan.

**Architecture:** Dua akar masalah. (1) `generateMetadata` tidak punya `metadataBase`, jadi `canonical` dan `hreflang` keluar sebagai URL relatif yang ditolak Lighthouse. (2) Tiga scene WebGL (lorong hero + dua meja putar) membangun dan merender di main thread dengan laju penuh. Perbaikannya: satu helper murni `createFrameGate(fps)` untuk membatasi laju render, dipakai meja putar (15 fps) dan scene lorong saat idle (30 fps); dua meja putar di bawah fold baru membuat renderer saat mendekati viewport.

**Tech Stack:** Next.js 16 (App Router, Turbopack dev / webpack build), React 19, three.js, Lenis, GSAP, Vitest, Lighthouse 13.

**Spec:** hasil audit di `%TEMP%\opencode\lh-prod-desktop.json`, `lh-prod-desktop2.json`, `lh-prod-mobile.json` (desktop perf 59–60, mobile 60; SEO 85; a11y 100; BP 100; TBT 11,1–18,0 s desktop, 31,65 s mobile; TTI 13–41 s; FCP/LCP 0,3–1,3 s; CLS 0–0,014; transfer 758–761 KiB).

## Global Constraints

- **JANGAN** jalankan `npm run build` / `npx next build` di `C:\Users\Arif\Downloads\TugasAkhir` selama `npm run dev` hidup di sana (AGENTS.md: `.next` dipakai bersama → route 404). Build produksi hanya di worktree `C:\Users\Arif\.local\share\opencode\worktree\3aaa08\lh-prod`.
- Dev server tetap di port 3000; server produksi untuk audit di port 3100.
- Commit per task, pesan bahasa Indonesia dengan prefix conventional (`perf:`, `feat:`, `docs:`). Push hanya setelah seluruh task selesai dan tes hijau.
- Lighthouse hanya dijalankan pada **build produksi**. Audit pada dev server tidak dipakai sebagai bukti.
- Jangan ubah salinan marketing, struktur section, atau warna. Perubahan hanya pada perilaku render dan metadata.
- Target akhir (gate Task 6): SEO 100, a11y 100, BP 100, TBT desktop ≤ 4 000 ms, TBT mobile ≤ 10 000 ms, scroll p95 ≤ 21 ms. Bila salah satu tidak tercapai, catat angka nyata dan **berhenti** — optimasi lanjutan menunggu keputusan pemilik.

## Review Focus

1. **`prefers-reduced-motion` / animasi dimatikan:** gate fps tidak boleh mematikan animasi permanen — kalau frame terus ditolak, pengguna melihat kanvas beku.
2. **IntersectionObserver tidak tersedia atau elemen tak pernah terlihat:** meja putar yang di-*arm* tidak boleh berakhir sebagai kanvas kosong permanen.
3. **Interaksi setelah scroll:** kombinasi jeda 150 ms saat scroll (sudah ada) + gate 15 fps tidak boleh membuat putaran macet saat pengguna berhenti menggulir lalu men-drag.
4. **Regresi scroll:** gate tidak boleh membuat scroll lebih berat; ukur p95 frame saat wheel di `#masalah` dan `#tahap`.
5. **`APP_URL` tidak diset di server produksi:** canonical/hreflang tidak boleh diam-diam memakai `localhost`; dokumentasi env harus ikut diperbarui.

---

### Task 1: Helper `createFrameGate(fps)`

**Files:**
- Create: `src/lib/frame-gate.ts`
- Test: `src/lib/frame-gate.test.ts`

**Interfaces:**
- Consumes: tidak ada.
- Produces: `export function createFrameGate(fps: number): (now: number) => boolean` — mengembalikan fungsi yang `true` bila interval `1000/fps` sudah lewat sejak pemanggilan `true` terakhir, dan `false` bila belum. Dipakai di Task 3 dan Task 5.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { describe, expect, it } from "vitest";
import { createFrameGate } from "./frame-gate";

describe("createFrameGate", () => {
  it("opens on the first frame", () => {
    expect(createFrameGate(15)(1000)).toBe(true);
  });

  it("stays closed until the interval passes", () => {
    const gate = createFrameGate(15);
    expect(gate(1000)).toBe(true);
    expect(gate(1050)).toBe(false);
    expect(gate(1066)).toBe(false);
    expect(gate(1067)).toBe(true);
  });

  it("honours the requested rate", () => {
    const gate = createFrameGate(2);
    expect(gate(0)).toBe(true);
    expect(gate(400)).toBe(false);
    expect(gate(500)).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/lib/frame-gate.test.ts`
Expected: FAIL — `Failed to resolve import "./frame-gate"`.

- [ ] **Step 3: Implementasi `src/lib/frame-gate.ts`**

```ts
export function createFrameGate(fps: number) {
  const interval = 1000 / fps;
  let last = Number.NEGATIVE_INFINITY;
  return (now: number): boolean => {
    if (now - last < interval) return false;
    last = now;
    return true;
  };
}
```

- [ ] **Step 4: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/lib/frame-gate.test.ts`
Expected: PASS 3/3.

- [ ] **Step 5: Commit**

```bash
git add src/lib/frame-gate.ts src/lib/frame-gate.test.ts
git commit -m "feat(perf): helper createFrameGate untuk membatasi laju render per fps"
```

---

### Task 2: SEO — canonical/hreflang absolut

**Files:**
- Modify: `src/app/[lang]/layout.tsx:76-83` (`generateMetadata`)
- Modify: `DEPLOY.md` (tabel env, dekat baris `POSTGRES_PASSWORD`)
- Test: `src/app/[lang]/layout.test.ts` (baru)

**Interfaces:**
- Consumes: env `APP_URL` (sudah dipakai `src/app/robots.ts:3` dan `src/app/sitemap.ts:4` dengan default `http://localhost:3000`).
- Produces: metadata landing dengan `metadataBase` absolut; `canonical` dan `hreflang` menjadi URL penuh.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/app/[lang]/layout.tsx"), "utf8");

describe("locale metadata", () => {
  it("anchors relative canonical/hreflang to an absolute base", () => {
    expect(source).toContain("metadataBase");
    expect(source).toContain("process.env.APP_URL");
  });

  it("keeps both locales in the alternates map", () => {
    expect(source).toMatch(/canonical:\s*`\/\$\{lang\}`/);
    expect(source).toContain("languages: Object.fromEntries(locales.map");
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run "src/app/[lang]/layout.test.ts"`
Expected: FAIL — `expected ... to contain "metadataBase"`.

- [ ] **Step 3: Tambahkan `metadataBase` di `generateMetadata`**

```ts
    return {
      ...meta,
      metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
      alternates: {
        canonical: `/${lang}`,
        languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
      },
    };
```

- [ ] **Step 4: Dokumentasikan `APP_URL` di `DEPLOY.md`**

Tambahkan satu baris di tabel env (`DEPLOY.md`, tabel yang memuat `POSTGRES_PASSWORD`):

```
| `APP_URL` | URL publik aplikasi, mis. `https://contoh.ac.id` (dipakai canonical, hreflang, sitemap, robots) |
```

- [ ] **Step 5: Jalankan tes, pastikan lolos**

Run: `npx vitest run "src/app/[lang]/layout.test.ts"`
Expected: PASS 2/2.

- [ ] **Step 6: Verifikasi output HTML absolut di dev server**

Run: `(Invoke-WebRequest "http://localhost:3000/id" -UseBasicParsing).Content | Select-String 'rel="(canonical|alternate)"'`
Expected: `href="http://localhost:3000/id"` dan `href="http://localhost:3000/en"` (bukan `href="/id"`).

- [ ] **Step 7: Commit**

```bash
git add "src/app/[lang]/layout.tsx" "src/app/[lang]/layout.test.ts" DEPLOY.md
git commit -m "fix(seo): metadataBase dari APP_URL agar canonical dan hreflang absolut"
```

---

### Task 3: Batasi meja putar 3D ke 15 fps

**Files:**
- Modify: `src/components/landing/lorong/scanner-3d.tsx` (fungsi `tick`, clamp `dt`)
- Modify: `src/components/landing/lorong/deliverable-3d.tsx:293-327` (`tick`, clamp `dt`)
- Test: `src/components/landing/lorong/scanner-fps.test.ts` (baru, pola source-check seperti `smooth-scroll.test.ts`)

**Interfaces:**
- Consumes: `createFrameGate` dari Task 1 (`import { createFrameGate } from "@/lib/frame-gate";`).
- Produces: kedua `tick` melempar frame yang belum jatuh tempo; `dt` di-clamp ke `0.1` supaya kecepatan rotasi tetap saat 15 fps.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("3D turntables", () => {
  for (const file of ["src/components/landing/lorong/scanner-3d.tsx", "src/components/landing/lorong/deliverable-3d.tsx"]) {
    it(`${file} renders at a capped rate`, () => {
      const source = read(file);
      expect(source).toContain('import { createFrameGate } from "@/lib/frame-gate"');
      expect(source).toContain("createFrameGate(15)");
      expect(source).toContain("Math.min(0.1,");
    });
  }
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/components/landing/lorong/scanner-fps.test.ts`
Expected: FAIL pada kedua file.

- [ ] **Step 3: `scanner-3d.tsx`**

Di dalam effect, dekat `let resumeAt = 0;`, tambah `const gate = createFrameGate(15);`.
Di awal `tick`, setelah guard `resumeAt`:

```ts
      if (!gate(now)) {
        raf = inView ? requestAnimationFrame(tick) : 0;
        return;
      }
```

Ganti `Math.min(0.05, (now - last) / 1000)` menjadi `Math.min(0.1, (now - last) / 1000)`.

- [ ] **Step 4: `deliverable-3d.tsx`**

Sama: `const gate = createFrameGate(15);` dekat `let inView = false;`, lalu di awal `tick`:

```ts
      if (!gate(now)) {
        raf = inView ? requestAnimationFrame(tick) : 0;
        return;
      }
```

dan `Math.min(0.05, ...)` → `Math.min(0.1, ...)`.

- [ ] **Step 5: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/components/landing/lorong/scanner-fps.test.ts`
Expected: PASS 2/2.

- [ ] **Step 6: Verifikasi perilaku di browser**

Buka `http://localhost:3000/id#masalah`, tunggu 2 s, lalu di console:

```js
await new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(n); }; requestAnimationFrame(f); })
```

Bandingkan jumlah frame turntable dengan `performance.now()` loop: rotasi tetap berjalan (kanvas tidak beku) dan tidak ada `Uncaught` di console.

- [ ] **Step 7: Commit**

```bash
git add src/components/landing/lorong/scanner-3d.tsx src/components/landing/lorong/deliverable-3d.tsx src/components/landing/lorong/scanner-fps.test.ts
git commit -m "perf(landing): batasi meja putar 3D ke 15 fps"
```

---

### Task 4: Meja putar di bawah fold baru init WebGL saat mendekat

**Files:**
- Modify: `src/components/landing/lorong/scanner-3d.tsx` (state + effect)
- Modify: `src/components/landing/lorong/deliverable-3d.tsx` (state + effect)
- Test: `src/components/landing/lorong/lazy-mount.test.ts` (baru)

**Interfaces:**
- Consumes: ref `wrapRef` yang sudah ada di kedua komponen.
- Produces: keduanya punya state `armed` + effect observer dengan `rootMargin: "400px"`; effect WebGL diawali `if (!armed) return;` dan `armed` masuk dependency.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("below-fold turntables", () => {
  for (const file of ["src/components/landing/lorong/scanner-3d.tsx", "src/components/landing/lorong/deliverable-3d.tsx"]) {
    it(`${file} arms its renderer only near the viewport`, () => {
      const source = read(file);
      expect(source).toContain("useState(false)");
      expect(source).toContain('rootMargin: "400px"');
      expect(source).toMatch(/if \(!armed\) return;/);
    });
  }
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/components/landing/lorong/lazy-mount.test.ts`
Expected: FAIL pada kedua file.

- [ ] **Step 3: Tambahkan gate mount di `scanner-3d.tsx`**

Setelah `const wrapRef = ...`, tambah `const [armed, setArmed] = useState(false);` lalu effect kecil **sebelum** effect WebGL:

```tsx
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || armed) return;
    if (typeof IntersectionObserver === "undefined") {
      setArmed(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setArmed(true);
        io.disconnect();
      },
      { rootMargin: "400px" },
    );
    io.observe(wrap);
    return () => io.disconnect();
  }, [armed]);
```

Pada effect WebGL: baris pertama `const wrap = ...; const canvas = ...; if (!wrap || !canvas) return;` tetap, tambahkan `if (!armed) return;` tepat setelahnya, dan ganti dependency `}, [copy]);` menjadi `}, [copy, armed]);`.

- [ ] **Step 4: Lakukan hal yang sama di `deliverable-3d.tsx`**

Effect observer identik (memakai `wrapRef` miliknya); effect WebGL diberi guard `if (!armed) return;` dan dependency `}, [items, armed]);`.

- [ ] **Step 5: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/components/landing/lorong/lazy-mount.test.ts`
Expected: PASS 2/2.

- [ ] **Step 6: Verifikasi di browser**

Muat `http://localhost:3000/id` tanpa scroll, lalu:

```js
document.querySelectorAll("canvas").length
```

Expected: `1` (hanya kanvas lorong). Setelah `document.getElementById("masalah").scrollIntoView()`, tunggu 2 s → `2`.

- [ ] **Step 7: Commit**

```bash
git add src/components/landing/lorong/scanner-3d.tsx src/components/landing/lorong/deliverable-3d.tsx src/components/landing/lorong/lazy-mount.test.ts
git commit -m "perf(landing): init meja putar 3D saat mendekati viewport"
```

---

### Task 5: Scene lorong hero maksimal 30 fps saat idle

**Files:**
- Modify: `src/components/landing/lorong/scene.ts:805-810` (awal `frame`)
- Test: `src/components/landing/lorong/hero-idle.test.ts` (baru)

**Interfaces:**
- Consumes: `createFrameGate` dari Task 1; variabel `still` dan `entered` yang sudah ada di closure `createLorong`.
- Produces: saat `still || !entered`, `frame` melempar frame yang belum jatuh tempo; saat berjalan/masuk, 60 fps penuh.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("corridor hero", () => {
  it("caps the idle frame rate", () => {
    const source = readFileSync(join(process.cwd(), "src/components/landing/lorong/scene.ts"), "utf8");
    expect(source).toContain('import { createFrameGate } from "@/lib/frame-gate"');
    expect(source).toContain("createFrameGate(30)");
    expect(source).toMatch(/if \(still \|\| !entered\) \{\s*\n\s*if \(!idleGate\(/);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/components/landing/lorong/hero-idle.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi di `scene.ts`**

Dekat `const frame = () => {` tambahkan sebelum fungsi:

```ts
  const idleGate = createFrameGate(30);
```

dan di dalam `frame`, tepat setelah `if (disposed || !visible) return;`:

```ts
    if (still || !entered) {
      if (!idleGate(performance.now())) return;
    }
```

- [ ] **Step 4: Jalankan tes, pastikan lolos**

Run: `npx vitest run src/components/landing/lorong/hero-idle.test.ts`
Expected: PASS.

- [ ] **Step 5: Verifikasi tanpa regresi interaksi**

Muat `http://localhost:3000/id`, gerakkan mouse (walk) — kamera tetap mulus saat masuk; lalu berhenti dan pastikan animasi napas/banner tetap berjalan (tidak beku) setelah 2 s idle.

- [ ] **Step 6: Commit**

```bash
git add src/components/landing/lorong/scene.ts src/components/landing/lorong/hero-idle.test.ts
git commit -m "perf(landing): batasi scene lorong ke 30 fps saat idle"
```

---

### Task 6: Audit ulang Lighthouse pada build produksi + catat hasil

**Files:**
- Modify: `docs/superpowers/plans/2026-12-14-landing-perf-seo.md` (bagian **Hasil Audit**, ditambahkan di akhir)

**Interfaces:**
- Consumes: seluruh perubahan Task 1–5.
- Produces: tabel angka sebelum/sesudah dan keputusan lulus/tidak terhadap gate.

- [ ] **Step 1: Tes + typecheck + lint**

Run:
```powershell
npx vitest run
npm run typecheck
npx eslint "src/app/[lang]/layout.tsx" src/lib/frame-gate.ts src/components/landing/lorong/scanner-3d.tsx src/components/landing/lorong/deliverable-3d.tsx src/components/landing/lorong/scene.ts
```
Expected: semua lolos, tanpa error.

- [ ] **Step 2: Build produksi di worktree**

```powershell
$wt = "C:\Users\Arif\.local\share\opencode\worktree\3aaa08\lh-prod"
cd $wt
git -C $wt status --porcelain    # harus bersih; worktree ini mengikuti branch feat/lorong-enam-podium
git -C $wt pull --ff-only origin feat/lorong-enam-podium
npx next build --webpack
```
Expected: `✓ Compiled successfully`, daftar route `/[lang]` ada.
Bila muncul `Module not found: Can't resolve '@/generated/prisma/client'`, salin ulang dari repo utama:

```powershell
robocopy "C:\Users\Arif\Downloads\TugasAkhir\src\generated" "$wt\src\generated" /E /NFL /NDL /NJH /NJS
```

- [ ] **Step 3: Jalankan server produksi pada 3100**

```powershell
cd C:\Users\Arif\.local\share\opencode\worktree\3aaa08\lh-prod
$env:AUTH_GITHUB_ID="lh-measure"; $env:AUTH_GITHUB_SECRET="lh-measure-secret"; $env:APP_URL="http://localhost:3100"
npx next start -p 3100
```
(background; hentikan proses 3100 lama lebih dulu lewat `Get-NetTCPConnection -LocalPort 3100` bila ada.)

- [ ] **Step 4: Audit desktop + mobile**

```powershell
$env:CHROME_PATH="C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
npx --yes lighthouse@latest http://localhost:3100/id --preset=desktop --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$env:TEMP\opencode\lh-after-desktop.json" --max-wait-for-load=120000 --quiet
npx --yes lighthouse@latest http://localhost:3100/id --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$env:TEMP\opencode\lh-after-mobile.json" --max-wait-for-load=120000 --quiet
```

Lighthouse kadang gagal dengan `NO_NAVSTART`; ulangi maksimal 3× sampai JSON berisi `categories.performance.score`.

- [ ] **Step 5: Baca angka**

```powershell
node -e "for (const f of ['lh-after-desktop','lh-after-mobile']) { const r=require(process.env.TEMP+'/opencode/'+f+'.json'); console.log('##',f, r.configSettings.formFactor); for (const [k,v] of Object.entries(r.categories)) console.log(k, Math.round(v.score*100)); for (const id of ['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','speed-index','interactive']) { const x=r.audits[id]; console.log(' ',id,'=',x.displayValue||x.numericValue); } }"
```

- [ ] **Step 6: Cek scroll tidak regresi**

Di browser dev (port 3000) atau produksi (3100), ukur `requestAnimationFrame` delta sambil wheel di `#masalah` dan `#tahap` (skrip 12 wheel × 140 px). Expected: p95 ≤ 21 ms, tidak ada frame > 100 ms di luar kompilasi.

- [ ] **Step 7: Catat hasil di plan ini**

Tambahkan bagian:

```markdown
## Hasil Audit

| Metrik | Sebelum (desktop) | Sesudah (desktop) | Sebelum (mobile) | Sesudah (mobile) |
|---|---|---|---|---|
| Performance | 59–60 | ... | 60 | ... |
| SEO | 85 | ... | 85 | ... |
| TBT | 11 100–18 000 ms | ... | 31 650 ms | ... |
| TTI | 13 000–35 800 ms | ... | 41 000 ms | ... |
```

Tambahkan satu paragraf keputusan: lulus gate atau tidak, dan bila tidak, metrik mana yang tertinggal.

- [ ] **Step 8: Commit + push**

```bash
git add docs/superpowers/plans/2026-12-14-landing-perf-seo.md
git commit -m "docs(perf): catat hasil audit Lighthouse setelah optimasi landing"
git push origin feat/lorong-enam-podium
```

## Hasil Audit

Build produksi (`next build --webpack`, worktree `lh-prod`), `next start -p 3100`, Lighthouse 13.8 + Chrome 158. Angka final = commit `3a403ba` (setelah revisi pasca-review); satu run per preset, `NO_NAVSTART` diulang maksimal 3×.

| Metrik | Sebelum (desktop) | Sebelum revisi (desktop) | Final (desktop) | Sebelum (mobile) | Final (mobile) |
|---|---|---|---|---|---|
| Performance | 59–60 | 60 | 60 | 60 | 60 |
| Accessibility | 100 | 100 | 100 | 100 | 100 |
| Best Practices | 100 | 100 | 100 | 100 | 100 |
| SEO | 85 | 100 | **100** | 85 | **100** |
| TBT | 11 100–18 000 ms | 9 800 ms | 6 980 ms | 31 650 ms | 28 670 ms |
| TTI | 13 000–35 800 ms | 16 400 ms | 8 300 ms | 41 000 ms | 37 500 ms |
| Speed Index | 8 400–17 500 ms | 10 500 ms | 6 400 ms | 17 300 ms | 14 700 ms |
| FCP / LCP | 300–800 ms | 300 ms | 200 ms | 1 300 ms | 800 ms |
| CLS | 0,014 | 0,014 | 0,014 | 0 | 0,038 |
| Transfer | 761 KiB | 765 KiB | 765 KiB | 758 KiB | 758 KiB |

Scroll (build produksi, `#masalah` dan `#tahap`, 14 wheel × 140 px): p50 16,7 ms, p95 16,8–16,9 ms, maksimum 67 ms (di luar satu 1 117 ms saat meja putar `#masalah` pertama kali di-arm — biaya inisialisasi WebGL sekali, bukan scroll).

**Keputusan gate: TIDAK lolos.** SEO/a11y/BP 100 dan scroll p95 ≤ 21 ms tercapai, tetapi TBT desktop 6 980 ms (target ≤ 4 000 ms) dan TBT mobile 28 670 ms (target ≤ 10 000 ms).

**Sisa penyebab (dari trace Lighthouse):** bukan render per frame. Long task terbesar ada di chunk scene lorong — desktop: 3 321 + 2 301 + 1 302 ms; mobile (4× CPU): dua task 10 000 ms + satu 4 586 ms. Semuanya berjalan di `createLorong()`: membangun 30 exhibit + 6 buku (termasuk tekstur kanvas), lalu `renderer.compile(scene, camera)` di `scene.ts:1140`. Pekerjaan itu satu blok sinkron, jadi gate fps tidak menyentuhnya. Meja putar di bawah fold sudah tidak lagi ikut: kanvasnya 300×150 sampai panel mendekat.

**Lever berikutnya (butuh keputusan pemilik, di luar plan ini):** membangun scene lorong bertahap lintas frame (mis. N exhibit per `requestIdleCallback`), atau menunda pembuatan scene sampai interaksi pertama — opsi kedua memangkas TBT drastis tetapi hero tampil kosong bagi pengunjung yang belum berinteraksi.

## Revisi Pasca-Review

Review independen menemukan empat masalah; semuanya ditangani di `3a403ba` (plus revert `7a33286`):

1. **Pre-arm 400 px tidak pernah menyala.** `rootMargin` hanya memperluas root; karena halaman digulir oleh `#main` (yang juga memotong panel), margin terhadap viewport tidak berpengaruh. Sekarang observer memakai `root: wrap.closest("#main")`. Diverifikasi di browser: pada `scrollTop` 500 panel belum aktif (kanvas 300×150), pada 700 sudah aktif (1305×897) — jadi WebGL dibangun 400 px sebelum panel terlihat, bukan tepat saat masuk.
2. **Gate 30 fps hero dicabut (revert `7a33286`).** `still` tidak pernah diset siapa pun, sehingga gate hanya mengenai fase `!entered` — yaitu justru saat wheel menggerakkan lorong. Itu memperlambat interaksi pra-masuk, bukan idle.
3. **`APP_URL` salah tulis tidak lagi mematikan situs.** `new URL(...)` yang melempar di `generateMetadata` berarti 500 di semua halaman `/[lang]`. Diganti `siteUrl()` (`src/lib/site-url.ts`): skema `https://` ditambahkan bila hilang, nilai tak terpakai jatuh ke default.
4. **Drag kini penuh 60 fps.** Gate 15 fps tetap untuk gerak pasif, tetapi dilewati saat `dragRef.current !== null`.

Catatan tradeoff: pre-arm membuat inisialisasi WebGL scanner terjadi lebih awal, dan pada preset mobile itu masuk ke jendela ukur Lighthouse sehingga TBT mobile sedikit lebih buruk (27,0 s → 28,7 s) sementara pengalaman gulir membaik (tidak ada freeze saat panel muncul). Desktop justru membaik (9,8 s → 7,0 s) karena run sebelumnya lebih berisik.
