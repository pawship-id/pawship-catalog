"use client";
import React, { useEffect, useState } from "react";
import ProductCard, { SkeletonCard } from "../product-card";
import { SectionHeader } from "../home/sections";
import { ProductData } from "@/lib/types/product";
import { getAll } from "@/lib/apiService";
import { hasTag } from "@/lib/helpers/product";
import { useCurrency } from "@/context/CurrencyContext";
import { visibleProducts } from "@/lib/helpers/product-filter";
import { shelfForCategory, shelfHref } from "@/lib/etalase";

/**
 * "You may also like" (UI-007, UI-009): an <h2>, same ProductCard as the
 * catalog, skeleton cards while loading. Same shelf first, best sellers next.
 */
export default function RelatedProduct({ selectedProduct }: { selectedProduct: ProductData }) {
  const [products, setProducts] = useState<ProductData[] | null>(null);
  const { userCountry, currency } = useCurrency();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await getAll<ProductData>("/api/public/products");
        const data = visibleProducts(response.data || [], userCountry, currency).filter((p) => p._id !== selectedProduct._id);
        const same = data.filter((p) => p.categoryId === selectedProduct.categoryId);
        const best = data.filter((p) => p.categoryId !== selectedProduct.categoryId && hasTag(p.tags, "best sellers").isFound);
        const rest = data.filter((p) => !same.includes(p) && !best.includes(p));
        if (alive) setProducts([...same, ...best, ...rest].slice(0, 10));
      } catch {
        if (alive) setProducts([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [selectedProduct._id, selectedProduct.categoryId, userCountry, currency]);

  if (products && products.length === 0) return null;

  const shelf = shelfForCategory(selectedProduct.categoryDetail?.name);

  return (
    <section className="mt-10">
      <SectionHeader title="You may also like" href={shelf ? shelfHref(shelf) : "/catalog"} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
        {products
          ? products.map((p, i) => <ProductCard key={p._id} product={p} className={i >= 4 ? "hidden lg:block" : undefined} />)
          : Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    </section>
  );
}
