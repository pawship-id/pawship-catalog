import type { ProductData, VariantRow } from "../types/product";
import type { TagData } from "../types/tag";

export type TSelectedFilter = {
  categories: string[];
  sizes: string[];
  priceRange: [number, number];
  stocks: string;
  sortBy?: string;
};

/**
 * Process the product variant list to add additional information:
 * - MinPrice & MaxPrice based on variant
 * - TotalStock of all variants
 * - Variant attributes
 * - AvailableSizes from attributes["Size"]
 *
 * @param products Array of raw products
 * @param currency key for variant prices
 * @returns an array of products enriched with additional info
 */
export const enrichProduct = (product: ProductData, currency: string) => {
  const variants = product.productVariantsData ?? [];

  const prices = variants
    .map((v: VariantRow) => variantPrice(v, currency))
    .filter((p: number) => p > 0);

  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  const totalStock = variants.reduce(
    (sum: number, v: VariantRow) => sum + (v.stock ?? 0),
    0
  );

  const attributes = extractAttributesVariant(variants);

  const variantImages = variants
    .filter((el) => el.image)
    .map((el) => {
      return {
        ...el.image,
        type: "image",
      };
    });

  return {
    minPrice,
    maxPrice,
    totalStock,
    attributes,
    availableSizes: attributes["Size"] || [],
    variantImages,
  };
};

/** Size codes we can read out of a variant name ("Boy-XS", "XL", "3L"). */
const SIZE_CODE = /^(XXS|XS|S|M|L|XL|XXL|XXXL|[2-9]XL|[2-9]L|FREE ?SIZE|ALL ?SIZE)$/i;

/**
 * Review BO 19 Des (P1-4): some products (imported, e.g. Cathay Pacific Bip,
 * Argentina Bip) have variants with empty `attrs` and only a name like "XS" or
 * "Boy-XS". The product page then showed no size chips and silently used the
 * first variant ("Variant: XS" in the cart).
 *
 * When no variant of a product has attrs, read them from the names:
 *  - "XS"          → { Size: "XS" }
 *  - "Boy-XS"      → { Type: "Boy", Size: "XS" }
 *  - "CustomHat"   → { Type: "CustomHat" }  (an option without a size)
 *  - anything else → { Option: <name> }      (when no name ends in a size)
 * Products whose variants already have attrs are returned untouched.
 */
export const normalizeVariantAttrs = <T extends { name?: string; attrs?: Record<string, string> }>(variants: T[]): T[] => {
  if (!variants?.length) return variants;
  if (variants.some((v) => v.attrs && Object.keys(v.attrs).length > 0)) return variants;
  if (variants.length === 1 && !SIZE_CODE.test((variants[0].name || "").trim())) return variants;

  const parsed = variants.map((v) => {
    const parts = (v.name || "").split("-").map((x) => x.trim()).filter(Boolean);
    const last = parts[parts.length - 1] || "";
    return SIZE_CODE.test(last)
      ? { size: last.toUpperCase(), type: parts.slice(0, -1).join("-") || undefined }
      : { size: undefined, type: (v.name || "").trim() || undefined };
  });

  const anySize = parsed.some((p) => p.size);
  if (!anySize) return variants.map((v) => ({ ...v, attrs: { Option: (v.name || "").trim() } }));

  const anyType = parsed.some((p) => p.type);
  return variants.map((v, i) => {
    const { size, type } = parsed[i];
    const attrs: Record<string, string> = {};
    if (anyType && type) attrs.Type = type;
    if (size) attrs.Size = size;
    return { ...v, attrs };
  });
};

/** Same, for a product as the API returns it (with productVariantsData). */
export const withVariantAttrs = <P extends { productVariantsData?: any[] }>(product: P): P =>
  product?.productVariantsData ? { ...product, productVariantsData: normalizeVariantAttrs(product.productVariantsData) } : product;

/** Price of a variant in this currency, or 0 when it has none (P0-4: never show Rp 0). */
export const variantPrice = (v: { price?: Record<string, number> } | null | undefined, currency: string): number => {
  const p = v?.price?.[currency];
  return typeof p === "number" && p > 0 ? p : 0;
};

/** True when at least one variant can be sold in this currency. */
export const hasPriceIn = (product: { productVariantsData?: any[] }, currency: string) =>
  (product.productVariantsData || []).some((v) => variantPrice(v, currency) > 0);

// in function to extract attributes from each variant
export const extractAttributesVariant = (variants: VariantRow[]) => {
  let attributes: Record<string, Set<string>> = {};

  variants.forEach((el) => {
    let variantAttrs = el.attrs;

    for (let key in variantAttrs) {
      if (!attributes[key]) {
        attributes[key] = new Set<string>();
      }
      attributes[key].add(variantAttrs[key]);
    }
  });

  return Object.fromEntries(
    Object.entries(attributes).map(([k, v]) => [k, [...v]])
  );
};

