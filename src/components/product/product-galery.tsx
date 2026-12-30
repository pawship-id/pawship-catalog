"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Heart, X } from "lucide-react";
import { useT } from "@/context/LanguageContext";
import ShareButton from "./share-button";
import { TagData } from "@/lib/types/tag";
import { VariantRow } from "@/lib/types/product";
import { isNewArrival } from "@/lib/helpers/product";
import { useFavorites } from "@/context/FavoritesContext";
import { cn } from "@/lib/utils";

interface MediaAsset {
  imageUrl: string;
  imagePublicId?: string;
  type: string;
}

interface ProductGalleryProps {
  productMedia: MediaAsset[];
  product: {
    _id?: string;
    productName: string;
    slug: string;
    tags: TagData[];
    createdAt: string | Date;
  };
  selectedVariant?: {
    selectedVariantDetail: VariantRow;
  };
}

/**
 * Product gallery (UI-008): 1:1, swipeable on phone/tablet with dots,
 * thumbnails on desktop, tap to open the full viewer. The first photo loads
 * eagerly (UI-003).
 */
export function ProductGallery({ productMedia: allMedia, product, selectedVariant }: ProductGalleryProps) {
  const t = useT();
  // Photos whose file no longer exists (Cloudinary 404) are left out.
  const [broken, setBroken] = useState<string[]>([]);
  const productMedia = (allMedia || []).filter((m) => !broken.includes(m.imageUrl));
  const drop = (url: string) => setBroken((b) => (b.includes(url) ? b : [...b, url]));
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const { isFavorite, toggleFavorite } = useFavorites();

  const variantImageUrl: string | undefined =
    typeof selectedVariant?.selectedVariantDetail?.image === "string"
      ? (selectedVariant.selectedVariantDetail.image as unknown as string)
      : selectedVariant?.selectedVariantDetail?.image?.imageUrl;

  const goTo = (i: number, smooth = true) => {
    const n = productMedia.length;
    const next = (i + n) % n;
    setIndex(next);
    const el = track.current;
    if (el) el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };

  // jump to the chosen variant's photo
  useEffect(() => {
    if (!variantImageUrl) return;
    const i = productMedia.findIndex((m) => m.imageUrl === variantImageUrl);
    if (i !== -1) goTo(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variantImageUrl]);

  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewer(false);
      if (e.key === "ArrowRight") goTo(index + 1, false);
      if (e.key === "ArrowLeft") goTo(index - 1, false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, index]);

  if (!productMedia.length) {
    return (
      <div className="mx-3 grid aspect-square place-items-center rounded-3xl bg-sand text-sm font-semibold text-ink-3 md:mx-0">
        {t("card.noPhoto")}
      </div>
    );
  }

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };

  const fav = product._id ? isFavorite(product._id) : false;
  const at = Math.min(index, productMedia.length - 1);
  const current = productMedia[at];
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/product/${product.slug}` : undefined;

  return (
    <div className="space-y-3">
      <div className="group relative mx-3 aspect-square overflow-hidden rounded-3xl bg-sand md:mx-0">
        <div ref={track} onScroll={onScroll} className="pw-scrollbar-none flex size-full snap-x snap-mandatory overflow-x-auto">
          {productMedia.map((m, i) => (
            <button
              type="button"
              key={m.imageUrl + i}
              onClick={() => setViewer(true)}
              aria-label={t("pd.openPhoto", { i: i + 1, n: productMedia.length })}
              className="relative size-full shrink-0 snap-center"
            >
              {m.type === "video" ? (
                <video src={m.imageUrl} muted loop playsInline autoPlay={i === at} className="size-full object-cover" />
              ) : (
                <Image
                  src={m.imageUrl}
                  onError={() => drop(m.imageUrl)}
                  alt={i === 0 ? product.productName : ""}
                  fill
                  priority={i === 0}
                  loading={i === 0 ? "eager" : "lazy"}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              )}
            </button>
          ))}
        </div>

        {isNewArrival(product.createdAt) && (
          <span className="pw-sticker pw-hop absolute left-3 top-3 z-10 !bg-white">{t("card.new")}</span>
        )}

        <div className="absolute right-2 top-2 z-10 flex gap-1">
          {product._id && (
            <button
              type="button"
              onClick={() => toggleFavorite(product._id!)}
              aria-pressed={fav}
              aria-label={fav ? t("pd.unsave") : t("pd.save")}
              className="grid size-11 place-items-center rounded-full bg-white/85"
            >
              <Heart className={cn("size-5", fav ? "fill-coral stroke-coral" : "stroke-ink")} strokeWidth={1.8} />
            </button>
          )}
          <div className="grid size-11 place-items-center rounded-full bg-white/85">
            <ShareButton url={shareUrl} />
          </div>
        </div>

        {productMedia.length > 1 && (
          <>
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
              {productMedia.map((_, i) => (
                <i key={i} className={cn("block h-1.5 rounded-[3px]", i === at ? "w-4 bg-white" : "w-1.5 bg-white/60")} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label={t("pd.prevPhoto")}
              className="absolute left-3 top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/80 opacity-0 group-hover:opacity-100 lg:grid"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label={t("pd.nextPhoto")}
              className="absolute right-3 top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/80 opacity-0 group-hover:opacity-100 lg:grid"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>

      {productMedia.length > 1 && (
        <div className="hidden grid-cols-6 gap-2 lg:grid">
          {productMedia.map((m, i) => (
            <button
              type="button"
              key={m.imageUrl + i}
              onClick={() => goTo(i)}
              aria-label={t("pd.showPhoto", { i: i + 1 })}
              className={cn(
                "relative aspect-square overflow-hidden rounded-xl bg-sand ring-2 ring-offset-2 ring-offset-cream",
                i === at ? "ring-coral" : "ring-transparent",
              )}
            >
              {m.type === "video" ? (
                <video src={m.imageUrl} muted className="size-full object-cover" />
              ) : (
                <Image src={m.imageUrl} onError={() => drop(m.imageUrl)} alt="" fill sizes="96px" className="object-cover" />
              )}
            </button>
          ))}
        </div>
      )}

      {viewer && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90" role="dialog" aria-modal="true" data-sheet-open="">
          <button type="button" onClick={() => setViewer(false)} aria-label={t("menu.close")} className="absolute right-3 top-3 z-10 grid size-11 place-items-center text-white">
            <X className="size-7" />
          </button>
          {productMedia.length > 1 && (
            <>
              <button type="button" onClick={() => goTo(index - 1, false)} aria-label={t("pd.prevPhoto")} className="absolute left-2 z-10 grid size-11 place-items-center text-white">
                <ChevronLeft className="size-8" />
              </button>
              <button type="button" onClick={() => goTo(index + 1, false)} aria-label={t("pd.nextPhoto")} className="absolute right-2 z-10 grid size-11 place-items-center text-white">
                <ChevronRight className="size-8" />
              </button>
            </>
          )}
          <div className="relative h-[80vh] w-full max-w-4xl">
            {current.type === "video" ? (
              <video src={current.imageUrl} controls autoPlay loop muted playsInline className="size-full object-contain" />
            ) : (
              <Image src={current.imageUrl} alt={product.productName} fill sizes="100vw" className="object-contain" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
