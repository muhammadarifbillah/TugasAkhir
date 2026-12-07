# R35 Implementation Plan — walk wherever you look

> **For agentic workers:** run through Mandor (`pekerja.py`) in a worktree, one `test(` commit before
> each `feat(` commit. Steps use `- [ ]`.

**Goal:** W/S/A/D and the arrow keys move the visitor relative to the camera heading, and no walk input
ever turns the head. Turning stays available from the keyboard (Q/E), the mouse (drag) and the on-screen
Kiri/Kanan buttons.

**Architecture:** `facts.ts` owns the projection (`relative`) and the two integrators (`walk`, `strafe`)
now take a fractional direction. `scene.ts` exposes its eased heading. `lorong-suite.tsx` projects the
held keys through that heading each frame. `controls.ts` swaps the arrow keys from turning to moving and
gives Q/E the turn.

**Spec:** `docs/superpowers/specs/2026-12-01-lorong-r35-jalan-bebas.md`

## Global Constraints

- Only files under `src/components/landing/lorong/**`. No new dependency, no `backdrop-blur`.
- `goTo()` keeps its `setLook(0)`: the rail, the entrance click and the "back" click are stage jumps,
  not walking. Only `startWalk()` and `tap()` stop turning the head.
- Do not change `LATERAL_MAX`, `WALK_SPEED`, `STRAFE_SPEED`, any `LIGHT` value, or any geometry.
- Turning must survive without a mouse: Q/E plus the focusable Kiri/Kanan buttons.
- No `npm run build` in the repo root; gate is `npm run verify`.

## Review Focus

- Pressing W/S/↑/↓/Maju/Mundur while `look !== 0` must not change `yaw`; grep the suite for `setLook`
  and prove it only appears in `goTo`, the Esc/click handlers and the look action.
- The four headings in the spec's table must be exactly what `relative` returns; a diagonal must not
  travel faster than a single key (`|(along, across)| = 1`).
- The ends of the room still hand scrolling back to the page: at `atEnd` with a forward heading, and at
  the hero with a backward heading.
- Arrow keys must still page a book (`ArrowLeft`/`ArrowRight` while `bookOpen`/`reading`) and must do
  nothing to the head while inspecting.

---

### Task 1: the projection, and fractional speed

**Files:** `facts.ts`, `lorong.test.ts`

**Interfaces (new):**
- `relative(forward: number, side: number, yaw: number): { along: number; across: number }`
- `export const TAP_METRES = 2`
- `walk(state: Walker, dir: number, dt: number)` and `strafe(state: Strafer, dir: number, dt: number)`
  (widen `dir` from `-1 | 0 | 1` to `number`; the bodies do not change).

- [ ] **Step 1: failing test** (add to `lorong.test.ts`)

```ts
describe("Lorong Bukti: jalan mengikuti arah pandang", () => {
  const H = Math.PI / 2;
  it("walks the way the visitor faces", () => {
    expect(relative(1, 0, 0).along).toBeCloseTo(1, 6);
    expect(relative(1, 0, 0).across).toBeCloseTo(0, 6);
    expect(relative(1, 0, H).along).toBeCloseTo(0, 6);
    expect(relative(1, 0, H).across).toBeCloseTo(1, 6);
    expect(relative(1, 0, -H).across).toBeCloseTo(-1, 6);
    expect(relative(1, 0, Math.PI).along).toBeCloseTo(-1, 6);
  });
  it("turns a sideways push into the corridor", () => {
    expect(relative(0, 1, 0).across).toBeCloseTo(1, 6);
    // Facing the right wall, D points back down the corridor and A points deeper in.
    expect(relative(0, 1, H).along).toBeCloseTo(-1, 6);
    expect(relative(0, 1, -H).along).toBeCloseTo(1, 6);
  });
  it("keeps a diagonal at the speed of one key", () => {
    expect(Math.hypot(...Object.values(relative(1, 1, 0)))).toBeCloseTo(1, 6);
    for (let a = -Math.PI; a < Math.PI; a += 0.37) {
      const r = relative(1, 0, a);
      expect(Math.hypot(r.along, r.across)).toBeCloseTo(1, 6);
    }
  });
  it("does nothing with no key held", () => {
    expect(relative(0, 0, 1.2)).toEqual({ along: 0, across: 0 });
  });
  it("lets a fractional axis run at fractional speed", () => {
    let s: Walker = { p: 0, v: 0 };
    for (let t = 0; t < 1; t += 1 / 60) s = walk(s, 0.5, 1 / 60);
    expect(s.v).toBeCloseTo(WALK_SPEED * 0.5, 5);
    let x: Strafer = { x: 0, vx: 0 };
    for (let t = 0; t < 1; t += 1 / 60) x = strafe(x, 0.5, 1 / 60);
    expect(x.vx).toBeCloseTo(STRAFE_SPEED * 0.5, 5);
  });
  it("makes a tap across the walkway as long as a tap down it", () => {
    // 0.02 progress is 2 m: the stops sit 0.2 apart and the stages 20 m apart.
    expect(TAP_METRES).toBe(2);
    expect(TAP_STEP * 100).toBe(TAP_METRES);
  });
});
```

