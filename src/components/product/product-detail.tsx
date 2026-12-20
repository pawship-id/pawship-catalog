"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ChevronRight, Download, Minus, Plus } from "lucide-react";
import ErrorPublicPage from "@/components/error-public-page";
import PricingDisplay from "@/components/product/product-pricing";
import RelatedProduct from "@/components/product/related-product";
import { ProductGallery } from "@/components/product/product-galery";
import BottomSheet from "@/components/site/bottom-sheet";
import LoginGate from "@/components/site/login-gate";
import { useT } from "@/context/LanguageContext";
import SizeGuide from "@/components/site/size-guide";
import { getById } from "@/lib/apiService";
import { ProductData, VariantRow } from "@/lib/types/product";
import { enrichProduct, formatLeadTime, hasPriceIn, variantPrice } from "@/lib/helpers/product";
import { useCurrency } from "@/context/CurrencyContext";
import { useCartUI } from "@/context/CartUIContext";
import { filterProductsByCountry } from "@/lib/helpers/product-filter";
import { getQuantityInCart, readLines, writeLines } from "@/lib/helpers/cart-storage";
import { shelfForCategory, shelfHref, sortSizes } from "@/lib/etalase";
import { extractFacts, titleCase, waLink, WA_RESELLER } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

type Selected = {
  selectedVariantTypes: Record<string, string>;
  selectedVariantDetail: VariantRow;
};

const isSizeAttr = (name: string) => /size|ukuran/i.test(name);

/**
 * Product page (UI-001, UI-008, UI-011).
 * Phone/tablet: sticky buy bar at the bottom. Desktop: gallery left, buy box
 * right, sticky while the description scrolls. Guests can add to cart.
 */
