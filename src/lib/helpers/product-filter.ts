import type { ProductData } from "../types/product";
import { toCountryCode } from "@/lib/region";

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
