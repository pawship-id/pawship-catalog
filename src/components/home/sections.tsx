"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MessageKey } from "@/lib/i18n/messages";
import { ChevronRight } from "lucide-react";
import ProductCard from "@/components/product-card";
import { useCurrency } from "@/context/CurrencyContext";
import { useT } from "@/context/LanguageContext";
import { visibleProducts } from "@/lib/helpers/product-filter";
import { cldUrl } from "@/lib/helpers/storefront";
import { REVIEWS } from "@/lib/data/reviews";
import type { HomeData, ShelfTile } from "@/lib/data/storefront";
import { usePrefersReducedMotion } from "@/components/site/motion";
import { cn } from "@/lib/utils";

/** SectionHeader (UI-005): title 22px + optional "See all". */
export function SectionHeader({ title, href, linkLabel, aside }: { title: string; href?: string; linkLabel?: string; aside?: string }) {
  const t = useT();
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="font-display text-[22px] font-extrabold tracking-[-.01em] text-ink lg:text-[26px]">{title}</h2>
      {href && (
        <Link href={href} className="flex min-h-11 items-center text-sm font-semibold text-coral-dark">
          {linkLabel || t("common.seeAll")}
        </Link>
      )}
      {!href && aside && <span className="text-xs font-bold text-coral-dark">{aside}</span>}
    </div>
  );
}

const PICK_KEY: Record<string, MessageKey> = { new: "shelf.new", best: "shelf.best-sellers", restock: "shelf.back-in-stock", sale: "shelf.sale" };
const TILE_BG = ["bg-white", "bg-sky", "bg-mint", "bg-white", "bg-sky", "bg-mint"];

/**
 * Shop by type (UI-002): 3×2 photo tiles on phone, 6 in a row on tablet,
 * white tiles with a 52px photo on desktop. Names come from the etalase.
 */
/** A photo deleted from Cloudinary (404): show the plain tile, not a broken-image icon. */
const hideBroken = (e: { currentTarget: HTMLImageElement }) => {
  e.currentTarget.style.visibility = "hidden";
};
/** …also when it failed before React was ready to hear onError. */
const hideIfBroken = (img: HTMLImageElement | null) => {
  if (img?.complete && img.currentSrc && !img.naturalWidth) img.style.visibility = "hidden";
};

export function ShopByType({ tiles, title, aside }: { tiles: ShelfTile[]; title?: string; aside?: string }) {
  const tx = useT();
  return (
    <section className="mx-auto mt-7 max-w-[1200px] px-4 lg:px-8">
      <div className="lg:hidden">
        <SectionHeader title={title || tx("home.shopByType")} aside={aside} />
      </div>
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6 lg:hidden">
        {tiles.map((t, i) => (
          <Link key={t.slug} href={t.href} className="flex min-h-11 flex-col items-center gap-1.5 text-center text-[13px] font-semibold text-ink">
            <div className={cn("aspect-square w-full overflow-hidden rounded-[20px]", TILE_BG[i])}>
              {t.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cldUrl(t.image, 220, { square: true })} onError={hideBroken} ref={hideIfBroken} alt="" loading="lazy" className="size-full object-cover" />
              )}
            </div>
            {tx(`shelf.${t.slug}` as MessageKey)}
          </Link>
        ))}
      </div>
      <div className="hidden grid-cols-6 gap-4 lg:grid">
        {tiles.map((t) => (
          <Link key={t.slug} href={t.href} className="flex items-center gap-3 rounded-[18px] bg-white p-2.5 text-sm font-bold text-ink hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]">
            {t.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cldUrl(t.image, 120, { square: true })} onError={hideBroken} ref={hideIfBroken} alt="" loading="lazy" className="size-[52px] rounded-xl object-cover" />
            )}
            {tx(`shelf.${t.slug}` as MessageKey)}
          </Link>
        ))}
      </div>
    </section>
  );
}

/**
 * Fresh picks (UI-002/UI-005): segmented [New][Best][Restock][Sale] switching
 * a grid of 4 products (5 on desktop). Cards pop in one by one (UI-013).
 */
