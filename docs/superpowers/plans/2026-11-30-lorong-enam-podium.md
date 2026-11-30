# Lorong Bukti — Enam Podium di Stasiun 5: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace station 5's shelf with six lecterns, one openable 3D book per hand-over deliverable.

**Architecture:** Book content becomes data (`BOOKS` in `facts.ts`); `book.ts`/`book-pages.ts` paint any `BookDef`.
`room.ts` builds six lecterns; `scene.ts` owns six books and one "reading" index that drives the read camera
and all book controls; `lorong-suite.tsx` shows lectern buttons and per-book labels.

**Tech Stack:** three.js, React 19 / Next.js (see AGENTS.md), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-lorong-enam-podium-design.md`

## Global Constraints

- All code stays under `src/components/landing/lorong/`; three/gsap/lenis imported only there.
- Station count stays 5: `STATION_STOPS`, counter "/05" and scroll length unchanged.
- Book page text is **English**; HUD copy has `id` and `en` with identical shape.
- Book order everywhere = `DELIVERABLE_FILES` order = `ARTIFACT_IDS` (`manual, iso, matrix, source, repo, badge`).
- Left wall (near → far): manual, iso, matrix. Right wall (near → far): source, repo, badge. "Near" = larger z.
- Lectern z = `STATION_Z[4] + 3.3`, `STATION_Z[4]`, `STATION_Z[4] - 3.3`; x = `side * (EXHIBIT_X + 0.3)`.
- Page canvases are painted once at creation, never per frame.
- Never run `npm run build` here; the dev server is already on :3000.

## Review Focus

- Keyboard-only visitor at station 5 can reach every book (lectern buttons, then →/←/Esc) — Task 5 test on `keyAction`.
- Esc on an open book closes it; Esc on a closed active book leaves the lectern — Task 5 test.
- Walking away (Maju/Mundur/scroll) or turning the head while reading drops the reading state and closes the book — Task 4 manual check, Task 5 screenshot.
- Six books must not cost frame rate: one-time textures, `book.update` only for books with motion — Task 4.
- Matrix/ISO chapter titles drifting from `docs.ts` — Task 1 test.

---

### Task 1: Book content as data

**Files:**
- Modify: `src/components/landing/lorong/facts.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface BookDef {
    id: "manual" | "iso" | "matrix" | "source" | "repo" | "badge";
    file: string;          // DELIVERABLE_FILES[i].file
    kind: string;          // DELIVERABLE_FILES[i].kind
    tint: string;          // cover colour
    title: [string, string]; // two cover lines, e.g. ["Manual", "Book"]
    chapters: readonly { title: string; lines: readonly string[] }[]; // exactly 5
    notes: readonly string[];
  }
  export const BOOKS: readonly BookDef[]; // length 6, DELIVERABLE_FILES order
  ```
- `BOOKS[0].chapters` is `MANUAL_CHAPTERS`; its notes are today's colophon lines in `book-pages.ts` `paintColophon`.

- [ ] **Step 1: Write the failing tests** in a new `describe("Lorong Bukti: six books")`:

```ts
it("gives every deliverable its own book, in hand-over order", () => {
  expect(BOOKS.map((b) => b.id)).toEqual([...ARTIFACT_IDS]);
  BOOKS.forEach((b, i) => {
    expect(b.file).toBe(DELIVERABLE_FILES[i].file);
    expect(b.chapters).toHaveLength(5);
    for (const ch of b.chapters) expect(ch.lines.length).toBeGreaterThanOrEqual(3);
    expect(b.notes.length).toBeGreaterThan(0);
  });
  expect(BOOKS[0].chapters).toBe(MANUAL_CHAPTERS);
});

