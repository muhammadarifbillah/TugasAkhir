# FUSE Logo & Favicon Redesign Spec (Code-Lens Hub, Midnight Champagne)

Date: 2026-12-03
Status: Approved by user ("FUSE Code-Lens Hub" with upgraded Midnight Champagne color hierarchy)

## 1. Intent & Why
Replace the legacy truncated blade lockup (`MARK_TOP`/`MARK_BOTTOM` glow + rounded `"USE"` stroke paths) and unframed `icon.svg` with an industry-standard flat Swiss modernist geometric identity designed specifically for FUSE ("AI code ships only with a witness — mapped to ISO/IEC 27001:2022"):
- Eliminates the vanishing lower dark stop (`#0C1922`) and blurry `<feGaussianBlur>` halo behind navbar logos.
- Replaces rounded stroke `"USE"` with full 4-letter `Bahnschrift Bold` DIN-engineered geometric outlines spelling **"FUSE"**.
- Uses our 3-tier Midnight Champagne hierarchy (**Harmoni 1**):
  1. **Web Code Brackets `<` `>` & Wordmark (`currentColor`)**: crisp `#F2ECE4` Warm Ivory in dark mode / `#0C1922` Midnight Navy in light mode.
  2. **ISO/SDLC Lock Rails**: brushed Satin Steel gradient (`currentColor` `0.48 -> 0.72 -> 0.48` in adaptive `<FuseLockup>`, `#A9B6C4 -> #5D6E82 -> #445161` in `icon.svg`) framing `< >` top and bottom.
  3. **Generative AI Core Prism**: sculptural 4-facet cut gemstone using `#E2C3A7` (Champagne Foil highlight), `#C99E7B` (Champagne Gold body), and `#7A5434` (Burnished Bronze facet).
- Wraps `src/app/icon.svg` in a `#0C1922 -> #132430` Midnight Satin squircle with a subtle `#C99E7B` inner border for razor-sharp `16px`-`512px` legibility.

## 2. Touchpoints Updated
- `src/components/brand/fuse-lockup.tsx` (Header, Footer, CategoryViewer, ProjectCard Stage-1 blank sheet)
- `src/app/icon.svg`
- `src/app/opengraph-image.tsx`
- `src/app/[lang]/login/page.tsx` & `src/app/[lang]/register/page.tsx`
- `src/components/dashboard/project-card.tsx` (set dark Stage-1 blank sheet `text-[#F2ECE4]` for `15.4:1` crisp lockup contrast)
- `src/lib/brand-name.test.ts` & `src/components/landing/gallery/category-viewer.test.ts`

## 3. Guardrails
- Strictly inside the 12-token `PALETTE` (`palette-guard.test.ts`).
- `markOnly` prop renders the Code-Lens Hub icon alone without the wordmark.
- Zero changes to `book.ts`, `book-pages.ts`, or `admin/`.
- Do not run `npm run build` / `next build`.
