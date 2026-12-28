"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useFavorites } from "@/context/FavoritesContext";
import { useT } from "@/context/LanguageContext";
import ProductCard, { SkeletonCard } from "@/components/product-card";
import { ProductData } from "@/lib/types/product";

/**
 * Wishlist (UI-001): open for guests (saved in the browser) and for
 * signed-in shoppers (saved to the account). Never redirects.
 *
 * Shows a loading state until the saved list is known and its products are
 * loaded; "Nothing saved yet" only when the wishlist is really empty
 * (Pawship menu baru: it used to flash for 1–5 s before the products came in).
 */
export default function WishlistPage() {
  const t = useT();
  const { favorites, isGuest, ready } = useFavorites();
  const [products, setProducts] = useState<ProductData[] | null>(null);
  const [loading, setLoading] = useState(true);
  const idsKey = [...favorites].sort().join(",");

  // products already loaded, and for which visitor mode (guest / account)
  const loadedRef = useRef<{ guest: boolean; list: ProductData[] } | null>(null);

  useEffect(() => {
    if (!ready) return;
    const ids = idsKey ? idsKey.split(",") : [];
    const loaded = loadedRef.current && loadedRef.current.guest === isGuest ? loadedRef.current.list : null;
    const have = new Set((loaded || []).map((p) => p._id));
    const missing = ids.filter((id) => !have.has(id));

    // nothing new to fetch (e.g. a heart was removed on this page)
    if (loaded && missing.length === 0) {
      setLoading(false);
      return;
    }
    if (!ids.length) {
      loadedRef.current = { guest: isGuest, list: [] };
      setProducts([]);
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    (async () => {
      let list: ProductData[] = loaded || [];
      try {
        if (!isGuest) {
          const res = await fetch("/api/favorites");
          const data = await res.json();
          list = data.success ? data.data.map((f: any) => f.productId).filter(Boolean) : list;
        } else {
          // one request for the items not loaded yet
          const res = await fetch("/api/public/cart-items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: missing }),
          });
          const more: ProductData[] = res.ok ? (await res.json()).data || [] : [];
          list = [...list, ...more];
        }
      } catch {
        // keep what was already loaded
      }
      if (!alive) return;
      loadedRef.current = { guest: isGuest, list };
      setProducts(list);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [ready, isGuest, idsKey]);

  const visible = (products || []).filter((p) => favorites.has(p._id));
  // still finding out what is saved: never show the empty message yet
  const waiting = !ready || products === null || (loading && visible.length === 0);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-2 lg:px-8 lg:pt-6">
      <div className="mb-4 flex items-baseline gap-2">
        <h1 className="font-display text-2xl font-extrabold text-ink lg:text-[32px]">{t("wish.title")}</h1>
        {!waiting && <span className="text-sm font-semibold text-ink-3">{visible.length}</span>}
      </div>

      {isGuest && !waiting && visible.length > 0 && (
        <p className="mb-4 text-[13px] text-ink-2">
          {t("wish.guestNote")}{" "}
          <Link href="/login?callbackUrl=/wishlist" className="font-semibold text-coral-dark">
            {t("wish.signIn")}
          </Link>{" "}
          {t("wish.guestNote2")}
        </p>
      )}

      {waiting ? (
        <div role="status" aria-label={t("wish.loading")} className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: Math.min(Math.max(favorites.size, 2), 8) }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-14 text-center">
          <h2 className="font-display text-xl font-extrabold text-ink">{t("wish.empty")}</h2>
          <p className="mt-1 text-sm text-ink-2">{t("wish.emptyBody")}</p>
          <Link href="/catalog" className="mt-5 inline-flex h-12 items-center rounded-full bg-coral px-6 text-[15px] font-bold text-white">
            {t("wish.browse")}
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
