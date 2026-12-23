import { NextRequest, NextResponse } from "next/server";
import { EBOOK_PRICE, OFFER_COOKIE, newOfferEnd, offerActive, readOffer } from "@/lib/ebook";
import { setOfferCookie } from "@/lib/ebook-server";

/**
 * GET /api/public/ebook/offer?seen=<ms> → this visitor's end of the Rp 49.000
 * offer. The first call starts the 24 hours and keeps the end time in a
 * signed, httpOnly cookie; later calls return the same time, so the page and
 * the server always show the same price. `seen` is the end time the page kept
 * in localStorage (may only make the offer shorter).
 */
export async function GET(req: NextRequest) {
  const now = Date.now();
  let ends = readOffer(req.cookies.get(OFFER_COOKIE)?.value);
  const fresh = !ends;
  if (!ends) ends = newOfferEnd(now, req.nextUrl.searchParams.get("seen"));

  const res = NextResponse.json(
    {
      success: true,
      data: {
        offer_ends_at: new Date(ends).toISOString(),
        offer_ends_ms: ends,
        active: offerActive(ends, now),
        price: offerActive(ends, now) ? EBOOK_PRICE.today : EBOOK_PRICE.normal,
        price_today: EBOOK_PRICE.today,
        price_normal: EBOOK_PRICE.normal,
        server_now: now,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
  if (fresh) setOfferCookie(res, ends);
  return res;
}

