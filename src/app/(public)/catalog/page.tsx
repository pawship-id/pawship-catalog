import { Suspense } from "react";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import CatalogView, { CatalogSkeleton } from "@/components/catalog/catalog-view";
import {
  getAllProducts,
  getCollectionProducts,
  shelfForLegacyCategorySlug,
  getTypeIndex,
} from "@/lib/data/storefront";
import { THEME_SHELVES, normaliseName, shelfHref } from "@/lib/etalase";

// Rendered per request; the data itself is cached for 5 minutes
// (unstable_cache in lib/data/storefront), so pages stay fast without
// touching the database at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "All products" };

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * /catalog — all products (UI-006). Old query links are sent to the etalase
 * shelf URLs (UI-002): ?filter=new-arrivals, ?category=…, ?collection=….
 */
export default async function CatalogPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));

  if (one("filter") === "new-arrivals") permanentRedirect("/shop/new");

  const category = one("category");
  if (category) {
    const shelf = await shelfForLegacyCategorySlug(category);
    if (shelf) permanentRedirect(shelfHref(shelf));
  }

  const collection = one("collection");
  if (collection) {
    const theme = THEME_SHELVES.find((s) => s.slug === collection || s.collections?.includes(normaliseName(collection)));
    if (theme) permanentRedirect(shelfHref(theme));
    const col = await getCollectionProducts(collection);
    if (col) {
      return (
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogView title={col.name} products={col.products} typeIndex={await getTypeIndex()} />
        </Suspense>
      );
    }
  }

  const products = await getAllProducts();
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogView titleKey="menu.allProducts" products={products} typeIndex={await getTypeIndex()} />
    </Suspense>
  );
}
