// Server-only module: imported from server components / route handlers only.
import { unstable_cache } from "next/cache";
import dbConnect from "@/lib/mongodb";
import Product from "@/lib/models/Product";
import "@/lib/models/ProductVariant";
import "@/lib/models/Tag";
import Category from "@/lib/models/Category";
import Collection from "@/lib/models/Collection";
import BackInStockLog from "@/lib/models/BackInStockLog";
import { ProductData } from "@/lib/types/product";
import {
  PICK_SHELVES,
  Shelf,
  THEME_SHELVES,
  TYPE_SHELVES,
  normaliseName,
} from "@/lib/etalase";
import { isNewArrival, withVariantAttrs } from "@/lib/helpers/product";
import { visibleProducts } from "@/lib/helpers/product-filter";

/**
 * Server-side storefront data (UI-003). Home and shelf pages render their
 * products on the server instead of waiting ~5s for client API calls.
 * Results are cached for 5 minutes; reseller tier pricing is not needed on
 * cards (the product page and checkout still compute it).
 */

const REVALIDATE = 300;

const serialise = (value: unknown): any => JSON.parse(JSON.stringify(value));

const loadAllProducts = async (): Promise<ProductData[]> => {
  await dbConnect();
  // Only what cards, filters and shelves need — keeps the cache entry well
  // under Next's 2MB data-cache limit (descriptions and size charts are big).
  const products = await Product.find()
    .select("-productDescription -sizeProduct -marketingLinks -variantTypes")
    .populate([
      { path: "productVariantsData", select: "_id productId name attrs price stock image position" },
      { path: "tags", select: "_id tagName" },
      { path: "categoryDetail", select: "_id name slug" },
    ])
    .sort({ createdAt: -1 })
    .lean();
  // variants saved without attrs ("XS", "Boy-XS"): read them from the name (size filter, size chips)
  return (serialise(products) as ProductData[]).map(withVariantAttrs);
};

