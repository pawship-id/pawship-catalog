# Tablet mode (768–1023px)

Viewports: 768×1024 (portrait, preset "tablet") and 1024×768 (landscape). Scope tag
`Tablet` → Tailwind `md:max-lg:`. A problem seen at exactly 1024 is a desktop-layout
issue: tag it `Desktop` (and note iPads hit it).

Context: browsing on the sofa, resellers comparing products, shop staff showing the
catalog to customers. Touch, no hover.

## Tablet = the phone shop with more columns
- Same header, menu, shelves and components as mobile; 3 product columns in portrait,
  4 in landscape.
- Stretched phone = finding: one column of 700px cards, huge single images, a value far
  from its label. Squeezed desktop = finding: nav items wrapping, names cut, 5-column
  grids with tiny cards.
- Product page: gallery and buy box side by side from ~900px; below that, stacked with
  sticky Add to cart.

## Layout and input checks (tablet)
- Breakpoint edges: check 768 and 1023 for jumps (header switching, grids changing
  mid-way, overlapping elements). Name the width where it breaks.
- Still touch: taps ≥ 44px; nothing that works only on hover (mega-menu on hover,
  hover-only "Add to cart", hover image swap with no tap alternative).
- Orientation: rotate both ways; sheets/modals fit 768px height.
- Line length ≤ ~75 characters for descriptions.

## Readability thresholds (tablet)
- Body ≥ 14px (16px preferred); nothing below 12px.

## Grey text strictness (tablet)
Moderate: subtitles that restate the title → remove; other explanations over ~20 words
→ ⓘ or accordion.

## Script: tabletChecks (cut text, label wraps, stretched rows)
```js
(()=>{const m=document.querySelector('main')||document.body,o=[];const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
[...m.querySelectorAll('*')].filter(e=>vis(e)&&e.children.length===0&&e.textContent.trim()&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible').slice(0,10).forEach(e=>o.push('cut: '+e.textContent.trim().slice(0,30)));
[...document.querySelectorAll('nav a,label,h2,h3,button')].filter(vis).forEach(e=>{const r=document.createRange();r.selectNodeContents(e);const n=new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size;if(n>2)o.push(n+' lines: '+e.textContent.trim().slice(0,30))});
return o.length?o:'ok'})()
```
