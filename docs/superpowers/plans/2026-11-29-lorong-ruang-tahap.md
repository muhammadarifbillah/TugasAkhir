# Lorong Bukti v2 — Ruang per Tahap: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Turn `/[lang]/lab/lorong` into a five-station room the visitor walks forward/back through, looks left/right at each station, and sees animated canvas panels of the real per-stage outputs, ending with an openable 3D Manual Book.

**Architecture:** One three.js scene. `room.ts` builds the lit room, `panels/*.ts` paint 2D canvases per frame (option B "video"), `book.ts` is a hinged book with raycast flips, `scene.ts` owns renderer + camera rig (progress 0..1 along z, look −1/0/1). `lorong-suite.tsx` drives progress from scroll with snap to six stops (hero + 5 stations), plus buttons/keys.

**Tech Stack:** three 0.187 (+ `three/examples/jsm/environments/RoomEnvironment`), gsap ScrollTrigger, lenis, Next 16 client component, vitest.

**Spec:** `docs/prd/2026-11-29-landing-lorong/desain-v2-ruang-tahap.md`

## Global Constraints
- Route stays `src/app/[lang]/lab/lorong` (noindex). `src/app/[lang]/page.tsx` untouched.
- No new dependency, no video/asset files. Desktop ≥1280px only.
- three/gsap/lenis imported only under `src/components/landing/lorong/` (carrier.test.ts).
- Panel content must match product: scan tools `semgrep, trivy, npm-audit, pip-audit` (`scanner/run.ts`), weights 20/10/4/1 (`scanner/score.ts`), manual chapters `Overview, Project Structure, Getting Started, Security Notes, Deployment` (`docs.ts`), files `MANUAL-BOOK`, `ISO-27001-COMPLIANCE`, `TRACEABILITY-MATRIX` (`api/export/doc/route.ts`).
- "12 keluaran" removed everywhere in the lab; real deliverables = 6.
- Do not run `npm run build` here (dev server running).

## Review Focus
- Fast wheel flick across several stations → lands on a station, never between; copy matches station.
- Looking left then pressing Maju → camera turns forward before/while moving; no stuck yaw.
- Book open + ←/→ flips pages, Esc closes; when book closed ←/→ look. Covered by `nextLook`/`bookKey` reducer test.
- Tab-away / scrolled past the track → render loop pauses panel painting (no CPU burn off-screen).
- Reduced motion → no smooth camera, panels show final frame, track is one screen with buttons still working.

---

### Task 1: Facts + copy correction
**Files:** Create `lorong/facts.ts`; Modify `lorong/copy.ts`, `lab/lorong/page.tsx`, `lorong/lorong.test.ts`
**Produces:** `SCAN_TOOLS`, `SCAN_WEIGHTS`, `SAMPLE_FINDINGS {severity,title,file,fixed}`, `scoreOf(findings)`, `MANUAL_CHAPTERS {title,lines}[]`, `DELIVERABLES {file,kind,note}[]` (6), `REQUIREMENTS`, `STATION_STOPS = [0, .2, .4, .6, .8, 1]`, `stationAt(p)`, `nearestStop(p)`.
- [ ] Tests: tools equal `ScannerTool` list in `run.ts` source; weights equal `SCORE_WEIGHTS`; score before fixes < after fixes and after = 91; chapters appear as `## n. Title` in `docs.ts`; each deliverable file name appears in `api/export/doc/route.ts` or `export-files.ts`; `OUTPUTS.length === 6`; `nearestStop(0.29) === 0.2`, `nearestStop(0.31) === 0.4`.
- [ ] Implement, drop the 6th beat, set beat `at` to stops 1–5.

### Task 2: Pure control logic
**Files:** Create `lorong/controls.ts` (+ tests in `lorong.test.ts`)
**Produces:** `type Look = -1|0|1`; `keyAction(key, {bookOpen, look, station}) → {type:"step",dir}|{type:"look",look}|{type:"page",dir}|{type:"closeBook"}|null`.
- [ ] Tests: ArrowDown/PageDown → step +1; ArrowUp → step −1; ArrowLeft with closed book → look −1 (from 0) / 0 (from 1); ArrowRight with open book → page +1; Escape with open book → closeBook.

### Task 3: Room + panels + book + rig (scene)
**Files:** Create `lorong/room.ts`, `lorong/book.ts`, `lorong/panels/{kit,analisis,desain,pengembangan,pengujian,serah-terima,index}.ts`; Rewrite `lorong/scene.ts`.
**Produces:** `createLorong(canvas) → { setProgress(p), setLook(l: Look), setPointer(x,y), click(nx,ny): boolean, book: {open(), close(), flip(dir): number, isOpen()}, onBook(cb), resize(), destroy() }`.
- [ ] Painters: `(ctx, w, h, t) => void`, loop per own duration, read only `facts.ts`.
- [ ] Verify in browser at 1440×900: hero, each station front/left/right, book open + flip. No console errors.

### Task 4: Suite wiring
**Files:** Modify `lorong/lorong-suite.tsx`
- [ ] ScrollTrigger `snap` to `STATION_STOPS`; Maju/Mundur buttons call `lenis.scrollTo`; look buttons; keyboard via `keyAction`; book buttons; `aria-live` status; reduced motion path.
- [ ] `npm run typecheck`, eslint on lorong + lab, `npm run test` green; screenshots.