it("titles the ISO and matrix books after sections docs.ts really writes", () => {
  const docs = source("src/lib/docs.ts");
  const iso = BOOKS[1].chapters.map((c) => c.title);
  const matrix = BOOKS[2].chapters.map((c) => c.title);
  for (const t of ["Executive Summary", "Crosswalk Matrix", "Gap Analysis"]) {
    expect(iso).toContain(t);
    expect(docs).toContain(`## ${t}`);
  }
  for (const t of ["Summary", "Matrix", "Gaps & Issues"]) {
    expect(matrix).toContain(t);
    expect(docs).toContain(`## ${t}`);
  }
});
```

- [ ] **Step 2:** `npx vitest run src/components/landing/lorong/lorong.test.ts` → FAIL (`BOOKS` not exported).
- [ ] **Step 3: Add `BookDef` and `BOOKS` to `facts.ts`.** Chapter titles (exact):
  - iso: Executive Summary · Crosswalk Matrix · Implemented Controls · Gap Analysis · Disclaimer
  - matrix: Summary · Matrix · Source Files · Gaps & Issues · Review Note
  - source: What's Inside · app/ · prisma/ · Config Files · Run It
  - repo: Commits per Stage · run.json Snapshots · CI Pipeline · README & Badge · Replay an Audit
  - badge: The Score · The Formula · Before & After · Status Colour · Embed It

  Tints: manual `#1a222c`, iso `#2f6f5e`, matrix `#8b6c1f`, source `#6b4226`, repo `#1b2533`, badge `#2f6f5e`.
  Lines (3–5 short, ≤ 30 chars each so they fit a 512px page at 22px) built from existing data only:
  `REQUIREMENT_IDS` (iso crosswalk, matrix rows like `REQ-SEC-001 → PW.1.1`), `SAMPLE_FINDINGS`, `SCORE_BEFORE`,
  `SCORE_AFTER`, `SCAN_WEIGHTS` (badge), `CODE_FILES` + ZIP name (source), the five stage names (repo).
  ISO "Disclaimer" and matrix notes say "Not a formal certification" / "May require human review" (from docs.ts).
- [ ] **Step 4:** same command → PASS.
- [ ] **Step 5:** `git commit -m "feat(lorong): content for six hand-over books"`

### Task 2: Paint any book

**Files:**
- Modify: `src/components/landing/lorong/panels/book-pages.ts`, `src/components/landing/lorong/book.ts`

**Interfaces:**
- Consumes: `BookDef`, `BOOKS` (Task 1).
- Produces: `createBook(def: BookDef): Book` (the `Book` interface is unchanged; `BOOK_SPREADS` stays 4).
  Pages: `paintCover(ctx, def)`, `paintContents(ctx, def)`, `paintChapter(ctx, def, index)`, `paintColophon(ctx, def)`.

- [ ] **Step 1:** Change the four painters to take `def`. Cover: same layout as today, title from `def.title`,
  project line unchanged, footer `def.file`, gradient from `def.tint` to `C.navy` (manual keeps `C.deep → C.navy`
  so it looks as before). Contents/chapters/colophon read `def.chapters` / `def.notes`; folios unchanged.
- [ ] **Step 2:** `createBook(def)` passes `def` into the faces array; nothing else in `book.ts` changes.
- [ ] **Step 3:** Temporarily call `createBook(BOOKS[0])` in `scene.ts` so the app still compiles.
- [ ] **Step 4:** `npm run typecheck` → no errors; open `/id/lab/lorong`, station 5, look left: Manual Book looks unchanged.
- [ ] **Step 5:** `git commit -m "refactor(lorong): books paint from a BookDef"`

### Task 3: Six lecterns, shelf removed

**Files:**
- Modify: `src/components/landing/lorong/room.ts`, `src/components/landing/lorong/exhibits/index.ts`
- Delete: `src/components/landing/lorong/exhibits/serah-terima.ts`
- Modify: `src/components/landing/lorong/scene.ts` (only the `LECTERN` import / book placement)

