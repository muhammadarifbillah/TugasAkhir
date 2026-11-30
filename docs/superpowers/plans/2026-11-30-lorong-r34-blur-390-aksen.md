# R34 Implementation Plan — no blur, safe 390 px copy, lit accents

> **For agentic workers:** run through Mandor (`pekerja.py`) in a worktree, one `test(` commit before each
> `feat(` commit. Steps use `- [ ]`.

**Goal:** the lorong stops using `backdrop-blur`, its stage copy no longer collides with the button row on
a phone, and the corridor frame carries bright accents again without bringing the ceiling glare back.

**Architecture:** the panel opacity and the two layout offsets are plain class changes in
`lorong-suite.tsx`. The accent numbers join the existing `LIGHT` object in `facts.ts` (two new keys,
`wallWash`, `guideLine`) and are consumed by `room.ts`.

**Spec:** `docs/superpowers/specs/2026-11-30-lorong-r34-blur-390-aksen.md`

## Global Constraints

- Only files under `src/components/landing/lorong/**`. No new copy, no dictionary changes.
- Never add `backdrop-filter`, raster images, or a new effect.
- No `npm run build` in the repo root; gate is `npm run verify`.
- Do not touch geometry, banners, boundary panels, thresholds, strafe, or books.

## Review Focus

- Zero `backdrop-blur` / `backdrop-filter` under `src/components/landing/lorong`.
- Every former blur panel is at least `92 %` opaque, so text still reads over the moving canvas.
- The stage copy sits clear of the controls on a phone: its lowest element is above the wrapped button
  row at 390 × 844 and 360 × 640.
- The wash stays dim: `hemi < 0.6`, `fillMax < 30`, `env < 0.45`. Only the emissive accents
  (`troffer`, `wallWash`, `guideLine`) rise, and the troffer stays well below white.

---

### Task 1: drop the blur, keep the legibility

**Files:** `lorong-suite.tsx`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("paints solid panels instead of blurring the room behind them", () => {
  const suite = source("src/components/landing/lorong/lorong-suite.tsx");
  expect(suite).not.toContain("backdrop-blur");
  expect(suite).not.toContain("backdrop-filter");
  // Without a blur the panels have to be nearly solid.
  const opacities = [...suite.matchAll(/bg-\[#101820\]\/(\d+)/g)].map((m) => Number(m[1]));
  expect(opacities.length).toBeGreaterThan(5);
  for (const o of opacities) expect(o).toBeGreaterThanOrEqual(92);
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — delete the `backdrop-blur` token from all seven spots (lines 24, 457, 577,
  595, 616, 636, 765 in the current file) and raise their backgrounds:
  `/70 → /92`, `/80 → /92`, `/85 → /95`, `/92 → /96`.

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): solid panels, no backdrop blur` then
  `feat(lorong): drop backdrop-blur, raise the panel opacity to match`.

---

### Task 2: the stage copy clears the controls on a phone

**Files:** `lorong-suite.tsx`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("lifts the stage copy above the wrapped button row on a phone", () => {
  const suite = source("src/components/landing/lorong/lorong-suite.tsx");
  const copy = suite.slice(suite.indexOf('className="pointer-events-none absolute bottom-24 left-12'));
  expect(copy.slice(0, 200)).toContain("max-sm:bottom-40");
  // The body paragraph is the tallest variable block; it gives way on a phone.
  expect(copy.slice(0, 900)).toContain("max-sm:hidden");
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — on the station copy block:
  `absolute bottom-24 left-12 …` → `absolute bottom-24 max-sm:bottom-40 left-12 …`, and give the body
  paragraph `max-sm:hidden` next to the existing `[@media(max-height:700px)]:hidden`.

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): stage copy above the phone controls` then
  `feat(lorong): keep the stage copy clear of the button row at 390 px`.

---

### Task 3: lit accents instead of a flat frame

**Files:** `facts.ts`, `room.ts`, `lorong.test.ts`

**Interfaces:**
- `LIGHT` gains `wallWash: 0.5` and `guideLine: 0.22`; `troffer` becomes `0x9fb6cb`, `trofferGlow` 0.13,
  `hemi` 0.52, `env` 0.36, `fillMax` 22.

- [ ] **Step 1: failing test**

```ts
it("keeps the room dim but lights the accents", () => {
  const channels = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const luma = channels(LIGHT.troffer).reduce((sum, v, i) => sum + v * [0.299, 0.587, 0.114][i], 0);
  // Bright enough to read as a fixture, far from the white 0xe8f1fa that glared.
  expect(luma).toBeGreaterThan(150);
  expect(luma).toBeLessThan(200);
  expect(LIGHT.wallWash).toBeGreaterThan(0.4);
  expect(LIGHT.wallWash).toBeLessThan(0.7);
  expect(LIGHT.guideLine).toBeGreaterThan(0.15);
  expect(LIGHT.hemi).toBeLessThan(0.6);
  expect(LIGHT.env).toBeLessThan(0.45);
  expect(LIGHT.fillMax).toBeLessThan(30);
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement**
  - `facts.ts`: set the `LIGHT` values above.
  - `room.ts`: the wall wash strip uses `additive`-style `MeshBasicMaterial` with `opacity: 0.32` →
    `opacity: LIGHT.wallWash`; the floor guide line `opacity: 0.14` → `opacity: LIGHT.guideLine`.
    Import `LIGHT` (already imported).

- [ ] **Step 4: run** — lorong tests pass; `npm run verify` exit 0.
- [ ] **Step 5: commit** — `test(lorong): accent lighting bounds` then
  `feat(lorong): brighter fixtures and wall accents, same dim room`.

---

## Verification (orchestrator, after merge)

Dev server `/id/lab/lorong`:
1. 390 × 844 and 360 × 640: no text under a button, nothing clipped at the edges, buttons tappable.
2. 1440 × 900 and 1024: `cahaya.py` reports p95 ≥ 110, mean ≥ 40, >200 < 2 % at three stations.
3. Ceiling still reads as grey fixtures, not white glare.
4. `grep backdrop-blur src` empty.
