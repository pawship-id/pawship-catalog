# Owner decisions and working rules (Pawship)

Newer decisions win over older ones. Cite the ID in findings ("Decision: P-03").
Add each new owner decision here the moment it is made, with the date.

## Working rules (carried over from the owner's other projects)
- **P-01 Review all three sizes** (mobile, tablet, desktop) unless the owner names one.
- **P-02 Look first.** Open the live page at the same size before judging or mocking up;
  mockups use the live site's real products, photos, prices and wording.
- **P-03 No overlapping text, even spacing, nothing overflowing.** Check every mockup
  for overlap, uneven gaps and sideways overflow before showing it.
- **P-04 Phone stacks downward.** On mobile everything stacks to the bottom: no sideways
  page scroll; tables become labelled cards; the result/answer sits on top.
- **P-05 Scope is look, feel and experience.** Keep the shop's wording unless the owner
  asks for a copy review.
- **P-06 No benchmark names in engineer documents.** Reference shops are research only.
- **P-07 One full engineer report** for all pages; add new pages' tickets to it.

## Owner inputs on Pawship (26 Nov 2026)
- **P-10 Customer side first, admin second.** Review the customer shop end to end
  first; when the owner says the customer side is done, move to the **admin** side
  (same rules, same findings file, separate section "Admin", IDs continue). Admin
  context: the shop owner/staff managing products, stock, orders, resellers and
  content, mostly on a laptop but also on a phone.
- **P-11 The shop needs an etalase.** Today products aren't grouped into a clear
  showcase: there is no etalase structure a shopper can browse (e.g. by category,
  collection/theme, new, best seller, back in stock, sale, by pet size). Every review
  checks: can a shopper see the shop's shelves at a glance, from the homepage, the
  menu and the catalog, with the same shelf names everywhere? A missing or inconsistent
  etalase is a 🔴 information-structure finding.
- **P-12 Information structure is the owner's top complaint** ("the info structure for
  the website is shit"). Judge every page first on: what is this page for, is the order
  of sections right for a shopper, are the same things called the same everywhere
  (menu, homepage, footer, catalog filters, URLs), and can a shopper always get from
  "I like this" to "it's in my cart" without hunting. Start the findings with a
  site-map finding (today's structure vs a proposed one) before page-level findings.
- **P-13 Pictures load too slowly; every image must be compressed.** Every review
  measures images on home, catalog and a product page (image audit script in
  `shop-style.md`): file size, format, natural vs shown size, lazy/eager, and whether
  it goes through an optimizer (Cloudinary `f_auto,q_auto,w_…` or `/_next/image`).
  Targets: hero ≤ 200KB on desktop and ≤ 120KB on phone (WebP/AVIF, sized per
  breakpoint, eager + `fetchpriority="high"`); product cards ≤ 60KB; gallery images
  ≤ 200KB; nothing served larger than ~2× its shown size; no PNG for photos; no
  raw camera/WhatsApp originals. Also time the data calls that hold images back
  (e.g. a products API taking 5s shows "Loading…" no matter how small the images
  are). Any image over target or slow image section is at least 🟠, All sizes.
- **P-14 Less wordy, nicer, cooler, more modern.** The owner wants the shop to feel
  like a modern fashion brand, not a template. Every review flags: paragraphs and
  helper lines that can go (card descriptions, section subtitles, long product
  descriptions → short bullets + accordions), dated patterns (big text-in-image
  banners, emoji headings, pale buttons, boxed everything) and missing modern
  touches (clean editorial photos, bold type, generous but even spacing, swipeable
  shelves, sticky buy bar, micro-motion, skeletons). Cutting and shortening text is
  in scope (this relaxes P-05: remove/shorten freely; rewording to a new message
  still needs the owner). Mockups must show the cooler, quieter version.
