import { NextRequest, NextResponse } from "next/server";
import { getAllProducts } from "@/lib/data/storefront";
import { hasTag } from "@/lib/helpers/product";

/**
 * "You may also like" candidates for one product (review BO 19 Des, P1-6 and
 * loading-report fix 3): the product page used to download the whole catalog
 * (~700 KB) for 4–10 cards. This returns up to `limit` light cards from the
 * cached storefront list: same category first, then best sellers, then the rest.
 * The browser still applies the visitor's country / currency filter.
 *
 * GET /api/public/products/related?id=<productId>&limit=24
 */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get("limit")) || 24, 1), 48);
  try {
    const all = await getAllProducts();
    const self = all.find((p) => p._id === id);
    const others = all.filter((p) => p._id !== id);
    const same = self ? others.filter((p) => p.categoryId === self.categoryId) : [];
    const best = others.filter((p) => !same.includes(p) && hasTag(p.tags, "best sellers").isFound);
    const rest = others.filter((p) => !same.includes(p) && !best.includes(p));
    const data = [...same, ...best, ...rest].slice(0, limit);
    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    console.log(error, "function GET /api/public/products/related/route.ts");
    return NextResponse.json({ success: false, message: "Failed to fetch related products" }, { status: 400 });
  }
}
