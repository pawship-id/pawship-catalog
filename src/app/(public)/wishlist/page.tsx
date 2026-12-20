"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useFavorites } from "@/context/FavoritesContext";
import ProductCard, { SkeletonCard } from "@/components/product-card";
import { ProductData } from "@/lib/types/product";

/**
 * Wishlist (UI-001): open for guests (saved in the browser) and for
 * signed-in shoppers (saved to the account). Never redirects.
 */
export default function WishlistPage() {
  const { status } = useSession();
  const { favorites, isGuest } = useFavorites();
  const [products, setProducts] = useState<ProductData[] | null>(null);
  const idsKey = [...favorites].sort().join(",");

  useEffect(() => {
    if (status === "loading") return;
    let alive = true;
    (async () => {
      try {
        if (!isGuest) {
          const res = await fetch("/api/favorites");
          const data = await res.json();
          if (alive) setProducts(data.success ? data.data.map((f: any) => f.productId).filter(Boolean) : []);
        } else {
          const ids = idsKey ? idsKey.split(",") : [];
          // one request for all saved items (was one per item)
          const res = ids.length
            ? await fetch("/api/public/cart-items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) })
            : null;
          const list: ProductData[] = res?.ok ? (await res.json()).data || [] : [];
          if (alive) setProducts(list);
        }
      } catch {
        if (alive) setProducts([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, isGuest, idsKey]);

  const visible = (products || []).filter((p) => favorites.has(p._id));

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-2 lg:px-8 lg:pt-6">
      <div className="mb-4 flex items-baseline gap-2">
        <h1 className="font-display text-2xl font-extrabold text-ink lg:text-[32px]">Wishlist</h1>
        {products && <span className="text-sm font-semibold text-ink-3">{visible.length}</span>}
      </div>

      {isGuest && visible.length > 0 && (
        <p className="mb-4 text-[13px] text-ink-2">
          Saved on this device.{" "}
          <Link href="/login?callbackUrl=/wishlist" className="font-semibold text-coral-dark">
            Sign in
          </Link>{" "}
          to keep it on every device.
        </p>
      )}

      {!products ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-14 text-center">
          <h2 className="font-display text-xl font-extrabold text-ink">Nothing saved yet</h2>
          <p className="mt-1 text-sm text-ink-2">Tap the heart on any product to keep it here.</p>
          <Link href="/catalog" className="mt-5 inline-flex h-12 items-center rounded-full bg-coral px-6 text-[15px] font-bold text-white">
            Browse products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
          {visible.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