**Interfaces:**
- Produces in `room.ts`:
  ```ts
  export interface LecternSpot { x: number; y: number; z: number; side: -1 | 1 }
  export const LECTERNS: readonly LecternSpot[]; // 6, BOOKS order, y = 1.55
  export function buildLecterns(scene: THREE.Scene, labels: readonly string[]): THREE.Group[]; // one group per lectern
  ```
  `LECTERN` and the lectern block inside `buildRoom` are removed. Right-side lecterns are the left one mirrored
  (top tilts toward the walkway). Each group gets a small plaque at the base front: `01`…`06` + `labels[i]`,
  and its own floor wash in `TEMPER[4]`.
- `EXHIBITS` type becomes `[BuildExhibit | null, BuildExhibit | null][]`, station 5 = `[null, null]`.

- [ ] **Step 1:** Implement the above; delete `serah-terima.ts` and any `exhibits/kit.ts` helper left unused
  only by it (check with grep before deleting).
- [ ] **Step 2:** In `scene.ts` call `buildLecterns(scene, copy.scene.deliverables)` and place book 0 on `LECTERNS[0]`
  with the existing pose code (temporary until Task 4).
- [ ] **Step 3:** `npm run typecheck`; `npx vitest run src/components/landing/lorong` → PASS (the duration/loop test now skips the deleted file).
- [ ] **Step 4:** Screenshot station 5 looking left and right at 1280×720: three lecterns fully visible per side.
  If clipped, adjust spacing (not below 2.9) or the side-look lean in `scene.ts`.
- [ ] **Step 5:** `git commit -m "feat(lorong): six lecterns replace the hand-over shelf"`

### Task 4: Six books and the reading state in the scene

**Files:**
- Modify: `src/components/landing/lorong/scene.ts`

**Interfaces:**
- Consumes: `createBook(def)`, `BOOKS`, `LECTERNS`, `buildLecterns`.
- Produces on `Lorong`:
  ```ts
  /** Step up to lectern i (0..5), or null to step back. Closes the previously read book. */
  read(index: number | null): void;
  onRead(cb: (index: number | null) => void): void;
  ```
  `openBook`, `closeBook`, `flipBook`, `onBookChange`, `press`, `drag`, `release`, `click` now act on the book being
  read; with nothing read they do nothing book-related (`flipBook` returns 0).

- [ ] **Step 1:** Build `BOOKS.map(createBook)`; pose each on its `LECTERNS[i]` with
  `normal = (-side·cos 0.3, sin 0.3, 0)`, `right = (0, 0, side)`, `up = normal × right`, scale 1.15,
  same offsets as today (`normal·0.2 + up·0.72`).
- [ ] **Step 2:** Replace `bookFacing()`/`atBook()` with `reading: number | null` and an eased `readK`
  (0..1, `ease(0.1)`, instant when `still`). Read pose = today's formula using the read book's group,
  `right` and `normal`. `read(i)` also steers `yawTarget` to that lectern's side and sets `look`.
- [ ] **Step 3:** `click`: when reading, a hit on the read book opens/flips as today, a miss does nothing;
  when not reading at station 5, raycast the six lectern groups + books and `read(i)` on a hit.
- [ ] **Step 4:** `setLook` to a different look, or `setProgress` leaving station 5, calls `read(null)`.
  `read(null)` closes the book. Emit `onRead` and `onBookChange` on every change.
- [ ] **Step 5:** `book.update` runs every frame only for books not at rest (spread 0 and angles settled may skip).
- [ ] **Step 6:** `npm run typecheck`; manual in dev console: `__lorong.read(1)` steps to the ISO lectern,
  `__lorong.openBook()` opens it, `__lorong.setLook(1)` drops it. FPS from `__lorong.info()` within 10% of before.
- [ ] **Step 7:** `git commit -m "feat(lorong): read any of the six books"`

### Task 5: HUD, keyboard and copy

**Files:**
- Modify: `src/components/landing/lorong/controls.ts`, `lorong-suite.tsx`, `copy.ts`, `content.ts`
- Test: `src/components/landing/lorong/lorong.test.ts`

