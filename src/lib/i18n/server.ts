import { cookies, headers } from "next/headers";
import { LANG_COOKIE, REGION_COOKIE, decodeRegion, regionForCountry, GEO_HEADERS, type Region } from "@/lib/region";
import { isLang, translate, type Lang, type MessageKey } from "./messages";

/**
 * Region for this request: the cookie set by middleware / the location sheet,
 * else the host's geo header, else International · USD.
 */
export async function getRegion(): Promise<Region> {
  const jar = await cookies();
  const saved = decodeRegion(jar.get(REGION_COOKIE)?.value);
  if (saved) return saved;
  const h = await headers();
  const geo = GEO_HEADERS.map((n) => h.get(n)).find(Boolean);
  if (geo) return regionForCountry(geo, "h");
  return { ...regionForCountry(process.env.DEFAULT_COUNTRY), source: "f" };
}

/** Language for this request: cookie, else Bahasa for Indonesia, English elsewhere. */
export async function getLang(): Promise<Lang> {
  const jar = await cookies();
  const v = jar.get(LANG_COOKIE)?.value;
  if (isLang(v)) return v;
  return (await getRegion()).market === "ID" ? "id" : "en";
}

export async function getT() {
  const lang = await getLang();
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
}
