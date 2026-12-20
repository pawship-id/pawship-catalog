import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { loadPublicProduct } from "@/lib/data/product";
import ProductDetail from "@/components/product/product-detail";

/**
 * Product page (UI-001, UI-008, UI-011). Review BO 19 Des (P1-6): the product
 * is loaded on the server, so the HTML already has the name, price, sizes and
 * main photo: no skeleton, no second round trip from the phone.
 */
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getServerSession(authOptions);
  const product = await loadPublicProduct(slug, session?.user?.id).catch(() => null);
  if (!product) notFound();
  return <ProductDetail initialProduct={product} />;
}
