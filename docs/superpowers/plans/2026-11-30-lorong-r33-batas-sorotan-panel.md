# R33 Implementation Plan — lateral limit, real spotlights, readable panels

> **For agentic workers:** run through Mandor (`pekerja.py`) in a worktree, one `test(` commit before each
> `feat(` commit. Steps use `- [ ]`.

**Goal:** The camera can never enter an exhibit, the spotlights actually light the content while the
surroundings stay dim, and the boundary panels are readable from the walkway.

**Architecture:** `LATERAL_MAX`, `STRAFE_MAX` and a pure `lateral()` clamp land in `facts.ts`;
`scene.ts` feeds `1.8 * (1 - enter) + lean + strafeX` through it. Lighting numbers stay in the single
`LIGHT` object. `PREVIEW` grows in `room.ts` with its canvas type sizes.

**Spec:** `docs/superpowers/specs/2026-11-30-lorong-r33-batas-sorotan-panel.md`

## Global Constraints

- Only files under `src/components/landing/lorong/**`. No new text, no dictionary changes.
- Draw the new tests from the plan; keep every existing test.
- No `npm run build` in the repo root; gate is `npm run verify`.
- Do not touch banners, exhibits, `book.ts`, lecterns, or the R31 walk.

## Review Focus

- `lateral()` clamps to `±LATERAL_MAX`, passes values inside through unchanged, and `STRAFE_MAX` equals
  `LATERAL_MAX` so there is no dead zone.
- `scene.ts` must clamp the **sum** (entrance drift + lean + strafe), not the strafe alone.
- The wash stays dim: `fillMax < 20`, `hemi < 0.5`, `env < 0.62`, `trofferGlow < 0.16`. Only the spot
  may exceed its old value, and the cone stays `< 0.5` rad.
- `PREVIEW` must stay between the handrail (1.0 m) and the wall washer strip (3.35 m):
  `y − h / 2 > 1.4` and `y + h / 2 < 3.2`.
- `stopWalk` clears walking only; `stopAll` clears walking and strafing and is used for `blur` and the
  effect cleanup.

---

### Task 1: the camera stops short of the exhibits

**Files:** `facts.ts`, `scene.ts`, `lorong.test.ts`

**Interfaces:**
- Produces in `facts.ts`: `export const LATERAL_MAX = 2.8`, `export function lateral(offset: number): number`;
  `STRAFE_MAX` becomes `2.8`.

- [ ] **Step 1: failing tests**

```ts
it("keeps the camera clear of the exhibits", () => {
  expect(lateral(0)).toBe(0);
  expect(lateral(1.2)).toBe(1.2);
  expect(lateral(9)).toBe(LATERAL_MAX);
  expect(lateral(-9)).toBe(-LATERAL_MAX);
  expect(STRAFE_MAX).toBe(LATERAL_MAX);
  // Exhibits stand at |x| = 4.5 with faces reaching inward to 3.35 m.
  expect(LATERAL_MAX).toBeLessThanOrEqual(3);
  const scene = source("src/components/landing/lorong/scene.ts");
  expect(scene).toContain("lateral(");
});
```

- [ ] **Step 2: run and see it fail** — `npx vitest run src/components/landing/lorong`.

- [ ] **Step 3: implement**
  - `facts.ts`: `STRAFE_MAX = 2.8`; add
    ```ts
    /**
     * Furthest the camera may sit from the centre line: the exhibits stand at 4.5 m and their faces
     * reach inward to 3.35 m, so the visitor is held 0.55 m short of them.
     */
    export const LATERAL_MAX = 2.8;

    /** Camera offset across the walkway: entrance drift + head lean + strafe, kept off the exhibits. */
    export function lateral(offset: number): number {
      return Math.max(-LATERAL_MAX, Math.min(LATERAL_MAX, offset));
    }
    ```
    and update the `STRAFE_MAX` doc comment (no longer "HALF_W 7 leaves 2 m to the wall").
  - `scene.ts`: import `lateral`; replace `1.8 * (1 - enter) + lean + strafeX` with
    `lateral(1.8 * (1 - enter) + lean + strafeX)`; `setStrafe` clamps with `lateral(x)`.

- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): a lateral limit clear of the exhibits` then
  `feat(lorong): stop the camera short of the exhibits`.

---

### Task 2: spotlights that light the content

**Files:** `facts.ts`, `lorong.test.ts`

**Interfaces:**
- `LIGHT` becomes `{ spotAngle: 0.42, spotPenumbra: 0.8, spotMax: 96, fillMax: 16, glowMax: 18, env: 0.3, hemi: 0.45, troffer: 0x8fa6bb, trofferGlow: 0.1 }`.

- [ ] **Step 1: failing tests** — replace the existing "lights each exhibit with a narrow spot instead of
  a wash" body with:

```ts
it("lights each exhibit with a narrow, bright spot instead of a wash", () => {
  expect(LIGHT.spotAngle).toBeLessThan(0.5);
  expect(LIGHT.spotPenumbra).toBeGreaterThan(0.7);
  // Narrowing the cone does not concentrate three.js spotlights on its own, so the spot carries the
  // brightness while the wash is what drops.
  expect(LIGHT.spotMax).toBeGreaterThan(88);
  expect(LIGHT.fillMax).toBeLessThan(20);
  expect(LIGHT.hemi).toBeLessThan(0.5);
  expect(LIGHT.env).toBeLessThan(0.62);
  expect(LIGHT.trofferGlow).toBeLessThan(0.16);
});
```

- [ ] **Step 2: run and see it fail.**
- [ ] **Step 3: implement** — set the `LIGHT` values above in `facts.ts`. Nothing else changes: `scene.ts`
  and `room.ts` already read every field.
- [ ] **Step 4: run** — lorong tests pass; `npm run typecheck` exit 0.
- [ ] **Step 5: commit** — `test(lorong): a spot bright enough to carry the exhibit` then
  `feat(lorong): brighter narrow spot, dimmer wash`.

---

### Task 3: panels you can read from the walkway, and a strafe that survives the on-screen buttons

**Files:** `room.ts`, `lorong-suite.tsx`, `lorong.test.ts`

**Interfaces:**
- `PREVIEW` becomes `{ w: 2.8, h: 1.5, y: 2.3 }`; its canvas becomes `canvasTexture(880, 470, …)` with
  label `600 30px`, title `700 76px`, chips `500 30px`.
- `lorong-suite.tsx` gains `stopAll()`; `stopWalk()` clears only `heldRef`/`heldKeyRef`; `window blur`
  and the effect cleanup call `stopAll`.

- [ ] **Step 1: failing tests**

```ts
it("puts the boundary panels between the handrail and the wall washer", async () => {
  const { PREVIEW } = await import("./room");
  expect(PREVIEW.w).toBeGreaterThan(2.4);
  expect(PREVIEW.y - PREVIEW.h / 2).toBeGreaterThan(1.4);
  expect(PREVIEW.y + PREVIEW.h / 2).toBeLessThan(3.2);
});

it("does not stop a held strafe when the on-screen walk button is released", () => {
  const s = source("src/components/landing/lorong/lorong-suite.tsx");
  const stopWalk = s.slice(s.indexOf("const stopWalk = useCallback"));
  expect(stopWalk.slice(0, 400)).not.toContain("heldStrafeRef");
  expect(s).toContain("const stopAll = useCallback");
  expect(s).toContain('addEventListener("blur", stopAll)');
});
```

- [ ] **Step 2: run and see them fail.**
- [ ] **Step 3: implement**
  - `room.ts`: `PREVIEW = { w: 2.8, h: 1.5, y: 2.3 }`, canvas `880 × 470`, label `600 30px`, title
    `700 76px`, chips `500 30px`, and shift the canvas y positions into the taller box
    (label 76, rule 230, title 200, chips 404; x stays 44, text width 780).
  - `lorong-suite.tsx`: split `stopWalk`; add
    ```ts
    /** The page lost focus or the room is going away: stop walking and strafing both. */
    const stopAll = useCallback(() => {
      stopWalk();
      heldStrafeRef.current = 0;
      heldStrafeKeyRef.current = null;
    }, [stopWalk]);
    ```
    use `stopAll` for `blur`, its removal, and the effect cleanup (keep `heldRef.current = 0` there);
    update the dependency arrays.
- [ ] **Step 4: run** — lorong tests pass; `npm run verify` exit 0.
- [ ] **Step 5: commit** — `test(lorong): readable boundary panels and an independent strafe stop` then
  `feat(lorong): larger boundary panels; the on-screen buttons no longer kill a held strafe`.

---

## Verification (orchestrator, after merge)

Dev server `/id/lab/lorong` at 1440×900, 1024 and 390×844:
1. Hold `D` 3 s at station 2: the camera stops with the exhibit still fully in view, never inside it,
   and the HUD stage number does not change.
2. Each station: the exhibit is the brightest thing in its frame; the ceiling troffers are grey, not
   white; the copy stays legible.
3. Each boundary: read the panel title, label and chips from the walkway without squinting.
4. Reduced motion: A/D still slide; no automatic motion.