export default function ProductDetail({ initialProduct }: { initialProduct?: ProductData | null }) {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();

  const { currency, userCountry, format } = useCurrency();
  const { data: session } = useSession();
  const { notifyAdded } = useCartUI();

  // P1-6: the server sends the product with the page; the browser only fetches
  // it again when it wasn't sent (or after login changes reseller pricing).
  const [product, setProduct] = useState<ProductData | null>(initialProduct ?? null);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);

  const [picked, setPicked] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);
  const t = useT();
  // "Size S fits Mochi" (03-p1 §7, review BO P2): the logged-in pawrent's pets with a size
  const [petSizes, setPetSizes] = useState<{ name: string; size: string }[]>([]);
  const autoPicked = useRef(false);
  useEffect(() => {
    if (!session?.user?.id) return;
    fetch("/api/public/pets")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => b?.success && setPetSizes(b.data.filter((p: any) => p.size).map((p: any) => ({ name: p.name, size: p.size }))))
      .catch(() => {});
  }, [session?.user?.id]);

  useEffect(() => {
    if (initialProduct && (initialProduct.slug === slug || initialProduct._id === slug)) return;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await getById<ProductData>("/api/public/products", slug);
        if (response.data) setProduct(response.data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const variants = useMemo(() => product?.productVariantsData || [], [product]);
  const enriched = useMemo(() => (product ? enrichProduct(product, currency) : null), [product, currency]);
  const attributes: Record<string, string[]> = useMemo(() => {
    const raw = enriched?.attributes || {};
    return Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [k, isSizeAttr(k) ? sortSizes(v as string[]).map((s) => (v as string[]).find((o) => o.toUpperCase() === s) || s) : (v as string[])]),
    );
  }, [enriched]);
  const attrNames = Object.keys(attributes);
  const sizeAttr = attrNames.find(isSizeAttr);
  const preOrder = product?.preOrder?.enabled;

  const isAvailable = (attr: string, value: string) =>
    variants.some(
      (v) =>
        v.attrs[attr] === value &&
        Object.entries(picked).every(([a, val]) => a === attr || !val || v.attrs[a] === val) &&
        variantPrice(v, currency) > 0 &&
        (v.stock > 0 || preOrder),
    );

  // Attributes the shopper still has to pick: only those the remaining variants
  // actually have (e.g. "Custom hat" has a Type but no Size).
  const requiredAttrs = useMemo(() => {
    const rest = variants.filter((v) => Object.entries(picked).every(([a, val]) => !val || v.attrs[a] === val));
    return attrNames.filter((a) => rest.some((v) => v.attrs[a] != null));
  }, [variants, picked, attrNames]);

  // Review BO 19 Des (P1-4): never fall back to the first variant when the
  // product has options: the shopper must pick (no silent "Variant: XS").
  const variant: VariantRow | null = useMemo(() => {
    if (!attrNames.length) return variants.length === 1 ? variants[0] : null;
    if (requiredAttrs.some((a) => !picked[a])) return null;
    return variants.find((v) => attrNames.every((a) => (requiredAttrs.includes(a) ? v.attrs[a] === picked[a] : v.attrs[a] == null))) || null;
  }, [variants, picked, attrNames, requiredAttrs]);

  const selected: Selected | undefined = variant ? { selectedVariantTypes: picked, selectedVariantDetail: variant } : undefined;

  const pick = (attr: string, value: string) => {
    setNotice(null);
    setQuantity(1);
    setPicked((prev) => {
      const next = { ...prev };
      if (prev[attr] === value) delete next[attr];
      else next[attr] = value;
      return next;
    });
  };

  // pre-pick the size of the first pet it fits, once, unless the shopper picked already
  const sizeValues = sizeAttr ? attributes[sizeAttr] || [] : [];
  const fitFor = (value?: string) => (value ? petSizes.find((p) => p.size.toUpperCase() === value.toUpperCase()) : undefined);
  useEffect(() => {
    if (autoPicked.current || !sizeAttr || !petSizes.length || picked[sizeAttr]) return;
    const value = sizeValues.find((v) => fitFor(v) && isAvailable(sizeAttr, v));
    if (!value) return;
    autoPicked.current = true;
    setPicked((prev) => (prev[sizeAttr] ? prev : { ...prev, [sizeAttr]: value }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [petSizes, sizeAttr, sizeValues.join(",")]);

  if (loading) return <ProductSkeleton />;
  if (error) return <ErrorPublicPage errorMessage={error} />;
  if (!product || !enriched) return <ErrorPublicPage errorMessage="Page Not Found" />;

  const isReseller = session?.user.role === "reseller";
  const name = titleCase(product.productName);
  const shelf = shelfForCategory(product.categoryDetail?.name);
  const categoryLabel = shelf?.name || titleCase(product.categoryDetail?.name);
  // Price follows every level already picked (e.g. Color + Boy/Girl): each variant
  // has its own price, so narrow the range as soon as one option is chosen.
  const matching = variants.filter((v) => Object.entries(picked).every(([a, val]) => !val || v.attrs[a] === val));
  const matchingPrices = matching.map((v) => variantPrice(v, currency)).filter((p) => p > 0);
  const rangeMin = matchingPrices.length ? Math.min(...matchingPrices) : enriched.minPrice;
  const rangeMax = matchingPrices.length ? Math.max(...matchingPrices) : enriched.maxPrice;
  const unitPrice: number = variant ? variantPrice(variant, currency) : rangeMin;
  // P0-4: no price in this currency (e.g. only HK$) → "Price on request", never "Rp 0"
  const noPrice = !hasPriceIn(product, currency) || (!!variant && unitPrice <= 0);
  const showFrom = !variant && rangeMax > rangeMin;
  const facts = extractFacts(product.productDescription);
  const media = [...(product.productMedia || []), ...(enriched.variantImages || [])].filter(
    (img): img is { imageUrl: string; imagePublicId: string; type: string } => !!img.imageUrl && !!img.imagePublicId && !!img.type,
  );
  const firstImage = media.find((m) => m.type === "image")?.imageUrl;

  const missing = requiredAttrs.find((a) => !picked[a]);
  const outOfStock = !!variant && !preOrder && quantity > variant.stock;
  const disabled = noPrice || !variant || outOfStock;
  const ctaLabel = noPrice
    ? "Price on request"
    : missing
      ? `Pick a ${missing.toLowerCase()}`
      : outOfStock
        ? variant!.stock > 0
          ? `Only ${variant!.stock} in stock`
          : "Out of stock"
        : "Add to cart";
  const chosenLine = attrNames.map((a) => picked[a] && `${a === sizeAttr ? "Size " : ""}${picked[a]}`).filter(Boolean).join(" · ");

  /**
   * Stock line, same rules as the API / checkout: stock is per variant, pre-order is per
   * product (preOrder.enabled + leadTime).
   *  - stock > 0            → ready, show how many
   *  - stock 0 + pre-order  → pre-order with lead time
   *  - stock 0, no pre-order → not available (chip is disabled)
   *  - qty above stock + pre-order → split: N ready now, rest pre-order
   */
  const leadTime = formatLeadTime(product.preOrder?.leadTime);
  const lead = leadTime ? `ships in ${leadTime}` : "made to order";
  const READY = { dot: "bg-mint shadow-[0_0_0_3px_#E2F5EA]" };
  const PRE = { dot: "bg-butter shadow-[0_0_0_3px_#FFF1CC]" };
  const OUT = { dot: "bg-coral shadow-[0_0_0_3px_#FCE9E4]" };
  const stockLine = (): { dot: string; text: string } | null => {
    if (noPrice) return null;
    if (variant) {
      if (variant.stock > 0) {
        if (quantity <= variant.stock) return { ...READY, text: `In stock · ${variant.stock} pcs · ships in 1–3 days` };
        if (preOrder) return { ...PRE, text: `${variant.stock} ready now · ${quantity - variant.stock} on pre-order (${lead})` };
        return { ...OUT, text: `Only ${variant.stock} pcs in stock` };
      }
      return preOrder ? { ...PRE, text: `Pre-order · ${lead}` } : { ...OUT, text: "Out of stock" };
    }
    // P1-4: stock / pre-order only once a size is picked (design `pd`)
    if (sizeAttr && requiredAttrs.includes(sizeAttr) && !picked[sizeAttr]) return { dot: "bg-line", text: "📦 Pick a size to see stock" };
    // options not all picked yet: describe the variants that still match
    const ready = matching.filter((v) => v.stock > 0);
    if (!matching.length) return null;
    if (ready.length === matching.length) return { ...READY, text: "In stock · ships in 1–3 days" };
    if (!ready.length) return preOrder ? { ...PRE, text: `Pre-order · ${lead}` } : { ...OUT, text: "Out of stock" };
    return preOrder
      ? { ...READY, text: "Some options ready, others on pre-order" }
      : { ...READY, text: "In stock in some options" };
  };
  /** Small pre-order dot on an option whose matching variants have no stock but can be pre-ordered. */
  const isPreOrderOnly = (attr: string, value: string) => {
    if (!preOrder) return false;
    const cands = variants.filter(
      (v) => v.attrs[attr] === value && Object.entries(picked).every(([a, val]) => a === attr || !val || v.attrs[a] === val),
    );
    return cands.length > 0 && cands.every((v) => v.stock <= 0);
  };
  const stock = stockLine();

  /** Stock gate shared by both CTAs. No login needed (UI-001). */
  const resolvePurchasable = (): VariantRow | null => {
    if (!variant) {
      setNotice(missing ? `Pick a ${missing.toLowerCase()} first.` : null);
      return null;
    }
    if (!preOrder) {
      const inCart = getQuantityInCart(variant._id);
      if (inCart + quantity > variant.stock) {
        const remaining = variant.stock - inCart;
        setNotice(
          remaining <= 0
            ? `You already have all ${variant.stock} in your cart.`
            : `You already have ${inCart} in your cart — you can add ${remaining} more.`,
        );
        return null;
      }
    }
    setNotice(null);
    return variant;
  };

  const handleAddToCart = () => {
    const v = resolvePurchasable();
    if (!v) return;
    const lines = readLines("cart");
    const existing = lines.findIndex((l) => l.variantId === v._id);
    const qty = quantity;
    if (existing !== -1) {
      lines[existing].quantity += qty;
      writeLines("cart", lines);
    } else {
      writeLines("cart", [{ variantId: v._id, productId: product._id, quantity: qty }, ...lines]);
    }
    setQuantity(1);
    notifyAdded(
      {
        name,
        image: v.image?.imageUrl || firstImage,
        detail: `${chosenLine ? chosenLine + " · " : ""}Qty ${qty}`,
        price: format((v.price?.[currency] || 0) * qty),
      },
      galleryRef.current,
    );
  };

  const handleBuyNow = () => {
    const v = resolvePurchasable();
    if (!v) return;
    writeLines("buynow", [{ productId: product._id, variantId: v._id, quantity }]);
    router.push("/buy-now");
  };

  const handleDownloadBulkTemplate = async () => {
    try {
      // loaded on demand: keeps ~150kB of xlsx out of the product page (UI-003)
      const XLSX = await import("xlsx");
      const response = await fetch("/api/public/products");
      const { data: allProducts } = await response.json();
      const list = filterProductsByCountry(allProducts || [], userCountry);
      if (!list.length) {
        setNotice("No products available for your country.");
        return;
      }
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet([]);
      XLSX.utils.sheet_add_aoa(worksheet, [["Currency", "SGD/IDR/USD/HKD"]], { origin: "A1" });
      XLSX.utils.sheet_add_aoa(worksheet, [["Product Link", "Product Name", "Product Category", "Variant", "SKU", "Price (before discount)", "Qty"]], { origin: "A3" });
      let row = 4;
      list.forEach((prod: ProductData) => {
        const link = `${window.location.origin}/product/${prod.slug}`;
        const vs = prod.productVariantsData || [];
        vs.forEach((v, i) => {
          XLSX.utils.sheet_add_aoa(
            worksheet,
            [[i === 0 ? link : "", i === 0 ? prod.productName : "", i === 0 ? prod.categoryDetail?.name || "" : "", Object.values(v.attrs || {}).join(" / ") || "-", v.sku || "", v.price?.[currency] || 0, 0]],
            { origin: `A${row}` },
          );
          if (i === 0) {
            const cell = `A${row}`;
            worksheet[cell] = { ...(worksheet[cell] || {}), l: { Target: link }, v: link };
          }
          row++;
        });
        if (vs.length > 1) {
          const start = row - vs.length;
          worksheet["!merges"] = worksheet["!merges"] || [];
          [0, 1, 2].forEach((c) => worksheet["!merges"]!.push({ s: { r: start - 1, c }, e: { r: row - 2, c } }));
        }
      });
      worksheet["!cols"] = [{ wch: 50 }, { wch: 30 }, { wch: 20 }, { wch: 20 }, { wch: 15 }, { wch: 25 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(workbook, worksheet, "Bulk Order");
      XLSX.writeFile(workbook, `Bulk_Order_Template_${new Date().toISOString().split("T")[0]}.xlsx`);
    } catch (e) {
      console.error("Error downloading template:", e);
      setNotice("Could not download the template. Please try again.");
    }
  };

  const qtyStepper = (
    <div className="flex items-center justify-between">
      <span className="text-sm font-bold text-ink">Quantity</span>
      <div className="flex items-center rounded-full bg-white shadow-[inset_0_0_0_1px_var(--color-line)]">
        <button type="button" aria-label="Fewer" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} className="grid size-11 place-items-center disabled:opacity-40">
          <Minus className="size-4" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          value={quantity}
          aria-label="Quantity"
          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
          className="w-10 bg-transparent text-center text-[15px] font-bold [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" aria-label="More" onClick={() => setQuantity((q) => q + 1)} className="grid size-11 place-items-center">
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="pb-8" data-wa-product={name}>
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-0 md:px-4 md:pt-4 lg:grid-cols-2 lg:gap-12 lg:px-8 lg:pt-6">
        <div ref={galleryRef}>
          <ProductGallery
            product={{ _id: product._id, productName: name, slug: product.slug, tags: product.tags || [], createdAt: product.createdAt }}
            productMedia={media}
            selectedVariant={selected}
          />
          <div className="hidden lg:block">
            <Accordions product={product} isReseller={isReseller} loggedIn={!!session?.user} onBulk={handleDownloadBulkTemplate} />
          </div>
        </div>

        {/* buy box (sticky on desktop) */}
        <div className="p-4 md:px-0 lg:sticky lg:top-[124px] lg:self-start lg:p-0">
          {shelf ? (
            <Link href={shelfHref(shelf)} className="text-xs font-bold uppercase tracking-[.06em] text-coral-dark">
              {categoryLabel}
            </Link>
          ) : (
            <p className="text-xs font-bold uppercase tracking-[.06em] text-coral-dark">{categoryLabel}</p>
          )}
          <h1 className="mb-2 mt-1.5 font-display text-[26px] font-extrabold leading-[1.1] tracking-[-.01em] text-ink lg:text-[34px]">{name}</h1>

          {isReseller && selected ? (
            <PricingDisplay selectedVariant={selected} moq={product.moq} productId={product._id} resellerPricing={product.resellerPricing} />
          ) : (
            <div className="text-xl font-bold text-ink">
              {noPrice ? (
                <span>Price on request</span>
              ) : (
                <>
                  {showFrom && <span className="mr-1 text-sm font-semibold text-ink-3">from</span>}
                  {format(unitPrice)}
                </>
              )}
            </div>
          )}

          {attrNames.map((attr) => {
            const isSize = attr === sizeAttr;
            return (
              <div key={attr}>
                <div className="mb-2 mt-[18px] flex items-center justify-between text-sm font-bold text-ink">
                  <span>
                    <span className="capitalize">{attr}</span>
                    {picked[attr] && <span className="ml-1.5 font-medium text-ink-2">{picked[attr]}</span>}
                    {isSize && fitFor(picked[attr]) && (
                      <span className="ml-2 rounded-full bg-[#E2F5EA] px-2 py-0.5 text-xs font-bold text-[#1F7A4D]">
                        {t("pd.fits", { size: picked[attr], name: fitFor(picked[attr])!.name })}
                      </span>
                    )}
                  </span>
                  {isSize && (
                    <button type="button" onClick={() => setGuideOpen(true)} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-coral-dark">
                      Size guide <ChevronRight className="size-[18px]" strokeWidth={2} />
                    </button>
                  )}
                </div>
                <div className={cn("gap-2", isSize ? "grid grid-cols-5 lg:grid-cols-6" : "flex flex-wrap")}>
                  {attributes[attr].map((value) => {
                    const on = picked[attr] === value;
                    const ok = isAvailable(attr, value);
                    const pre = ok && isPreOrderOnly(attr, value);
                    return (
                      <button
                        type="button"
                        key={value}
                        disabled={!ok}
                        aria-pressed={on}
                        aria-label={pre ? `${value}, pre-order` : undefined}
                        title={pre ? "Pre-order" : undefined}
                        onClick={() => pick(attr, value)}
                        className={cn(
                          "relative h-11 rounded-xl px-3 text-sm font-semibold",
                          on ? "bg-coral text-white" : "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]",
                          !ok && "cursor-not-allowed text-ink-3 line-through opacity-50",
                        )}
                      >
                        {value}
                        {pre && <i aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-butter" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {attrNames.some((a) => attributes[a].some((v) => isAvailable(a, v) && isPreOrderOnly(a, v))) && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
              <i aria-hidden className="block size-1.5 rounded-full bg-butter" /> Pre-order
            </p>
          )}
          {stock && (
            <div role="status" className="mt-3 flex items-center gap-2 text-[13px] text-ink-2">
              <i className={cn("block size-2 shrink-0 rounded-full", stock.dot)} />
              {stock.text}
            </div>
          )}

          <div className="mt-4">{qtyStepper}</div>

          {facts.length >= 2 && (
            <div className="mt-[18px] grid grid-cols-2 gap-2">
              {facts.map((f) => (
                <div key={f.label} className="rounded-[14px] bg-white px-3 py-2.5">
                  <small className="block text-xs font-semibold text-ink-3">{f.label}</small>
                  <b className="text-sm font-bold text-ink">{f.value}</b>
                </div>
              ))}
            </div>
          )}

          {/* in-page CTAs: desktop gets both, phone/tablet only "Buy now" (Add to cart lives in the buy bar) */}
          <div className="mt-5 grid gap-2 lg:grid-cols-2">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={disabled}
              className="hidden h-12 items-center justify-center rounded-full bg-coral px-5 text-[15px] font-bold text-white active:scale-[.97] disabled:bg-[#E9D9D5] disabled:text-ink-2 lg:inline-flex"
            >
              {ctaLabel}
            </button>
            {!isReseller && (
              <button
                type="button"
                onClick={handleBuyNow}
                disabled={disabled}
                className="inline-flex h-12 items-center justify-center rounded-full bg-sand px-5 text-[15px] font-bold text-ink disabled:opacity-50"
              >
                Buy now
              </button>
            )}
          </div>
          {noPrice && (
            <a
              href={waLink(`Hi Pawship, what is the price of ${name}?\n\n${typeof window !== "undefined" ? window.location.href : ""}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-coral-dark underline underline-offset-4"
            >
              Ask the price on WhatsApp
            </a>
          )}
          {notice && (
            <p role="status" className="mt-2 text-[13px] font-semibold text-coral-dark">
              {notice}
            </p>
          )}

          <div className="lg:hidden">
            <Accordions product={product} isReseller={isReseller} loggedIn={!!session?.user} onBulk={handleDownloadBulkTemplate} />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-4 lg:px-8">
        <RelatedProduct selectedProduct={product} />
      </div>

      {/* sticky buy bar — phone + tablet (UI-008) */}
      <div data-buybar className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-white px-4 pt-3 shadow-[0_-8px_24px_rgba(60,30,25,.08)] [padding-bottom:max(20px,env(safe-area-inset-bottom))] lg:hidden">
        <div className="shrink-0">
          <b className="block text-[17px] text-ink">{noPrice ? "Price on request" : format(unitPrice * (variant ? quantity : 1))}</b>
          <span className="text-xs text-ink-2">{chosenLine || (missing ? `Pick a ${missing.toLowerCase()}` : "")}</span>
        </div>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={disabled}
          className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-coral px-5 text-[15px] font-bold text-white active:scale-[.97] disabled:bg-[#E9D9D5] disabled:text-ink-2"
        >
          {ctaLabel}
        </button>
      </div>
      <div className="h-24 lg:hidden" aria-hidden />

      <BottomSheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Size guide"
        desktop="modal"
        labelledBy="size-guide-title"
        className="bg-cream"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-bold text-white"
          >
            {sizeAttr && picked[sizeAttr] ? `Choose ${picked[sizeAttr]}` : "Done"}
          </button>
        }
      >
        <SizeGuide
          selected={sizeAttr ? picked[sizeAttr] : undefined}
          sizes={sizeAttr ? attributes[sizeAttr] : undefined}
          onPick={
            sizeAttr
              ? (s) => {
                  const value = attributes[sizeAttr].find((v) => v.toUpperCase() === s);
                  if (value && isAvailable(sizeAttr, value) && picked[sizeAttr] !== value) pick(sizeAttr, value);
                }
              : undefined
          }
        />
      </BottomSheet>
    </div>
  );
}

/**
 * Accordions (UI-008): Description · Shipping & returns · Custom size · Reseller.
 * LL-032: the Reseller item is locked (🔒) for guests and retail customers and
 * opens a "For resellers" sheet; resellers see min. order, pre-order, the
 * photo folder (product.marketingLinks, usually Google Drive) and the bulk template.
 */
function Accordions({ product, isReseller, loggedIn, onBulk }: { product: ProductData; isReseller: boolean; loggedIn: boolean; onBulk: () => void }) {
  const t = useT();
  const [gateOpen, setGateOpen] = useState(false);
  const productLink = typeof window !== "undefined" ? `${window.location.origin}/product/${product.slug}` : "";
  const item = (title: string, body: React.ReactNode, open = false) => (
    <details open={open} className="group border-b border-line">
      <summary className="flex h-[52px] cursor-pointer list-none items-center justify-between text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <Plus className="size-5 text-ink-3 transition-transform group-open:rotate-45" strokeWidth={2} />
      </summary>
      <div className="pb-4 text-sm leading-relaxed text-ink-2">{body}</div>
    </details>
  );
  const moq = product.moq || 0;
  const isDrive = (href: string) => /drive\.google\.com/.test(href);

  return (
    <div className="mt-4 border-t border-line lg:mt-8">
      {item("Description", <div className="prose prose-sm max-w-none text-ink-2" dangerouslySetInnerHTML={{ __html: product.productDescription }} />)}
      {item(
        "Shipping & returns",
        <div className="space-y-1">
          <p>Ready items ship within 1–3 days.</p>
          <p>Pre-order items take 1–3 weeks to make.</p>
          <p>Shipping fee is confirmed at checkout or on WhatsApp.</p>
        </div>,
      )}
      {item(
        "Custom size",
        <div className="space-y-2">
          <p>Between sizes or outside the chart? We can make it to measure for a small extra charge.</p>
          <a
            href={waLink(`Hi Pawship, I'd like a custom size for ${product.productName}.\n\n${productLink}`)}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center font-semibold text-coral-dark"
          >
            Ask on WhatsApp →
          </a>
        </div>,
      )}
      {isReseller ? (
        item(
          "Reseller",
          <div className="space-y-3">
            <ul className="space-y-1">
              {moq > 0 && <li>Minimum order: <b className="text-ink">{moq} pcs</b></li>}
              <li>
                Pre-order:{" "}
                <b className="text-ink">{product.preOrder?.enabled ? `available${formatLeadTime(product.preOrder.leadTime) ? ` · ${formatLeadTime(product.preOrder.leadTime)}` : ""}` : "not available"}</b>
              </li>
            </ul>
            {!!product.marketingLinks?.length && (
              <div>
                {product.marketingLinks.map((href, i) => (
                  <a key={i} href={href} target="_blank" rel="noopener" className="block min-h-11 py-2 font-semibold text-coral-dark">
                    {isDrive(href) ? t("pd.resellerFolder") : "Download marketing content"}
                    {product.marketingLinks!.length > 1 ? ` ${i + 1}` : ""} →
                  </a>
                ))}
              </div>
            )}
            <p>Ordering 100+ pieces or custom requirements? Download the bulk order template and send it to us.</p>
            <button type="button" onClick={onBulk} className="inline-flex min-h-11 items-center gap-2 font-semibold text-coral-dark">
              <Download className="size-4" /> Download bulk order template
            </button>
            <p>
              Want your own label?{" "}
              <Link href="/reseller/white-labeling" className="font-semibold text-coral-dark">
                White label service
              </Link>
            </p>
          </div>,
        )
      ) : (
        <button
          type="button"
          onClick={() => setGateOpen(true)}
          aria-haspopup="dialog"
          className="flex h-[52px] w-full items-center justify-between border-b border-line text-left text-[15px] font-semibold text-ink"
        >
          <span>🔒 Reseller</span>
          <ChevronRight className="size-5 text-ink-3" strokeWidth={2} />
        </button>
      )}
      <LoginGate
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        title={t("gate.reseller.title")}
        body={t("gate.reseller.body")}
        perks={[
          t("gate.reseller.p1", { moq: moq || 10 }),
          t("gate.reseller.p2"),
          t("gate.reseller.p3"),
          t("gate.reseller.p4"),
        ]}
        cta={
          loggedIn
            ? { href: waLink(`${t("home.res.wa")}\n\n${productLink}`, WA_RESELLER), label: t("home.res.cta"), external: true }
            : undefined
        }
      >
        <p className="mb-2 mt-3 text-[13px] text-ink-2">
          <Link href="/reseller/white-labeling" className="font-semibold text-coral-dark">
            White label service →
          </Link>
        </p>
      </LoginGate>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1200px] grid-cols-1 md:px-4 md:pt-4 lg:grid-cols-2 lg:gap-12 lg:px-8 lg:pt-6" aria-busy="true">
      <div className="pw-skeleton mx-3 aspect-square rounded-3xl md:mx-0" />
      <div className="space-y-3 p-4 md:px-0">
        <div className="h-3 w-24 rounded bg-[#F1E6E2]" />
        <div className="h-7 w-3/4 rounded bg-[#F1E6E2]" />
        <div className="h-5 w-20 rounded bg-[#F1E6E2]" />
        <div className="grid grid-cols-5 gap-2 pt-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-11 rounded-xl bg-[#F1E6E2]" />
          ))}
        </div>
      </div>
    </div>
  );
}
