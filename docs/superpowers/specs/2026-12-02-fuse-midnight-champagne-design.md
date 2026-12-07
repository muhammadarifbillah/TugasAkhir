# FUSE Design System: Midnight Champagne (Paket 01)

Date: 2026-12-02
Status: Implemented
Reference palette: Card **01** from uploaded luxury ribbon palette sheet (`#0C1922`, `#C99E7B`, `#445161`)

## 1. Intent & Why

FUSE currently splits its visual identity across three incompatible regimes:
1. **Landing & Lorong Bukti** use *Slate Crimson* (`#101820` / `#A50018`) with diagonal facet planes.
2. **Dashboard (`.dashboard-surface`)** uses *Laut / Busa* ocean teal (`#032937` / `#035B70` / `#ECF3F6`) with feathered wave edges.
3. **Studio, Auth (`login`, `register`), Projects, and Settings** fall back to plain flat `:root` / `.dark` surfaces (`#f4f6f8` / `#101820`) with zero surface materiality.

The user requested a unified, non-flat ("tidak polosan") color redesign grounded in **Paket 01: Midnight Navy & Champagne Gold** (`#0C1922`, `#C99E7B`, `#445161`) from the reference sheet, bringing the card's tactile **brushed satin diagonal ribbon + metallic champagne foil hairline + deep midnight vignette** finish across the entire application while upholding strict WCAG AA/AAA accessibility and existing test contracts.

## 2. Approaches Considered

1. **Approach A (Selected): Unified Midnight Champagne (Card 01) across the entire application**
   - Unifies Landing, Dashboard, Studio, Auth, Settings, Projects, Brand assets, and Lorong HUD into one coherent 12-token Midnight Champagne palette with brushed satin & foil bevel materiality in both Dark and Light modes.
   - Trade-off: Retires the separate Ocean Teal Dashboard and Slate Crimson Landing palettes; requires updating `palette.ts`, `contrast.test.ts`, `palette-guard.test.ts`, and component-level hex assertions across 36 files.
   - Why chosen: Strongest brand authority and cohesion; eliminates jarring palette jumps between Landing, Dashboard, and Studio; Champagne Gold (`#C99E7B`) passes WCAG AA/AAA on Midnight Navy (`7.35:1`) where the old Crimson (`#A50018`) failed AA as text on ink.
2. **Approach B (Rejected): Multi-preset user theme switcher (3–4 cards from 01–12)**
   - Rejected because multiplying token sets, light-mode counter-palettes, SVG facets, and `contrast.test.ts` matrices by 4× creates heavy maintenance cost without strengthening a single signature FUSE identity.
3. **Approach C (Rejected): Split zones (keep Landing/Lorong as Card 04, retheme Dashboard/Studio to Card 01)**
   - Rejected because it preserves the current brand fragmentation between marketing landing and workspace.

## 3. Goals, Non-Goals, and Anti-Goals

### Goals
- Unify all routes (`/[lang]`, `/dashboard`, `/studio`, `/settings`, `/login`, `/register`, `/projects`, `/credits`, `/lab/lorong`) under **Paket 01: Midnight Champagne**.
- Deliver unmistakable **non-flat ("tidak polosan") surface materiality** derived from Card 01: directional satin gradients, translucent diagonal specular light ribbons, `1px` champagne foil edge highlights, and a signature metallic divider rule.
- Provide full **Dark Mode (Midnight Satin)** and **Light Mode (Champagne Porcelain)** parity, plus **High Contrast (`prefers-contrast: more` & `data-contrast="high"`)** reaching `>= 7:1` AAA.
- Keep `src/lib/palette.ts`, `palette-guard.test.ts`, and `contrast.test.ts` mathematically enforced (`>= 4.5:1` text, `>= 3:1` non-text UI, `>= 7:1` high contrast).
- Harmonize brand marks (`FuseLockup`, `icon.svg`, `manifest.ts`, `opengraph-image.tsx`) and 3D Lorong HUD/corridor steel (`lorong/palette.ts`, `lorong-suite.tsx`, `room.ts`, `reel/kit.ts`).

