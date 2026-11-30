# Modern e-commerce design standard (expert lens)

How a senior e-commerce designer judges a Pawship screen. Judge **look, feel and
shopping experience**; don't reword copy unless asked (P-05). Recommend patterns,
never another shop's brand, photos or content (P-06).

A checklist finds bugs; this file is about whether the screen *sells*. Do both: the
measured checks (device files) and the design read below.

## A. Read the screen like a designer (first, per page)
Look at the first-screen screenshot for 5 seconds, then answer in the findings:
1. **Focal point.** What does the eye hit first? On a shop it should be the product
   (photo + name + price) or one clear offer with one button. A slogan baked into an
   image, a badge or a paragraph is a hierarchy finding.
2. **First-screen budget.** px before the first product or real content: announcement
   bar + header + hero. Over ~50% of the first screen on a phone before any product is
   a finding (a pawrent from Instagram wants products).
3. **Density.** How many products/useful items are visible on the first two screens?
   Phone catalog: 2 per row, 4–6 visible. Big empty bands and padding are findings.
4. **Rhythm.** Spacing values repeat (4/8/12/16/24/32/48). Random gaps make the shop
   feel homemade.
5. **Weight balance.** One accent per region (the brand coral/pink for the main
   button and sale); not three loud things fighting.
6. **Consistency of shape.** One radius family, one button height family, one card
   style, one section-title style.
7. **Feel.** Does it feel like a modern phone shop (sticky add-to-cart, sheets for
   filters/size chart, swipeable gallery, bottom-reachable actions) or a desktop
   template squeezed onto a phone?

## B. Score every page (1–5 each, in chat, not in the engineer report)
| Dimension | 5 looks like |
|---|---|
| Structure | Clear etalase/shelves, right section order, same names everywhere |
| Hierarchy | Product/price/main action obvious; one focal point |
| Density & space | Products in first screens; no dead space; no sideways scroll |
| Consistency | One radius, one button style, one type scale, one icon style |
| Trust | Real photos, reviews, shipping/returns/payment visible, human help |
| Readability | Body 14px+, contrast high, no text in images |
| Delight | Cute, on-brand details, small motion, friendly empty states |
Give the average and name the 1–2 dimensions dragging it down.

## C. The shopping journey (check every step, in order)
1. **Landing (home)**: what the shop sells + shelves (etalase) + best products within
   the first 1–2 screens; hero loads fast and is real HTML text, not a picture of words.
2. **Browse (menu/catalog)**: categories match the homepage and footer; filter by
   category, size, pet, price, collection; sort; result count; 2-col phone grid;
   pagination or "load more" clear; breadcrumbs or a page title.
3. **Product page**: swipeable gallery (photo on a pet), name, price in chosen
   currency, size/variant selector with stock per size, size chart with how-to-measure
   (in a sheet), qty, Add to cart (sticky on phone), wishlist, share, description,
   material/care, shipping & returns, reviews, related items ("complete the look").
4. **Add to cart**: requires size if needed; instant feedback (badge + toast or
   mini-cart drawer) with "View cart / Checkout".
5. **Cart**: photo, name, size, qty stepper, remove, subtotal, shipping estimate,
   currency, clear Checkout; empty-cart state with a way back to shelves.
