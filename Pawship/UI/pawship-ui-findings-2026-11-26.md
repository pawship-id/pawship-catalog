# Pawship UI findings: 2026-11-26
Target: https://pawship.id · As: guest shopper (USD - United States, site default)
Modes reviewed: Desktop (1440×900) · Tablet (768×1024) · Mobile (375×812) · Status: final (customer side); mockup approved 2026-11-26
Owner inputs applied: P-11 etalase, P-12 info structure, P-13 compress images, P-14 less wordy / cooler / modern

## Site map (P-12): today vs proposed

**Today: the same shelves have different names in five places**
| Place | What it shows |
|---|---|
| Header › Our Collections | Collections ›, New Arrivals, Limited Stocks, Best Sellers, Sale |
| › Collections submenu | All Collections, VPE Collections, Christmas, Casual, Basic Essentials, Dress & Shirt, BIP, **Best Selling**, Lunar New Year, Costume |
| Homepage "Shop By Categories" | Shirt, Dress, Harness, BIP/Collar |
| Footer "Categories" | Bibs/Collar, Harness, Costume, Basic (URL `/catalog/custome`) |
| Catalog filter | Couple, Skirt, Costume, T-shirt, Scarf, Basic Essentials, Shirt, Dress, Harness, BIP/Collar |
| Homepage product tabs | All, New Arrivals, VPE Collections |

Problems: "Best Sellers" and "Best Selling" sit in the same menu; BIP / BIP/Collar / Bibs/Collar / "BIB" in product names; "Basic" vs "Basic Essentials"; themes (Christmas, Lunar New Year) are mixed in with product types (Dress & Shirt, BIP); "VPE" is internal jargon; the catalog filter has no Collection, Pet or Shop-by option; menu items are buttons, not links.

**Proposed etalase (one list, used in the menu, homepage, catalog filter and footer)**
```
SHOP BY TYPE     Shirts & Dresses · Bibs & Collars · Costumes · Harness · Basics · Sets (Couple)
SHOP BY THEME    Christmas · Lunar New Year · Casual · (seasonal, max 4 shown)
SHOP BY PICK     New · Best Sellers · Back in Stock · Limited · Sale
SHOP BY SIZE     XS–XL · 2L–9L (link to size guide)
INFO             About · Stores · Payments · FAQ · Contact · Reseller (Partner / White label)
```
URLs follow the same names: `/shop/bibs-collars`, `/shop/theme/christmas`, `/shop/new`.

## Findings

