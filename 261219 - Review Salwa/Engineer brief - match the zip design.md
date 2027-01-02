# Pawship customer app: engineer brief to match the approved design

**Date:** 19 Dec 2026
**Reviewed:** https://pawship-catalog-git-development-pawships-projects.vercel.app/ (branch `development`), phone size 375×812, English and Bahasa Indonesia, Indonesia and International (Singapore).
**Source of truth:** `pawship-customer-app.zip`
- `assets/landing-login-clothes-stop-motion.html`: before login (landing, location, login, sign-up, clothes → cart)
- `assets/p1-stop-motion-demos.html`: after login (home, pets, booking, hotel, rewards, share card, shop for the pet)
- `Loyalty and Membership Scheme/`: points, tiers, leaderboard (the PDF wins if anything disagrees)
- `references/03-p1-pawrent-experience.md`: the rules behind every screen

Open the two HTML files in a browser and press play: every scene shows the exact screen, text and order of taps. **Build the screens as shown there. If something can't be built, ask before changing it.**

---

## 1. Summary

The **shop side (before login)** is close to the design: landing, location/currency sheet, language switch, login step 1, catalog and product page all follow the zip. Good work there.

The **main part of the app is missing**. The zip is a *pet-first* app: after login the pawrent sees their pets, membership, next groom, rewards and can book. On the current build, all of that returns **404**, there is **no bottom navbar**, and **"Book a groom" just opens WhatsApp**. Today it is a clothes shop with a nicer landing page, not the app in the zip.

---

## 2. What already matches (keep)

- Indonesia landing: hero "Everything for your pet, in one place", Rp 25.000 new-customer banner, Services list (Grooming, Membership, Pet hotel, Pick-up & drop-off), New drop, "Been to Pawship before?" card
- International landing: "Handmade in Indonesia" hero, reseller banner, 🔒 reseller price, Reseller program block
- Location sheet: auto-detected country, Indonesia / International, HK$ / S$ / US$
- Language switch EN ⇄ ID: the landing translates fully
- Login step 1: WhatsApp number, number tidy-up hint, "no details until verified"; new number → "Let's create your account" (name + email)
- Catalog: count, Filter, Sort, type chips, wishlist ♡, "from" price
- Product page: category, name, price, Type + Size chips + Size guide (on products with variants), texture/opening, Description / Shipping & returns / Custom size / 🔒 Reseller, You may also like, sticky price + Add to cart
- Add-to-cart sheet with "No account needed · pay or confirm on WhatsApp"

---

## 3. What to fix

### P0: must have (this is what the app is for)

**P0-1. Build the logged-in app.** These routes return 404 today: `/pets`, `/book`, `/rewards`, `/ranks`, `/hotel`, `/membership`, `/me`, `/<pet>` (referral page). Build these screens from `p1-stop-motion-demos.html`:

| Screen (id in the HTML) | What it must show |
|---|---|
| Logged-in home (`home`) | Hi Sarah 👋 + tier badge + paw points · Add to home screen + Turn on reminders · **My pets row** (Mochi, Bento, ＋) · **Pet's day** (meals, walk, meds, vaccine due) · **Next up** (next groom, pick-up time, Confirmed/Requested) · Rewards (pet card with quota left, stamps x/10, streak) · **Shop for Mochi** (reorder, categories) · Pawship Hotel tile |
| Pet page (`pet`) | Photo, name, breed, age, weight, size · personality tags · profile % · tabs **About / Food / Health / Sizes** · Share button |
| Share card (`card`, `ig`) | 9:16 Instagram Story card (stats recap) · Instagram / WhatsApp / Save · referral link `pawship.id/<pet>` (friend Rp 25.000 off first groom, sharer +100 pts). Never show medical or address info |
| Booking (`svc` → `when` → `done`) | Pet → service **priced for that pet's size/coat**, "Free · 2 left" when covered by membership → store / home → date + **real free times** → pick-up switch with zone price → "Booked, **waiting for the shop to confirm**" |
| Groom day (`live`, `after`) | Status steps (picked up → arrived → bath → styling → ready) · before/after photo + groomer note · stamp + points · Book again |
| Hotel request (`hotel`, `hotelok`) | Pick pets, dates, care plan pulled from the pet profile, "Price confirmed by our team" → "Request sent, we'll WhatsApp you within 1 hour" |
| Rewards (`rewards`) | Tier + points (worth Rp …), next tier nudge, stamp card per pet, groom streak, pet cards (quotas), "No membership yet" for pets without one |
| Leaderboard (`lb`) | Top Dogs / Most active / Top Pawrents, store battle, prizes, privacy note. See `Pawship Leaderboard Recognition Prototype.html` |
| Shop for the pet (`shop`, `snacks`) | "Shopping for Mochi / Bento", usuals + reorder, "fits Mochi" size tick, allergy filter ("Hides beef") |

**P0-2. Add the floating bottom navbar.** Today there is a hamburger menu only.
- Indonesia: **Home · Pets · Book (raised coral ＋) · Shop · Ranks**. Before login, Pets / Book / Ranks open the log-in sheet.
- International: **Home · Shop · ♡ Wishlist · Cart · Account** (no grooming, hotel or ranks abroad).
- Inside catalog → product → cart: hide the navbar, show the sticky price + Add to cart bar instead.
- The hamburger can stay on desktop, but the phone must use the navbar.

