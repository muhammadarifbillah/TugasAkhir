# Lorong Jalan Bebas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repo the plan runs through Mandor (`pekerja.py`) in a worktree, one `test(` commit before each `feat(` commit.

**Goal:** The visitor walks the lorong continuously (scroll, hold Maju/Mundur, hold ↑/↓/W/S), stops wherever they stop, and stages are marked by overhead banners instead of steel gates.

**Architecture:** A pure `walk()` step in `facts.ts` turns "direction held + dt" into progress with a short ramp; `lorong-suite.tsx` runs it in a rAF loop while a button or key is held and writes the result to the scroll position (Lenis `immediate` when motion is allowed, native `scrollTop` under reduced motion). `room.ts` swaps the five gates and their return plates for one `buildBanner()` per stage; `scene.ts` lights banners the way it lit gate strips.

**Tech Stack:** Next.js 16 client component, three.js r187, Lenis + GSAP ScrollTrigger (already used by the lorong), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-lorong-jalan-bebas-design.md`

## Global Constraints

- Only files under `src/components/landing/lorong/**` change. No dictionaries, no new dependencies.
- New UI text goes in `copy.ts` for both `id` and `en` (same keys).
- No `npm run build` in the repo root; gate is `npm run verify`.
- Rail buttons keep their glide to a stage; reduced motion: rail jumps, no glide.
- Reduced motion: no automatic camera motion, but walking the visitor drives themselves stays available.
- Do not touch the six-lectern work described in `docs/superpowers/specs/2026-11-30-lorong-enam-podium-design.md`.

## Review Focus

- Holding Maju at the last stage (p = 1) or Mundur at the entrance (p = 0): stops at the end, no jitter, no negative/over-1 progress → `walk` clamp test (Task 1).
- Key auto-repeat (`event.repeat`) and keys pressed in inputs or while a close-up/book owns the key: must not start a second loop or walk under an open book → source test in Task 2 asserts `event.repeat` guard and `keyup` listener.
- Pointer released outside the button (`pointerleave`/`pointercancel`) or window blur: walking must stop → Task 2 source test asserts all three stop paths plus `blur`.
- Reduced motion: the page is long enough to walk (600svh) and progress follows native scroll → Task 2 source test asserts the track height no longer depends on `still`.
- A short tap (press < 200 ms or keyboard Enter/Space on the button) moves a little, never a whole stage → Task 1 `TAP_STEP` test + Task 2 source test.

---

### Task 1: `walk` — continuous walking step

**Files:**
- Modify: `src/components/landing/lorong/facts.ts` (add walk constants + `walk`; delete `nextStop`)
- Modify: `src/components/landing/lorong/controls.ts` (W/S keys)
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces: `export const WALK_SPEED = 0.2 / 3` (progress per second: one stage per 3 s), `export const WALK_RAMP = 0.3` (seconds to full speed / to stop), `export const TAP_STEP = 0.02`, `export interface Walker { p: number; v: number }`, `export function walk(state: Walker, dir: -1 | 0 | 1, dt: number): Walker`.
- `nearestStop`, `stopIndex`, `stationAt`, `STATION_STOPS` stay (HUD and rail use them).

- [ ] **Step 1: Write the failing tests** (replace the `describe("Lorong Bukti: stations")` tests "snaps a flick…" and "moves exactly one station per Maju…"; keep "switches copy midway…")

```ts
const run = (s: Walker, dir: -1 | 0 | 1, seconds: number, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) s = walk(s, dir, dt);
  return s;
};

it("walks one stage in about three seconds of holding, with no snap", () => {
  const s = run({ p: 0.2, v: 0 }, 1, 3 + WALK_RAMP / 2);
  expect(s.p).toBeGreaterThan(0.39);
  expect(s.p).toBeLessThan(0.41);
});

it("ramps up and down within WALK_RAMP and stops where released", () => {
  expect(run({ p: 0.2, v: 0 }, 1, WALK_RAMP + 0.01).v).toBeCloseTo(WALK_SPEED, 5);
  const moving = run({ p: 0.2, v: 0 }, 1, 2);
  const stopped = run(moving, 0, WALK_RAMP + 0.01);
  expect(stopped.v).toBe(0);
  expect(stopped.p - moving.p).toBeLessThan(WALK_SPEED * WALK_RAMP);
  expect(run(stopped, 0, 2).p).toBe(stopped.p); // stays put: nothing pulls it to 0.4 or 0.2
});

it("clamps at both ends of the corridor", () => {
  expect(run({ p: 0.99, v: WALK_SPEED }, 1, 2)).toEqual({ p: 1, v: 0 });
  expect(run({ p: 0.01, v: -WALK_SPEED }, -1, 2)).toEqual({ p: 0, v: 0 });
});

it("ignores a frame with no time", () => {
  const s = { p: 0.5, v: 0.03 };
  for (const dt of [0, -1, Number.NaN]) expect(walk(s, 1, dt)).toEqual(s);
});

it("a tap moves a little, never a whole stage", () => {
  expect(TAP_STEP).toBeGreaterThan(0);
  expect(TAP_STEP).toBeLessThan(0.2 / 4);
});
```

Add to `describe("Lorong Bukti: keyboard")`:

```ts
it("walks with W and S as well", () => {
  expect(keyAction("w", closed)).toEqual({ type: "step", dir: 1 });
  expect(keyAction("S", closed)).toEqual({ type: "step", dir: -1 });
});
```

Update the import list: drop `nextStop`, add `TAP_STEP`, `WALK_RAMP`, `WALK_SPEED`, `type Walker`, `walk`.

- [ ] **Step 2: Run to see them fail** — `npx vitest run src/components/landing/lorong` → FAIL (`walk is not a function`, W/S null).

- [ ] **Step 3: Implement** `walk` in `facts.ts`: velocity moves toward `dir * WALK_SPEED` by at most `WALK_SPEED / WALK_RAMP * dt` per call; `p += v * dt`; clamp `p` to 0..1 and set `v = 0` when clamped; return the input unchanged when `!(dt > 0)`. Delete `nextStop`. In `controls.ts` map `w`/`W` like `ArrowDown` (dir 1) and `s`/`S` like `ArrowUp` (dir -1), in both the inspecting branch and the normal branch.

- [ ] **Step 4: Run** — `npx vitest run src/components/landing/lorong` → PASS.

- [ ] **Step 5: Commit** — `test(lorong): continuous walking step and W/S keys`, then `feat(lorong): walk() replaces stage-by-stage stepping`.

---

### Task 2: Hold-to-walk in the suite, no snap

**Files:**
- Modify: `src/components/landing/lorong/lorong-suite.tsx`
- Modify: `src/components/landing/lorong/copy.ts` (`ui.roomHint`, new `ui.holdHint`)
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `walk`, `Walker`, `TAP_STEP`, `stationAt`, `STATION_STOPS` from Task 1.
- Produces: nothing new for later tasks.

- [ ] **Step 1: Write the failing tests** (new `describe("Lorong Bukti: free walking")`, reading `lorong-suite.tsx` source like the existing source tests)

```ts
const suite = () => source("src/components/landing/lorong/lorong-suite.tsx");

it("never pulls the visitor back to a stage", () => {
  const s = suite();
  for (const gone of ["nearestStop(", "snapTimer", "nextStop(", "pendingRef"]) expect(s, gone).not.toContain(gone);
});

it("walks while a button or key is held, and stops on every way out", () => {
  const s = suite();
  for (const needed of ["walk(", "requestAnimationFrame", "onPointerDown", "onPointerUp", "onPointerLeave", "onPointerCancel", '"keyup"', '"blur"', "event.repeat", "TAP_STEP"])
    expect(s, needed).toContain(needed);
});

it("keeps the corridor walkable under reduced motion", () => {
  const s = suite();
  expect(s).not.toMatch(/height:\s*still\s*\?/);
  expect(s).toContain('"600svh"');
});

it("no longer walks from a click in the middle of the canvas", () => {
  expect(suite()).not.toMatch(/type Zone = [^;]*"forward"/);
});

it.each(LANGS)("explains hold-to-walk in the room hint (%s)", (lang) => {
  const { ui } = COPY[lang];
  expect(ui.holdHint.length).toBeGreaterThan(0);
  expect(ui.roomHint).not.toMatch(/klik tengah|centre click/i);
});
```

- [ ] **Step 2: Run to see them fail** — `npx vitest run src/components/landing/lorong` → FAIL.

- [ ] **Step 3: Implement in `lorong-suite.tsx`**
  - Remove the snap timer, `pendingRef`, `walking` state and `nextStop`/`nearestStop` imports; the top pill shows the nearest stage title while `walker.v !== 0` (keep its `aria-live`).
  - `heldRef: -1 | 0 | 1` and `walkerRef: Walker`. One rAF loop (started in the main effect, cancelled in its cleanup) calls `walk(walkerRef.current, heldRef.current, dt)` and, when `p` changed, writes it to scroll through `setScrollRef.current(p)`.
  - `setScrollRef`: motion allowed → `activeLenis.scrollTo(trigger.start + p * (trigger.end - trigger.start), { immediate: true })`; reduced → `main.scrollTop = track.offsetTop + p * (track.offsetHeight - main.clientHeight)`.
  - Reduced motion: keep `created.setStill(true)`, drop the one-screen branch; listen to `main`'s `scroll` and call `apply()` with the same progress formula. Section height is always `"600svh"`.
  - `apply(p)` also syncs `walkerRef.current.p = p` when not held, so scroll/rail and holding never fight.
  - Maju/Mundur buttons: `onPointerDown` → `heldRef = dir` (+ pointer capture, remember press time); `onPointerUp` → stop, and if held < 200 ms glide to `p ± TAP_STEP` via `goToRef`; `onPointerLeave`/`onPointerCancel` → stop. Keyboard activation (`onClick` with `event.detail === 0`) → `TAP_STEP` move. Disabled rules unchanged (`station === 4` for Maju, entrance for Mundur).
  - Keys: on `keydown` with `keyAction(...)?.type === "step"` and `!event.repeat` → `heldRef = dir`; `keyup` of the same key or window `blur` → `heldRef = 0`. Keep the existing guards (inputs, sticky stage in view, book/close-up rules, page scroll at the ends).
  - Canvas zones: drop `"forward"` from `Zone` and `zoneAt`/`runZone`/`zoneLabel`. Keep `"back"` (facing the way back, the banner behind shows the previous stage): a click there glides to the previous stage, `goTo(STATION_STOPS[station])` (entrance when `station === 0`), not a `walk`.
  - Rail and the entrance button keep `goTo(STATION_STOPS[i + 1])` (glide; reduced → jump).
- [ ] **Step 4: `copy.ts`** — add `holdHint` to the `ui` type and both languages: id `"Tahan Maju/Mundur atau ↑/↓ untuk berjalan"`, en `"Hold Forward/Back or ↑/↓ to walk"`. New `roomHint`: id `"Gulir atau tahan Maju untuk berjalan · seret = menoleh · klik pameran = lihat dekat"`, en `"Scroll or hold Forward to walk · drag = look around · click an exhibit = close-up"`. Show `holdHint` as the Maju/Mundur buttons' `title`.
- [ ] **Step 5: Run** — `npx vitest run src/components/landing/lorong` → PASS; `npm run typecheck` → exit 0.
- [ ] **Step 6: Commit** — `test(lorong): free walking with hold-to-walk and no snap`, then `feat(lorong): hold Maju/Mundur or keys to walk, scroll stops where you stop`.

---

### Task 3: Banners replace the gates

**Files:**
- Modify: `src/components/landing/lorong/room.ts` (drop gate portals + `buildReturnPlate`, add `BANNER` + `buildBanner`)
- Modify: `src/components/landing/lorong/scene.ts` (build banners, light them like the old gate strips, header comment)
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces in `room.ts`: `export const BANNER = { w: 5.2, h: 1.6, y: 5.4 } as const` (centre height; bottom = 4.6 m, above the 2.65 m eye), `export interface Banner { group: THREE.Group; edge: THREE.MeshBasicMaterial }`, `export function buildBanner(scene: THREE.Scene, index: number, front: { kicker: string; title: string }, back: { kicker: string; title: string }, tint: number): Banner` placed at `z = STATION_Z[index] + GATE_OFFSET`. `buildRoom` returns `{}` minus gates (callers updated).

- [ ] **Step 1: Write the failing tests**

```ts
describe("Lorong Bukti: banners instead of gates", () => {
  const room = () => source("src/components/landing/lorong/room.ts");
  const scene = () => source("src/components/landing/lorong/scene.ts");

  it("hangs a banner over the walkway, above head height and narrower than the corridor", async () => {
    const { BANNER, HALF_W, ROOM_H } = await import("./room");
    expect(BANNER.y - BANNER.h / 2).toBeGreaterThanOrEqual(3.6);
    expect(BANNER.y + BANNER.h / 2).toBeLessThan(ROOM_H);
    expect(BANNER.w).toBeLessThanOrEqual(HALF_W * 2 * 0.6);
  });

  it("builds no steel portals or return plates any more", () => {
    expect(room()).not.toContain("lintel");
    expect(room()).not.toContain("export function buildReturnPlate");
    expect(scene()).not.toContain("buildReturnPlate");
    expect(scene()).toContain("buildBanner(");
  });

  it.each(LANGS)("names the next stage on the front and the last one on the back (%s)", (lang) => {
    expect(scene()).toMatch(/buildBanner\([^)]*beats\[i\][\s\S]*?(beats\[i - 1\]|prev)/);
    expect(COPY[lang].beats).toHaveLength(5);
  });
});
```

(If importing `room.ts` in Vitest pulls in three.js canvas code that fails under node, move `BANNER` into `facts.ts` and import it into `room.ts`; adjust the test import accordingly.)

- [ ] **Step 2: Run to see them fail** — `npx vitest run src/components/landing/lorong` → FAIL.
- [ ] **Step 3: Implement**
  - `room.ts`: delete the gates block (portals, strips, lamp, plate, pool) and `buildReturnPlate`; keep `plateTexture` only if still used. `buildBanner`: a double-sided cloth panel (two `PlaneGeometry(BANNER.w, BANNER.h)` back to back, or one `DoubleSide` plane with front/back textures) hung from two thin rods to the ceiling; front canvas: tint stripe + `front.kicker` (mono) + `front.title`; back canvas (faces the way back, `rotation.y = Math.PI`): `back.kicker` + `back.title` + `◀`; a thin additive tint `edge` strip along the bottom hem, opacity 0.25 at rest. Update the file header comment.
  - `scene.ts`: replace `buildReturnPlate` loop with `buildBanner(scene, i, { kicker: beats[i].kicker, title: beats[i].title }, prev ? { kicker: prev.kicker, title: prev.title } : { kicker: "00 / 05", title: copy.ui.entranceLabel }, TEMPER[i])`; the gate light loop becomes a banner loop (`edge.opacity = 0.2 + 0.8 * lit`); when `!still`, sway each banner `group.rotation.x = Math.sin(now * 0.8 + i) * 0.03 * near`. Header comment: "walks the corridor on scroll or while Maju is held; banners mark each stage".
- [ ] **Step 4: Run** — `npx vitest run src/components/landing/lorong` → PASS; `npm run verify` → exit 0.
- [ ] **Step 5: Commit** — `test(lorong): banners mark the stages`, then `feat(lorong): overhead banners replace the steel gates`.

---

## Verification (orchestrator, after merge)

Dev server already running on :3000, `/id/lab/lorong` at 1440×900, both `reduced_motion` modes:
1. Hold Maju 1,5 s, release → progress moved ~0,1 and stays (sample `main.scrollTop` for 2 s after release: constant).
2. Wheel a little and stop between stages → no pull to a stage.
3. Banner visible ahead from station 1, readable title, does not cover the exhibits when looking left/right.
4. Reduced motion: holding Maju moves the camera; no glide/rush; rail jumps.
5. 390×844 touch: hold the Maju button walks; page still scrolls past the lorong at the end.
