# Pawship UI fixes: 2026-11-26

Reviewed on https://pawship.id as a **guest shopper** (currency USD - United States, the site default) in **Mobile** (375×812), **Tablet** (768×1024) and **Desktop** (1440×900) on 26 Nov 2026.
**13 tickets: 2 P0, 7 P1, 4 P2.** Ticket IDs = findings IDs (`UI-0xx`) in `pawship-ui-findings-2026-11-26.md`.

Send this file together with the `mockups/` folder (same layout as here: `UI/…`).

## 1. Pages, tickets and mockups
| Page | Routes | Tickets | Mockup (approved 26 Nov 2026) |
|---|---|---|---|
| Whole site (shell, header, footer, tokens) | all | UI-002, UI-003, UI-010, UI-011, UI-013 | `UI/mockups/new-site-stopmotion-2026-11-26.html` (phone header, desktop frame) |
| Home | `/` | UI-002, UI-003, UI-004, UI-005, UI-012 | same file · screen 1 (phone) + desktop frame |
| Catalog | `/catalog`, `/catalog/*`, `/catalog?category=…` | UI-002, UI-006, UI-007 | same file · screen 2 |
| Product | `/product/*` | UI-007, UI-008, UI-009, UI-011 | same file · screens 3 and 4 |
| Cart / checkout / login | `/cart`, `/wishlist`, `/login`, add-to-cart | UI-001 | same file · screen 3 (mini cart) |
| Info pages | `/about-us`, `/faq`, `/payments`, `/stores`, `/contact-us`, `/reseller` | UI-004, UI-012 | none (rule in UI-004) |

The mockup is one HTML file with 4 phone screens and 1 desktop screen. Open it through a local web server (not `file://`) so images load. Its animations are part of the design (see UI-013, "Motion").

## 2. Rules for every ticket
- **Only the listed screen sizes change.** Each ticket has a Scope. Sizes not listed must look and behave exactly as today.
  | Scope | Range | Tailwind |
  |---|---|---|
  | Mobile | < 768px | `max-md:` |
  | Tablet | 768–1023px | `md:max-lg:` |
  | Desktop | ≥ 1024px | `lg:` |
  | All sizes | everything | no prefix |
- Structural changes for one range (e.g. sticky buy bar on phone/tablet) are a separate variant (`lg:hidden` / `max-lg:hidden`), not a restyle of shared markup.
- Shared things are built **once** as components (section 5) and reused; never fixed page by page.
- Text: nothing below **12px**; body 14–16px. Taps ≥ **44×44px**; main buttons 48px.
- No sideways page scroll at any size. On phone, grids stack downwards; no horizontally scrolling rows except a product carousel with a visible "See all" link.
- Every shelf/category name comes from the one etalase list (UI-002). Never type a category name by hand in a page.
- Verify every ticket at **375×812, 768×1024, 1024×768, 1280×800 and 1440×900**. Sizes outside scope must match before/after screenshots.
- Find code by route and the exact visible text quoted in the ticket (the reviewer had no code access).

## 3. Design tokens (one set for the whole site; tokens win over a mockup that differs by a shade)
| Token | Value | Use |
|---|---|---|
| `--ink` | `#1F1A1A` | text, dark buttons, selected segment |
| `--ink-2` | `#5B5150` | secondary text |
| `--ink-3` | `#857A78` | meta text (≥ 12px only) |
| `--coral` | `#D9655F` | the one accent: main button, selected size/chip, badge |
| `--coral-dark` | `#B94E49` | links, eyebrow labels (contrast on cream) |
| `--blush` | `#FCE9E4` | hero background, soft panels |
| `--cream` | `#FFF8F4` | page background |
| `--line` | `#F0E2DD` | dividers, size-chip outline |
| `--butter` | `#FFD36E` | stickers ("NEW drop!"), stars, pre-order dot |
| Display font | Bricolage Grotesque 600/800 | headings, hero, product name |
| Text font | Plus Jakarta Sans 400–700 | everything else |
| Type scale (phone) | hero 28–32 · section 22 · product name 26 · card name 14/600 · price 15–20/700 · body 14 · meta 12–13 | |
| Type scale (desktop) | hero 68 · section 22–28 · body 15 | |
| Radius | cards/images 16 · hero/sheets 24 · tiles 20 · size chips 12 · buttons & chips pill | |
| Heights | taps 44 · main buttons 48 · chips 36–44 · header 56 (phone) / 72 (desktop) | |
| Spacing | 4 / 8 / 12 / 16 / 24 / 28 / 32 | 16px phone gutter; 28px between home sections |
| Shadow | none on cards; one soft shadow for polaroids, sheets and the buy bar | |
| Icons | one line-icon set, 1.8px stroke, 22px | replaces emoji icons |

