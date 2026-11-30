# Mobile mode (< 768px)

Viewport: 375×812 (resize_window preset "mobile"); check the worst pages again at
360×740. Scope tag `Mobile` → Tailwind `max-md:`.

Context: most shoppers. One hand, thumb, often inside the Instagram/TikTok in-app
browser, slow data, short attention. Strictest mode for space and words.

## Layout and input checks (mobile)
- **No sideways page scroll, ever** (P-04). Carousels are allowed only for product
  rows with a visible "next" peek and a "View all" link; a grid is better on catalog.
  Before recommending a row layout, add up widths at 375 and 360px.
- Tables (size chart, shipping rates) → stacked labelled cards or a 2–3 column table
  that fits 343px; never a table that scrolls the page sideways.
- Tap targets ≥ 44×44px, not crowded. Header icons (search, wishlist, cart, account)
  each ≥ 44px; size chips ≥ 44px.
- Inputs ≥ 16px; correct keyboard (tel, numeric, email); no native `<select>` for
  size, sort or filters (chips or a sheet).
- **Main action always reachable:** product page has a sticky bottom Add to cart with
  price and selected size; cart has a sticky Checkout; safe-area padding.
- First-screen budget: announcement bar + header ≤ ~15% of 812px; first product or
  shelf visible within the first screen on home and catalog.
- Product grid: 2 columns, equal photo ratio, name ≤ 2 lines, price visible, gaps
  8–12px, gutter 16px; "Add to cart" on the card only if it opens the size choice.
- Filters/sort: one sticky bar → bottom sheet; active filters as chips.
- Menu: full-height sheet with the etalase shelves first, then info pages; rows ≥ 48px.
- Size chart / delivery / description: sheets or accordions, not long inline blocks.
- Floating WhatsApp button never covers the sticky bar, prices or the last card.
- Page length: home ≤ ~5 screens, product page key facts in the first screen.
- Banners: no text baked into images; hero ≤ ~45% of the screen height on phone.

## Readability thresholds (mobile)
- Body ≥ 14px; nothing below 12px; price ≥ 15px bold.
- Product names never wrap to 3+ lines on cards (clamp at 2 with full name on detail).

## Grey text strictness (mobile)
Strictest: remove grey explanatory sentences that don't help buying; keep shipping,
size and stock facts. Truncated descriptions ("…") on cards → remove or move to detail.
