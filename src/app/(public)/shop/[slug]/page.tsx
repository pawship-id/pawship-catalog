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
  const shelf = findShelf(slug, "type") || findShelf(slug, "pick");
  return { title: shelf?.name || "Shop", alternates: { canonical: `/shop/${slug}` } };
}

/** A type or pick shelf from the etalase: /shop/costumes, /shop/new … (UI-002). */
export default async function ShelfPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shelf = findShelf(slug, "type") || findShelf(slug, "pick");
  if (!shelf) notFound();
  const products = await getShelfProducts(shelf);
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogView
        titleKey={`shelf.${shelf.slug}` as MessageKey}
        products={products}
        activeShelf={shelf.group === "type" ? shelf.slug : undefined}
        showTypeFilter={shelf.group !== "type"}
        typeIndex={shelf.group !== "type" ? await getTypeIndex() : undefined}
      />
    </Suspense>
  );
}
