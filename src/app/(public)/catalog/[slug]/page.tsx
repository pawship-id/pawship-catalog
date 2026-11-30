import { notFound, permanentRedirect } from "next/navigation";
import { shelfForLegacyCategorySlug } from "@/lib/data/storefront";
import { shelfHref } from "@/lib/etalase";

/** Old category URLs (/catalog/custome, /catalog/bibs%2Fcollar …) → etalase shelf (UI-002). */
export default async function LegacyCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shelf = await shelfForLegacyCategorySlug(slug);
  if (shelf) permanentRedirect(shelfHref(shelf));
  notFound();
}