6. **Checkout entry**: guest checkout or clear login requirement; payment methods shown;
   WhatsApp order route if the shop relies on it (and the two routes don't confuse).
7. **Trust pages**: About, FAQ, Payments, Stores, Contact, Reseller: reachable, short,
   current, consistent with each other.

## D. Design system targets (measure with the token script)
**Typography**
- One sans family for UI (headings may use one display family). Type scale 4–5 sizes
  per screen: section title 20–28px desktop / 18–22px phone; product name 14–16px;
  price 15–18px bold; body 14–16px; meta 12–13px; never below 12px.
- Product names in sentence/title case in grids (ALL CAPS in long grids is harder to
  read); keep one case everywhere.
- One near-black ink and at most two greys for text; nothing paler on pink/coral.

**Colour and surfaces**
- Brand coral/pink as the one accent: main buttons, sale, active states. Filled
  buttons need ≥4.5:1 contrast for their text (pale pink + white text fails).
- Light page, white or soft-tint cards; one shadow style or none.

**Shape and spacing**
- One radius family (e.g. 8px controls, 12–16px cards); 44px minimum tap; 48px main
  buttons on phone. Spacing scale 4/8/12/16/24/32/48; side gutter 16px phone, 24–32px
  tablet, frame-aligned desktop.

**Imagery**
- Consistent product photo ratio (1:1 or 4:5) and background in grids; real pets;
  no text baked into banners (can't translate, can't read on phone, bad for SEO);
  responsive images (WebP/AVIF, `srcset`), lazy below the fold, hero eager.
- Emoji in section titles (🐾) is a brand choice: use it consistently or not at all.

## E. Modern shop patterns (recommend these; flag their absence)
- **Etalase**: shelf chips/tiles on home (Category · Collection · New · Best seller ·
  Back in stock · Sale · By size), same shelves in the menu, catalog filters and footer.
- Phone header: logo, search, cart; menu as a full-height sheet with shelves; currency
  in the menu or footer, not taking header space.
- Catalog: sticky filter/sort bar on phone opening a sheet; active filter chips;
  result count; "load more".
- Product page: sticky bottom "Add to cart" on phone; size chips with sold-out state;
  size chart sheet; delivery estimate; reviews with photos.
- Mini-cart drawer after add; free-shipping progress if offered.
- Skeletons shaped like cards while loading; never "Loading…" text alone.
- WhatsApp help as one floating button that never covers content or buttons.
- Social proof that looks alive (no "0" counters), with dates.

## F. Mobile-web gotchas (every review)
- Instagram/TikTok in-app browsers: no hover, smaller viewport, toolbar covers bottom
  ~50px: sticky bars need `env(safe-area-inset-bottom)` and `100dvh`.
- Inputs ≥16px (iOS zoom); `inputmode` for phone/qty.
- Floating buttons (WhatsApp) must not cover add-to-cart, prices or the last row.
- `theme-color` meta; favicon and share image (og:image) set; title/description per page.

## Scripts
Design tokens:
```js
(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};const all=[...document.querySelectorAll('body *')].filter(vis);const cnt=a=>{const m={};a.forEach(x=>m[x]=(m[x]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0]+' ×'+x[1]).join(' | ')};const tx=all.filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()));const ctl=[...document.querySelectorAll('button,a,input,select')].filter(vis);return {font:cnt(tx.map(e=>getComputedStyle(e).fontFamily.split(',')[0])),sizes:cnt(tx.map(e=>getComputedStyle(e).fontSize+'/'+getComputedStyle(e).fontWeight)),colors:cnt(tx.map(e=>getComputedStyle(e).color)),bodyBg:getComputedStyle(document.body).backgroundColor,controls:cnt(ctl.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return e.tagName+' h'+Math.round(r.height)+' r'+(parseFloat(s.borderRadius)>100?'pill':s.borderRadius)+' fs'+s.fontSize})),radii:cnt(all.map(e=>getComputedStyle(e).borderRadius).filter(r=>r!=='0px')),gaps:cnt(all.map(e=>getComputedStyle(e).gap).filter(g=>g!=='normal')),fixed:all.filter(e=>['fixed','sticky'].includes(getComputedStyle(e).position)).map(e=>{const r=e.getBoundingClientRect();return e.tagName+' top'+Math.round(r.top)+' h'+Math.round(r.height)+' w'+Math.round(r.width)}).slice(0,6)}})()
```

First-screen budget (layers above the first product):
```js
(()=>{const vh=innerHeight;const out=[];[...document.querySelectorAll('header,nav,section,[class*=banner],[class*=hero],[class*=announcement]')].forEach(e=>{const r=e.getBoundingClientRect();if(r.height>20&&r.top<vh&&r.top>=-1)out.push(e.tagName+'.'+String(e.className).slice(0,25)+' top'+Math.round(r.top)+' h'+Math.round(r.height))});const firstProd=[...document.querySelectorAll('a[href*="/product"],[class*=product]')].map(e=>e.getBoundingClientRect().top+scrollY).filter(t=>t>0).sort((a,b)=>a-b)[0];return {vh,firstProductAt:firstProd?Math.round(firstProd):'none',layers:out.slice(0,10)}})()
```

Image audit (P-13; run after scrolling to the bottom so lazy images load; reload with
`?nocache=<n>` first for honest timings):
```js
(()=>{const res=performance.getEntriesByType('resource');const kb=e=>e?Math.round((e.encodedBodySize||e.decodedBodySize||e.transferSize)/1024):null;const rows=[...document.images].filter(i=>i.currentSrc).map(i=>{const e=res.find(r=>r.name===i.currentSrc);const r=i.getBoundingClientRect();return{kb:kb(e),ms:e?Math.round(e.duration):null,nat:i.naturalWidth+'x'+i.naturalHeight,shown:Math.round(r.width)+'x'+Math.round(r.height),tooBig:i.naturalWidth>2.2*r.width&&r.width>0,lazy:i.loading,opt:/_next\/image|f_auto|q_auto/.test(i.currentSrc),src:i.currentSrc.slice(-70)}});const css=res.filter(r=>r.initiatorType==='css'&&/\.(png|jpe?g|webp|gif)/i.test(r.name)).map(r=>kb(r)+'KB css-bg '+r.name.slice(-60));const slowApi=res.filter(r=>/api/.test(r.name)&&r.duration>1000).map(r=>r.name.slice(-50)+' '+Math.round(r.duration)+'ms');return{count:rows.length,notOptimized:rows.filter(r=>!r.opt).length,tooBig:rows.filter(r=>r.tooBig).length,firstScreenLazy:rows.filter(r=>r.lazy==='lazy'&&parseInt(r.shown)>200).length,biggest:rows.filter(r=>r.kb).sort((a,b)=>b.kb-a.kb).slice(0,6).map(r=>r.kb+'KB '+r.ms+'ms '+r.nat+' shown '+r.shown+' '+r.src),cssBackgrounds:css,slowApi}})()
```

Floating-button overlap (WhatsApp vs buttons/prices):
```js
(()=>{const f=[...document.querySelectorAll('body *')].filter(e=>getComputedStyle(e).position==='fixed'&&e.getBoundingClientRect().width<120&&e.getBoundingClientRect().height>30);const hits=[];f.forEach(b=>{const r=b.getBoundingClientRect();document.querySelectorAll('button,a,[class*=price]').forEach(x=>{if(b.contains(x)||x.contains(b))return;const q=x.getBoundingClientRect();if(q.width&&q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)hits.push((x.innerText||x.tagName).trim().slice(0,25))})});return hits.length?hits:'ok'})()
```
