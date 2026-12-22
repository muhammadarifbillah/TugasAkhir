# Layout patterns per page role: sources (T11)

This note is the basis for `src/lib/page-roles.ts` and `src/lib/layout-styles.ts`. They drive the wizard's optional
"Gaya tata letak" (Visual, Editorial, Ringkas, Biarkan AI memilih) and the four fixed patterns that
longform, form, summary and dashboard pages keep whatever the style.

All pages were opened with a plain HTTP fetch on **22 December 2026**; web search was not available.
In fix round 1 every page was opened again the same day, and each quote below was checked
by machine against the fetched text after whitespace and quote characters were normalised. All quotes matched.
Each entry gives the claim we rely on, the source, a verbatim quote of under 25 words, a short paraphrase,
and the **conditions or scope** the source attaches. Parts that rest on our own judgement are labelled as such.
The local `ui-ux-pro-max` skill data was not used as a source.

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
| S10 | P. Laubheimer, *Left-Side Vertical Navigation on Desktop: Scalable, Responsive, and Easy to Scan*, Nielsen Norman Group | https://www.nngroup.com/articles/vertical-nav/ | 16 May 2021 |
| S11 | Android Developers, *Canonical layouts* (states it is derived from Material Design guidance) | https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts | none shown |
| S12 | Apple, *Human Interface Guidelines: Layout* (read through the page's JSON data, `developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json`) | https://developer.apple.com/design/human-interface-guidelines/layout | change log: 9 Sep 2026 |
| S13 | GOV.UK Design System, *Check answers* (added in fix round 1) | https://design-system.service.gov.uk/patterns/check-answers/ | none shown |
| S14 | GOV.UK Design System, *Confirmation pages* (added in fix round 1) | https://design-system.service.gov.uk/patterns/confirmation-pages/ | none shown |

Tried and not available: `https://www.nngroup.com/articles/bento-grids/` returned 404. No page on
"bento" layouts was opened, so the word "bento" is our own label.

Scope notes that apply throughout. S11 is written for Android apps on phones, tablets and foldables, and S12 for
apps on Apple platforms; neither is about websites. We use them only as general layout evidence.
S8 is about workplace data tables. S7 reports a quick mobile study.

## Fixed rules (same pattern in every style)

### longform: one readable column (content area)
Pages: articles, lessons, documentation guides, changelogs, forum topics, About pages, school admissions info.
- **S1:** "Width is no more than 80 characters or glyphs (40 if CJK)." It also says: "Content is not required to use these values."
  Paraphrase: a mechanism (which may be the browser) should let users get lines of at most 80 characters.
  The criterion is Level AAA. **Condition:** it does not require pages to be built at this width, so it supports
  the reason for the rule, not an obligation.
- **S3:** "no more than 75 characters per line" and "Design for small screens first, starting with a single-column layout."
  Paraphrase: GOV.UK recommends a two-thirds column for most pages so lines stay readable on desktop.
- **S2:** "A "stacking into a single column" approach will work for many web pages". **Condition:** it says
  *many* pages; Reflow itself only requires that content reflows at 320 CSS px.
- **Our judgement:** applying one column to every longform page whatever the style. "(content area)" is also ours:
  it means docs may keep a navigation sidebar and lessons an outline, while the reading text stays one column.
  No source was read on documentation sidebars.

### form: one focused column
Pages: login, checkout, booking, reservation, apply, donate, contact.
- **S5:** "Present fields in a single column layout", because "Multiple columns interrupt the vertical momentum of moving down the form."
  **Conditions:** the exception that "short and/or logically related fields such as City, State, and Zip Code can be presented on the same row",
  and the article's own framing: "use these recommendations as a starting point".
- **S4:** "Asking just one question per question page helps users understand what you're asking them to do".
  **Condition:** the page also says "Sometimes it makes sense to group a number of related questions on the same page."
  That is why we prescribe one column, not one question per page.

### summary: one narrow column of items and totals or confirmation details (added in fix round 1)
Pages: cart, booking confirmation, event ticket.
- **S13:** "Show a single check answers page immediately before the confirmation screen for small to medium-sized transactions."
  and short answers "are suitable for a layout that takes up two-thirds of the screen on desktop devices".
- **S14:** "You should use a confirmation page at the end of a transaction." and
  "Confirmation pages reassure users that they have completed a transaction and helps them understand what to expect next."
- **Our judgement:** S13 is about checking answers before submitting in a government service. Treating a shop
  cart (items and totals) as the same kind of review page is our analogy, not GOV.UK's. The same goes for
  "no extra form fields": the form stays on the checkout page.

### dashboard: sidebar + content
Pages: seller panel, customer account, employer dashboard, SaaS panels.
- **S10:** "Vertical navigation is a good fit for broad or growing IAs, but takes up more space than horizontal navigation."
  It also says "Slack and Gmail are examples of widely used web applications that use vertical left-side navigation."
  **Conditions:** the article is about *desktop* global navigation of websites and web apps. It notes that vertical
  navigation "takes up more space and, as a result, there is less room available for content", and it is not specific to dashboards.
- **S12:** Apple suggests "Consider taking advantage of larger spaces to switch from a" tab bar to a sidebar (the link
  text in the source). **Condition:** this is written for Apple-platform apps.
- **S2:** for sidebars at small sizes, "such components are modified to have static positioning, or their display can be toggled by the user".
  **Condition:** the source words this as a strong suggestion inside a note, not as a requirement.
- **Our judgement:** using the pattern for every dashboard page. The sidebar has to collapse on phones; the brief to the AI
  does not spell this out beyond "sidebar + content".

## Flexible patterns per style

### Visual
- **home: hero + bento grid.** S11 (feed layout): "Attention is drawn to elements by making them larger than nearby elements."
  **Condition:** this describes an app feed of equivalent content elements. **Not sourced:** the opening "hero" and the
  name "bento"; both are our own labels for "one large tile among smaller tiles". S6 is *not* support here: it says
  "Cards allow for varying height to accommodate differing amounts or types of content, but typically the width is fixed from one card to the next."
- **list: image grid.** S7: NN/g's desktop guideline "maintains that images should be included on product listing and category pages".
  S7 also says "Once the differences between options become more nuanced, a grid of images helps users differentiate various offerings".
  **Conditions:** S7 is a quick mobile study; the desktop guideline comes from an NN/g report we did not open.
  S6 points the other way for general catalogues. For very similar items it advises a vertical list, or grids of
  images only "in certain cases where the items are similar and are all from a narrowly defined category"; it also says
  "Card layouts are less scannable than lists." **So:** for a general catalogue S6 points toward a list.
  The Visual image grid rests on S7 plus our own judgement that the user who picks "Visual" wants image-led browsing.
- **detail: split, media (if any) left, info right.** S11 (supporting pane): "The primary display area occupies the majority of the app window (typically about two thirds)".
  At expanded width it says "give 70% of the space to the main content, 30% to the supporting content"; one figure is a
  "Shopping app with product descriptions in a supporting pane." S12: "place the most important items near the top and leading side of the window or display".
  **Conditions:** S11 is about Android apps, and on compact width the supporting content goes below or into a sheet.
  **Our judgement:** media as the leading pane, used only when the page has media (an API endpoint page has none).

### Editorial
- **home: lead story + side column.** S3: "Most GOV.UK pages follow a 'two-thirds and one-third' layout".
  S11 (feed): a larger element draws attention. **Our judgement:** calling the large element the lead story.
- **list: stacked list with excerpts.** S6: "Card layouts are less scannable than lists." and
  "Cards are better suited when users browse for information than when they search."
  **Condition:** S6 favours lists for similar items that users search or compare; cards suit heterogeneous items.
- **detail: single column + related aside.** S3: "Your main content should always be in a two-thirds column" with an
  optional one-third column for secondary content. S11 lists "a streaming video and a list of related videos" as a supporting-pane use.

### Focused (Ringkas)
- **home: short hero + stacked sections.** S2: "A "stacking into a single column" approach will work for many web pages".
  S12: "Use progressive disclosure to make layouts cleaner and easier to interact with." **Mostly our judgement:** no source
  prescribes a "short hero".
- **list: compact list or table.** S8: tables "are a compact way of showing a large multivariate dataset".
  **Condition:** S8 states "this article is primarily concerned with large data tables used in the workplace rather than with product-comparison tables".
  Using a table on a public list (courses, doctors, jobs) is therefore our extension, which is why the pattern says "list *or* table".
  S2 adds that data tables are excepted from Reflow but should sit "in its own scrollable container".
- **detail: single column + tabs.** S9: tabs fit "When lengthy content has clear groupings" and
  "When users don't need to simultaneously see information presented under different tabs"; "The fewer tabs, the better."
  **Conditions:** "If you don't find distinct groupings, tabs are likely the wrong interface control for managing your content."
  S9 also notes "Accordions are particularly useful on mobile devices". So tabs apply only when the content has those groupings.

### Auto (Biarkan AI memilih, the default)
No pattern is imposed. The brief lists each page's role (stated as roles, not patterns) and the four fixed rules,
and the AI chooses patterns for the home, list and detail pages.

### Precedence (our rule)
The brief adds: the user's own description of the desired look wins over the layout style; fixed patterns always apply.
This is a product decision, not taken from a source.

## Page roles that are judgement calls
- cart, confirmation and ticket use summary (controller ruling, fix round 1).
- admissions (school) and About pages of company, portfolio, blog and school use longform (controller ruling). The nonprofit
  "about" page was not in the ruling and stays home; it is open for the owner.
- forum topic (community thread) uses longform; api/docs "intro" uses home; author pages use detail.
- SaaS: all starting pages are fixed (panels and login), so no style is offered and none is recommended.

## Recommended style per site type

**Our judgement**, not taken from a source. It is the brief's table, extended so that each type with a flexible page
has exactly one recommended style.

- Visual: ecommerce, marketplace, portfolio, hotel, restaurant.
- Editorial: news, blog, company, nonprofit, community.
- Focused: lms, clinic, api, docs, school, jobs, event.
- None: saas (all pages fixed).

## Where the evidence differs from the brief

1. "grid kartu bergambar" (card grid with images) for Visual lists: for a general catalogue S6 points to a list, and allows
   image grids only for similar items from a narrowly defined category. The pattern is named "image grid" and rests on S7
   plus our judgement, as stated above.
2. "hero besar + bento": no opened page supports a hero or the bento name. Only "one larger element draws attention" has a
   source (S11, about app feeds).
3. Sidebar dashboards: S10 and S12 support them with a stated space cost and are written for desktop and app contexts.
4. "Compact list or table" stretches S8, which is about workplace tables; this is stated above.
