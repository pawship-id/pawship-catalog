"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Check, Search, SlidersHorizontal } from "lucide-react";
import ProductCard, { SkeletonCard } from "@/components/product-card";
import BottomSheet from "@/components/site/bottom-sheet";
import { useCurrency } from "@/context/CurrencyContext";
import { useSession } from "next-auth/react";
import { useT } from "@/context/LanguageContext";
import { visibleProducts } from "@/lib/helpers/product-filter";
import { enrichProduct } from "@/lib/helpers/product";
import { ProductData } from "@/lib/types/product";
import { PICK_SHELVES, THEME_SHELVES, TYPE_SHELVES, normaliseName, shelfHref, sortSizes } from "@/lib/etalase";
import { cn } from "@/lib/utils";

/**
 * Catalog (UI-006, UI-002): title + count, one sticky Filter / Sort row,
 * shelf chips from the etalase, 2 / 3 / 4–5 column grid. Filters and sort live
 * in the URL, so a shared or reloaded link shows the same list.
 */

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price-low", label: "Price: low to high" },
  { value: "price-high", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
] as const;

const PAGE = 24;

const CURRENCY_SYMBOL: Record<string, string> = { USD: "$", IDR: "Rp", SGD: "S$", HKD: "HK$" };

export default function CatalogView({
  title,
  products,
  activeShelf,
  showTypeFilter = true,
  typeIndex,
  emptyHint,
}: {
  title: string;
  products: ProductData[];
  /** slug of the type shelf this page shows (highlights the chip) */
  activeShelf?: string;
  showTypeFilter?: boolean;
  /** productId → type shelf slugs (from the server) for the Type filter */
  typeIndex?: Record<string, string[]>;
  emptyHint?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { currency, userCountry } = useCurrency();

  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const t = useT();
  const { data: session } = useSession();
  // "Fits Mochi" chips (03-p1 §7): one per pet with a usual size
  const [petSizes, setPetSizes] = useState<{ name: string; size: string }[]>([]);
  useEffect(() => {
    if (!session?.user?.id) return;
    fetch("/api/public/pets")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => b?.success && setPetSizes(b.data.filter((p: any) => p.size).map((p: any) => ({ name: p.name, size: String(p.size).toUpperCase() }))))
      .catch(() => {});
  }, [session?.user?.id]);

  // ---- URL state -------------------------------------------------------
  const sort = (params.get("sort") || "newest") as (typeof SORTS)[number]["value"];
  const sizes = (params.get("size") || "").split(",").filter(Boolean);
  const types = (params.get("type") || "").split(",").filter(Boolean);
  const stock = params.get("stock") || "";
  const min = Number(params.get("min")) || 0;
  const max = Number(params.get("max")) || 0;
  const activeCount = sizes.length + types.length + (stock ? 1 : 0) + (min || max ? 1 : 0);

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => setShown(PAGE), [params]);

  // ---- data -------------------------------------------------------------
  const base = useMemo(
    () =>
      visibleProducts(products, userCountry, currency).map((p) => ({
        product: p,
        ...enrichProduct(p, currency),
      })),
    [products, userCountry, currency],
  );

  const allSizes = useMemo(() => sortSizes(base.flatMap((p) => (p.availableSizes as string[]) || [])), [base]);

  const list = useMemo(() => {
    let out = base;
    if (types.length) {
      const shelves = TYPE_SHELVES.filter((s) => types.includes(s.slug));
      out = out.filter((p) =>
        typeIndex
          ? (typeIndex[p.product._id] || []).some((slug) => types.includes(slug))
          : shelves.some((s) => s.categories?.includes(normaliseName(p.product.categoryDetail?.name))),
      );
    }
    if (sizes.length) out = out.filter((p) => (p.availableSizes as string[]).some((s) => sizes.includes(s.toUpperCase())));
    if (min) out = out.filter((p) => p.minPrice >= min);
    if (max) out = out.filter((p) => p.minPrice <= max);
    if (stock === "ready") out = out.filter((p) => p.totalStock > 0);
    if (stock === "preorder") out = out.filter((p) => p.totalStock < 1 || p.product.preOrder?.enabled);
    const sorted = [...out];
    if (sort === "price-low") sorted.sort((a, b) => a.minPrice - b.minPrice);
    else if (sort === "price-high") sorted.sort((a, b) => b.minPrice - a.minPrice);
    else if (sort === "name") sorted.sort((a, b) => a.product.productName.localeCompare(b.product.productName));
    else sorted.sort((a, b) => new Date(b.product.createdAt).getTime() - new Date(a.product.createdAt).getTime());
    return sorted.map((p) => p.product);
  }, [base, types, sizes, min, max, stock, sort, typeIndex]);

  const sortLabel = SORTS.find((s) => s.value === sort)?.label || "Newest";
  const symbol = CURRENCY_SYMBOL[currency] || currency;

  const toggle = (key: "size" | "type", list: string[], value: string) => {
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    setParams({ [key]: next.join(",") || null });
  };

  const chipCls = (on: boolean) =>
    cn("inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold", on ? "bg-coral text-white" : "bg-white text-ink");

  return (
    <div className="mx-auto max-w-[1200px] pb-16">
      <div className="flex items-baseline gap-2 px-4 pt-2 lg:px-8 lg:pt-6">
        <h1 className="font-display text-2xl font-extrabold text-ink lg:text-[32px]">{title}</h1>
        <span className="text-sm font-semibold text-ink-3">{list.length}</span>
      </div>

      {/* search sits on top of the Shop page (Pawship menu baru: it left the phone menu) */}
      <div className="px-4 pt-3 lg:hidden">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("pawship:open-search"))}
          className="flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-white px-4 text-sm text-ink-3"
        >
          <Search className="size-[18px]" strokeWidth={1.8} /> {t("catalog.search")}
        </button>
      </div>

      {/* one sticky row: [Filter] [Sort] */}
      <div className="sticky top-14 z-20 grid grid-cols-2 gap-2 bg-cream px-4 py-3 lg:static lg:flex lg:justify-end lg:px-8">
        <button type="button" onClick={() => setFilterOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink">
          <SlidersHorizontal className="size-[18px]" strokeWidth={1.8} /> Filter
          {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-coral text-xs font-bold text-white">{activeCount}</span>}
        </button>
        <button type="button" onClick={() => setSortOpen(true)} className="flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink">
          <ArrowUpDown className="size-[18px]" strokeWidth={1.8} /> Sort: {sortLabel}
        </button>
      </div>

      {petSizes.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2.5 lg:px-8">
          {petSizes.map((p) => {
            const on = sizes.length === 1 && sizes[0] === p.size;
            return (
              <button
                key={`${p.name}-${p.size}`}
                type="button"
                aria-pressed={on}
                onClick={() => setParams({ size: on ? null : p.size })}
                className={cn(chipCls(on), !on && "shadow-[inset_0_0_0_1px_var(--color-coral)] text-coral-dark")}
              >
                {on && <Check className="mr-1 size-3.5" strokeWidth={3} />}
                {t("catalog.fits", { name: p.name })} · {p.size}
              </button>
            );
          })}
        </div>
      )}

      {/* shelf chips — same names as home and menus */}
      <nav aria-label="Shop by type" className="flex flex-wrap gap-2 px-4 pb-3.5 lg:px-8">
        <Link href="/catalog" className={chipCls(!activeShelf && pathname === "/catalog")}>All</Link>
        {TYPE_SHELVES.map((s) => (
          <Link key={s.slug} href={shelfHref(s)} className={chipCls(activeShelf === s.slug)}>
            {s.name}
          </Link>
        ))}
      </nav>

      {/* picks and themes: the links that used to sit in the phone menu */}
      {[
        { label: t("catalog.pick"), shelves: PICK_SHELVES },
        { label: t("catalog.theme"), shelves: THEME_SHELVES.slice(0, 4) },
      ].map((g) => (
        <nav
          key={g.label}
          aria-label={g.label}
          className="-mt-1 flex items-center gap-2 overflow-x-auto px-4 pb-3.5 [scrollbar-width:none] lg:flex-wrap lg:px-8 [&::-webkit-scrollbar]:hidden"
        >
          <span className="shrink-0 text-xs font-bold uppercase tracking-[.08em] text-coral-dark">{g.label}</span>
          {g.shelves.map((s) => {
            const href = shelfHref(s);
            return (
              <Link key={s.slug} href={href} aria-current={pathname === href ? "page" : undefined} className={cn(chipCls(pathname === href), "shrink-0 whitespace-nowrap")}>
                {s.name}
              </Link>
            );
          })}
        </nav>
      ))}

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 px-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5 lg:px-8 xl:grid-cols-5">
        {list.slice(0, shown).map((p, i) => (
          <ProductCard key={p._id} product={p} priority={i < 4} />
        ))}
      </div>

      {list.length === 0 && (
        <div className="px-4 py-16 text-center">
          <h2 className="font-display text-xl font-extrabold text-ink">Nothing here yet</h2>
          <p className="mt-1 text-sm text-ink-2">{activeCount ? "Try fewer filters." : emptyHint || "New pieces drop often — check back soon."}</p>
          {activeCount > 0 && (
            <button type="button" onClick={() => setParams({ size: null, type: null, stock: null, min: null, max: null })} className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-white">
              Clear filters
            </button>
          )}
        </div>
      )}

      {list.length > shown && (
        <div className="mt-8 flex justify-center">
          <button type="button" onClick={() => setShown((s) => s + PAGE)} className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-bold text-white">
            Show more ({list.length - shown})
          </button>
        </div>
      )}

      {/* Filter sheet (side panel on desktop, Esc closes) */}
      <BottomSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter"
        desktop="left"
        labelledBy="filter-title"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setParams({ size: null, type: null, stock: null, min: null, max: null })} className="h-12 rounded-full bg-sand text-[15px] font-bold text-ink">
              Clear
            </button>
            <button type="button" onClick={() => setFilterOpen(false)} className="h-12 rounded-full bg-coral text-[15px] font-bold text-white">
              Show {list.length}
            </button>
          </div>
        }
      >
        {showTypeFilter && (
          <FilterGroup title="Type">
            {TYPE_SHELVES.map((s) => (
              <button key={s.slug} type="button" aria-pressed={types.includes(s.slug)} onClick={() => toggle("type", types, s.slug)} className={chipCls(types.includes(s.slug))}>
                {s.name}
              </button>
            ))}
          </FilterGroup>
        )}
        {allSizes.length > 0 && (
          <FilterGroup title="Size">
            {allSizes.map((s) => (
              <button key={s} type="button" aria-pressed={sizes.includes(s)} onClick={() => toggle("size", sizes, s)} className={cn(chipCls(sizes.includes(s)), "min-w-11 justify-center")}>
                {s}
              </button>
            ))}
            <Link href="/size-guide" className="inline-flex h-9 items-center px-1 text-[13px] font-semibold text-coral-dark">
              Size guide
            </Link>
          </FilterGroup>
        )}
        <FilterGroup title={`Price (${symbol})`}>
          <PriceInputs key={`${min}-${max}-${currency}`} symbol={symbol} min={min} max={max} onApply={(a, b) => setParams({ min: a ? String(a) : null, max: b ? String(b) : null })} />
        </FilterGroup>
        <FilterGroup title="Stock">
          {[
            { v: "", l: "Any" },
            { v: "ready", l: "Ready to ship" },
            { v: "preorder", l: "Pre-order" },
          ].map((o) => (
            <button key={o.v || "any"} type="button" aria-pressed={stock === o.v} onClick={() => setParams({ stock: o.v || null })} className={chipCls(stock === o.v)}>
              {o.l}
            </button>
          ))}
        </FilterGroup>
      </BottomSheet>

      {/* Sort sheet */}
      <BottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort" desktop="modal" labelledBy="sort-title">
        <div role="radiogroup" aria-label="Sort">
          {SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={sort === s.value}
              onClick={() => {
                setParams({ sort: s.value === "newest" ? null : s.value });
                setSortOpen(false);
              }}
              className="flex h-[52px] w-full items-center justify-between border-b border-line text-left text-[15px] font-semibold text-ink"
            >
              {s.label}
              {sort === s.value && <Check className="size-5 text-coral" strokeWidth={2.2} />}
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-sm font-bold text-ink">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function PriceInputs({ symbol, min, max, onApply }: { symbol: string; min: number; max: number; onApply: (min: number, max: number) => void }) {
  const [a, setA] = useState(min ? String(min) : "");
  const [b, setB] = useState(max ? String(max) : "");
  const apply = () => onApply(Number(a) || 0, Number(b) || 0);
  const input = "h-11 w-full rounded-xl bg-white pl-10 pr-3 text-sm font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-coral)]";
  return (
    <div className="grid w-full grid-cols-2 gap-2">
      <label className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-ink-3">{symbol}</span>
        <input inputMode="decimal" placeholder="Min" aria-label={`Minimum price in ${symbol}`} value={a} onChange={(e) => setA(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} className={input} />
      </label>
      <label className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-ink-3">{symbol}</span>
        <input inputMode="decimal" placeholder="Max" aria-label={`Maximum price in ${symbol}`} value={b} onChange={(e) => setB(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === "Enter" && apply()} className={input} />
      </label>
    </div>
  );
}

export function CatalogSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-2 lg:px-8 lg:pt-6" aria-busy="true">
      <div className="mb-4 h-7 w-40 rounded bg-[#F1E6E2]" />
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
