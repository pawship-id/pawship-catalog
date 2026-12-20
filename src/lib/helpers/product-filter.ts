import type { ProductData } from "../types/product";
import { toCountryCode } from "@/lib/region";
import { hasPriceIn } from "./product";

/**
 * Hide products the admin excluded for the visitor's country.
 *
 * Bug fix (LL-001): the admin form stored names ("Singapora", "Hongkong")
 * while the visitor's country arrived as a different name ("Singapore",
 * "Hong Kong"), so SG/HK exclusions never matched. Both sides are now
 * compared as ISO codes, and old names in the database still work.
 *
 * @param userCountry ISO code ("SG") or a country name
 */
export const filterProductsByCountry = (products: ProductData[], userCountry: string): ProductData[] => {
  const visitor = toCountryCode(userCountry);
  return products.filter((product) => {
    if (!product.exclusive || !product.exclusive.enabled) return true;
    const list = product.exclusive.country;
    if (!visitor || !Array.isArray(list)) return true;
    // the checked countries are *excluded* countries
    return !list.some((c) => toCountryCode(c) === visitor);
  });
};

/**
 * Review BO 19 Des (P0-4): hide products that have no price in the visitor's
 * currency (e.g. Pilot Bip has only an HK$ price, so it showed "Rp 0" in Indonesia).
 */
export const filterProductsByCurrency = (products: ProductData[], currency: string): ProductData[] =>
  products.filter((p) => hasPriceIn(p, currency));

/** Country exclusions + a price in this currency: what a visitor may see. */
export const visibleProducts = (products: ProductData[], userCountry: string, currency: string): ProductData[] =>
  filterProductsByCurrency(filterProductsByCountry(products, userCountry), currency);
