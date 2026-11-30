/**
 * The one etalase (UI-002). Every menu, home tile, catalog chip, filter and
 * footer list maps over this file — never type a shelf name in a page.
 *
 * Shelves are matched to the data by category / collection / tag *names*
 * (normalised: lower case, letters and digits only), so the same shelf picks up
 * "BIP/Collar", "Bibs/Collar" and "BIP" without touching the database.
 * When the admin later gets an editable etalase table, only this file changes.
 */

export type ShelfGroup = "type" | "theme" | "pick";

export type Shelf = {
  name: string;
  slug: string;
  group: ShelfGroup;
  /** Normalised category names that belong to this shelf (type shelves). */
  categories?: string[];
  /** Normalised collection names (theme shelves). */
  collections?: string[];
  /** Normalised tag names (pick shelves). */
  tags?: string[];
  /** Lower-case words in the product name (e.g. "couple" for Sets). */
  nameIncludes?: string[];
};

export const normaliseName = (value: string | undefined | null) =>
  (value || "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** SHOP BY TYPE — order is the order shown everywhere. */
export const TYPE_SHELVES: Shelf[] = [
  {
    name: "Shirts & Dresses",
    slug: "shirts-dresses",
    group: "type",
    categories: ["shirt", "shirts", "dress", "dresses", "tshirt", "skirt", "dressshirt", "dressandshirt", "shirtdress"],
  },
  {
    name: "Bibs & Collars",
    slug: "bibs-collars",
    group: "type",
    categories: ["bip", "bib", "bibs", "bipcollar", "bibcollar", "bibscollar", "collar", "collars", "scarf", "bibsandcollars"],
  },
  {
    name: "Costumes",
    slug: "costumes",
    group: "type",
    categories: ["costume", "costumes", "custome", "customes"],
    // costumes live in the "Costume" collection today, not in a category
    collections: ["costume", "costumes", "custome"],
  },
  {
    name: "Harness",
    slug: "harness",
    group: "type",
    categories: ["harness", "harnesses"],
  },
  {
    name: "Basics",
    slug: "basics",
    group: "type",
    categories: ["basic", "basics", "basicessential", "basicessentials", "essential", "essentials"],
  },
  {
    name: "Sets",
    slug: "sets",
    group: "type",
    categories: ["couple", "couples", "set", "sets"],
    // couple sets are named "… Couple" across categories
    nameIncludes: ["couple"],
  },
];

/** SHOP BY THEME — seasonal, max 4 shown. Backed by collections. */
export const THEME_SHELVES: Shelf[] = [
  { name: "Christmas", slug: "christmas", group: "theme", collections: ["christmas", "christmascollection"] },
  { name: "Lunar New Year", slug: "lunar-new-year", group: "theme", collections: ["lunarnewyear", "lunar", "cny", "chinesenewyear"] },
  { name: "Casual", slug: "casual", group: "theme", collections: ["casual", "casualcollection"] },
];

/** SHOP BY PICK. "new" and "back-in-stock" are computed, the rest are tags. */
export const PICK_SHELVES: Shelf[] = [
  { name: "New", slug: "new", group: "pick" },
  { name: "Best Sellers", slug: "best-sellers", group: "pick", tags: ["bestsellers", "bestseller", "bestselling"], collections: ["bestselling", "bestsellers", "bestseller"] },
  { name: "Back in Stock", slug: "back-in-stock", group: "pick" },
  { name: "Limited", slug: "limited", group: "pick", tags: ["limited", "limitedstock", "limitedstocks", "limitededition"], collections: ["limited", "limitedstock", "limitedstocks", "limitededition"] },
  { name: "Sale", slug: "sale", group: "pick", tags: ["sale", "onsale", "promo"], collections: ["sale", "onsale", "promo"] },
];

/** INFO links (footer + phone menu). */
export const INFO_LINKS = [
  { name: "About", href: "/about-us" },
  { name: "Stores", href: "/stores" },
  { name: "Payments", href: "/payments" },
  { name: "FAQ", href: "/faq" },
  { name: "Contact", href: "/contact-us" },
];

export const RESELLER_LINKS = [
  { name: "Partner program", href: "/reseller" },
  { name: "White label", href: "/reseller/white-labeling" },
];

export const shelfHref = (shelf: Shelf) =>
  shelf.group === "theme" ? `/shop/theme/${shelf.slug}` : `/shop/${shelf.slug}`;

export const findShelf = (slug: string, group?: ShelfGroup) =>
  [...TYPE_SHELVES, ...THEME_SHELVES, ...PICK_SHELVES].find(
    (s) => s.slug === slug && (!group || s.group === group),
  );

/** The type shelf a category name belongs to, if any. */
export const shelfForCategory = (categoryName: string | undefined | null) => {
  const n = normaliseName(categoryName);
  if (!n) return undefined;
  return TYPE_SHELVES.find((s) => s.categories?.includes(n));
};

/** Sizes in the order shoppers expect (UI-006). Unknown values go last. */
export const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2L", "3L", "4L", "5L", "6L", "7L", "8L", "9L"];

export const sortSizes = (sizes: string[]) =>
  [...new Set(sizes.map((s) => s.toUpperCase()))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