## 4. Site structure: the etalase (decided by the owner; used by UI-002)
```
SHOP BY TYPE     Shirts & Dresses · Bibs & Collars · Costumes · Harness · Basics · Sets (Couple)
SHOP BY THEME    Christmas · Lunar New Year · Casual · (seasonal, max 4 shown)
SHOP BY PICK     New · Best Sellers · Back in Stock · Limited · Sale
SHOP BY SIZE     XS–XL · 2L–9L (links to the size guide)
INFO             About · Stores · Payments · FAQ · Contact · Reseller (Partner program · White label)
```
URLs follow the names: `/shop/shirts-dresses`, `/shop/theme/christmas`, `/shop/new`, … Old URLs (`/catalog/custome`, `/catalog/bibs%2Fcollar`, `/catalog?category=…`) redirect (301) to the new ones.

## 5. Shared components
| Component | Defined in | Used on |
|---|---|---|
| `Etalase` config (one list of shelves: name, slug, image, order) | UI-002 | header menu, phone menu, home tiles, catalog chips/filter, footer |
| `SiteHeader` (phone 56px: logo, search, wishlist, bag+badge, menu; desktop 72px: logo, shelf nav, search, icons) | UI-002, UI-010 | all pages |
| `PageFrame` (centred `max-w-[1200px] mx-auto px-4 lg:px-8`) | UI-013 | all pages |
| `ProductCard` (one `<a>`, 1:1 image, New pill, heart, 2-line name, price) | UI-007 | home, catalog, related products |
| `SkeletonCard` | UI-003 | anywhere products load |
| `MiniCartSheet` (phone: bottom sheet; desktop: right drawer) | UI-001 | after add-to-cart, cart icon |
| `BottomSheet` (grab handle, 44px ✕, pinned footer) | UI-008 | size guide, mini cart, filter, sort |
| `StickyBuyBar` (phone + tablet) | UI-008 | product page |
| `SizeGuide` (HTML table + how-to) | UI-008 | product page, size links |
| `WhatsAppButton` (48px, retail number, prefilled text) | UI-011 | all pages |
| `SectionHeader` (title 22px + optional "See all") | UI-005 | home, related products |
| `Motion` helpers (stop-motion flipbook, stepped pop, reduced-motion off) | UI-013 | hero, add-to-cart, badges, loading |

## 6. Conflicts resolved
| Topic | What sources said | This report uses |
|---|---|---|
| Shelf layout on phone home | Early finding text: one sideways-scrolling chip row | Approved mockup: **3×2 photo tiles**, no sideways scroll |
| Category names | Menu / homepage / footer / filter each use different names | The etalase in section 4 only |
| WhatsApp number | Top bar → reseller number; Contact lists a separate retail number | Retail number (+62 812 3135 1150) for shopper buttons; reseller number only on `/reseller` |
| Text amount | Today: long paragraphs and subtitles | Owner: "less wordy". Cut subtitles/descriptions as listed; keep factual product data |

