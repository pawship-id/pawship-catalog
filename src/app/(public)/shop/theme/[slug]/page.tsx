import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogView, { CatalogSkeleton } from "@/components/catalog/catalog-view";
import { getShelfProducts, getTypeIndex } from "@/lib/data/storefront";
import type { MessageKey } from "@/lib/i18n/messages";
import { findShelf } from "@/lib/etalase";

// Rendered per request; the data itself is cached for 5 minutes
// (unstable_cache in lib/data/storefront), so pages stay fast without
// touching the database at build time.
export const dynamic = "force-dynamic";


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const shelf = findShelf(slug, "theme");
  return { title: shelf?.name || "Theme", alternates: { canonical: `/shop/theme/${slug}` } };
}

/** A theme shelf (seasonal collection): /shop/theme/christmas (UI-002). */
export default async function ThemePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shelf = findShelf(slug, "theme");
  if (!shelf) notFound();
  const products = await getShelfProducts(shelf);
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogView
        titleKey={`shelf.${shelf.slug}` as MessageKey}
        products={products}
        typeIndex={await getTypeIndex()}
        emptyHint="cat.season"
      />
    </Suspense>
  );
}
