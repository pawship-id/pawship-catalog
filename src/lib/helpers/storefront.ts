/**
 * Small, dependency-free helpers shared by the storefront (safe on server and
 * client).
 */

/** Retail WhatsApp number for every shopper button (UI-011). */
export const WA_RETAIL = "6281231351150";
/** Reseller number — only on /reseller and the Contact page reseller line. */
export const WA_RESELLER = "628158843760";

export const waLink = (text: string, phone: string = WA_RETAIL) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export const SOCIAL_LINKS = {
  instagram: "https://www.instagram.com/pawship.id",
  tiktok: "https://www.tiktok.com/@pawship.id",
};

/**
 * Cloudinary URL with format/quality/width transforms (UI-003):
 * `f_auto,q_auto,w_<width>` is inserted after `/upload/`. Non-Cloudinary URLs
 * and URLs that already carry transforms are returned unchanged.
 */
export const cldUrl = (
  url: string | undefined | null,
  width: number,
  opts: { square?: boolean } = {},
) => {
  if (!url) return "";
  const marker = "/image/upload/";
  const i = url.indexOf(marker);
  if (!url.includes("res.cloudinary.com") || i === -1) return url;
  const rest = url.slice(i + marker.length);
  // already transformed (first segment contains a transform like w_ or f_)
  if (/^[a-z]{1,3}_[^/]*\//.test(rest) && !/^v\d+\//.test(rest)) return url;
  const t = opts.square
    ? `f_auto,q_auto,c_fill,g_auto,w_${width},h_${width}`
    : `f_auto,q_auto,w_${width}`;
  return `${url.slice(0, i + marker.length)}${t}/${rest}`;
};

/** next/image loader that leans on Cloudinary instead of /_next/image. */
export const cloudinaryLoader = ({ src, width }: { src: string; width: number }) =>
  cldUrl(src, width);

const SMALL_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "with", "&"]);
const KEEP_UPPER = new Set(["XS", "S", "M", "L", "XL", "XXL", "2L", "3L", "4L", "5L", "6L", "7L", "8L", "9L", "VPE", "USA", "UK", "CNY", "DIY"]);

/**
 * Display-only Title case (UI-007). Data stays as typed by the admin.
 * "ENGLAND SOLDIER BIP COUPLE" → "England Soldier Bip Couple".
 */
export const titleCase = (value: string | undefined | null) => {
  if (!value) return "";
  return value
    .trim()
    .split(/(\s+)/)
    .map((word, idx) => {
      if (/^\s+$/.test(word)) return word;
      const upper = word.toUpperCase();
      if (KEEP_UPPER.has(upper) && word === upper && word.length <= 3) return upper;
      const lower = word.toLowerCase();
      if (idx > 0 && SMALL_WORDS.has(lower)) return lower;
      // capitalise each part of hyphenated / slashed words
      return lower.replace(/(^|[-/(])([a-z])/g, (_m, p, c) => p + c.toUpperCase());
    })
    .join("");
};

/** Strip HTML tags into plain text (for fact parsing and meta descriptions). */
export const stripHtml = (html: string | undefined | null) =>
  (html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();

export type ProductFact = { label: string; value: string };

/**
 * Pull the short product facts (Texture · Opening · Stretch · Care) out of the
 * description, where the admin types them as "Texture: soft, light" lines.
 * Returns only the facts it finds (UI-008).
 */
export const extractFacts = (html: string | undefined | null): ProductFact[] => {
  const text = stripHtml(html);
  const want: [string, RegExp][] = [
    ["Texture", /(?:texture|material|fabric|bahan)\s*[:：-]\s*([^\n]+)/i],
    ["Opening", /(?:opening|closure|fastening)\s*[:：-]\s*([^\n]+)/i],
    ["Stretch", /(?:stretch|stretchy|elastic)\s*[:：-]\s*([^\n]+)/i],
    ["Care", /(?:care|washing|wash)\s*[:：-]\s*([^\n]+)/i],
  ];
  const facts: ProductFact[] = [];
  for (const [label, re] of want) {
    const m = text.match(re);
    if (m && m[1]) {
      const value = m[1].trim().replace(/[.;,]+$/, "");
      if (value && value.length <= 40) facts.push({ label, value: value[0].toUpperCase() + value.slice(1) });
    }
  }
  return facts;
};

/** "Couple" products are priced for two sets (UI-008). */
export const isCoupleProduct = (name?: string, category?: string) =>
  /couple/i.test(name || "") || /couple/i.test(category || "");
