// Server-only: imported from route handlers and server components.
import dbConnect from "@/lib/mongodb";
import Product from "@/lib/models/Product";
import "@/lib/models/ProductVariant";
import "@/lib/models/Tag";
import "@/lib/models/Category";
import User from "@/lib/models/User";
import "@/lib/models/ResellerCategory";
import { normalizeVariantAttrs } from "@/lib/helpers/product";
import type { ProductData } from "@/lib/types/product";

const serialise = (value: unknown): any => JSON.parse(JSON.stringify(value));

/**
 * One product as the public product page needs it: variants (attrs read from
 * the name when missing), tags, category, and the reseller tier discounts that
 * apply to this product for a logged-in reseller.
 *
 * Shared by GET /api/public/products/[slug] and the server-rendered product
 * page (review BO 19 Des, P1-6: the page used to render an empty skeleton and
 * fetch this from the browser, ~5 s before the photo showed).
 */
export async function loadPublicProduct(slugOrId: string, userId?: string | null): Promise<ProductData | null> {
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(slugOrId);
  const [p] = await loadPublicProducts(isObjectId ? { _id: slugOrId } : { slug: slugOrId }, userId);
  return p || null;
}

/**
 * Several products in one database round trip (cart, P1-6): the cart used to
 * call the product API once per line, each with its own session + user lookup.
 */
export async function loadPublicProductsByIds(ids: string[], userId?: string | null): Promise<ProductData[]> {
  const valid = [...new Set(ids.filter((id) => /^[0-9a-fA-F]{24}$/.test(id)))].slice(0, 100);
  if (!valid.length) return [];
  return loadPublicProducts({ _id: { $in: valid } }, userId);
}

async function loadPublicProducts(query: Record<string, unknown>, userId?: string | null): Promise<ProductData[]> {
  await dbConnect();
  const [products, reseller] = await Promise.all([
    Product.find(query)
      .populate([
        { path: "productVariantsData" },
        { path: "tags", select: "_id tagName" },
        { path: "categoryDetail", select: "_id name" },
      ])
      .lean() as Promise<any[]>,
    userId ? User.findById(userId).populate({ path: "resellerSchema" }).then((u: any) => u?.resellerSchema || null) : Promise.resolve(null),
  ]);

  return products.map((product) => {
    let tiers: any[] = [];
    const productCategoryId = product.categoryDetail?._id?.toString();
    if (reseller && productCategoryId && reseller.tierDiscount) {
      tiers = reseller.tierDiscount
        .filter((tier: any) =>
          Array.isArray(tier.categoryProduct)
            ? tier.categoryProduct.some((catId: any) => catId.toString() === productCategoryId)
            : tier.categoryProduct
              ? tier.categoryProduct.toString() === productCategoryId
              : false,
        )
        .sort((a: any, b: any) => (a.minimumQuantity || 0) - (b.minimumQuantity || 0));
    }
    const variants = Array.isArray(product.productVariantsData)
      ? normalizeVariantAttrs(
          product.productVariantsData.map((variant: any) =>
            variant.attrs && typeof variant.attrs === "object"
              ? { ...variant, attrs: variant.attrs instanceof Map ? Object.fromEntries(variant.attrs) : { ...variant.attrs } }
              : variant,
          ),
        )
      : product.productVariantsData;
    return serialise({
      ...product,
      productVariantsData: variants,
      resellerPricing: tiers.length > 0 ? { currency: reseller?.currency, tiers } : null,
    }) as ProductData;
  });
}
