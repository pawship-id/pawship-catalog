/**
 * Region = where the visitor shops from (LL-001, LL-020).
 * Safe on server, edge (middleware) and client: no Node APIs here.
 *
 * - `country`  ISO 3166-1 alpha-2 code, e.g. "ID", "HK".
 * - `market`   "ID" (Indonesia: services + shop, Rupiah) or "INTL" (shop + reseller).
 * - `currency` the currency prices are shown in.
 * - `source`   how we know: "h" host geo header (Vercel), "b" browser time
 *              zone, "m" chosen by the visitor, "f" fallback guess (no header,
 *              e.g. localhost) — the browser refines "f" on the first visit.
 */
import type { TCurrency } from "@/lib/types/product";

export type Market = "ID" | "INTL";
export type RegionSource = "h" | "b" | "m" | "f";
export type Region = { country: string; market: Market; currency: TCurrency; source?: RegionSource };

export const REGION_COOKIE = "pw_region";
export const LANG_COOKIE = "pw_lang";
/** One year, in seconds. */
export const PREF_MAX_AGE = 60 * 60 * 24 * 365;

export const CURRENCIES: TCurrency[] = ["IDR", "HKD", "SGD", "USD"];
export const INTL_CURRENCIES: TCurrency[] = ["HKD", "SGD", "USD"];
export const CURRENCY_LABEL: Record<TCurrency, string> = { IDR: "Rp", HKD: "HK$", SGD: "S$", USD: "US$" };

export const currencyForCountry = (country: string): TCurrency => {
  if (country === "ID") return "IDR";
  if (country === "HK") return "HKD";
  if (country === "SG") return "SGD";
  return "USD";
};

export const regionForCountry = (country?: string | null, source: RegionSource = "h"): Region => {
  const c = toCountryCode(country) || "US";
  return { country: c, market: c === "ID" ? "ID" : "INTL", currency: currencyForCountry(c), source: toCountryCode(country) ? source : "f" };
};

/**
 * Browser fallback (no permission prompt, no third-party call): the device's
 * time zone. Only the countries we price for; anything else returns "".
 */
const TZ_COUNTRY: Record<string, string> = {
  "Asia/Jakarta": "ID",
  "Asia/Pontianak": "ID",
  "Asia/Makassar": "ID",
  "Asia/Jayapura": "ID",
  "Asia/Singapore": "SG",
  "Asia/Hong_Kong": "HK",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Kuching": "MY",
  "Asia/Taipei": "TW",
};
export function countryForTimeZone(tz?: string | null): string {
  if (!tz) return "";
  if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
  if (tz.startsWith("Australia/")) return "AU";
  if (tz.startsWith("America/") && /New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Kentucky|Boise/.test(tz)) return "US";
  return "";
}

/**
 * Country names and codes → ISO code. Covers the names the admin form used to
 * store ("Singapora", "Hongkong") and the names the old geolocation lookup
 * returned ("Singapore", "Hong Kong"), so stored data and the visitor's
 * country always compare as codes (bug fix, LL-001).
 */
const NAME_TO_CODE: Record<string, string> = {
  indonesia: "ID",
  singapore: "SG",
  singapora: "SG",
  malaysia: "MY",
  hongkong: "HK",
  "hong kong": "HK",
  taiwan: "TW",
  australia: "AU",
  "united states": "US",
  "united states of america": "US",
  usa: "US",
};

export const COUNTRY_NAMES: Record<string, string> = {
  ID: "Indonesia",
  SG: "Singapore",
  MY: "Malaysia",
  HK: "Hong Kong",
  TW: "Taiwan",
  AU: "Australia",
  US: "United States",
};

export function toCountryCode(value?: string | null): string {
  if (!value) return "";
  const v = value.trim();
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase();
  return NAME_TO_CODE[v.toLowerCase()] || "";
}

export const countryName = (code: string) => COUNTRY_NAMES[code] || code;

export function encodeRegion(r: Region): string {
  return `${r.country}.${r.market}.${r.currency}.${r.source || "m"}`;
}

export function decodeRegion(raw?: string | null): Region | null {
  if (!raw) return null;
  const [country, market, currency, src] = decodeURIComponent(raw).split(".");
  if (!country || (market !== "ID" && market !== "INTL")) return null;
  if (!CURRENCIES.includes(currency as TCurrency)) return null;
  // cookies written before `source` existed came from the old localhost fallback
  const source: RegionSource = src === "h" || src === "b" || src === "m" ? src : "f";
  return { country, market, currency: currency as TCurrency, source };
}

/** Header names hosts use for the visitor's country (Vercel, Cloudflare, Netlify-style). */
export const GEO_HEADERS = ["x-vercel-ip-country", "cf-ipcountry", "x-country-code"];