**Interfaces:**
- Consumes: `read`, `onRead` (Task 4); `BOOKS`.
- Produces: `Action` gains `{ type: "leaveBook" }`; `keyAction` state gains `reading?: boolean`.
  New `ui` keys in both languages: `lecterns` ("Podium" / "Lecterns"), `leaveBook` ("Kembali" / "Step back").

- [ ] **Step 1: Write the failing tests** in `describe("Lorong Bukti: keyboard")`:

```ts
it("gives a book being read ←/→, and Esc leaves it once closed", () => {
  const reading = { bookOpen: false, look: -1 as const, reading: true };
  expect(keyAction("ArrowRight", reading)).toEqual({ type: "page", dir: 1 });
  expect(keyAction("ArrowLeft", reading)).toEqual({ type: "page", dir: -1 });
  expect(keyAction("Escape", reading)).toEqual({ type: "leaveBook" });
  expect(keyAction("Escape", { ...reading, bookOpen: true })).toEqual({ type: "closeBook" });
});
```
  And in "keeps both languages the same shape": `expect(Object.keys(en.ui).sort()).toEqual(Object.keys(id.ui).sort())`.
- [ ] **Step 2:** run the test file → FAIL.
- [ ] **Step 3:** `keyAction`: when `reading`, ←/→ → `page`, Esc → `closeBook` if `bookOpen` else `leaveBook`
  (checked before the existing `bookOpen` branch; `inspecting` still wins first).
- [ ] **Step 4: Suite.** State `reading` from `onRead`; replace `atBook` with `reading !== null`.
  - Keyboard passes `{ bookOpen: reading !== null && spread > 0, reading: reading !== null, look, inspecting }`;
    `leaveBook` → `scene.read(null)`.
  - At station 5 with `look !== 0` and not reading: a `role="group" aria-label={ui.lecterns}` row of three
    `BTN` buttons for that side (`BOOKS` indices 0–2 left, 3–5 right), text `01 {deliverables[i]}`, `onClick={() => scene.read(i)}`.
  - Book controls group gets a `{ui.leaveBook}` button first; "Berikutnya" disabled at `spread >= 4` as now.
  - `bookLabel(s)` uses `BOOKS[reading].chapters`. Side caption while reading: `ARTIFACTS[lang][reading]` title + body.
  - `zoneAt` returns `"page"` while reading.
- [ ] **Step 5: Copy.** `copy.ts` beats[4]: left `{ title: "Dokumen", note: "Tiga podium: Manual Book, Laporan ISO 27001, Matriks keterlacakan. Klik podium untuk membaca bukunya." }`,
  right `{ title: "Sumber & bukti", note: "Tiga podium: kode sumber ZIP, repo GitHub, lencana skor. Klik podium untuk membuka katalognya." }`;
  EN: "Documents" / "Three lecterns: Manual Book, ISO 27001 report, traceability matrix. Click one to read its book.",
  "Source & proof" / "Three lecterns: source ZIP, GitHub repo, score badge. Click one to open its catalogue."
  `bookHint`: "Seret atau klik halaman · ← → balik · Esc kembali" / "Drag or click a page · ← → turn · Esc back".
  `content.ts` `DETAILS[4]`: one paragraph per side describing its three lecterns and books (longer than the notes above).
- [ ] **Step 6:** `npx vitest run src/components/landing/lorong` → PASS.
- [ ] **Step 7: Verify.** `npm run typecheck`; `npx eslint src/components/landing/lorong src/app/[lang]/lab`;
  `npm run test`. Screenshots on :3000 `/id/lab/lorong` station 5: look left, look right, ISO book open (spread 2),
  and 390×844 with a book open. Keyboard-only: Tab to a lectern button, Enter, →, →, Esc, Esc.
- [ ] **Step 8:** `git commit -m "feat(lorong): lectern buttons, per-book HUD and copy"`
