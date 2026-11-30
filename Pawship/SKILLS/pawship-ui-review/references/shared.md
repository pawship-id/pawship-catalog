# Shared rules and device-agnostic criteria

Applies to every mode. Device files only add to this; they never override it.

## Who you are reviewing for
- **Pawrents** (pet owners), mostly in Indonesia, plus buyers in Singapore, Hong Kong,
  Canada and elsewhere (the site sells worldwide and shows reviews from abroad).
- Most arrive **on a phone from Instagram, TikTok or WhatsApp**, often inside the
  in-app browser, on mobile data. Many decide in seconds and leave if the page is slow,
  blank or confusing. Some browse on a laptop; resellers compare many products.
- They shop by **pet**: type (dog/cat), size and breed, then style/occasion
  (costume, everyday, festive, matching "couple" sets). Size fit is the biggest worry.
- They need **trust** before paying a small, unknown brand: real photos, reviews,
  clear price in their currency, shipping cost and time, how to pay, returns/exchange,
  a human to ask (WhatsApp).
- **Resellers** want pricing, minimum order and how to join without hunting.
- **Admin** (later, P-10): shop staff managing products, stock and orders.
- Judge every screen by: "Can a pawrent on a phone understand this in 3 seconds, find
  their pet's size and get it into the cart?"
- **Scroll less, read less:** short blocks, no wall of text, the answer on top (P-04).

## Setup and safety
- Default target: https://pawship.id (or the URL/page the user gives).
- Use the built-in browser. Set the viewport with resize_window (presets "mobile" /
  "tablet", or width+height); re-apply it whenever it resets; reset to "desktop" when
  finished. If the pane is hidden, the page may not paint: ask the user to show it.
- **Read-only shopper.** Never log in, register, subscribe, submit a form (contact,
  reseller, newsletter), send a WhatsApp message, place an order or pay. Opening menus,
  filters, sorting, size charts, product pages and galleries is fine.
- **Cart test (the only exception):** adding one item to the cart to check feedback and
  the cart page is allowed; remove it afterwards and say so. Go to the checkout page
  only to look; never fill in personal data or press the final order/pay button.
- Accept only necessary cookies if a banner appears.

## Per-page procedure (every mode)
1. Screenshot the first screen, wait for lazy content (3–5s), scroll the whole page
   with screenshots, then open the interactive parts (menu, filters, sort, variant
   pickers, size chart, gallery, tabs, accordions, quick view).
2. Run the measurement script (below) at the current viewport.
3. Shared pass (once per page, any viewport): grey-text script, link check, data
   cross-checks (price, stock, counts), copy, consistency, feedback.
4. Check the console for errors (read_console_messages, onlyErrors) and failed requests.
5. Critique against the categories below plus the device file. Cite what you actually
   saw. Never invent an issue you didn't observe.

## Device-agnostic categories (scope: All sizes, judged once)

