# Redesign Penerapan Warna & Perbaikan Corak (Midnight Champagne v2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign how the Midnight Champagne (Card 01: `#0C1922`, `#445161`, `#C99E7B`) palette is distributed across all surfaces using a strict 70/22/8 architectural hierarchy, and rebuild all five `<Corak>` SVG variants plus ambient facet SVGs from crude legacy polygons/sea-foam into layered brushed-satin ribbons and metallic foil creases grounded in Card 01, `warna 4.png`, and `warna 4a.png`.

**Architecture:**
1. **70/22/8 Color Hierarchy:** Establish three stepped elevation tiers in Dark Mode (`#0C1922` canvas/recessed wells -> `#132430` cards -> `#1C3140` secondary/muted plinths) and anchor Light Mode primary actions in Midnight Navy (`#0C1922` with champagne foil top bevel, `16.56:1` AAA) instead of muddy all-brown surfaces, restoring the cool steel-slate (`#445161` / `#A9B6C4`) counterbalance against warm champagne gold (`#C99E7B` / `#E2C3A7` / `#7A5434`).
2. **Dimensional Satin Corak Kit:** Rebuild `lipat`, `serpih`, `pita`, `bidang`, and `busa` inside `src/components/landing/corak.tsx` using 100% `--corak-*` CSS tokens (`--corak-foil`, `--corak-bronze`, `--corak-steel`, `--corak-mist`, `--corak-accent`, `--corak-ink`), combining shadow troughs, brushed steel-slate ribbons, champagne silk washes, and 1px-1.5px specular edge creases.
3. **Architectural Plinth Composition:** Introduce `.satin-banner` and `.satin-plinth` surfaces (echoing Card 01's Upper Satin Chamber + Horizontal Foil Seam + Lower Brushed Slate Plinth) across Landing (`#masalah`, `#hasil`, `#mulai`), Dashboard header & cards, Auth, New Project, Settings, Header, and Studio topbar.

**Tech Stack:** Next.js App Router, Tailwind CSS v4 (`@theme inline`), inline SVG (`preserveAspectRatio="none"`), Vitest (`contrast.test.ts`, `palette-guard.test.ts`, `corak.test.ts`, `dashboard.test.ts`, `landing-ia.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-02-fuse-midnight-champagne-design.md`

## Global Constraints

- Only the 12 `PALETTE` colours (`#0C1922`, `#132430`, `#1C3140`, `#445161`, `#5D6E82`, `#A9B6C4`, `#E4DDD2`, `#F2ECE4`, `#FAF6F0`, `#C99E7B`, `#7A5434`, `#E2C3A7`), their RGB alphas, and transparent `color-mix` may appear in scoped Landing/Dashboard files and `/* fuse-palette:start .. end */`.
- Zero bytes diff on `src/components/landing/lorong/book.ts` and `src/components/landing/lorong/panels/book-pages.ts`.
- Do NOT touch `src/app/[lang]/admin/`, `src/components/admin/`, `src/lib/admin*.ts`, or `prisma/`.
- Do NOT run `npm run build` or `next build` (`AGENTS.md` `.next` rule).
- No `backdrop-*` utility inside `src/components/dashboard/*` or `src/app/[lang]/dashboard/*` (`dashboard.test.ts` contract).
- No extra `id="..."` attributes in `src/app/[lang]/page.tsx` (`landing-ia.test.ts` anchor order contract).
- No em dash character in UI copy or prose (`antislop` R-02).

## Review Focus

- Light mode primary actions (`--primary: #0C1922` on `--primary-foreground: #FAF6F0`) must maintain `>= 4.5:1` AA contrast (`16.56:1`) while keeping `--fuse-accent-text: #7A5434` (`>= 4.95:1`) for bronze labels.
- Dark mode stepped secondary/muted surface (`#1C3140`) must keep every `--stage-1..5`, `--muted-foreground` (`#A9B6C4`), and `--fuse-accent-text` (`#C99E7B`) token `>= 4.5:1` AA and high-contrast `--muted-foreground` (`#F2ECE4`) `>= 7:1` AAA.
- `Corak` rendered SVG attributes (`fill`, `stroke`, `stop-color`, `stroke-opacity`, `stop-opacity`) must strictly match `/^(var\(--corak-[a-z-]+\)|url\(#corak-[a-z-]+\)|none|[\d.]+)$/` with zero `#hex` literals in `corak.tsx`.
- Form `<Input>` inside `<Card>` must render a recessed `bg-background` well rather than blending invisibly into `bg-card`.
- Dashboard header banner and stat cards must avoid `backdrop-*` and Tailwind default `shadow-*` classes so `dashboard.test.ts` and `palette-guard.test.ts` stay green.

---

### Task 1: 70/22/8 Token Hierarchy, Ambient Facets & Form Primitives

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/lib/contrast.test.ts`
- Modify: `public/brand/facet-dark.svg`
- Modify: `public/brand/facet-light.svg`
- Modify: `src/components/ui/button.tsx`
- Modify: `src/components/ui/input.tsx`

- [ ] **Step 1: Update role map assertions in `src/lib/contrast.test.ts`**
  - Update `DARK` role map so `deep: ["--card", "--popover"]` and `harbor: ["--secondary", "--muted", "--accent"]`.
  - Update `LIGHT` role map so `ink: ["--foreground", "--card-foreground", "--popover-foreground", "--secondary-foreground", "--accent-foreground", "--primary", "--fuse-btn-bg"]` and `accentDeep: ["--fuse-accent-text", "--ring"]`.
- [ ] **Step 2: Update `src/app/globals.css`, `public/brand/facet-*.svg`, `button.tsx`, and `input.tsx`**
  - Set `:root` `--primary: #0C1922` (`--primary-foreground: #FAF6F0`), `.dark` `--secondary: #1C3140` and `--muted: #1C3140`, and mirror in `LIGHT` / `DARK`.
  - Add `--corak-foil` and `--corak-bronze` CSS variables in `:root` and `.dark` and balance Light `--corak-mist: #445161` so cool slate ribbons balance warm champagne foil.
  - Add `.satin-banner` and `.satin-plinth` architectural utilities inside `/* fuse-palette:start .. end */` using only `PALETTE` colours.
  - Upgrade `public/brand/facet-dark.svg` and `public/brand/facet-light.svg` (`?v=6`) with Card-01 twin asymmetric brushed-satin diagonal ribbons + specular hairlines.
  - Update `src/components/ui/input.tsx` from `bg-card` to `bg-background` with subtle inset depth, and refine `src/components/ui/button.tsx` `default` variant so Light mode `#0C1922` button carries a `#C99E7B` top-edge foil bevel and Dark mode `#C99E7B` button carries an `#E2C3A7` bevel.
- [ ] **Step 3: Run contrast & palette guard tests**
  - Run: `npx vitest run src/lib/contrast.test.ts src/lib/palette-guard.test.ts` -> PASS.

### Task 2: Dimensional Brushed-Satin Corak Kit & FuseWaves

**Files:**
- Modify: `src/components/landing/corak.tsx`
- Modify: `src/components/landing/corak.test.ts`
- Modify: `src/components/landing/fuse-waves.tsx`
- Modify: `src/components/landing/fuse-waves.test.ts`

- [ ] **Step 1: Expand `src/components/landing/corak.test.ts`**
  - Pin layered satin gradients (`corak-lipat-slate`, `corak-serpih-slate`, `corak-pita-slate`, `corak-bidang-slate`, `corak-busa-slate`) and verify `pita` is actively applied on real application surfaces alongside `bidang`, `busa`, `serpih`, and `lipat`.
- [ ] **Step 2: Rebuild all 5 variants in `src/components/landing/corak.tsx` and refine `fuse-waves.tsx`**
  - `Lipat`: Tapered folded corner combining ink shadow trough, steel-slate bevel, champagne ribbon, and `--corak-foil` / `--corak-mist` specular creases inside `rotate(138)`.
  - `Serpih`: Multi-plane satin shards + Card-01 lower horizontal champagne foil crease and slate plinth wash.
  - `Pita`: Twin parallel brushed-satin diagonal ribbons (cool steel-slate band + warm champagne foil band + crisp edge highlights) inside `rotate(-32)`.
  - `Bidang`: Full-wall diagonal satin ribbon + counter-corner champagne wash + fine specular creases.
  - `Busa`: Smooth `warna 4.png` S-curve silk-satin corner fold (replacing jittery sea-foam squiggles) in dual slate + champagne washes with luminous S-curve rims.
  - `FuseWaves`: Add champagne gold (`PALETTE.accent`) specular wave crest alongside `steel`, `mist`, `deep`, and `ink`.
- [ ] **Step 3: Run Corak & FuseWaves tests**
  - Run: `npx vitest run src/components/landing/corak.test.ts src/components/landing/fuse-waves.test.ts` -> PASS.

### Task 3: Landing Satin Plinth Rhythm & Closing Showcase

**Files:**
- Modify: `src/app/[lang]/page.tsx`

- [ ] **Step 1: Redesign section color application in `src/app/[lang]/page.tsx` without adding extra `id` attributes**
  - `#masalah`: Frame the problem stat callout inside a `.satin-plinth` recessed panel with a top `.satin-foil-rule` accent so the key evidence metric stands apart from the bullet list.
  - `#tahap`: Keep full-bleed `.wall-band` with upgraded `<Corak variant="bidang" />`.
  - `#hasil`: Render each deliverable item as an architectural Card-01 two-zone tile (upper Midnight/Porcelain body + subtle champagne seam + slate metadata footer) and wrap the matrix download row in a `.satin-plinth` bar.
  - `#mulai`: Frame the closing CTA inside a `.satin-banner` Card-01 showcase panel with `<Corak variant="pita" base={false} />` and `.satin-foil-rule` plinth seam.
- [ ] **Step 2: Run Landing IA & Palette Guard tests**
  - Run: `npx vitest run src/components/landing/landing-ia.test.ts src/lib/palette-guard.test.ts` -> PASS.

### Task 4: Dashboard, Auth, Settings, New Project & Navigation Chrome

**Files:**
- Modify: `src/app/[lang]/dashboard/page.tsx`
- Modify: `src/components/dashboard/dashboard.css`
- Modify: `src/components/dashboard/dashboard-stats.tsx`
- Modify: `src/components/dashboard/project-card.tsx`
- Modify: `src/app/[lang]/login/page.tsx`
- Modify: `src/app/[lang]/register/page.tsx`
- Modify: `src/components/new-project-dialog.tsx`
- Modify: `src/app/[lang]/settings/page.tsx`
- Modify: `src/components/header.tsx`
- Modify: `src/components/nav-link.tsx`
- Modify: `src/components/studio/studio-workspace.tsx`

- [ ] **Step 1: Upgrade Dashboard header banner, stat cards, and two-tone project cards**
  - Wrap Dashboard header (`src/app/[lang]/dashboard/page.tsx`) in `.satin-banner` with `<Corak variant="pita" base={false} />` and a `.satin-foil-rule` bottom seam (zero `backdrop-*` classes).
  - Refine `.project-card` and `.dashboard-stat` in `src/components/dashboard/dashboard.css` so the upper Midnight/Porcelain chamber and lower Steel-Slate plinth mirror Card 01's 70/22/8 balance, and enrich `DashboardStats` icon chip with a subtle champagne ring while preserving `bg-[#C99E7B]/15 text-foreground`.
- [ ] **Step 2: Upgrade Auth, New Project, Settings, Header, NavLink & Studio Topbar**
  - Remove washed-out `opacity-20` on `<Corak variant="lipat" base={false} />` in `login/page.tsx` and `register/page.tsx` (calibrated `opacity-75 dark:opacity-90` since `Lipat` now uses translucent satin stops) and add a subtle `.satin-plinth` footer strip on the BYOK card.
  - Add `<Corak variant="lipat" base={false} />` + `.satin-foil-rule` header framing to `NewProjectDialog` and `SettingsPage` header banner.
  - Give sticky `Header` (`header.tsx`) and `StudioWorkspace` topbar (`studio-workspace.tsx`) `bg-background/90 backdrop-blur-md` (dose-capped to sticky chrome only per `antislop` R-10) and crisp active champagne/midnight stage & nav states (`nav-link.tsx`).
- [ ] **Step 3: Run Dashboard, ProjectCard & Corak tests**
  - Run: `npx vitest run src/components/dashboard/dashboard.test.ts src/components/dashboard/project-card.test.ts src/components/landing/corak.test.ts` -> PASS.

### Task 5: Full End-to-End Verification

- [ ] **Step 1: Run full test, typecheck, lint, dictionary & sacred-file checks**
  - `npm run test` -> 67/67 files passed.
  - `npm run typecheck` -> 0 errors.
  - `npm run lint` -> 0 errors/warnings.
  - `npm run check:dictionaries` -> OK.
  - `git diff --stat -- src/components/landing/lorong/book.ts src/components/landing/lorong/panels/book-pages.ts` -> empty.