## 7. Open questions (owner)
- **O-1** Guest checkout: may shoppers order without an account (name + phone + address), or must they sign in at the checkout step? Blocks the checkout half of UI-001 (the guest cart is not blocked).
- **O-2** Size guide values: confirm neck cm per size (read from today's chart image: XS 22, S 25, M 28, L 32, XL 37, XXL 41, 3L 45, 4L 49, 5L 53, 6L 57) and whether chest/back length are needed. Blocks the table content in UI-008.
- **O-3** Price rounding for converted currencies (e.g. $9.31 → $9.50 or $9.00?). Blocks UI-007 price part.

## 8. How to use this with Claude Code
Suggested prompt: "Read `pawship-ui-report-full-2026-11-26.md` and open `UI/mockups/new-site-stopmotion-2026-11-26.html`. Work through the tickets in order: P0 first, then the shared components (section 5), then page tickets. For each ticket: find the code by route and visible text, change only the listed scope, verify at the five viewports, and tick 'Done when'. Stop and ask me if a ticket is ambiguous or hits an open question."

---

## P0: Bugs and blockers

### UI-001 · Guest cart: Add to Cart must work without logging in
- **Scope:** All sizes (bug)
- **Route:** `/product/*` (Add to Cart, Buy Now), `/cart`, `/wishlist`, `/login` · **Seen as:** guest, USD
- **Where:** product page buttons "Add to Cart" / "Buy Now"; header bag and heart icons
- **Now:** after choosing size M, "Add to Cart" redirects to `/login?callbackUrl=/product/…` and opens a red ✕ popup "Error / Please login first / OK" (purple button). `/cart` and `/wishlist` redirect guests to `/login` with no message.
- **Expected:** a guest can add, view and change a cart. Add to Cart → photo jumps into the bag (UI-013 motion), badge count updates, `MiniCartSheet` opens: "✓ Added to cart · Your cart · n", item photo/name/size/qty/price, buttons "View cart" and "Checkout", small line "No account needed · pay or confirm on WhatsApp". Wishlist works for guests (saved in the browser). Login is asked for at checkout only if O-1 says so, with a friendly reason ("Sign in to save your order") and an "Order via WhatsApp" option. No "Error" popups for normal flows anywhere.
- **Suggested approach:** cart stored in `localStorage` (or a guest cart id cookie) and merged into the account cart on sign-in; same for wishlist. Replace the SweetAlert-style error with the shared sheet/toast.
- **Mockup (approved):** `UI/mockups/new-site-stopmotion-2026-11-26.html` · screen 3, tap "Add to cart" (or "Replay add-to-cart")
- **Done when:**
  - [ ] In a private window, Add to Cart on any product adds it and opens the mini cart within 1s; bag badge shows the count
  - [ ] `/cart` and `/wishlist` open for guests (empty state if empty, never a redirect)
  - [ ] The cart survives a page reload; signing in keeps the items
  - [ ] No "Error / Please login first" popup appears anywhere
  - [ ] Sizes outside scope unchanged (n/a: all sizes)

### UI-002 · One etalase: same shelves and names in menu, home, catalog and footer
- **Scope:** All sizes (layout per size as below)
- **Route:** header menu, phone menu, `/`, `/catalog`, footer · **Seen as:** guest
- **Where:** "Our Collections" dropdown (Collections ›, New Arrivals, Limited Stocks, Best Sellers, Sale; submenu All Collections, VPE Collections, Christmas, Casual, Basic Essentials, Dress & Shirt, BIP, Best Selling, Lunar New Year, Costume); home "Shop By Categories" (Shirt, Dress, Harness, BIP/Collar); footer "Categories" (Bibs/Collar, Harness, Costume, Basic); catalog filter (Couple, Skirt, Costume, T-shirt, Scarf, Basic Essentials, Shirt, Dress, Harness, BIP/Collar); home tabs (All, New Arrivals, VPE Collections)
- **Now:** five different lists for the same products; "Best Sellers" and "Best Selling" in one menu; BIP / BIP/Collar / Bibs/Collar / "BIB"; "VPE" is an internal word; product types missing from the menu; menu items are buttons without `href`.
- **Expected:** the `Etalase` config (section 4) drives every list.
  - Mobile: home "Shop by type" = 3×2 photo tiles (≈106px square, 12px gap, 13px label under each), directly under the hero; "Fresh picks" segmented control [New][Best][Restock][Sale] (4 equal segments, 40px) switching a 2-column grid of 4 products. Phone menu sheet lists SHOP BY TYPE first, then picks, themes, info.
  - Tablet: same as mobile with tiles in 6 columns in one row.
  - Desktop: header nav "Shop · Themes · New · Best Sellers · Sale · Reseller" (Shop and Themes open a panel listing the shelves as links); home shelf row = 6 white tiles (52px photo + name) under the hero.
  - Catalog (all sizes): the same type names as chips under Filter/Sort (UI-006); filter sheet groups Type, Theme, Size, Price, Stock.
  - Footer: the same type list, real links.
- **Suggested approach:** one config/table (admin-editable later) with name, slug, image, order, group; every menu/tile/chip/filter maps over it. 301 redirects from old URLs.
- **Mockup (approved):** screen 1 ("Shop by type", "Fresh picks"), screen 2 (chips), desktop frame (nav + shelf row)
- **Done when:**
  - [ ] The six type names are identical in header/phone menu, home, catalog chips, filter and footer
  - [ ] No "VPE", no "Best Selling", no "BIP/Collar"/"Bibs/Collar" variants left in navigation
  - [ ] Every menu item and tile is an `<a href>` (middle-click opens a new tab)
  - [ ] Old category URLs redirect to the new ones
  - [ ] Phone home: no sideways scroll; tiles 3 per row at 375 and 360px

## P1: Major

### UI-003 · Compress every image; make the homepage products appear fast
- **Scope:** All sizes (bug)
- **Route:** `/` (hero, featured products, reels), `/catalog` (banner), product size chart · **Seen as:** guest
- **Where:** hero background `…/pawship catalog/hero-banner/k4b8kaenpaqzmr1r8olm.png`; "Featured Products 🐾 — Loading… Please wait a moment"; "Latest Reels"
- **Now:** the hero is a 540KB PNG CSS background, the same file at every size, without Cloudinary optimisation; the desktop hero was blank on first load. All 53 `<img>` are `loading="lazy"`, including first-screen ones. `/api/public/homepage/products` and `/api/public/reels` each took ~4.9s, so products show "Loading…" for ~5s. (Product thumbnails via `/_next/image` are fine: 11–30KB.)
- **Expected:** hero ≤ 120KB on phone and ≤ 200KB on desktop (WebP/AVIF), first-screen images eager with `fetchpriority="high"`, everything else lazy; every direct Cloudinary URL uses `f_auto,q_auto,w_<display width×2>` (the mockup builds its URLs this way); no PNG for photos; homepage products visible < 1.5s on a fresh load; `SkeletonCard`s (card-shaped, stepped shimmer) instead of "Loading…".
- **Suggested approach:** render homepage products and reels on the server (or cache the API responses); `<picture>` with breakpoint sources for the hero; one Cloudinary URL helper used everywhere.
- **Mockup (approved):** screen 2 shows the skeleton → products popping in; image URLs in the file show the Cloudinary parameters
- **Done when:**
  - [ ] Fresh load of `/` (cache disabled): hero image ≤ 120KB at 375px and ≤ 200KB at 1440px
  - [ ] No photo is served as PNG; no image is more than ~2× its displayed width
  - [ ] Products on `/` visible within 1.5s; no "Loading…" text anywhere
  - [ ] First-screen images are not lazy

### UI-004 · Real text heroes: no pictures of words, no cropped banners, no fake buttons
- **Scope:** All sizes (crop/height: Mobile + Tablet)
- **Route:** `/`, `/catalog`, `/about-us`, `/payments`, `/stores`, `/contact-us`, `/reseller`
- **Where:** home hero ("We Care About Your Pet" ×3 inside the image on desktop; "PAWSHIP / YOUR PAWFRIENDS DESERVE THE BEST / ORDER NOW" inside the image on phone); "SHOP NOW" button; info-page heroes (pill + big title over a dark photo)
- **Now:** the headline is baked into the image; at 768px it is cut ("ARE ABOUT YOU"); the phone image contains a fake "ORDER NOW" button above the real pale "SHOP NOW" button (white on `#F7A6A6`, ~1.9:1 contrast). On phone the hero fills the whole first screen (0 products visible). Every info page repeats a full-screen dark hero; the Stores hero and store photo were grey/empty.
- **Expected:**
  - Home, all sizes: blush card hero with HTML text: eyebrow "Handmade in Indonesia" (12px, uppercase, coral-dark), headline "Your Pawfriends Deserve the Best" (Bricolage 800; 28px phone / 68px desktop), one solid coral "Shop now" button (48px, white text ≥ 4.5:1), product photos as tilted polaroids that flip frame by frame (UI-013), a "NEW drop!" sticker.
  - Mobile: hero 344px tall (≤ 45% of 812), "Shop by type" starts right below it. Tablet: same layout, max 420px. Desktop: 400px card inside the page frame.
  - Info pages, all sizes: no hero; a title row (24px) then content.
  - `/catalog`: no banner on Mobile/Tablet; Desktop optional strip ≤ 120px.
- **Mockup (approved):** screen 1 (phone hero), desktop frame (desktop hero)
- **Done when:**
  - [ ] Hero headline is selectable HTML text at every size; no words inside hero images
  - [ ] At 768px nothing in the hero is cut
  - [ ] At 375×812 the first "Shop by type" tile is visible without scrolling
  - [ ] The hero button passes 4.5:1 contrast
  - [ ] Info pages start with a title row, not a full-screen photo

### UI-005 · Shorter homepage: about 4 phone screens, fewer words
- **Scope:** Mobile + Tablet (Desktop: same order and cuts, its own layout)
- **Route:** `/`
- **Where:** "Shop By Categories" cards (photo + ~25-word description ending "…" + "Shop Now"), section subtitles ("Find the perfect picks for you and your pets", "Explore our categories and find everything your pets will love", "Loved by pets, approved by pawrents everywhere", "Meet our Pawfriends — happy, confident pets who trust Pawship every day", "Check out our latest content"), "Why Pawship" paragraph block, "Our Furry Friends" gallery, 18 review cards, "Latest Reels" with 0 counters
- **Now:** 11,671px at 375×812 = 14.4 screens (8,548px at 768). Category descriptions alone take ~4 screens.
- **Expected:** order = hero → Shop by type (tiles, name only) → Fresh picks (segmented + 4 products + "See all") → one review strip (dark card, 1 quote at a time, stepped swap, dots) → reseller row ("Reseller program · Up to 30% off · from 10 pcs" + chevron) → footer. Remove section subtitles; remove category descriptions; "Why Pawship" reduced to 3 icon + 3-word items or moved to `/about-us`; "Our Furry Friends" and reels move below the reseller row as one compact Instagram strip (optional, desktop only if kept). Target ≤ 3,300px at 375.
- **Mockup (approved):** screen 1
- **Done when:**
  - [ ] `/` at 375×812 is ≤ ~3,300px tall
  - [ ] No section subtitle and no category description text on phone
  - [ ] Section order matches the list above at every size

### UI-006 · Catalog: title, one filter row, products on the first screen
- **Scope:** Mobile + Tablet (banner, sticky row); All sizes (title, filter content, URL)
- **Route:** `/catalog`, `/catalog/*`
- **Where:** top 3-photo banner; "Filters", "Showing 1-25 of 126 products", "Sorting By"; filter panel (Categories, Price "Rp", Sizes, Stock)
- **Now:** on phone the banner fills the first screen and products start at ~800px; Filters and Sorting By sit on two rows; no page title or breadcrumb. Filter sizes are out of order ("…6L, 7L, 2L, 9L, 8L"); the price filter shows "Rp" while prices are in USD; applying a filter doesn't change the URL. The Escape key didn't close the filter panel on desktop.
- **Expected:** title row "All products" + count (or the shelf name, e.g. "Bibs & Collars · 24"); one sticky row with two equal 44px pill buttons [Filter] [Sort: Newest] (sticky under the header on phone/tablet); shelf chips (wrapping, 36px) below; 2-column grid on phone, 3 on tablet, 4–5 on desktop. Filter opens a `BottomSheet` on phone/tablet (side panel on desktop, Esc closes); sizes ordered XS, S, M, L, XL, XXL, 2L, 3L … 9L; price in the selected currency; filters and sort written to the URL.
- **Mockup (approved):** screen 2
- **Done when:**
  - [ ] At 375×812 the first two product cards are visible without scrolling
  - [ ] Title + count shown on every catalog view
  - [ ] Size options in order; price inputs use the selected currency symbol
  - [ ] Reloading or sharing a filtered URL shows the same filtered list
  - [ ] Esc closes the filter panel (desktop)

### UI-007 · Product card: one link, Title case names, rounded prices
- **Scope:** All sizes
- **Route:** `/`, `/catalog`, product page "You May Also Like"
- **Where:** product cards (photo, "New Arrivals" badge, name, price, "Add to Cart")
- **Now:** only the photo opens the product; the name does nothing; cards have no `href`. Names mix ALL CAPS ("ENGLAND SOLDIER BIP COUPLE") and Title case ("Azalea Tweed Boy", "Joker BIP"); on phone names are cut ("ENGLAND SOLDIER BIP…"). Converted prices like $9.31, $11.81, $13.69 next to $16.00. Card "Add to Cart" for products that need a size.
- **Expected:** `ProductCard` = one `<a>` around photo + name + price; heart is a separate 44px button inside. Names displayed in Title case (data unchanged), 14px/600, 2-line clamp. "New" pill (12px, white) on the photo. Price 15px/700, rounded per O-3. No "Add to Cart" on cards (the product page has it); if kept on desktop, it opens size selection first.
- **Mockup (approved):** screens 1 and 2, desktop frame
- **Done when:**
  - [ ] Clicking anywhere on a card (except the heart) opens the product; middle-click opens a new tab
  - [ ] All card names display in Title case, max 2 lines, nothing cut mid-line at 360px
  - [ ] No price shows unrounded conversion decimals (after O-3)

### UI-008 · Product page: sticky buy bar, size guide sheet, short facts
- **Scope:** Mobile + Tablet (buy bar, layout); Desktop (sticky buy box); All sizes (content)
- **Route:** `/product/*` (seen on `/product/england-soldier-bip-couple-lr20112643`)
- **Where:** size buttons, "Add to Cart" / "Buy Now", "Need to place a bulk order?" box, Description block, "Size Guide" / "Shipping" / "Reseller" sections, size chart image
- **Now:** phone: Add to Cart at 1,030px (below the first screen) and not sticky; tablet: photo fills the first screen; desktop: the buy box doesn't stick, right half empty while scrolling. Add to Cart is grey until a size is picked, with no hint; the selected size is only an orange outline; size buttons 38px tall. The size chart is an image with unreadable small text, far below the sizes. A blue B2B box ("…personalized pricing from your account manager") sits under the buy buttons. Description ~180 words in one block. Couple products don't say if the price covers both sets.
- **Expected:**
  - Content (all sizes): category eyebrow ("Bibs & Collars"), name (26px phone), price (20px) + line "Price for 2 sets (boy + girl)" on couple items; "Size" label with "Size guide ›" link on the same row; size chips 44px, 5 per row on phone, selected = filled coral; stock line with dot "Pre-order · ships in 2 weeks"; 2×2 fact tiles Texture · Opening · Stretch · Care; accordions Description · Shipping & returns · Custom size. Bulk-order box moves into a "Reseller" accordion. Disabled Add to Cart reads "Pick a size".
  - Mobile + Tablet: `StickyBuyBar` fixed at the bottom (price + chosen size left, coral "Add to cart" right), safe-area padding; gallery 1:1 with dots, swipeable.
  - Desktop: gallery left, buy box right with `position: sticky; top: 96px`.
  - Size guide: `BottomSheet` (phone/tablet) or modal (desktop) with an HTML table Size | Neck (cm), the selected size highlighted, a short how-to ("Measure around the neck with a soft ribbon. Add 2 cm. Between sizes? Take the bigger one."), button "Choose M".
- **Mockup (approved):** screen 3 (product), screen 4 (size guide sheet)
- **Done when:**
  - [ ] At 375×812 and 768×1024 "Add to cart" is visible at all times while scrolling the product page
  - [ ] At 1440×900 the buy box stays visible while scrolling the description
  - [ ] "Size guide" opens a readable HTML table (text ≥ 13px) from next to the sizes
  - [ ] Size chips ≥ 44px tall; selected size is filled
  - [ ] Bulk-order text no longer appears under the buy buttons

### UI-011 · WhatsApp: retail number for shoppers; never cover content
- **Scope:** All sizes (number, message); Mobile + Tablet (position, top bar)
- **Route:** all pages
- **Where:** top bar "Chat with us on WhatsApp for orders, updates & support Chat Now"; floating green button (bottom-right)
- **Now:** the top bar links to `wa.me/628158843760`, which `/contact-us` lists as "WhatsApp for Resellers"; retail is +62 812 3135 1150. The floating button (56px) covers text and the last card on phone/tablet, and would cover a sticky buy bar. The top bar wraps to 2 lines on phone (~60px).
- **Expected:** `WhatsAppButton` 48px, retail number, prefilled message ("Hi Pawship, I'm asking about <product name>" on product pages); sits 18px from the bottom, or 92px when the `StickyBuyBar` is shown; hidden while a sheet is open. Phone/tablet: remove the top bar (the floating button replaces it) or make it one line ≤ 36px. Reseller number only on `/reseller` and the Contact page's reseller line.
- **Mockup (approved):** screens 1–3 (button position; above the buy bar on screen 3; hidden when the cart sheet is open)
- **Done when:**
  - [ ] Every shopper WhatsApp link opens +62 812 3135 1150
  - [ ] On product pages the message is prefilled with the product name
  - [ ] At 375 and 768 the button never overlaps a button, price or the buy bar
  - [ ] Phone top bar is gone or a single line

## P2: Minor / polish

### UI-009 · Page titles, share images and headings per page
- **Scope:** All sizes (bug)
- **Route:** `/product/*`, `/`, all pages
- **Where:** `<title>`, `og:image`, `<h1>`
- **Now:** product pages use the generic title "Pawship - Dog & Cat Clothing Store | Comfortable & Stylish Pet Wear"; `og:image` is the logo; `/` has no `<h1>`; product pages have two (`<h1>` "You May Also Like").
- **Expected:** title "<Product name> · Pawship" (shelves: "<Shelf> · Pawship"); `og:image` = first product photo (1200×630 crop via Cloudinary); exactly one `<h1>` per page (home: the hero headline; product: the product name); "You May Also Like" becomes `<h2>`.
- **Done when:**
  - [ ] Browser tab shows the product name on product pages
  - [ ] Sharing a product link shows the product photo
  - [ ] One `<h1>` on every page

### UI-010 · Desktop menus: one open at a time, links, keyboard
- **Scope:** Desktop
- **Route:** header on all pages
- **Where:** "Our Collections", "Reseller", "More" dropdowns
- **Now:** opening "More" leaves "Reseller" open underneath (two menus overlap). Menus open on click only; items are buttons without `href`.
- **Expected:** with the UI-002 nav, only one panel open at a time; opens on hover and click; closes on Esc, click outside or opening another; items are links; visible focus ring; Tab moves through items.
- **Mockup (approved):** desktop frame (nav)
- **Done when:**
  - [ ] Never two menus open at once
  - [ ] Esc and click-outside close the open menu
  - [ ] Every menu item is a link reachable by keyboard

### UI-012 · Wrong and stale content
- **Scope:** All sizes (bug)
- **Route:** `/`, footer, `/stores`, `/payments`
- **Where / Now:**
  - Home category "Shirt" text says "An ethically handmade **Dress** designed for comfort…" (copied from Dress).
  - "Latest Reels" show "0" views and "0" likes on every reel.
  - Footer "© 2025 Pawship"; 4 footer social icons are not links; "Privacy Policy | Terms of Service" are plain text.
  - `/stores` address is only "View on Google Maps" (no street address); hero and store photo are grey/empty.
  - `/payments` step 2 says checkout "Until 'Confirm order via Whatsapp'", but checkout needs login today (UI-001).
- **Expected:** correct the Shirt text (or remove descriptions per UI-005); hide view/like counters; © current year (automatic); social icons link to Instagram/TikTok (and any others that exist, else remove them); real Privacy and Terms pages or remove the words; street address + working photos on Stores; Payments steps match the flow after UI-001.
- **Done when:**
  - [ ] No "0" counters, no 2025, no dead footer icons or plain-text policy links
  - [ ] Stores shows a street address and photos
  - [ ] Payments steps match the real checkout

### UI-013 · Look and feel: tokens, fonts, icons, stop-motion motion
- **Scope:** All sizes
- **Route:** all pages
- **Where:** fonts, buttons, radii, section titles, icons
- **Now:** system `ui-sans-serif` only; radii 6/8/12/16/24/pill on one page; buttons 36px (cards), 40px and 48px in three pinks (pale `#F7A6A6`, coral at 85% opacity, solid coral); emoji in section titles (🐾) and as icons on FAQ (🛍️🚚📏🔄🤝💬) and Stores (🏪📍🕒📞); phone header icons 36×32px.
- **Expected:** section 3 tokens everywhere (one coral, one ink, two fonts, radius family, 44/48px heights, line icons, no emoji as icons or in titles). **Motion (stop-motion style, owner request):** hero polaroids swap photos every ~0.5s with a small random tilt (±4°) and offset (±3px) per frame; add-to-cart photo travels to the bag in ~6 discrete frames (~95ms each) along an arc, then the badge "pops" (3 steps); sheets slide in with `steps(4)`; skeleton shimmer `steps(4)`; headline/review text has a subtle 3-frame "boil" (≤0.6px). All motion off under `prefers-reduced-motion: reduce`.
- **Mockup (approved):** whole file; "Motion on/off" toggle at the top shows the still design
- **Done when:**
  - [ ] Only the two fonts load; no system-font fallback visible
  - [ ] One coral (solid) for all main buttons; no pale-pink buttons
  - [ ] No emoji used as icons or in section titles
  - [ ] Phone header icons 44×44px
  - [ ] Motion matches the mockup and stops with reduced motion turned on

---

## Appendix A: Copy changes (text removed or shortened; wording kept unless listed)
| ID | Route | Current text | New text (all sizes) | Mobile | Tablet | Desktop |
|---|---|---|---|---|---|---|
| UI-005 | `/` | Section subtitles (5, listed in UI-005) | — | Remove | Remove | Remove |
| UI-005 | `/` | Category descriptions (~25 words each) | — | Remove | Remove | Remove |
| UI-004 | `/` | Text inside hero images | "Handmade in Indonesia" · "Your Pawfriends Deserve the Best" · "Shop now" | Show | Show | Show |
| UI-008 | `/product/*` | Measuring paragraph in description | "Measure around the neck with a soft ribbon. Add 2 cm. Between sizes? Take the bigger one." (in size guide) | Show | Show | Show |
| UI-008 | `/product/*` | Disabled "Add to Cart" | "Pick a size" (until a size is chosen) | Show | Show | Show |
| UI-008 | couple products | — | "Price for 2 sets (boy + girl)" | Show | Show | Show |
| UI-001 | mini cart | — | "✓ Added to cart" · "Your cart · n" · "No account needed · pay or confirm on WhatsApp" | Show | Show | Show |
| UI-002 | menus, tiles, filters, footer | see section 4 | Etalase names | Show | Show | Show |

## Appendix B: Not tested
| Route | Action | Why not tested | What to check |
|---|---|---|---|
| checkout, payment, order confirmation | place an order | needs login (UI-001); review never orders | flow after UI-001, payment upload, WhatsApp confirmation |
| account pages | profile, orders | review never signs in | apply the same tokens and components |
| `/contact-us` | "Send Message" | would send data | success/error feedback within 1s |
| `/reseller` | "Join Now" form | would send data | same |
| currency switch | change to IDR | next run | prices in Rp 125.000 format everywhere |

## Appendix C: Changes the review made on the site
- None. "Add to Cart" was pressed once (England Soldier Bip Couple, size M) and was refused (login required); nothing was added.

## Appendix D: Backend / data needed
- Etalase table (name, slug, image, group, order) — editable by admin later.
- Guest cart/wishlist storage and merge on sign-in (UI-001); guest order endpoint if O-1 = yes.
- Server-side or cached homepage products/reels (UI-003).
- Size guide values per product type as data, not an image (UI-008, O-2).
- "Price for 2 sets" flag on couple products (UI-008).
- Price rounding rule for converted currencies (UI-007, O-3).

## Don't change
- Product photography: real dogs, light backgrounds, consistent style.
- Product thumbnails through `/_next/image` with `srcset`.
- Product data: texture, stretch, opening, care, pre-order time (only shown differently, UI-008).
- FAQ grouping (Orders · Shipping · Sizing · Returns · Reseller) as accordions.
- No horizontal page scroll at 375, 768 and 1440 today: keep it that way.