### UI-001 · No guest cart: Add to Cart shows "Error — Please login first"
- Sev: 🔴 · Scope: All sizes · Category: 8 Speed and effort / 11 Feedback
- Route: /product/* (Add to Cart, Buy Now), /cart, /wishlist
- Observed: picking size M and pressing "Add to Cart" redirects to /login and opens a red ✕ popup "Error / Please login first / OK" (purple button). /cart and /wishlist also redirect to login with no message. A pawrent from Instagram must make an account before they can even see a cart.
- Fix: guest cart (saved in the browser) + guest checkout; ask for login or WhatsApp only at checkout. Add-to-cart opens a mini-cart drawer ("Added ✓ · View cart · Checkout"). If login stays required, explain it kindly on the login page ("Sign in to save your cart") and offer "Order via WhatsApp" — never an "Error" popup.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-002 · No etalase; shelves named differently everywhere (P-11, P-12)
- Sev: 🔴 · Scope: All sizes · Category: 1 Information structure
- Route: header menu, /, /catalog, footer
- Observed: see the site map above. Product types only appear on the homepage (4 of 10) and in the footer (4, with different names); the menu shows themes and picks but not types.
- Fix: one etalase list (above) defined once and used by the menu, homepage shelves, catalog filter chips and footer. Rename duplicates; drop "VPE".
- Target (mobile home, under the hero):
  ```
  Shop by type: 3×2 photo tiles (≈106px square, 12px gap, label under)   ← no sideways scroll (P-04)
    Shirts & Dresses · Bibs & Collars · Costumes / Harness · Basics · Sets
  Fresh picks: segmented [New][Best][Restock][Sale] 4×80px → 2-col grid of 4
  Catalog: same names as wrapping chips under [Filter][Sort]
  ```
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-003 · Images load slowly; hero is a 540KB PNG (P-13)
- Sev: 🟠 · Scope: All sizes · Category: 8 Speed
- Route: / (hero), /catalog (banner), reels
- Observed: the homepage hero is a CSS background `hero-banner/k4b8kaenpaqzmr1r8olm.png`, 540KB, the same file for every screen size, without Cloudinary `f_auto,q_auto`. The desktop hero was blank on first load. All 53 `<img>` use `loading="lazy"`, including those on the first screen. Product images do go through `/_next/image` (q=75, small: 11–30KB).
- Observed (data): `/api/public/homepage/products` 4.9s and `/api/public/reels` 4.9s → "Featured Products: Loading… Please wait a moment" for ~5s.
- Fix: hero as `<img>`/`<picture>` with WebP/AVIF per breakpoint (≤120KB phone, ≤200KB desktop), `fetchpriority="high"`, not lazy; Cloudinary `f_auto,q_auto,w_…` on every direct Cloudinary URL (hero, catalog banner, reels, size chart); render homepage products on the server or cache the API; skeleton cards instead of "Loading…".
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-004 · Hero banners are pictures of words, cropped and dated (P-14)
- Sev: 🟠 · Scope: All sizes (crop: Tablet + Mobile) · Category: 6 Visual / 1 Hierarchy
- Route: /, /catalog, /about-us, /payments, /stores, /contact-us, /reseller
- Observed: desktop hero = image with "We Care About Your Pet" ×3 baked in; at 768 the words are cut ("ARE ABOUT YOU"); the mobile hero has a fake "ORDER NOW" button baked into the picture above the real pale "SHOP NOW" button (white on #F7A6A6, ~1.9:1 contrast). The hero fills the whole first screen on phone: 0 products visible. Every info page repeats the same full-width dark hero with a pill + big title. The Stores hero and store photo were grey/empty.
- Fix: one clean editorial photo + real HTML headline (≤6 words) + one solid coral button (≥4.5:1). Phone hero ≤ 45% of the screen (344px in the mockup), "Shop by type" tiles start right below it. Info pages: no hero, just a 24px title row.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-005 · Homepage is 14 screens long on phone, mostly words
- Sev: 🟠 · Scope: Mobile (Tablet 8,548px, also long) · Category: 1 Structure / 10 Grey text
- Route: /
- Observed: 11,671px at 375×812 = 14.4 screens. "Shop By Categories" shows 4 categories one per row, each a tall photo + 25-word description cut with "…" + button (~800px each = 4 screens). Section subtitles under every title ("Find the perfect picks for you and your pets", "Loved by pets, approved by pawrents everywhere"…).
- Fix: order = hero → etalase chips → New (2-col grid, 4 items) → Best Sellers → Back in Stock → 1 reviews strip → reseller banner → Instagram. Categories as 2×3 image tiles with name only (no description). Remove section subtitles on mobile. Target ≤ 6 screens.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-006 · Catalog: banner pushes products below the first screen; no page title
- Sev: 🟠 · Scope: Mobile + Tablet (banner), All sizes (title, filters) · Category: 1 / 5 Layout
- Route: /catalog
- Observed: phone: 3-photo banner fills the first screen, products start at ~800px; Filters and Sorting By sit on two rows. No title ("All products" / category name) or breadcrumb. Filter categories don't match the menu; size options out of order "…7L, 2L, 9L, 8L"; price filter shows "Rp" while prices are in USD; filters don't change the URL (can't share a filtered list).
- Fix: remove banner on catalog (or 120px strip on desktop only); title row "All products · 126"; one sticky row [Filter][Sort] + etalase chips; sizes in order XS→9L; price filter in the selected currency; filters in the URL.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-007 · Product card: name doesn't open the product; mixed name casing; odd prices
- Sev: 🟠 · Scope: All sizes · Category: 4 Consistency / 3 Data
- Route: /catalog, /, product "You May Also Like"
- Observed: only the photo opens the product; the name does nothing; cards aren't links (no open-in-new-tab, not indexable). Names mix ALL CAPS ("ENGLAND SOLDIER BIP COUPLE") and Title case ("Azalea Tweed Boy", "Joker BIP"); cut on phone ("ENGLAND SOLDIER BIP…"). USD prices like $9.31, $11.81, $13.69 next to $16.00 (raw conversion). "Add to Cart" on cards for items that need a size.
- Fix: whole card = one `<a>`; names in Title case, 2-line clamp; round converted prices (e.g. $9.50); card button opens a size sheet (phone) or quick-add sizes (desktop).
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-008 · Product page: buy box not reachable, size chart hidden, bulk-order box in the way
- Sev: 🟠 · Scope: All sizes (Mobile/Tablet: sticky bar) · Category: 5 Layout / 2 Product info
- Route: /product/england-soldier-bip-couple-lr20112643
- Observed: phone: Add to Cart at 1,030px (below the first screen), not sticky. Tablet: the photo fills the first screen. Desktop: the buy box doesn't stick, the right half is empty while scrolling the description. Size chart is an image with unreadable small text, placed far below the size buttons. "Add to Cart" is grey/disabled until a size is picked, with no hint why; the selected size is only an orange outline. A blue B2B box "Need to place a bulk order? … your account manager" sits under the buy buttons. Description is ~180 words in one block. "Couple" items don't say whether the price covers both sets.
- Fix: phone/tablet sticky bottom bar [$16.00 · Size M ▾][Add to cart]; "Size guide" link right next to "Size" opening a sheet with an HTML table (cm); selected size filled coral; disabled button says "Pick a size"; bulk-order box moves to the Reseller accordion; description → 4 bullets (Texture · Stretch · Opening · Care) + accordions; "Price for 2 sets (boy + girl)" line on couple items. Desktop: buy box `position: sticky`.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-009 · Every product page has the same page title and share image
- Sev: 🟡 · Scope: All sizes · Category: 9 Accessibility / SEO
- Observed: `<title>` is "Pawship - Dog & Cat Clothing Store | …" on product pages too; og:image = logo; homepage has no `<h1>`, product page has two (`h1` "You May Also Like").
- Fix: title "England Soldier Bip Couple · Pawship", og:image = first product photo, one h1 per page.

### UI-010 · Header menus: two dropdowns open at once; desktop opens on click only
- Sev: 🟡 · Scope: Desktop · Category: 5 Layout
- Observed: opening "More" leaves "Reseller" open underneath (overlapping). Menu items are buttons with no href.
- Fix: one open menu at a time; Esc/click-outside closes; shelf items are links. Better: mega-menu with the etalase columns (UI-002).

### UI-011 · WhatsApp: retail shoppers sent to the reseller number; button covers content
- Sev: 🟠 · Scope: All sizes (overlap: Mobile + Tablet) · Category: 5 Trust / 3 Data
- Observed: the top bar "Chat with us on WhatsApp for orders…" links to wa.me/628158843760 — the number Contact lists as "WhatsApp for Resellers"; retail is +62 812 3135 1150. The floating green button (56px, bottom-right) covers the bulk-order text, description lines and the last card on phone/tablet. Top bar wraps to 2 lines on phone (60px).
- Fix: retail number in the top bar and floating button (prefilled message with product name on product pages); keep the floating button above the sticky buy bar and out of text; phone top bar one line ("Chat on WhatsApp ›") or removed when the floating button exists.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

### UI-012 · Wrong / stale content that hurts trust
- Sev: 🟡 · Scope: All sizes · Category: 5 Trust
- Observed: homepage "Shirt" category text says "An ethically handmade **Dress**…"; reels show "0" views and "0" likes; footer "© 2025"; footer social icons (4) are not links; "Privacy Policy | Terms of Service" are plain text; Stores address is only "View on Google Maps" (no street); Payment guide step 2 says checkout "until 'Confirm order via Whatsapp'", but checkout needs login (UI-001).
- Fix: correct texts; hide view/like counters; © {current year}; real links; street address on Stores.

### UI-013 · Look and feel: template feel, many small styles (P-14)
- Sev: 🟡 · Scope: All sizes · Category: 4 Consistency / 6 Visual
- Observed (tokens, home 1440): font = system `ui-sans-serif` only; radii 6/8/12/16/24/pill on one page; buttons 36px (cards), 40, 48px with 3 different pinks (#F7A6A6 pale, coral 85%, solid coral); emoji 🐾 in every section title, 🛍️🚚📏🔄🤝💬 on FAQ, 🏪📍🕒📞 on Stores; header icons 36×32 on phone (<44); size chips 38px tall.
- Fix: one brand display font for headings + clean sans for text; radius 12 cards / pill buttons; one coral (solid) + one dark ink; 44px taps, 48px main buttons; line icons instead of emoji; no boxed sections on pink — white space instead.
- Mockup: approved 2026-11-26: UI/mockups/new-site-stopmotion-2026-11-26.html

## Not tested
- Checkout, payment, order confirmation, account pages (need login, UI-001).
- Contact form "Send Message", reseller "Join Now" form (would send data).
- Currency switch to IDR (next run).

## Changes the review made on the site
- None. Add to Cart was pressed once (size M) and was refused (login required); nothing was added.

## Don't change (works well)
- Product photos: real dogs, consistent light backgrounds, cute and on-brand.
- Product images go through `/_next/image` with `srcset` (small thumbnails, 11–30KB).
- Product description content (texture, stretch, opening, care, measuring tips) — keep it, just shorten/format it (UI-008).
- FAQ grouping (Orders · Shipping · Sizing · Returns · Reseller) as accordions.
- No horizontal page scroll at 375, 768 or 1440.
