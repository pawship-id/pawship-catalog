import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadPublicProduct } from "@/lib/data/product";

interface Context {
  params: Promise<{ slug: string }>;
}

// GET: one product by slug or id (+ reseller tier pricing for a logged-in reseller)
export async function GET(req: NextRequest, { params }: Context) {
  try {
    const { slug } = await params;
    const session = await getServerSession(authOptions);
    const data = await loadPublicProduct(slug, session?.user?.id);
    if (!data) {
      return NextResponse.json({ success: false, message: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data, message: "Data product has been fetch" }, { status: 200 });
  } catch (error) {
    console.log(error, "function GET /api/public/products/[slug]/route.ts");
    return NextResponse.json({ success: false, message: "Failed to fetch product by ID" }, { status: 400 });
  }
}