### Non-Goals
- No runtime palette-preset switcher UI (only the existing Light/Dark `ThemeToggle` and High-Contrast `AccessibilityToggle`).
- No layout restructuring, copy rewrites, or feature changes in Studio, Dashboard logic, or Auth flows.
- No re-recording of static `.webm` videos in `public/videos/lorong/` during code implementation (optional follow-up in Chrome).

### Anti-Goals (Failure Conditions)
- **Flat "polosan" panels:** Plain solid `#0C1922` or `#FAF6F0` cards without layered sheen, directional tone, or metallic border/rule accents.
- **Gold-on-white contrast failure:** Never use `#C99E7B` as small text or icon foreground on Light Mode surfaces (`2.07:1` fails AA); always use burnished bronze `#7A5434` (`>= 4.95:1` AA) for light-mode accent text and keep `#C99E7B` strictly for metallic hairlines, soft foil borders, and Dark Mode surfaces/text (`7.35:1`).
- **Touching Stage 5 3D books:** `src/components/landing/lorong/book.ts` and `src/components/landing/lorong/panels/book-pages.ts` MUST have **0 bytes diff**.
- **Using `backdrop-blur` / `backdrop-filter`** in Dashboard or Lorong HUD (prohibited by existing performance/readability tests).
- **Running `npm run build` / `next build`** in this working directory (`AGENTS.md` rule).

## 4. Three-Layer Design Token Architecture

### Layer 1: Primitive Palette (`src/lib/palette.ts`)

| Token Name | Hex | Role / Origin |
|---|---|---|
| `ink` | `#0C1922` | **Card 01 Swatch 1** — Midnight Navy base, dark background, light foreground |
| `deep` | `#132430` | Velvet Satin — primary dark card/panel surface |
| `harbor` | `#1C3140` | Elevated Satin — hover, popover, active tab, upper card bevel |
| `steel` | `#445161` | **Card 01 Swatch 3** — Brushed Steel Slate, light muted text, structural metal |
| `steelMid` | `#5D6E82` | Mid Slate — `>= 3:1` non-text borders, inputs, hairlines in both themes |
| `mist` | `#A9B6C4` | Silver Slate — dark muted foreground (`>= 6.5:1` on all dark surfaces) |
| `stone` | `#E4DDD2` | Champagne Stone — light secondary/muted surface |
| `snow` | `#F2ECE4` | Warm Ivory — light page background & dark primary foreground (`15.19:1`) |
| `porcelain` | `#FAF6F0` | Satin Porcelain — light elevated card/popover surface |
| `accent` | `#C99E7B` | **Card 01 Swatch 2** — Champagne Gold foil, dark primary CTA & dark accent text (`7.35:1`) |
| `accentDeep` | `#7A5434` | Burnished Bronze — light mode accent text & rings (`>= 4.95:1` on all light surfaces) |
| `accentGlow` | `#E2C3A7` | Specular Champagne — `1px` inset top foil sheen & ribbon highlights |

### Layer 2: Semantic Tokens & Verified WCAG Contrast (`src/app/globals.css`)

#### Dark Mode (`.dark`, `html.dark:has(.landing)`, `html.dark:has(.dashboard-surface)`)
- `--background`: `#0C1922` (`ink`)
- `--card`, `--popover`, `--secondary`, `--muted`: `#132430` (`deep`)
- `--accent`: `#1C3140` (`harbor`)
- `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground`, `--accent-foreground`: `#F2ECE4` (`snow`) — **15.19:1** on bg, **13.53:1** on card, **11.45:1** on harbor (AAA)
- `--muted-foreground`, `--info`: `#A9B6C4` (`mist`) — **8.64:1** on bg, **7.69:1** on card, **6.51:1** on harbor (AA/AAA)
- `--primary`, `--fuse-btn-bg`: `#C99E7B` (`accent`) with `--primary-foreground`, `--fuse-btn-fg`: `#0C1922` (`ink`) — **7.35:1** (AAA)
- `--fuse-accent-text`: `#C99E7B` (`accent`) — **7.35:1** on bg, **6.55:1** on card (AA/AAA)
- `--border`, `--input`: `#5D6E82` (`steelMid`) — **3.41:1** on bg, **3.04:1** on card (WCAG 1.4.11 PASS)
- `--ring`: `#C99E7B` (`accent`) — **7.35:1** on bg, **6.55:1** on card
- `--shadow-color`: `205 48% 6%`
- Status tokens (unchanged §0 exception, verified AA): `--destructive`/`--danger`: `#FCA5A5` (`>= 8.36:1`), `--success`: `#6EE7B7` (`>= 10.42:1`), `--warning`: `#FCD34D` (`>= 11.01:1`), status foregrounds: `#0C1922`