- [ ] **Step 2: run and see it fail** (`npx vitest run src/components/landing/lorong`).

- [ ] **Step 3: implement in `facts.ts`** — next to `lateral()`:

```ts
/**
 * Split a held push into the corridor axis and the across axis. The visitor moves wherever the head
 * points: `yaw` is the camera heading in radians (0 = down the corridor, +pi/2 = the right-hand wall).
 * A diagonal is normalised, so W+D is no faster than W alone.
 */
export function relative(
  forward: number,
  side: number,
  yaw: number,
): { along: number; across: number } {
  const mag = Math.hypot(forward, side);
  if (!mag) return { along: 0, across: 0 };
  const f = forward / Math.max(1, mag);
  const s = side / Math.max(1, mag);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { along: f * cos - s * sin, across: f * sin + s * cos };
}
```

Widen the two signatures (`dir: number`) and add, next to `TAP_STEP`:

```ts
/** The same tap in metres, so a tap across the walkway travels as far as one down it. */
export const TAP_METRES = 2;
```

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): movement follows the camera heading`, then
  `feat(lorong): project held keys onto the corridor and across axes`.

---

### Task 2: arrows move, Q/E turn

**Files:** `controls.ts`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("moves with the arrow keys and turns with Q and E", () => {
  const closed = { bookOpen: false, look: 0 as const };
  expect(keyAction("ArrowLeft", closed)).toEqual({ type: "strafe", dir: -1 });
  expect(keyAction("ArrowRight", closed)).toEqual({ type: "strafe", dir: 1 });
  expect(keyAction("q", closed)).toEqual({ type: "look", look: -1 });
  expect(keyAction("e", closed)).toEqual({ type: "look", look: 1 });
  expect(keyAction("E", { bookOpen: false, look: 1 })).toEqual({ type: "look", look: 1 });
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — in `keyAction`, replace the look lines with:

```ts
  // A/D and ←/→ slide sideways; they never turn the head or change the stage.
  if (key === "a" || key === "A" || key === "ArrowLeft") return { type: "strafe", dir: -1 };
  if (key === "d" || key === "D" || key === "ArrowRight") return { type: "strafe", dir: 1 };
  // Q/E turn the head, so the keyboard still reaches an exhibit without a mouse.
  if (key === "q" || key === "Q") return { type: "look", look: Math.max(-1, state.look - 1) as Look };
  if (key === "e" || key === "E") return { type: "look", look: Math.min(1, state.look + 1) as Look };
  if (key === "Escape" && state.look !== 0) return { type: "look", look: 0 };
```

and update the old test block that asserted `ArrowLeft`/`ArrowRight` turn the head (lines 255–257 of the
current file) to use `q`/`e` instead. Keep the book-paging assertions on `ArrowLeft`/`ArrowRight`.

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): arrows move, Q and E turn`, then
  `feat(lorong): hand the arrow keys to movement and turning to Q/E`.

---

### Task 3: the scene reports where the head points

