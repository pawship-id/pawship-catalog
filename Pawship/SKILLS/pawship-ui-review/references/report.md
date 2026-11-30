# Findings, chat presentation, mockups and engineer report

Working folder: `C:\Pawship\UI`.

## 1. Findings file (saved after the user says the feedback is done)
One findings file per review covering every screen size:
`UI\pawship-ui-findings-<YYYY-MM-DD>.md`. Later modes and the admin review (P-10) add
to the most recent file (extend findings with the new size, new IDs continue, update
"Modes reviewed"). Start a new file only when the user asks for a fresh review.

```markdown
# Pawship UI findings: <date>
Target: <URL> · As: guest shopper (currency <X>) | admin
Modes reviewed: Mobile (375×812, <date>) · Tablet (…) · Desktop (…) · Status: draft | final

## Site map (P-12): today vs proposed
<menu / homepage sections / footer / catalog categories / URLs, with mismatches,
then the proposed etalase and menu>

## Findings
### UI-001 · <short title>
- Sev: 🔴/🟠/🟡 · Scope: Mobile | Tablet | Desktop | All sizes · Category: <n. name>
- Route: /catalog · Element: <exact element, quoting visible text>
- Observed: <what happened, exact text/numbers/sizes>
- Fix: <concrete; per size if needed: "Mobile: …; Tablet: …; Desktop: unchanged">
- Target (layout findings): small text wireframe with sizes (px)
- Decision: <P-## if it enforces one>
- Mockup: approved <date>: UI/mockups/<file>.html

## Not tested (would change data / needs login)
## Changes the review made on the site (e.g. item added to cart, removed)
## Don't change (works well)
```

## 2. Chat presentation (Phase 3)
1. **Verdict** (3–4 sentences): score /10 per mode, and the 3 changes that would sell more.
2. **Page scores**: | Page | Structure | Hierarchy | Density | Consistency | Trust | Readability | Delight | Avg |
3. **Site map / etalase**: today vs proposed (short).
4. **Before → after** for the 2–3 worst screens (text wireframe).
5. **Cross-site issues** (fix once, fix everywhere).
6. **Page by page:** | ID | Sev | Scope | Category | What's wrong | Fix |
7. **Grey text:** | ID | Page | Text | Words | Mobile | Tablet | Desktop |
8. **Action feedback:** | ID | Page | Action | How tested | What the shopper saw | Fix |
9. **What works well** (short) and **changes made on the site**.

## 3. Engineer report (Phase 4)
One combined file: `UI\pawship-ui-report-full-<YYYY-MM-DD>.md` (P-07). New pages add
tickets to it. The engineer gets the report + `UI\mockups\`.

Order of sections:
1. Header: where, as whom, sizes, dates; ticket count by priority.
2. Pages, tickets and mockups table.
3. Rules for every ticket (scope ranges, separate variants for structural changes, one
   canonical copy, shared components once, ≥12px text, ≥44px taps, verify sizes).
4. Design tokens (one set for the whole shop).
5. Site structure / etalase (the agreed shelves, menu, footer, URLs) as the first ticket.
6. Shared components (header, menu sheet, product card, section title, button, filter
   sheet, size chart sheet, toast/mini-cart, empty state).
7. Conflicts resolved, open questions (O-1…).
8. How to use with Claude Code (P0 → shared components/layout → pages).
Then tickets P0/P1/P2 and appendices: A copy, B not tested, C site changes, D backend/
data needed (e.g. stock per size, collections), Don't change.

Ticket format:
```markdown
### UI-001 · <short title>
- **Scope:** All sizes | Mobile | Tablet | Desktop | Mobile + Tablet
- **Route:** /catalog · **Seen as:** guest, USD
- **Where:** <exact element, quoting visible text>
- **Now:** <observed>
- **Expected:** <per size if it differs>
- **Suggested approach:** <concrete>
- **Mockup (approved):** UI/mockups/<file>.html
- **Done when:**
  - [ ] <browser-verifiable check>
  - [ ] Sizes outside scope unchanged
```
Rules: 🔴→P0, 🟠→P1, 🟡→P2; one ticket per fix; repeated issues become one shared
ticket listing every route; describe by route and visible text (no code access); no
scores or praise; no benchmark names (P-06). After every edit, check every findings ID
appears exactly once as a ticket and counts match the header.

## 4. Mockup files (Phase 3b)
- `UI\mockups\<page>-<mobile|desktop|tablet>-<YYYY-MM-DD>.html`; several 375px phone
  frames side by side, each captioned; desktop frame 1280×800.
- Real products, prices, photos (image URLs from the live site) and wording; a top
  HTML comment lists the data used and placeholders; status "Draft" until "Approved <date>".
- Preview through a local server (`.claude/launch.json` config "pawship-mockups"
  serving `C:\Pawship\UI` on port 8770 via `C:\Pawship\.claude\serve-static.ps1`; the
  session may read launch.json from another project folder, so add the same entry there
  if preview_start can't find it), not `file://`.
- Motion: the owner likes **stop-motion** (frame-by-frame, `steps()` timing, small random
  tilt per frame, photos flipping like a flipbook, add-to-cart photo jumping into the bag
  in ~6 frames, badge pop). Reference mockup:
  `UI\mockups\new-site-stopmotion-2026-11-26.html`. Always respect `prefers-reduced-motion`
  and offer a Motion on/off toggle.
- Before showing, check at 375 (and 360): no sideways overflow, no text below 12px, no
  cut names, no overlapping text (P-03), even gaps, WhatsApp button not covering
  anything. Test with the longest real product name.