#### Light Mode (`:root`, `html:not(.dark):has(.landing)`, `html:not(.dark):has(.dashboard-surface)`)
- `--background`: `#F2ECE4` (`snow`)
- `--card`, `--popover`: `#FAF6F0` (`porcelain`)
- `--secondary`, `--muted`, `--accent`: `#E4DDD2` (`stone`)
- `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground`, `--accent-foreground`: `#0C1922` (`ink`) — **15.19:1** on bg, **16.56:1** on card, **13.22:1** on stone (AAA)
- `--muted-foreground`, `--info`: `#445161` (`steel`) — **6.89:1** on bg, **7.52:1** on card, **6.00:1** on stone (AA/AAA)
- `--primary`: `#7A5434` (`accentDeep` — Burnished Champagne Bronze) with `--primary-foreground`: `#FAF6F0` (`porcelain`) — **6.20:1** (AA) on button fill, and **5.69:1 / 6.20:1 / 4.95:1** (AA) as link, active tab, and highlight text across Studio, Auth, Settings, and Dashboard so Light Mode never collapses into flat monochrome ink.
- `--fuse-btn-bg`: `#0C1922` (`ink`) with `--fuse-btn-fg`: `#F2ECE4` (`snow`) — **15.19:1** (AAA) for Landing/Hero dark satin CTA pills accented by a champagne-gold top bevel sheen.
- `--fuse-accent-text`: `#7A5434` (`accentDeep`) — **5.69:1** on bg, **6.20:1** on card, **4.95:1** on stone (AA)
- `--border`, `--input`: `#5D6E82` (`steelMid`) — **4.45:1** on bg, **4.85:1** on card (WCAG 1.4.11 PASS)
- `--ring`: `#7A5434` (`accentDeep`) — **5.69:1** on bg, **6.20:1** on card
- `--shadow-color`: `205 28% 18%`
- `--room-wall`: `#1C3140` (`harbor`)
- Status tokens (verified AA on `#F2ECE4` & `#FAF6F0`): `--destructive`/`--danger`: `#A61B1B` (`>= 6.40:1`), `--success`: `#046C4E` (`>= 5.49:1`), `--warning`: `#8A4306` (`>= 6.20:1`), status foregrounds: `#FAF6F0`

#### 5-Stage Temper Ramp (`src/lib/contrast.ts` + `globals.css`)
- Light mode (`STAGE_HEX`): `["#7A5434", "#8F4E22", "#64428A", "#24528A", "#445161"]` — every stage `>= 4.75:1` AA on `#F2ECE4`, `#FAF6F0`, and `#E4DDD2`.
- Dark mode: `--stage-1: #D9B45E`, `--stage-2: #D08A4E`, `--stage-3: #B394DB`, `--stage-4: #86ACE0`, `--stage-5: #A9B6C4` — every stage `>= 4.75:1` AA on `#0C1922`, `#132430`, and `#1C3140`.
- Inside scoped Landing & Dashboard (`html.dark:has(.landing|.dashboard-surface)` & `html:not(.dark):has(...)`), `--stage-1..5` use palette members (`#C99E7B`, `#E2C3A7`, `#A9B6C4`, `#F2ECE4`, `#C99E7B` on dark; `#0C1922`, `#7A5434`, `#445161`, `#132430`, `#0C1922` on light) so `palette-guard.test.ts` stays 100% pure!

