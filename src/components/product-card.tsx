"use client";
import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";
import { ProductData, VariantRow } from "@/lib/types/product";
import { useSession } from "next-auth/react";
import { useCurrency } from "@/context/CurrencyContext";
import { useT } from "@/context/LanguageContext";
import { useFavorites } from "@/context/FavoritesContext";
import { isNewArrival } from "@/lib/helpers/product";
import { titleCase } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: ProductData;
  onFavoriteToggle?: () => void;
  /** First-screen cards load eagerly (UI-003). */
  priority?: boolean;
  className?: string;
}

/**
 * ProductCard (UI-007): one link around photo + name + price, a separate 44px
 * heart button, 1:1 photo, "New" pill, Title-case 2-line name, price 15/700.
 * No add-to-cart here — sizes are picked on the product page.
 */
export default function ProductCard({ product, onFavoriteToggle, priority, className }: ProductCardProps) {
  const [busy, setBusy] = useState(false);
  const { currency, format, market } = useCurrency();
  const { data: session, status } = useSession();
  const t = useT();
  // LL-031: International guests / retail see that reseller prices exist. Someone who is
  // logged in is told how to get them, never to log in again (BO 30 Dec 2026).
  const showResellerLock = market === "INTL" && status === "unauthenticated";
  const showResellerApply = market === "INTL" && status === "authenticated" && session?.user?.role === "retail";
  const { isFavorite, toggleFavorite } = useFavorites();

  // A photo whose file is gone (Cloudinary 404) makes room for the product's next
  // photo; with none left the card says so instead of showing an empty box.
  const [broken, setBroken] = useState<string[]>([]);
  const drop = (url: string) => setBroken((b) => (b.includes(url) ? b : [...b, url]));
  const images = (product.productMedia || []).filter((m) => m.type === "image" && !broken.includes(m.imageUrl));
  const cover = images[0]?.imageUrl;
  const name = titleCase(product.productName);

  const variants: VariantRow[] = product.productVariantsData || [];
  const prices = variants
    .map((v) => v.price?.[currency])
    .filter((p: any): p is number => typeof p === "number" && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const hasRange = prices.length > 1 && Math.max(...prices) !== minPrice;

  const fav = isFavorite(product._id);

  const onHeart = async () => {
    if (busy) return;
    setBusy(true);
    await toggleFavorite(product._id);
    setBusy(false);
    onFavoriteToggle?.();
  };

  return (
    <div className={cn("group relative", className)}>
      <Link href={`/product/${product.slug}`} className="block text-ink no-underline outline-offset-4">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand">
          {!cover && <span className="absolute inset-0 grid place-items-center px-3 text-center text-xs font-semibold text-ink-3">{t("card.noPhoto")}</span>}
          {cover && (
            <Image
              key={cover}
              src={cover}
              onError={() => drop(cover)}
              alt={name}
              fill
              priority={priority}
              loading={priority ? "eager" : "lazy"}
              sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover transition-opacity duration-300"
            />
          )}
          {images[1] && (
            <Image
              key={images[1].imageUrl}
              src={images[1].imageUrl}
              onError={() => drop(images[1].imageUrl)}
              alt=""
              fill
              loading="lazy"
              sizes="(min-width: 1024px) 20vw, 1px"
              className="hidden object-cover opacity-0 transition-opacity duration-300 lg:block lg:group-hover:opacity-100"
            />
          )}
          {isNewArrival(product.createdAt) && (
            <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-[3px] text-xs font-bold text-ink">
              {t("card.new")}
            </span>
          )}
        </div>
        <div className="mt-2 line-clamp-2 text-sm font-semibold leading-[1.3]">{name}</div>
        <div className="mt-1 text-[15px] font-bold">
          {hasRange && <span className="mr-1 text-xs font-semibold text-ink-3">{t("common.from")}</span>}
          {format(minPrice)}
        </div>
        {showResellerLock && <div className="mt-0.5 text-xs font-extrabold text-[#1d4f91]">🔒 {t("card.resellerLock")}</div>}
      </Link>
      {showResellerApply && (
        <Link href="/reseller" className="mt-0.5 block text-xs font-extrabold text-[#1d4f91] underline-offset-2 hover:underline">
          {t("card.resellerApply")} ›
        </Link>
      )}
      <button
        type="button"
        data-fab-avoid
        onClick={onHeart}
        aria-pressed={fav}
        aria-label={t(fav ? "card.unsave" : "card.save", { name })}
        className="absolute right-1 top-1 grid size-11 place-items-center"
      >
        <Heart
          className={cn("size-5", fav ? "fill-coral stroke-coral" : "fill-white/85 stroke-ink", busy && "opacity-50")}
          strokeWidth={1.8}
        />
      </button>
    </div>
  );
}

/** Card-shaped placeholder with the stepped shimmer (UI-003). */
export function SkeletonCard() {
  return (
    <div aria-hidden className="block">
      <div className="pw-skeleton aspect-square rounded-2xl" />
      <div className="mt-2 h-3 rounded-md bg-[#F1E6E2]" />
      <div className="mt-2 h-3 w-2/5 rounded-md bg-[#F1E6E2]" />
    </div>
  );
}