export function FreshPicks({ picks, total, title }: { picks: HomeData["picks"]; total: number; title?: string }) {
  const { userCountry, currency } = useCurrency();
  const t = useT();
  const available = picks
    .map((p) => ({ ...p, products: visibleProducts(p.products, userCountry, currency) }))
    .filter((p) => p.products.length > 0);
  const [active, setActive] = useState(available[0]?.key);
  const [frame, setFrame] = useState(0);
  const reduced = usePrefersReducedMotion();
  const current = available.find((p) => p.key === active) || available[0];

  if (!current) return null;

  const choose = (key: string) => {
    setActive(key);
    setFrame((f) => f + 1);
  };

  return (
    <section className="mx-auto mt-7 max-w-[1200px] px-4 lg:px-8">
      <SectionHeader title={title || t("home.freshPicks")} href={current.key === "new" ? "/catalog" : current.href} linkLabel={current.key === "new" && total ? `${t("common.seeAll")} ${total}` : undefined} />
      {available.length > 1 && (
        <div role="tablist" aria-label="Fresh picks" className="mb-3.5 grid gap-0.5 rounded-full bg-white p-1 md:max-w-[480px]" style={{ gridTemplateColumns: `repeat(${available.length}, 1fr)` }}>
          {available.map((p) => (
            <button
              key={p.key}
              role="tab"
              aria-selected={p.key === current.key}
              onClick={() => choose(p.key)}
              className={cn(
                "h-10 whitespace-nowrap rounded-full text-[13px] font-semibold",
                p.key === current.key ? "bg-ink text-white" : "text-ink-2",
              )}
            >
              {t(PICK_KEY[p.key] ?? "shelf.new")}
            </button>
          ))}
        </div>
      )}
      <div key={`${current.key}-${frame}`} className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
        {current.products.slice(0, 5).map((p, i) => (
          <PopIn key={p._id} index={i} reduced={reduced} className={i === 4 ? "hidden lg:block" : undefined}>
            <ProductCard product={p} />
          </PopIn>
        ))}
      </div>
    </section>
  );
}

/** One-time stepped "pop" as a card lands (rotate + lift, then settle). */
function PopIn({ index, reduced, className, children }: { index: number; reduced: boolean; className?: string; children: React.ReactNode }) {
  const [tf, setTf] = useState(reduced ? "" : `rotate(${(index % 2 ? 1 : -1) * 3}deg) translateY(-6px)`);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setTf(""), 120 + index * 140);
    return () => clearTimeout(t);
  }, [index, reduced]);
  return (
    <div className={className} style={{ transform: tf }}>
      {children}
    </div>
  );
}

/** Review strip (UI-005): dark card, one quote at a time, stepped swap, dots. */
export function ReviewStrip() {
  const [k, setK] = useState(0);
  const [tilt, setTilt] = useState(0);
  const reduced = usePrefersReducedMotion();
  const shown = REVIEWS.slice(0, 5);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setK((v) => (v + 1) % shown.length);
      setTilt((Math.random() * 2 - 1) * 1);
    }, 2600);
    return () => clearInterval(id);
  }, [reduced, shown.length]);

  const r = shown[k];
  return (
    <section className="mx-auto mt-7 max-w-[1200px] px-4 lg:px-8">
      <div className="relative min-h-[150px] rounded-3xl bg-ink p-5 text-white lg:p-8" style={{ transform: `rotate(${tilt}deg)` }} aria-live="polite">
        <div className="text-sm tracking-[2px] text-butter" aria-label="5 out of 5 stars">★★★★★</div>
        <q className="pw-boil my-2.5 mb-3 block font-display text-[19px] font-semibold leading-[1.25] lg:text-[26px]">{r.quote}</q>
        <div className="text-[13px] text-[#CFC6C4]">
          @{r.who} · {r.where}
        </div>
        <div className="absolute bottom-5 right-5 flex gap-1.5">
          {shown.map((_, i) => (
            <button
              key={i}
              aria-label={`Review ${i + 1}`}
              onClick={() => setK(i)}
              className="grid h-6 place-items-center"
            >
              <i className={cn("block h-1.5 rounded-[3px]", i === k ? "w-4 bg-white" : "w-1.5 bg-[#5d5452]")} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Reseller row (UI-005). */
export function ResellerRow({ image }: { image?: string }) {
  return (
    <section className="mx-auto mt-7 max-w-[1200px] px-4 pb-24 lg:px-8 lg:pb-16">
      <SectionHeader title="Sell Pawship" />
      <Link href="/reseller" className="flex items-center gap-3 rounded-[20px] bg-white p-3 text-ink">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cldUrl(image, 144, { square: true })} alt="" loading="lazy" className="size-[72px] rounded-[14px] object-cover" />
        )}
        <div className="flex-1">
          <b className="text-[15px]">Reseller program</b>
          <div className="text-[13px] text-ink-2">Up to 30% off · from 10 pcs</div>
        </div>
        <ChevronRight className="size-[18px]" strokeWidth={2} />
      </Link>
    </section>
  );
}
