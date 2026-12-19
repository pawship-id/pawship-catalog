import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/helpers";
import {
  GEO_HEADERS,
  LANG_COOKIE,
  PREF_MAX_AGE,
  REGION_COOKIE,
  decodeRegion,
  encodeRegion,
  regionForCountry,
} from "@/lib/region";

const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];
/** Set for one request when the region was detected (not chosen); the client shows a toast once. */
const REGION_AUTO_COOKIE = "pw_region_auto";

/**
 * LL-001: first visit → read the visitor's country from the host's geo header
 * and remember it in `pw_region` (+ default language in `pw_lang`).
 * Existing cookies are never overwritten: a choice made in the location or
 * language sheet wins.
 */
function withRegion(req: NextRequest, res: NextResponse) {
  if (!decodeRegion(req.cookies.get(REGION_COOKIE)?.value)) {
    const geo = GEO_HEADERS.map((h) => req.headers.get(h)).find(Boolean);
    // no header (localhost, other hosts): DEFAULT_COUNTRY or US as a guess ("f");
    // the browser then corrects it from the device time zone
    const region = geo ? regionForCountry(geo, "h") : regionForCountry(process.env.DEFAULT_COUNTRY, "f");
    const opts = { path: "/", maxAge: PREF_MAX_AGE, sameSite: "lax" as const };
    res.cookies.set(REGION_COOKIE, encodeRegion(region), opts);
    res.cookies.set(REGION_AUTO_COOKIE, region.country, { path: "/", maxAge: 300, sameSite: "lax" });
    // language follows a real detection only; after a guess ("f") the server
    // derives it from the region the browser settles on
    if (region.source === "h" && !req.cookies.get(LANG_COOKIE)) res.cookies.set(LANG_COOKIE, region.market === "ID" ? "id" : "en", opts);
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const needsAuthCheck = AUTH_PAGES.some((p) => pathname.startsWith(p)) || pathname.startsWith("/dashboard");

  // Guests may browse, keep a cart and a wishlist (UI-001). Sign-in is only
  // asked for at the checkout step (open question O-1), never as a redirect.
  if (needsAuthCheck) {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

    // already logged in → no login / register pages
    if (token && AUTH_PAGES.some((p) => pathname.startsWith(p))) {
      return NextResponse.redirect(new URL("/", req.url));
    }

    if (pathname.startsWith("/dashboard")) {
      if (!token) return NextResponse.redirect(new URL("/login", req.url));
      if (!isAdmin(token.role)) return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return withRegion(req, NextResponse.next());
}

export const config = {
  // every page, but not API routes, Next internals or files with an extension
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