// this function is to extract custom size from each product
export const extractSizesFromProduct = (products: ProductData[]) => {
  const sizes = [] as string[];

  products.forEach((product) => {
    product.productVariantsData?.forEach((variant) => {
      const size = variant.attrs?.["Size"];

      if (size && !sizes.includes(size)) sizes.push(size.toUpperCase());
    });
  });

  return sizes;
};

// function contains logic filter products
export const filterProducts = (
  products: any[],
  searchQuery: string,
  selectedFilters: TSelectedFilter,
  sortBy: string,
  currency: string
) => {
  let filtered = products.map((product) => ({
    ...product,
    ...enrichProduct(product, currency),
  }));

  // 🔍 Search
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter((p) => p.productName.toLowerCase().includes(q));
  }

  // Category
  if (selectedFilters.categories.length > 0) {
    filtered = filtered.filter(
      (p) =>
        p.categoryDetail &&
        selectedFilters.categories.includes(p.categoryDetail.name)
    );
  }

  // 📏 Size
  if (selectedFilters.sizes.length > 0) {
    filtered = filtered.filter((p) =>
      p.availableSizes.some((s: string) => selectedFilters.sizes.includes(s))
    );
  }

  // 💰 Price
  const [min, max] = selectedFilters.priceRange;
  if (min || max) {
    filtered = filtered.filter((p) => {
      if (min && max) return p.minPrice >= min && p.minPrice <= max;
      if (min) return p.minPrice >= min;
      if (max) return p.minPrice <= max;
      return true;
    });
  }

  // 📦 Stock Filter ✅
  if (selectedFilters.stocks) {
    if (selectedFilters.stocks === "Ready") {
      filtered = filtered.filter((p) => p.totalStock >= 1);
    } else if (selectedFilters.stocks === "Pre-Order") {
      filtered = filtered.filter((p) => p.totalStock < 1);
    }
  }

  // 🔽 Sorting
  switch (sortBy) {
    case "price-low":
      filtered.sort((a, b) => a.minPrice - b.minPrice);
      break;
    case "price-high":
      filtered.sort((a, b) => b.minPrice - a.minPrice);
      break;
    case "name":
      filtered.sort((a, b) => a.productName.localeCompare(b.productName));
      break;
    case "newest":
    default:
      // Default: produk yang paling terakhir ditambahkan tampil paling atas
      filtered.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
  }

  return filtered;
};

// function to check whether the arrival is new (<= 30 days) or not
export const isNewArrival = (createdAt: string | Date) => {
  const createdDate = new Date(createdAt);
  const now = new Date();

  const diffInMs = now.getTime() - createdDate.getTime();
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  return diffInDays <= 30;
};

// function to check certain tags on a product
export const hasTag = (
  productTags: TagData[] = [],
  tagToCheck: string
): { tagToCheck: string; isFound: boolean } => {
  const lowerCheckTags = [tagToCheck].map((tag) => tag.toLowerCase());

  const lowerProductTags = productTags.map((tag) => tag.tagName.toLowerCase());

  let result = {
    tagToCheck: tagToCheck,
    isFound: lowerProductTags.some((tag) => lowerCheckTags.includes(tag)),
  };

  return result;
};

/**
 * Pre-order lead time as typed by the admin → one clean phrase.
 * Review BO 19 Des (P1-4): the page appended "weeks" to whatever was stored, so
 * "7 - 10 Days" became "7 - 10 Days weeks" (some records even stored the
 * doubled text). Keeps the admin's own unit; a bare number range means weeks.
 *   "7 - 10 Days"               → "7–10 days"
 *   "7 - 10 Working Days weeks" → "7–10 working days"
 *   "2-3"                       → "2–3 weeks"
 */
const UNIT_ID: [RegExp, string][] = [
  [/(working|business) days?|hari kerja/i, "hari kerja"],
  [/days?|hari/i, "hari"],
  [/weeks?|minggu/i, "minggu"],
  [/months?|bulan/i, "bulan"],
];
export const formatLeadTime = (raw?: string | null, lang: "en" | "id" = "en"): string | null => {
  const unit = (u: string) => (lang === "id" ? UNIT_ID.find(([re]) => re.test(u))?.[1] : null) ?? u.toLowerCase();
  let s = (raw || "").trim().replace(/\s+/g, " ");
  if (!s) return null;
  s = s.replace(/(\d)\s*[-–—]\s*(\d)/g, "$1–$2");
  const units = s.match(/\b(working days?|business days?|days?|weeks?|months?|hari kerja|hari|minggu|bulan)\b/gi) || [];
  if (units.length === 0) return `${s} ${unit("weeks")}`;
  // keep the first unit only ("Days weeks" → "days")
  const first = units[0] ?? "";
  s = s.replace(/\b(working days?|business days?|days?|weeks?|months?|hari kerja|hari|minggu|bulan)\b/gi, "").replace(/\s+/g, " ").trim();
  return `${s} ${unit(first)}`.trim();
};