#### High Contrast Overrides (`prefers-contrast: more` & `html[data-contrast="high"]`)
- Dark: `--muted-foreground: #F2ECE4` (`15.19:1` on bg, `13.53:1` on card — AAA), `--border: #C99E7B` (`7.35:1` — AAA).
- Light: `--muted-foreground: #0C1922` (`15.19:1` on bg, `13.22:1` on stone — AAA), `--border: #0C1922` (`15.19:1` — AAA).

### Layer 3: Anti-Polosan Material Grammar ("Brushed Satin Ribbon & Foil Bevel")

Directly translating Card 01's physical structure into CSS + SVG primitives:

1. **Global Ambient Satin Facets (`public/brand/facet-dark.svg` & `public/brand/facet-light.svg`, `?v=5`):**
   - Replaces flat page backgrounds across **all routes** via `body` (`background-image: var(--facet-field)` + subtle layered diagonal satin sheen).
   - **Dark (`facet-dark.svg`):** Overlapping diagonal brushed navy/slate ribbons (`#1C3140`, `#132430`, `#445161` at subtle opacity) sliced by two crisp tapering champagne-gold foil edges (`#E2C3A7` -> `#C99E7B` -> transparent) at top-right and bottom-left corners.
   - **Light (`facet-light.svg`):** Warm satin champagne-stone diagonal folds (`#E4DDD2`, `#C99E7B` at 14% alpha) accented by delicate burnished bronze hairlines (`#7A5434` at 24% alpha).
   - Both `facet-busa.svg` and `facet-busa-light.svg` are retired in `globals.css` (Dashboard shares `--facet-field` cleanly with the rest of the app).

2. **Satin Card & Panel Material (`.card-elevated`, `.clay-card`, `.dashboard-stat`, `.project-card`):**
   - **Directional Silk Fill (`--fuse-card-bg`):**
     - Dark: `linear-gradient(150deg, #1C3140 0%, #132430 48%, #0C1922 100%)`
     - Light: `linear-gradient(155deg, #FAF6F0 0%, #F2ECE4 62%, #E4DDD2 100%)`
   - **Diagonal Specular Ribbon (`--satin-ribbon`):** A subtle `-24deg` linear highlight sheen layered inside card backgrounds (`linear-gradient(116deg, transparent 22%, rgb(226 195 167 / 0.06) 44%, rgb(226 195 167 / 0.02) 52%, transparent 68%)` in dark; `rgb(250 246 240 / 0.65)` in light) — clearly catches light like Card 01's satin ribbon while keeping worst-case contrast well above AA.
   - **Foil Top-Edge Sheen (`--fuse-sheen`):** `inset 0 1px 0 rgb(226 195 167 / 0.24)` in dark and `inset 0 1px 0 rgb(250 246 240 / 0.92)` in light.
   - **Champagne Foil Structural Bar (`.satin-foil-rule`):** A crisp `1px` horizontal metallic rule (`linear-gradient(90deg, transparent, #C99E7B 20%, #E2C3A7 50%, #C99E7B 80%, transparent)` on dark; `#7A5434` / `#C99E7B` on light) mirroring the gold division band near the bottom of Card 01. Applied to:
     - Top bar accent below `Header` (harmonized with `.stage-ramp`).
     - `ProjectCard` top bezel crest (`::after`) and internal `<hr>`.
     - Auth (`login` / `register`) card header divider + top decorative satin band.
     - Settings & Studio primary section cards (`Card` via `.card-elevated`).

3. **Tactile Buttons (`Button` default variant & `.clay-btn`):**
   - Dark primary CTA: `#C99E7B` champagne gold base with subtle top metallic bevel (`inset 0 1px 0 rgb(242 236 228 / 0.45)`, subtle vertical sheen `linear-gradient(180deg, #E2C3A7 0%, #C99E7B 100%)` or solid `#C99E7B` + top highlight so `contrast.test.ts` `--fuse-btn-bg` stays exact hex `#C99E7B`) and `#0C1922` ink text (`7.35:1` AAA).
   - Light primary CTA: `#0C1922` midnight satin base with champagne top edge sheen (`inset 0 1px 0 rgb(201 158 123 / 0.45)`) and `#F2ECE4` warm ivory text (`15.19:1` AAA).

