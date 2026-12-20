import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadPublicProductsByIds } from "@/lib/data/product";

/**
 * Products for the cart / buy-now lines in one request (review BO 19 Des, P1-6:
 * the cart sat on "Loading…" ~8 s while it fetched every line separately).
 * POST { ids: string[] } → same product shape as /api/public/products/[slug],
 * with reseller tier pricing for a logged-in reseller.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.map(String) : [];
    const session = await getServerSession(authOptions);
    const data = await loadPublicProductsByIds(ids, session?.user?.id);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.log(error, "function POST /api/public/cart-items/route.ts");
    return NextResponse.json({ success: false, message: "Failed to load cart products" }, { status: 400 });
  }
}