const loadBackInStockIds = async (): Promise<string[]> => {
  await dbConnect();
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const logs = await BackInStockLog.aggregate([
    { $match: { createdAt: { $gte: since }, $expr: { $gt: ["$newStock", "$oldStock"] } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$productId", createdAt: { $first: "$createdAt" } } },
    { $sort: { createdAt: -1 } },
  ]);
  return logs.map((l: any) => String(l._id));
};

type CategoryLite = { _id: string; name: string; slug?: string; imageUrl?: string };

const loadCategories = async (): Promise<CategoryLite[]> => {
  await dbConnect();
  const cats = await Category.find().select("_id name slug imageUrl").lean();
  return serialise(cats) as CategoryLite[];
};

type CollectionLite = {
  _id: string;
  name: string;
  slug: string;
  /** Resolved at the database with the collection's own rule (category / tag / custom). */
  productIds: string[];
};

const loadCollections = async (): Promise<CollectionLite[]> => {
  await dbConnect();
  const cols: any[] = await Collection.find().select("_id name slug rules ruleIds").lean();
  return Promise.all(
    cols.map(async (c) => {
      const ids = c.ruleIds || [];
      const filter =
        c.rules === "category" ? { categoryId: { $in: ids } } : c.rules === "tag" ? { tags: { $in: ids } } : { _id: { $in: ids } };
      const products: any[] = ids.length ? await Product.find(filter).select("_id").lean() : [];
      return {
        _id: String(c._id),
        name: c.name,
        slug: c.slug,
        productIds: products.map((p) => String(p._id)),
      };
    }),
  );
};

export const getAllProducts = unstable_cache(loadAllProducts, ["sf-all-products"], {
  revalidate: REVALIDATE,
  tags: ["products"],
});
const getBackInStockIds = unstable_cache(loadBackInStockIds, ["sf-back-in-stock"], {
  revalidate: REVALIDATE,
  tags: ["products"],
});
const getCategories = unstable_cache(loadCategories, ["sf-categories"], {
  revalidate: REVALIDATE,
  tags: ["categories"],
});
const getCollections = unstable_cache(loadCollections, ["sf-collections-v2"], {
  revalidate: REVALIDATE,
  tags: ["collections"],
});

const productHasTag = (p: ProductData, tags: string[] = []) =>
  (p.tags || []).some((t) => tags.includes(normaliseName(t.tagName)));

const inTypeShelf = (p: ProductData, shelf: Shelf) =>
  !!shelf.categories?.includes(normaliseName(p.categoryDetail?.name));

const inNames = (p: ProductData, shelf: Shelf) =>
  !!shelf.nameIncludes?.some((w) => p.productName?.toLowerCase().includes(w));

const inCollections = (products: ProductData[], cols: CollectionLite[], shelf: Shelf) => {
  const ids = new Set(
    cols.filter((c) => shelf.collections?.includes(normaliseName(c.name))).flatMap((c) => c.productIds),
  );
  return products.filter((p) => ids.has(String(p._id)));
};

/** Products for one shelf, newest first. */
export const getShelfProducts = async (shelf: Shelf): Promise<ProductData[]> => {
  const all = await getAllProducts();

  if (shelf.group === "type") {
    const cols = shelf.collections?.length ? await getCollections() : [];
    return all.filter(
      (p) => inTypeShelf(p, shelf) || inNames(p, shelf) || (cols.length > 0 && inCollections([p], cols, shelf).length > 0),
    );
  }

  if (shelf.group === "theme") return inCollections(all, await getCollections(), shelf);

  // picks
  if (shelf.slug === "new") {
    const fresh = all.filter((p) => isNewArrival(p.createdAt));
    return fresh.length >= 4 ? fresh : all.slice(0, 20);
  }
  if (shelf.slug === "back-in-stock") {
    const ids = await getBackInStockIds();
    const byId = new Map(all.map((p) => [String(p._id), p]));
    return ids.map((id) => byId.get(id)).filter(Boolean) as ProductData[];
  }
  // tag or collection backed picks (Best Sellers, Limited, Sale)
  const viaCollection = new Set(
    (shelf.collections?.length ? inCollections(all, await getCollections(), shelf) : []).map((p) => String(p._id)),
  );
  return all.filter((p) => viaCollection.has(String(p._id)) || productHasTag(p, shelf.tags));
};

/** Products for a legacy collection slug (old ?collection= links). */
export const getCollectionBySlug = async (slug: string) => {
  const cols = await getCollections();
  return cols.find((c) => c.slug === slug);
};

export type ShelfTile = { name: string; slug: string; href: string; image: string };

/** Home "Shop by type" tiles: category image, else the newest product photo. */
export const getTypeTiles = async (): Promise<ShelfTile[]> => {
  const [all, cats] = await Promise.all([getAllProducts(), getCategories()]);
  return TYPE_SHELVES.map((shelf) => {
    const cat = cats.find((c) => shelf.categories?.includes(normaliseName(c.name)) && c.imageUrl);
    const product = all.find((p) => (inTypeShelf(p, shelf) || inNames(p, shelf)) && p.productMedia?.some((m) => m.type === "image"));
    const image = cat?.imageUrl || product?.productMedia.find((m) => m.type === "image")?.imageUrl || "";
    return { name: shelf.name, slug: shelf.slug, href: `/shop/${shelf.slug}`, image };
  });
};

/** Which theme shelves have products (menus show max 4 of these). */
export const getActiveThemes = async (): Promise<Shelf[]> => {
  const cols = await getCollections();
  return THEME_SHELVES.filter((s) => cols.some((c) => s.collections?.includes(normaliseName(c.name)) && c.productIds.length)).slice(0, 4);
};

export type HomeData = {
  tiles: ShelfTile[];
  picks: { key: string; label: string; href: string; products: ProductData[] }[];
  heroImages: string[];
  total: number;
};

/**
 * @param region visitor's country + currency: `total` ("See all N") counts the
 * same products the catalog shows them (country exclusions + a price in their
 * currency), so home and catalog never disagree (review BO 19 Des, P0-4).
 */
export const getHomeData = async (region?: { country: string; currency: string }): Promise<HomeData> => {
  const [tiles, all] = await Promise.all([getTypeTiles(), getAllProducts()]);
  const pick = (slug: string) => PICK_SHELVES.find((s) => s.slug === slug)!;
  const [fresh, best, restock, sale] = await Promise.all([
    getShelfProducts(pick("new")),
    getShelfProducts(pick("best-sellers")),
    getShelfProducts(pick("back-in-stock")),
    getShelfProducts(pick("sale")),
  ]);
  const picks = [
    { key: "new", label: "New", href: "/shop/new", products: fresh.slice(0, 8) },
    { key: "best", label: "Best", href: "/shop/best-sellers", products: best.slice(0, 8) },
    { key: "restock", label: "Restock", href: "/shop/back-in-stock", products: restock.slice(0, 8) },
    { key: "sale", label: "Sale", href: "/shop/sale", products: sale.slice(0, 8) },
  ];
  const heroImages = fresh
    .slice(0, 12)
    .map((p) => p.productMedia?.find((m) => m.type === "image")?.imageUrl)
    .filter(Boolean) as string[];
  const total = region ? visibleProducts(all, region.country, region.currency).length : all.length;
  return { tiles, picks, heroImages, total };
};

/** Lightweight product lookup for metadata (UI-009). */
export const getProductMeta = async (slug: string) => {
  await dbConnect();
  const query = /^[a-f0-9]{24}$/i.test(slug) ? { _id: slug } : { slug };
  const product = await Product.findOne(query).select("_id slug productName productDescription productMedia").lean();
  return product ? (serialise(product) as unknown as ProductData) : null;
};

/** Old category slug (e.g. "custome", "bibs/collar") → its type shelf. */
export const shelfForLegacyCategorySlug = async (slug: string) => {
  const cats = await getCategories();
  const decoded = decodeURIComponent(slug);
  const cat = cats.find((c) => c.slug === decoded || c.slug === slug || normaliseName(c.name) === normaliseName(decoded));
  const n = normaliseName(cat?.name || decoded);
  return TYPE_SHELVES.find((s) => s.categories?.includes(n));
};

/** Products of a legacy collection (old ?collection= links without a theme shelf). */
export const getCollectionProducts = async (slug: string) => {
  const col = await getCollectionBySlug(slug);
  if (!col) return null;
  const all = await getAllProducts();
  const ids = new Set(col.productIds);
  return { name: col.name, products: all.filter((p) => ids.has(String(p._id))) };
};

/** productId → type shelf slugs, for the catalog "Type" filter. */
export const getTypeIndex = async (): Promise<Record<string, string[]>> => {
  const index: Record<string, string[]> = {};
  for (const shelf of TYPE_SHELVES) {
    const products = await getShelfProducts(shelf);
    products.forEach((p) => {
      (index[String(p._id)] ||= []).push(shelf.slug);
    });
  }
  return index;
};