4. **Upgraded `<Corak>` SVG Kit (`src/components/landing/corak.tsx`) & Polarity-Safe Tokens:**
   - Keeps all 5 variant names (`lipat`, `serpih`, `pita`, `bidang`, `busa`) and the strict `var(--corak-*)`-only purity contract (`corak.test.ts`).
   - **Dark Mode `--corak-*`:** `--corak-ink: #0C1922`, `--corak-deep: #132430`, `--corak-steel: #445161`, `--corak-steel-deep: #1C3140`, `--corak-mist: #A9B6C4`, `--corak-snow: #F2ECE4`, `--corak-accent: #C99E7B`.
   - **Light Mode `--corak-*`:** `--corak-ink: #0C1922` (keeps `bidang` facet planes visible at `0.10` opacity on `#F2ECE4` ivory), `--corak-deep: #E4DDD2` (warm champagne stone), `--corak-steel: #445161`, `--corak-steel-deep: #5D6E82`, `--corak-mist: #7A5434` (visible bronze ribbon edge), `--corak-snow: #7A5434` (keeps `busa` feathered crests crisp in burnished bronze on `#FAF6F0` porcelain instead of vanishing white-on-white), `--corak-accent: #C99E7B` (champagne gold diagonal plane).
   - **Fixed-polarity containers (Builder Call):**
     - `FuseLockup` sets `.fuse-word` `stroke="currentColor"` (no global theme variable bleed). `Header` & `SiteFooter` pass `text-[#7A5434] dark:text-[#C99E7B]` (`5.69:1` light / `7.35:1` dark); `CategoryViewer` (always-light ivory modal) passes `text-[#0C1922]` (`15.19:1`, zero theme-dependent tokens per `category-viewer.test.ts:502`); `ProjectCard`'s Stage 1 blank screen stays explicitly dark satin (`bg-[#0C1922] text-[#C99E7B]` with local dark `--corak-*` inline/CSS scope) so `<Corak variant="serpih" />` and `<FuseLockup />` stay crisp in both themes.

## 5. Module-by-Module Scope & Builder Rulings