**P0-3. Finish login after the email code** (not tested in this review: no code was sent). Must follow `lg3` → `lg4` → `lgok` / `lg5` → `lgnew`:
- Registered number → "**Welcome back, Sarah! We found Mochi and Bento**" with the membership card → logged-in home. Pets come from Buloo by WhatsApp number. Never an empty "no pets" screen for a returning customer.
- New number → verify WhatsApp (or "Later, let me shop first") → "Meet your pet" (name + dog/cat) → "Kopi's profile is ready" + Rp 25.000 voucher.

**P0-4. Fix product data.**
- **Rp 0 / $0.00 prices**: Pilot Bip, Singapore Airlines Bip, Yoship Bip. A product without a price must not be shown (or must show "Price on request").
- **Broken photos**: Moana & Maui (catalog + product page), category tiles **Basics** and **Sets** are empty boxes.
- **Counts disagree**: home says "See all 99", catalog says "94", the design and pawship.id have 129 products. Show all live products and use one count.
- **Suspicious price**: Argentina Bip "from Rp 23.900" (others are Rp 169.000+). Check the variant price.

### P1: should fix before showing customers

**P1-1. Home "Book a groom" and service tiles.**
- "Book a groom" opens WhatsApp today. It must open the booking flow (or the log-in sheet if not logged in).
- The 4 Services tiles (Grooming, Membership, Pet hotel, Pick-up) are not tappable. Each should open its page / booking / log-in.

**P1-2. Indonesia shop categories.** The Indonesia landing must show **Clothes · Food · Snacks · Care · Accessories · Toys** (design `lhome`). The clothing types (Shirts & Dresses, Bibs & Collars…) belong on the International landing and inside the catalog.

**P1-3. Location switch doesn't refresh.** After choosing Indonesia + Save, the page kept the International content and "Prices in S$" until a reload. Re-render immediately; the "Prices in …" label must follow the currency.

**P1-4. Product page sizes.**
- Cathay Pacific Bip shows "**from** Rp 199.000" in the catalog but **no size chips** on the product page, and the cart then says **"Variant: XS"** that the customer never picked. Wrong sizes get shipped this way. Every product with variants must show the size chips; Add to cart stays off until a size is picked.
- Stock / pre-order must appear **after** a size is picked ("📦 Pick a size to see stock"), as in `pd`.
- Typo: "ships in 7 - 10 Days weeks" → "ships in 7–10 days".

**P1-5. Cart.**
- Add "**Log in to earn paw points**" under Checkout (design `pd` cart sheet) for guests.
- Country is "Select your country" while the visitor is set to Indonesia: pre-fill from the location.
- The cart page sits on "Loading… please wait" for about 8 seconds.

**P1-6. Speed.** Product pages and the cart take 5–8 s before content shows (blank / spinner). See `references/loading-report.md`: product page must not sit on a skeleton; cache product data, don't block the page on the full catalog.

### P2: polish

- Location pill shows "📍 Rp"; design shows "📍 ID · Rp" / "🌏 HK$".
- A dark round button floats on the right edge mid-screen over content on every page. If it is the Vercel preview toolbar, ignore; if it is ours, remove or move it.
- For logged-in pawrents: pre-pick the size from the pet ("Size S fits Mochi") on product pages (the reason to log in).

---

## 4. Acceptance checklist (test on a phone, 375 px wide, EN and ID)

- [ ] Indonesia visitor sees the bottom navbar Home · Pets · Book ＋ · Shop · Ranks; International sees Home · Shop · Wishlist · Cart · Account
- [ ] Tapping Pets / Book / Ranks before login opens the log-in sheet
- [ ] Log in with a registered test number → "Welcome back … We found <pets>" → logged-in home with pets row, Next up, membership quotas, stamps, streak, points
- [ ] Pet page with About / Food / Health / Sizes; Share makes a 9:16 card with `pawship.id/<pet>`
- [ ] Book a groom end to end: price for this pet's size, "Free · x left" for members, real free times, pick-up price, ends on "waiting for the shop to confirm"
- [ ] Hotel request ends on "Request sent, we'll WhatsApp you"
- [ ] Rewards and Leaderboard pages open with real numbers from the loyalty ledger
- [ ] No product shows Rp 0; no broken photo; one product count everywhere
- [ ] Every product with sizes shows size chips; Add to cart stays off until a size is picked; the cart shows the size the customer picked
- [ ] Switching location updates the page and currency label at once
- [ ] Guest cart shows "Log in to earn paw points"
- [ ] Product page and cart show content in under 2 s on 4G
- [ ] Every screen has both English and Bahasa Indonesia text

## 5. Questions for the engineer

1. Was the logged-in part (Pets, Book, Rewards, Hotel) left out on purpose, or not started yet? Please share a date for it.
2. Can the app read Buloo pets, membership quotas and free groomer slots through an API today? If not, what is missing?
3. Is the email code + WhatsApp verify (`lg3`, `lg4`) built? Please share a test number we can log in with.
