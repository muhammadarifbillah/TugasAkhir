# Layout patterns per page role: sources (T11)

Basis for `src/lib/page-roles.ts` and `src/lib/layout-styles.ts`: the wizard's optional
"Gaya tata letak" (Visual, Editorial, Ringkas, Biarkan AI memilih) and the fixed patterns that
longform, form and dashboard pages keep whatever the style.

All pages below were opened with a plain HTTP fetch on **22 December 2026** (web search was not
available). Each entry gives the claim we rely on, the source, and a short paraphrase of what the
page says. Where a pattern rests on our own judgement rather than a source, it says so. The local
`ui-ux-pro-max` skill data was not used as a source.

## Sources opened

| # | Source | URL | Page date shown |
|---|---|---|---|
| S1 | W3C WAI, *Understanding SC 1.4.8 Visual Presentation (Level AAA)*, WCAG 2.2 Understanding Docs | https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html | Updated 06 Sep 2026 |
| S2 | W3C WAI, *Understanding SC 1.4.10 Reflow (Level AA)*, WCAG 2.2 Understanding Docs | https://www.w3.org/WAI/WCAG22/Understanding/reflow.html | Updated 04 Oct 2026 |
| S3 | GOV.UK Design System, *Layout* | https://design-system.service.gov.uk/styles/layout/ | none shown |
| S4 | GOV.UK Design System, *Question pages* | https://design-system.service.gov.uk/patterns/question-pages/ | none shown |
| S5 | K. Whitenton, *Website Forms Usability: Top 10 Recommendations*, Nielsen Norman Group | https://www.nngroup.com/articles/web-form-design/ | 1 May 2016 |
| S6 | P. Laubheimer, *Cards: UI-Component Definition*, Nielsen Norman Group | https://www.nngroup.com/articles/cards-component/ | 6 Nov 2016 |
| S7 | A. Harley, *Mobile Navigation: Image Grids or Text Lists?*, Nielsen Norman Group | https://www.nngroup.com/articles/image-vs-list-mobile-navigation/ | 30 Mar 2014 |
| S8 | P. Laubheimer, *Data Tables: Four Major User Tasks*, Nielsen Norman Group | https://www.nngroup.com/articles/data-tables/ | 3 Apr 2022 |
| S9 | E. Sunwall, *Tabs, Used Right*, Nielsen Norman Group | https://www.nngroup.com/articles/tabs-used-right/ | 2 Aug 2024, last reviewed 2 Sep 2026 |
| S10 | P. Laubheimer, *Left-Side Vertical Navigation on Desktop*, Nielsen Norman Group | https://www.nngroup.com/articles/vertical-nav/ | 16 May 2021 |
| S11 | Android Developers, *Canonical layouts* (derived from Material Design 3 guidance) | https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts | none shown |
| S12 | Apple, *Human Interface Guidelines: Layout* (read through the page's JSON data, `developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json`) | https://developer.apple.com/design/human-interface-guidelines/layout | change log: 9 Sep 2026 |

Tried and not available: `https://www.nngroup.com/articles/bento-grids/` returned 404. No page on
"bento" layouts was opened, so the word "bento" is our own label (see Visual home below).

## Fixed rules (same pattern in every style)

### longform: one readable column
- **Claim:** long reading text belongs in one column of limited width.
- **S1:** for blocks of text, a mechanism should be available so that line width is no more than
  80 characters (40 for CJK); long lines make it harder for some readers with reading or vision
  disabilities to keep their place. Note: the criterion is Level AAA and asks for a *mechanism*
  (which may be the browser); it does not require every page to use these values.
- **S3:** GOV.UK recommends a two-thirds (or two-thirds plus one-third) layout for most pages so
  lines do not get too long on desktop, "usually ... no more than 75 characters per line", and says
  to design for small screens first, starting with a single-column layout.
- **S2:** article-style pages commonly meet Reflow by adjusting to one column at 320 CSS px.
- **Our judgement:** applying this to every longform page (article, lesson, guide, changelog,
  forum topic) regardless of the chosen style.

### form: one focused column
- **Claim:** form fields go in a single column.
- **S5:** "Present fields in a single column layout"; multiple columns interrupt the vertical
  momentum of moving down the form. Exception: short, related fields (city, state, ZIP) may share
  a row.
- **S4:** GOV.UK question pages sit in a two-thirds column, start with one question per page, and
  need a back link, a page heading and a continue button.
- **Our judgement:** we also put booking/checkout confirmation and the admissions (PPDB) page under
  this role because they are steps of the same flow; the sources do not discuss those pages.

### dashboard: sidebar + content
- **Claim:** app/admin panels use a visible left-side navigation next to the content.
- **S10:** left vertical navigation suits broad or growing information spaces, is familiar from web
  applications (Slack, Gmail), supports scanning, and should be on the left (for left-to-right
  languages) with visible text labels, not icons only. Its cost: it takes more space than a
  horizontal bar, which matters at small window sizes.
- **S12:** Apple suggests using larger spaces to switch from a tab bar to a sidebar, keeping
  functionality the same as the size changes.
- **Our judgement / limit:** on narrow screens the sidebar has to collapse or move (S10 names the
  space trade-off; S2 asks that content reflow at 320 CSS px). The brief to the AI only says
  "sidebar + content"; the reflow requirement already applies to every page.

## Flexible patterns per style

### Visual
- **home: hero + bento grid.** S11 (feed layout): a grid of content elements where size and
  position create relationships, and attention is drawn to an element by making it larger than
  its neighbours; the grid adapts from one column to many. S6: cards may vary in height in a
  flexible layout. **Not sourced:** the large opening "hero" and the name "bento"; both are our
  own design labels for "one large tile among smaller tiles".
- **list: image grid.** S7: on desktop, NN/g's guideline is that product listing and category
  pages include images; once options differ in nuanced, visual ways, a grid of images helps users
  tell them apart, and images must be large enough to recognise. S6 adds a caution: for very
  similar items (products, posts) a vertical list or a grid of images supports scanning and
  comparison better than cards. **Effect on our wording:** the brief says "image grid", not
  "card grid", so the AI is not pushed toward heterogeneous cards for uniform items.
- **detail: split, media left, info right.** S11 (supporting pane): main content takes most of
  the window (about two thirds; 70/30 at expanded width, equal split at medium width) with a pane
  of supporting content beside it, moved below the main content on compact width; one of its
  figures is a shopping app with product descriptions in a supporting pane. S12: place the most
  important items near the top and leading side. **Our judgement:** media as the leading pane.

### Editorial
- **home: lead story + side column.** S3: the "two-thirds and one-third" layout used by most
  GOV.UK pages. S11 (feed): a larger element draws attention among same-type elements.
  **Our judgement:** calling the large element the lead story.
- **list: stacked list with excerpts.** S6: lists are more scannable than cards, keep item
  positions predictable, and suit searching and comparing; cards suit browsing heterogeneous
  items. S7: text lists show more items per screen than image grids.
- **detail: single column + related aside.** S3: main content in a two-thirds column with an
  optional one-third column for secondary content. S11 (supporting pane): a video with a list of
  related videos is a listed use case.

### Focused (Ringkas)
- **home: short hero + stacked sections.** S2: stacking sections into one column is a common way
  to meet Reflow for pages that present distinct sections. S12: use progressive disclosure to
  keep layouts clean. **Mostly our judgement:** no source prescribes a "short hero".
- **list: compact list or table.** S8: tables are compact for large multivariate data and support
  finding records, comparing, viewing a single row and acting on records. S2: data tables are
  excepted from Reflow but should scroll in their own container so the rest of the page reflows.
- **detail: single column + tabs.** S9: tabs fit when long content has a few clear groupings,
  labels are short, and users do not need to see two groups at once; the tab list sits above the
  panel; on mobile, accordions often work better than tabs. **Condition carried into the
  pattern:** tabs only when the content has those groupings; otherwise one column with headings
  (S9 says the same).

### Auto (Biarkan AI memilih, the default)
No pattern is imposed. The brief lists each page's role and the three fixed rules, and the AI
chooses patterns for home, list and detail pages.

## Recommended style per site type

**Our judgement**, not taken from a source: the brief's table, extended to all 18 types so that
each type has exactly one recommended style.

- Visual: ecommerce, marketplace, portfolio, hotel, restaurant (image-led browsing, S7).
- Editorial: news, blog, company, nonprofit, community (reading and story-led).
- Focused: saas, lms, clinic, api, docs, school, jobs, event (task- and data-led).

## Where the evidence differs from the brief

1. "grid kartu bergambar" (card grid with images) for Visual lists: S6 advises against cards for
   very similar items and suggests a list or an image grid instead. We kept the intent and named
   the pattern "image grid".
2. "hero besar + bento": no opened page supports a hero or the bento name; only the
   "one larger tile among smaller ones" part has a source (S11). Recorded above as our judgement.
3. Sidebar dashboards: supported (S10, S12) with a stated space cost on small screens; the fixed
   rule needs a collapsing sidebar on phones, which is not spelled out in the brief.
