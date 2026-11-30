# Lorong WASD, Lampu Fokus, Panel Perbatasan — Implementation Plan

> **For agentic workers:** run through Mandor (`pekerja.py`) in a worktree, one `test(` commit before each
> `feat(` commit. Steps use `- [ ]`.

**Goal:** The visitor can slide left/right across the corridor with A/D, the corridor is lit by narrow
spotlights on each exhibit instead of a bright wash, and every stage boundary carries a lit panel that
previews the next stage plus a numbered floor threshold.

**Architecture:** `strafe()` joins `walk()` in `facts.ts` as a pure metre-based step; `controls.ts` maps
A/D to a new `strafe` action; `lorong-suite.tsx` runs it in the existing rAF loop and hands the clamped
offset to `scene.setStrafe()`, which adds it to the camera eye. Lighting numbers live in one `LIGHT`
object in `facts.ts` and are consumed by `scene.ts`/`room.ts`. `room.ts` grows `buildPreview()` and
`buildThreshold()`, called once per stage from `scene.ts` and lit like the banners.

**Tech Stack:** Next.js 16 client component, three.js r187, Lenis + GSAP (already in the lorong), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-lorong-wasd-lampu-panel.md`

## Global Constraints

- Only files under `src/components/landing/lorong/**` change. No new dependencies, no dictionaries.
- New UI text in `copy.ts` for `id` and `en`, same keys.
- No `npm run build` in the repo root; gate is `npm run verify`.
- Holding must still stop on pointerup/pointerleave/pointercancel/keyup/blur.
- Reduced motion keeps working: strafing is user-driven, so it stays available.
- Do not touch the six lecterns, exhibits, book.ts, or the banner behaviour from R31.

## Review Focus

- `A/D` must not turn the head and must not change the stage → `keyAction` returns `strafe`, and
  `apply`/`stationAt` never see it.
- Strafe is clamped to ±`STRAFE_MAX` (5 m) so the camera never enters a wall (HALF_W = 7) or a plinth.
- `dt` of 0 / negative / NaN leaves the strafe state untouched.
- Keys pressed while a book is open must not strafe (`keyAction` returns null in the reading branch).
- Lighting: nothing brighter than before (`spotMax < 88`, `fillMax < 20`, `hemi < 0.5`), because the
  complaint is glare.
- Preview panels sit between 1.5 m and 2.9 m on the walls, never in the walkway (|x| = HALF_W − 0.01),
  and the threshold band lies flat on the floor (y ≈ 0.02) so it cannot block movement.

---

### Task 1: `strafe` — sliding across the walkway

**Files:**
- Modify: `src/components/landing/lorong/facts.ts`, `controls.ts`, `lorong-suite.tsx`, `scene.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces in `facts.ts`: `export const STRAFE_SPEED = 2.8`, `export const STRAFE_RAMP = 0.25`,
  `export const STRAFE_MAX = 5`, `export interface Strafer { x: number; vx: number }`,
  `export function strafe(state: Strafer, dir: -1 | 0 | 1, dt: number): Strafer`.
- Produces in `controls.ts`: `Action` gains `| { type: "strafe"; dir: -1 | 1 }`; `a`/`A` = −1, `d`/`D` = +1,
  returned only after the `bookOpen || reading` branch.
- Produces in `scene.ts`: `setStrafe(x: number): void` on `Lorong`.
- `walk`, `STATION_STOPS`, `stationAt` untouched.

- [ ] **Step 1: failing tests**

```ts
const runStrafe = (s: Strafer, dir: -1 | 0 | 1, seconds: number, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) s = strafe(s, dir, dt);
  return s;
};

it("slides across the walkway with a short ramp and stops at the walls", () => {
  expect(runStrafe({ x: 0, vx: 0 }, 1, STRAFE_RAMP + 0.01).vx).toBeCloseTo(STRAFE_SPEED, 5);
  expect(runStrafe({ x: 0, vx: 0 }, 1, 5).x).toBe(STRAFE_MAX);
  expect(runStrafe({ x: 0, vx: 0 }, -1, 5).x).toBe(-STRAFE_MAX);
  const moving = runStrafe({ x: 0, vx: 0 }, 1, 1);
  const stopped = runStrafe(moving, 0, STRAFE_RAMP + 0.01);
  expect(stopped.vx).toBe(0);
  expect(runStrafe(stopped, 0, 2).x).toBe(stopped.x);
});

it("ignores a frame with no time while strafing", () => {
  const s = { x: 0.4, vx: 0.2 };
  for (const dt of [0, -1, Number.NaN]) expect(strafe(s, 1, dt)).toEqual(s);
});

it("strafes with A and D instead of turning", () => {
  expect(keyAction("a", closed)).toEqual({ type: "strafe", dir: -1 });
  expect(keyAction("D", closed)).toEqual({ type: "strafe", dir: 1 });
  expect(keyAction("a", { ...closed, reading: true })).toBeNull();
});

it("hands the offset to the room", () => {
  const s = source("src/components/landing/lorong/lorong-suite.tsx");
  expect(s).toContain("setStrafe(");
  expect(s).toContain('"strafe"');
  expect(source("src/components/landing/lorong/scene.ts")).toContain("setStrafe(x");
});
```

Add `STRAFE_MAX`, `STRAFE_RAMP`, `STRAFE_SPEED`, `type Strafer`, `strafe` to the imports.
`closed` = the existing `{ bookOpen: false, look: 0 }` fixture used by the keyboard tests.

- [ ] **Step 2: run and see them fail** — `npx vitest run src/components/landing/lorong`.

- [ ] **Step 3: implement**
  - `facts.ts`: mirror `walk`:
    ```ts
    export function strafe(state: Strafer, dir: -1 | 0 | 1, dt: number): Strafer {
      if (!(dt > 0)) return state;
      const maxDv = (STRAFE_SPEED / STRAFE_RAMP) * dt;
      const vx = state.vx + Math.max(-maxDv, Math.min(maxDv, dir * STRAFE_SPEED - state.vx));
      const x = state.x + vx * dt;
      if (x >= STRAFE_MAX) return { x: STRAFE_MAX, vx: 0 };
      if (x <= -STRAFE_MAX) return { x: -STRAFE_MAX, vx: 0 };
      return { x, vx };
    }
    ```
  - `controls.ts`: in the normal branch (after the `bookOpen || reading` block, before `ArrowLeft`):
    `if (key === "a" || key === "A") return { type: "strafe", dir: -1 };`
    `if (key === "d" || key === "D") return { type: "strafe", dir: 1 };`
  - `lorong-suite.tsx`: `const strafeRef = useRef<Strafer>({ x: 0, vx: 0 });` and
    `const heldStrafeRef = useRef<-1 | 0 | 1>(0);`. In the rAF `frame`: step `strafe(strafeRef.current, heldStrafeRef.current, dt)`,
    and when `x` changed call `sceneRef.current?.setStrafe(next.x)`. In `onKey`, `else if (action.type === "strafe") { if (event.repeat) return; heldStrafeRef.current = action.dir; }`;
    clear it in `onKeyUp` (same key) and in `stopWalk`/`blur`. `startWalk` must not clear it.
  - `scene.ts`: `let strafeX = 0;` in state; `setStrafe(x) { strafeX = Math.max(-STRAFE_MAX, Math.min(STRAFE_MAX, x)); }` on the returned object;
    `eye.set(1.8 * (1 - enter) + lean + strafeX, ...)`. Import `STRAFE_MAX` from `./facts`.
- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): strafe across the walkway` then `feat(lorong): A/D slide the visitor across the corridor`.

---

### Task 2: lighting that aims at the exhibits

**Files:**
- Modify: `src/components/landing/lorong/facts.ts` (the `LIGHT` object), `scene.ts`, `room.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces in `facts.ts`:
  ```ts
  export const LIGHT = {
    spotAngle: 0.42,
    spotPenumbra: 0.9,
    spotMax: 64,
    fillMax: 14,
    glowMax: 12,
    env: 0.3,
    hemi: 0.35,
    troffer: 0x8fa6bb,
    trofferGlow: 0.1,
  } as const;
  ```

- [ ] **Step 1: failing tests**

```ts
it("lights each exhibit with a narrow spot instead of a wash", () => {
  expect(LIGHT.spotAngle).toBeLessThan(0.5);
  expect(LIGHT.spotPenumbra).toBeGreaterThan(0.7);
  expect(LIGHT.spotMax).toBeLessThan(88);
  expect(LIGHT.fillMax).toBeLessThan(20);
  expect(LIGHT.hemi).toBeLessThan(0.5);
  expect(LIGHT.env).toBeLessThan(0.62);
  expect(LIGHT.trofferGlow).toBeLessThan(0.16);
});

it("uses those numbers in the room", () => {
  const scene = source("src/components/landing/lorong/scene.ts");
  const room = source("src/components/landing/lorong/room.ts");
  expect(scene).toContain("LIGHT.spotAngle");
  expect(scene).toContain("LIGHT.fillMax");
  expect(room).toContain("LIGHT.hemi");
  expect(room).toContain("LIGHT.troffer");
  expect(scene).not.toMatch(/SpotLight\([\s\S]{0,80}0\.62/);
});
```

- [ ] **Step 2: run and see them fail.**
- [ ] **Step 3: implement**
  - `scene.ts`: delete the literal lighting numbers; use
    `scene.environmentIntensity = LIGHT.env`; `new THREE.SpotLight(0xfff1dc, 0, 15, LIGHT.spotAngle, LIGHT.spotPenumbra, 1.2)`;
    `spot.intensity = LIGHT.spotMax * near`; `fill.intensity = LIGHT.fillMax * near`;
    the per-exhibit `PointLight` intensity `LIGHT.glowMax`.
  - `room.ts`: hemisphere `LIGHT.hemi`; troffer `MeshBasicMaterial({ color: LIGHT.troffer, toneMapped: false })`;
    reflection `additive(0xb3cfe5, glow, LIGHT.trofferGlow)`; import `LIGHT` from `./facts`.
- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): focused exhibit lighting` then `feat(lorong): narrow spots on each exhibit, dimmer wash`.

---

### Task 3: a preview of the next stage at every boundary

**Files:**
- Modify: `src/components/landing/lorong/room.ts`, `scene.ts`, `copy.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces in `room.ts`:
  ```ts
  export const PREVIEW = { w: 2.4, h: 1.35, y: 2.2 } as const;
  export function buildPreview(
    scene: THREE.Scene,
    index: number,
    next: { label: string; kicker: string; title: string; chips: readonly string[] },
    tint: number,
  ): { strips: THREE.MeshBasicMaterial[] };
  export function buildThreshold(scene: THREE.Scene, index: number, tint: number): void;
  ```
- Produces in `copy.ts` (both languages): `ui.nextStage` — id `"Selanjutnya"`, en `"Next"`.

- [ ] **Step 1: failing tests**

```ts
it("previews the next stage on both walls at every boundary", async () => {
  const { PREVIEW, HALF_W } = await import("./room");
  expect(PREVIEW.y - PREVIEW.h / 2).toBeGreaterThan(1.4);
  expect(PREVIEW.y + PREVIEW.h / 2).toBeLessThan(3.3);
  const room = source("src/components/landing/lorong/room.ts");
  expect(room).toContain("export function buildPreview");
  expect(room).toContain("export function buildThreshold");
  const scene = source("src/components/landing/lorong/scene.ts");
  expect(scene).toContain("buildPreview(");
  expect(scene).toContain("buildThreshold(");
});
```

Plus, inside the existing `it.each(LANGS)` copy test block:
```ts
expect(COPY[lang].ui.nextStage.length).toBeGreaterThan(0);
```

- [ ] **Step 2: run and see them fail.**
- [ ] **Step 3: implement**
  - `room.ts` `buildPreview`: for each `side` of `[-1, 1]`, a group at
    `(side * (HALF_W - 0.01), PREVIEW.y, STATION_Z[index] + GATE_OFFSET)` rotated `-side * Math.PI / 2`
    so it faces the walkway; a dark plate `BoxGeometry(w + 0.1, h + 0.1, 0.06)` plus a `canvasTexture(760, 430)`
    face: tint bar down the left edge and under the title, `label` in mono at the top, `title` bold,
    `chips.join("  ·  ")` in mono at the bottom (truncate with the texture width argument). Add a thin
    additive tint strip above the plate and return its materials as `strips`.
  - `room.ts` `buildThreshold`: a `PlaneGeometry(HALF_W * 2, 0.7)` lying at `y = 0.02`,
    `z = STATION_Z[index] + GATE_OFFSET`, colour `0x14212e`, plus two 0.06 m tint lines at its edges and
    a `canvasTexture` with the stage number `String(index + 1).padStart(2, "0")` stencilled centre,
    `toneMapped: false`.
  - `scene.ts`: build them in the banner loop —
    `const previews = beats.map((beat, i) => buildPreview(scene, i, { label: copy.ui.nextStage, kicker: beat.kicker, title: beat.title, chips: [beat.artifact, beat.left.title, beat.right.title] }, TEMPER[i]));`
    and `beats.forEach((_, i) => buildThreshold(scene, i, TEMPER[i]));`.
    In the tick, next to the banner loop: `preview.strips.forEach((m) => { m.opacity = 0.2 + 0.8 * lit })` with
    the same `lit` as the banner at that index.
  - `copy.ts`: add `nextStage` to the `ui` type and both languages.
- [ ] **Step 4: run** — lorong tests pass; `npm run verify` exit 0.
- [ ] **Step 5: commit** — `test(lorong): stage previews and floor thresholds` then `feat(lorong): preview panel and numbered threshold at every stage boundary`.

---

## Verification (orchestrator, after merge)

Dev server `/id/lab/lorong` at 1440×900 and 390×844:
1. Hold `D` 2 s then `A` 2 s: the camera slides and stops at the walls; the stage number in the HUD does
   not change; the head does not turn.
2. Walk to a boundary: both wall panels readable ("Selanjutnya · 03 / 05 · Pengembangan Aman" + chips),
   floor threshold with the big number in view, banner above; nothing in the walkway.
3. Screenshot at each station: exhibits lit, walls and ceiling darker than before, no white ceiling glare.
4. Reduced motion: A/D still slide, no automatic motion.
