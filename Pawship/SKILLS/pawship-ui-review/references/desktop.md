# Desktop mode (≥ 1024px)

Viewports: 1280×800 (check above the fold here), 1440×900 and 1920×1080. Also
1024×768 and 1152×800, where layouts usually squeeze. Scope tag `Desktop` → `lg:`.

Context: shoppers on a laptop, resellers comparing many products, gift buyers. Mouse
and keyboard.

## Page frame: same width and position on every page
Run this first on every page in the menu, at 1440 and 1920:
```js
(()=>{const m=document.querySelector('main')||document.body;const els=[...m.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width>200&&r.width<innerWidth-2});const r=els.reduce((a,e)=>{const b=e.getBoundingClientRect();return{l:Math.min(a.l,b.left),r:Math.max(a.r,b.right)}},{l:1e9,r:0});const hdr=document.querySelector('header');const logo=hdr&&hdr.querySelector('img,svg');return{page:location.pathname,left:Math.round(r.l),right:Math.round(r.r),emptyRight:innerWidth-Math.round(r.r),logoLeft:logo&&Math.round(logo.getBoundingClientRect().left)}})()
```
Rules:
1. One centred frame (e.g. `max-w-[1280px] mx-auto px-6 lg:px-8`) set once in the
   layout; header logo and the last header icon align with the content edges.
2. Edges never move between pages (home, catalog, product, cart, about, FAQ…).
3. Full-bleed only for hero banners and coloured section bands; their *content* still
   sits in the frame.
4. One spacing scale between sections (e.g. 48/64px) and cards (16/24px).
Severity: 🔴 a page's content edge differs from home by > 4px or is pinned to one side
at 1920; 🟡 header not aligned with content, mixed gaps.

## Layout and input checks (desktop)
- Above the fold at 1280×800: what the shop sells + a way into the shelves; no hero
  that only shows a slogan picture.
- Product grid 4–5 columns; carousels never cut a card at the frame edge; arrows
  visible; "View all".
- Product page: gallery left (thumbnails), buy box right and sticky while scrolling.
- Mega-menu or clear dropdowns for shelves; current page highlighted; works on click
  and keyboard, not hover only.
- Hover states and pointer cursor on everything clickable; visible focus ring; Esc
  closes menus/modals.
- Text line length ≤ ~80 characters.

## Readability thresholds (desktop)
- Body ≥ 14px; nothing below 12px.

## Grey text strictness (desktop)
Most lenient: useful context can stay; remove text that restates the title; shorten
paragraphs over ~25 words.