| Area | Files Touched | What Changes |
|---|---|---|
| **Core Palette & Tests** | `src/lib/palette.ts`, `src/lib/contrast.ts`, `src/lib/palette-guard.test.ts`, `src/lib/contrast.test.ts` | Replace 17 mixed tokens with 12 unified Midnight Champagne tokens; update `STAGE_HEX`. **Ruling:** `palette-guard.test.ts` keeps its existing `SCOPE` (Landing + Dashboard + `/* fuse-palette:start..end */`) so Tailwind utilities in Studio/UI stay untouched; `contrast.test.ts` expands AA/AAA + high-contrast enforcement to `:root` and `.dark` while retiring `describe("dashboard sea set")`. |
| **Global Styles & UI Primitives** | `src/app/globals.css`, `public/brand/facet-dark.svg`, `public/brand/facet-light.svg`, `src/components/ui/card.tsx`, `src/components/ui/button.tsx` | Unified `:root` / `.dark` / `.landing` / `.dashboard-surface` Midnight Champagne tokens + satin ribbon sheen + `.satin-foil-rule` + upgraded `Card` & `Button` bevels so Studio/Auth/Settings/Projects are never flat. |
| **Brand Assets** | `src/components/brand/fuse-lockup.tsx`, `src/app/icon.svg`, `src/app/manifest.ts`, `src/app/opengraph-image.tsx`, `src/lib/brand-name.test.ts` | Migrate FUSE mark gradient to Silver -> Slate -> Champagne Gold -> Midnight Navy, `stroke="currentColor"` on `"USE"` (for fixed-polarity safety), update manifest `#0C1922` & OG radial champagne-gold glow. |
| **Landing Sections** | `src/app/[lang]/page.tsx`, `src/components/landing/corak.tsx`, `src/components/landing/loop/gate-loop.tsx`, `src/components/landing/books/book-shelf.tsx`, `src/components/landing/gallery/template-shelf.tsx`, `src/components/landing/gallery/category-viewer.tsx`, `src/components/landing/matrix-download.tsx` + corresponding `.test.ts` files | Replace hardcoded Slate Crimson hexes with Midnight Champagne palette hexes/tokens + satin ribbon polish on station nodes, book covers (`ink`, `deep`, `stone`, `snow` with champagne/bronze ribbons), and viewer modal. |
| **Dashboard** | `src/components/dashboard/dashboard.css`, `src/components/dashboard/dashboard-stats.tsx`, `src/components/dashboard/project-card.tsx`, `src/components/dashboard/project-card-art.tsx`, `src/components/dashboard/dashboard.test.ts`, `src/components/dashboard/project-card.test.ts` | Migrate Ocean Teal/Busa to Midnight Champagne satin two-tone cards (`#1C3140 -> #132430 -> #0C1922` dark, `#FAF6F0 -> #F2ECE4 -> #E4DDD2` light), champagne top bezel foil crest, champagne indicator dots, and `bg-[#C99E7B]/15` stat icon chip. |
| **Auth / Settings / Studio Polish** | `src/app/[lang]/login/page.tsx`, `src/app/[lang]/register/page.tsx`, `src/app/[lang]/settings/page.tsx`, `src/components/header.tsx`, `src/components/site-footer.tsx` | Add satin foil framing (`Corak` subtle ribbon header strip / `.satin-foil-rule` divider) on Auth cards and Header/Footer so non-landing routes feel bespoke rather than plain form boxes; Studio inherits `.card-elevated` & semantic tokens automatically without breaking its complex workspace layout. |
| **3D Lorong Bukti (Surgical Non-Book Pass)** | `src/components/landing/lorong/palette.ts`, `src/components/landing/lorong/lorong-suite.tsx`, `src/components/landing/lorong/room.ts`, `src/components/landing/lorong/reel/kit.ts`, `src/components/landing/lorong/lorong.test.ts`, `src/app/[lang]/lab/lorong/page.tsx` | **Ruling (Surgical Cohesion):** Align HUD panels (`bg-[#0C1922]/95`, `#C99E7B` CTA with `#0C1922` ink, `#A9B6C4` muted, `#F2ECE4` text), `C` palette, room canvas banners/accents, and reel accent (`#C99E7B`). Leave 3D Three.js corridor lights (`LIGHT`), `PRINT_INK`, `TEMPER`, `facts.ts`, `exhibits/*.ts`, and **strictly** `book.ts` + `panels/book-pages.ts` untouched (`0` bytes diff). |

## 6. Left to the Builder

- Exact SVG path coordinates of `facet-dark.svg` / `facet-light.svg` diagonal ribbon curves (must keep file size `< 3 KB`, crisp at 100% stretch, and use only Midnight Champagne colors).
- Exact opacity tuning of `.satin-ribbon` diagonal overlay (`0.04–0.08` dark, `0.45–0.70` light) verified so text contrast never drops below WCAG AA at any pixel.
- Exact task breakdown & TDD sequence in `writing-plans` (keeping `npm run verify` green at every stage).

## 7. Verification Strategy

1. Automated contrast & palette enforcement: `npx vitest run src/lib/palette-guard.test.ts src/lib/contrast.test.ts src/lib/brand-name.test.ts`.
2. Full project verification gate: `npm run verify` (`tsc --noEmit`, `eslint`, `check:dictionaries`, full `vitest run` suite — all 66+ test files green).
3. Sacred boundary check: `git diff -- src/components/landing/lorong/book.ts src/components/landing/lorong/panels/book-pages.ts` must return empty (`0` bytes).
4. Optional visual verification via Playwright/Chrome DevTools on live `next dev` (without ever running `npm run build`).