**1. Information structure and etalase** (owner's top complaint, P-11/P-12)
- Site map: list today's menu, homepage sections, footer links, catalog categories and
  URLs; flag every place the same shelf has a different name or a shelf exists in one
  place but not another (e.g. homepage "Shirt / Dress" vs footer "Basic / Costume").
- Etalase: are products grouped into clear shelves (category, collection/theme, new,
  best seller, back in stock, sale, pet size)? Can a shopper see them at a glance?
- Page purpose: one main job per page; sections in the order a shopper needs them.
- Findability: can a shopper find a product by category, search and filter, know where
  they are (breadcrumb, page title, active menu) and get back?
- Every link goes somewhere real (no dead icons, no "#", no typos in URLs).

**2. Product information**
- Product name, price, sizes, colours, stock, materials, care, size chart with how to
  measure, real photos (on a pet, several angles), shipping and returns all present and
  easy to find on the product page; key facts above the fold on a phone.
- Card info in lists: photo, name, price, rating/badge only if meaningful; no
  "Add to cart" that skips the size choice silently.

**3. Price, currency and data consistency**
- Price shown the same on card, product page, cart and checkout; currency matches the
  switcher; IDR shown in Rupiah format (Rp 125.000), USD as $16.00; no mixed currencies.
- Counts agree ("Showing 1–25 of 126", category counts, cart badge).
- Sale/compare-at prices, stock labels ("Back in stock", "Sold out") are true.

**4. Consistency**
- Same component looking different on different pages (buttons, cards, chips, badges,
  headings, section titles, empty states); same action named differently; one emoji
  or icon style; one heading style.

**5. Trust and conversion**
- Reviews: real, attributable, linked to products where possible; counts that look
  empty ("0 views", "0 likes") hurt trust.
- Shipping, payment methods, returns/exchange, contact visible before checkout.
- Up-to-date details (copyright year, live social links, working WhatsApp).
- Reseller programme: benefit, price level, minimum order, how to join, clear.

**6. Visual design and readability** (thresholds per device file)
- Contrast (pale pink buttons with white text, grey on pink), text baked into images,
  too many font sizes/weights/colours, visual noise, ALL-CAPS product names in long lists.

**7. States**
- Loading (skeletons vs blank space vs "Loading…" text; how long), empty states
  (empty cart, no search results, empty wishlist), errors, 404 page.

**8. Speed and effort**
- Taps from Instagram link → product in cart. Slow first paint (blank hero), layout
  jumps, huge images, carousels that hide products.
- Shortcuts shoppers expect: search, filter by size/category, sort, WhatsApp help,
  share product.

**9. Accessibility basics**
- Alt text, icon-only buttons with labels, focus visible, colour not the only signal,
  page has one H1, sensible heading order, `lang` attribute matches the language shown.

**10. Grey helper text audit**
- Collect grey/secondary sentences with the grey-text script; per size decide Show /
  Remove / Move to ⓘ. Don't reword unless asked. Flag subtitles that restate the title,
  paragraphs over ~15 words, truncated descriptions ending in "…".

**11. Action feedback**
- Add to cart, wishlist, currency switch, size select, filter apply, sort: what does the
  shopper see right after? Standard: clear confirmation within 1s (cart badge updates +
  toast or mini-cart), buttons show a loading state and can't double-add, errors say
  what to do. Test only add-to-cart (then remove) and wishlist toggle-then-untoggle if
  no login is needed; mark the rest "not tested (would change data)".

## Severity
- 🔴 Blocker: shopper can't find, choose a size, add to cart or trust the shop enough to buy.
- 🟠 Major: noticeably slows or confuses; fix soon.
- 🟡 Minor: polish, consistency, small friction.

## Scope tags
`Mobile` (<768) · `Tablet` (768–1023) · `Desktop` (≥1024) · `All sizes`.
Bugs (data, links, feedback, errors) are always `All sizes`.

## Scripts

Measurement (any viewport):
```js
(()=>{const W=innerWidth;const root=document.querySelector('main')||document.body;const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};return {vw:W,vh:innerHeight,h:document.documentElement.scrollHeight,screens:+(document.documentElement.scrollHeight/innerHeight).toFixed(1),pageOverflow:document.documentElement.scrollWidth>W,wide:[...new Set([...root.querySelectorAll('*')].filter(e=>vis(e)&&e.getBoundingClientRect().right>W+2&&!e.closest('[class*=swiper],[class*=carousel],[class*=slick],[class*=embla]')).map(e=>e.tagName+'.'+String(e.className).slice(0,35)))].slice(0,4),smallTap:[...document.querySelectorAll('a,button,input,select')].filter(e=>vis(e)&&e.getBoundingClientRect().height<44).map(e=>(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,25)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).slice(0,15),smallFont:[...new Set([...document.querySelectorAll('body *')].filter(e=>vis(e)&&[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<12).map(e=>getComputedStyle(e).fontSize+' '+e.innerText.trim().slice(0,25)))].slice(0,10),inputFont:[...new Set([...document.querySelectorAll('input,select,textarea')].filter(vis).map(i=>getComputedStyle(i).fontSize))],h1:[...document.querySelectorAll('h1')].map(h=>h.innerText.trim().slice(0,40)),noAlt:[...document.images].filter(i=>!i.alt).length}})()
```

Links (dead icons, empty hrefs, typos):
```js
(()=>{const a=[...document.querySelectorAll('a')];return {noHref:a.filter(x=>!x.getAttribute('href')||x.getAttribute('href')==='#').map(x=>(x.innerText||x.getAttribute('aria-label')||x.innerHTML.slice(0,40)).trim().slice(0,40)),iconsNotLinks:[...document.querySelectorAll('footer svg, footer i')].filter(s=>!s.closest('a,button')).length,internal:[...new Set(a.map(x=>x.getAttribute('href')).filter(h=>h&&h.startsWith('/')))]}})()
```

Grey text (handles `color(srgb …)` and `rgb(…)`):
```js
(()=>{const rgb=c=>{let m=(c.match(/[\d.]+/g)||[]).map(Number);if(c.startsWith('color('))m=m.slice(0,3).map(x=>x*255);else m=m.slice(0,3);return m};const isGrey=c=>{const[r,g,b]=rgb(c);if(r==null)return false;const L=0.299*r+0.587*g+0.114*b;return L>70&&L<200&&Math.max(r,g,b)-Math.min(r,g,b)<40};return [...new Set([...document.querySelectorAll('p, span, small, div, label, li')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width)return false;if(![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim().length>15))return false;return isGrey(getComputedStyle(e).color)}).map(e=>e.innerText.trim().replace(/\s+/g,' ')).filter(t=>t.split(' ').length>=5).map(t=>t.split(' ').length+'w | '+t.slice(0,200)))]})()
```

Speed (run on a fresh, uncached load: navigate with a `?nocache=<n>` query):
```js
(()=>{const n=performance.getEntriesByType('navigation')[0];const lcp=performance.getEntriesByType('largest-contentful-paint').pop();const r=performance.getEntriesByType('resource');return {ttfb:Math.round(n.responseStart),dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),lcp:lcp?Math.round(lcp.startTime):'n/a',reqs:r.length,imgs:r.filter(x=>x.initiatorType==='img').length,bigImgs:r.filter(x=>x.encodedBodySize>300000).map(x=>x.name.slice(-60)+' '+Math.round(x.encodedBodySize/1024)+'KB').slice(0,8)}})()
```

Feedback watcher (run before pressing an action, read `window.__added` after):
```js
window.__added=[];new MutationObserver(ms=>ms.forEach(m=>{m.addedNodes.forEach(n=>{const t=(n.innerText||n.textContent||'').trim();if(t)window.__added.push(t.slice(0,120))});if(m.type==='characterData')window.__added.push('~'+m.target.textContent.trim().slice(0,120))})).observe(document.body,{childList:true,subtree:true,characterData:true});
```