**Files:** `scene.ts`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("reports the heading so the walker can follow the eyes", () => {
  const s = source("src/components/landing/lorong/scene.ts");
  expect(s).toContain("heading(): number");
  expect(s).toMatch(/heading\(\)\s*\{\s*return wrapAngle\(yaw\);/);
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — add to the `Lorong` interface beside `setStrafe`:

```ts
  /** The camera heading in radians: 0 faces down the corridor, +pi/2 the right-hand wall. */
  heading(): number;
```

and to the returned object beside `setStrafe`:

```ts
    heading() {
      return wrapAngle(yaw);
    },
```

(`wrapAngle` already exists in the file.)

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): the scene exposes its heading`, then
  `feat(lorong): expose the eased camera heading`.

---

### Task 4: walking never turns the head

**Files:** `lorong-suite.tsx`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("never turns the head when the visitor walks", () => {
  const suite = source("src/components/landing/lorong/lorong-suite.tsx");
  const start = suite.slice(suite.indexOf("const startWalk"));
  expect(start.slice(0, 320)).not.toContain("setLook");
  const tap = suite.slice(suite.indexOf("const tap"));
  expect(tap.slice(0, 700)).not.toContain("goTo(");
});
it("projects every held key onto the way the visitor faces", () => {
  const suite = source("src/components/landing/lorong/lorong-suite.tsx");
  expect(suite).toMatch(/relative\(heldRef\.current, heldStrafeRef\.current/);
  expect(suite).toContain("heading()");
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** in `lorong-suite.tsx`:

1. Import `lateral`, `relative` and `TAP_METRES` from `./facts`.
2. `startWalk` drops `setLook`:

```ts
  const startWalk = useCallback((dir: -1 | 1) => {
    // Walking never turns the head: W goes wherever the visitor is looking.
    heldRef.current = dir;
  }, []);
```

3. `tap` steps toward the heading instead of calling `goTo`:

```ts
  /** A short tap or keyboard activation: a small step toward where the visitor faces. */
  const tap = useCallback((dir: -1 | 1) => {
    const { along, across } = relative(dir, 0, sceneRef.current?.heading() ?? 0);
    const p = Math.min(1, Math.max(0, progressRef.current + along * TAP_STEP));
    walkerRef.current = { p, v: 0 };
    setScrollRef.current(p);
    if (across) {
      const x = lateral(strafeRef.current.x + across * TAP_METRES);
      strafeRef.current = { x, vx: 0 };
      sceneRef.current?.setStrafe(x);
    }
  }, []);
```

4. The rAF frame projects both held axes:

```ts
      const { along, across } = relative(
        heldRef.current,
        heldStrafeRef.current,
        sceneRef.current?.heading() ?? 0,
      );
      const before = walkerRef.current;
      const next = walk(before, along, dt);
      walkerRef.current = next;
      if (next.p !== before.p) setScrollRef.current(next.p);
      // Reached an end of the room: let go, so a held key never pushes against the wall.
      if (atRoomEnd(along, next.p >= 1, next.p <= 0)) heldRef.current = 0;
      const side = strafe(strafeRef.current, across, dt);
      if (side.x !== strafeRef.current.x) sceneRef.current?.setStrafe(side.x);
      strafeRef.current = side;
      const isMoving = next.v !== 0 || side.vx !== 0;
```

5. The end-of-room guard in `onKey` follows the heading, not the key:

```ts
      // At either end of the room, let the page scroll on natively.
      if (action.type === "step") {
        const along = relative(action.dir, 0, sceneRef.current?.heading() ?? 0).along;
        if (atRoomEnd(along, atEnd, station < 0)) return;
      }
```

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): a walk that keeps the head where it is`, then
  `feat(lorong): walk where the visitor looks, never spin them round`.

---

### Task 5: say the keys in both languages

**Files:** `copy.ts`, `lorong.test.ts`

- [ ] **Step 1: failing test**

```ts
it("names the moving and turning keys in both languages", () => {
  for (const lang of ["id", "en"] as const) {
    const { ui } = COPY[lang];
    expect(ui.roomHint).toContain("WASD");
    expect(ui.roomHint).toContain("Q/E");
    expect(ui.holdHint).toContain("WASD");
  }
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — replace four values, keys untouched:

```ts
// id
    roomHint: "WASD atau panah = jalan ke arah pandang · seret atau Q/E = menoleh · klik pameran = lihat dekat",
    holdHint: "Tahan Maju/Mundur, WASD, atau panah untuk berjalan",
// en
    roomHint: "WASD or arrows = walk where you look · drag or Q/E = turn · click an exhibit = close-up",
    holdHint: "Hold Forward/Back, WASD or the arrows to walk",
```

- [ ] **Step 4: run** — lorong tests pass; `npm run verify` exit 0.
- [ ] **Step 5: commit** — `test(lorong): the hints name WASD and Q/E`, then
  `feat(lorong): tell the visitor that WASD walks and Q/E turns`.

---

### Task 6: a sideways push at the end of the room still moves

**Files:** `facts.ts`, `lorong-suite.tsx`, `lorong.test.ts`

`cos(±π/2)` is `6.1e-17`, not `0`, so the end guard reads "facing a side wall at the last station" as
"walking into the end": W and ↓ are swallowed (↓ even scrolls the page out of the corridor) and the
frame loop clears the held key on its first frame. The guard needs a dead zone.

- [ ] **Step 1: failing test**

```ts
it("keeps a sideways push alive at the end of the room", () => {
  // Facing a side wall there is no corridor component: the guard must stand down.
  expect(atRoomEnd(relative(1, 0, Math.PI / 2).along, true, false)).toBe(false);
  expect(atRoomEnd(relative(1, 0, -Math.PI / 2).along, false, true)).toBe(false);
  // A push that really is aimed at an end still hands the page its scroll.
  expect(atRoomEnd(relative(1, 0, 0).along, true, false)).toBe(true);
  expect(atRoomEnd(relative(1, 0, Math.PI).along, false, true)).toBe(true);
  // And a push away from an end never does.
  expect(atRoomEnd(relative(1, 0, Math.PI).along, true, false)).toBe(false);
  expect(atRoomEnd(relative(1, 0, 0).along, false, true)).toBe(false);
});
```

- [ ] **Step 2: run and see it fail.**

- [ ] **Step 3: implement** — add to `facts.ts`:

```ts
/**
 * True when a push is aimed at an end the visitor has already reached, so the page keeps the scroll.
 * The 0.5 dead zone matters: cos(±pi/2) is 6e-17, not 0, and someone facing a side wall at the last
 * station must still be able to slide.
 */
export function atRoomEnd(along: number, atEnd: boolean, atHero: boolean): boolean {
  return (along > 0.5 && atEnd) || (along < -0.5 && atHero);
}
```

then use it in the two places shown in Task 4, and stop disabling Maju when forward is not the corridor:

```tsx
disabled={atEnd && look === 0 && !back}
```

- [ ] **Step 4: run** — lorong tests pass; `npm run verify` exit 0.
- [ ] **Step 5: commit** — `test(lorong): a sideways push at the end of the room`, then
  `feat(lorong): keep the ends of the room from swallowing a sideways walk`.

---

## Verification (orchestrator, after merge)

Dev server `/id/lab/lorong` at 1440×900, using `window.__lorongDebug.state()`:
1. Enter, scroll to a station, press `ArrowLeft`/`q`: `yaw` = −90°. Hold `W` 0,9 s: `yaw` **stays** −90°,
   `x` grows (camera slides left), `scrollTop` unchanged.
2. Same at +90°: `W` slides right; `A` walks deeper into the corridor.
3. Face 180° (drag): `W` walks back up the corridor, `yaw` unchanged.
4. On-screen Maju held while looking left: `yaw` unchanged, slides sideways; the stage pill still works.
5. `Escape` returns to front; Q/E still turn one notch; Kiri/Kanan buttons still turn.
6. Reduced motion: same six checks with `scrollTop` deltas only (no automatic motion).
7. 1024 and 390: no overflow, buttons reachable, nothing clipped.
