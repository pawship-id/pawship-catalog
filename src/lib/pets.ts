/**
 * Pet profile helpers shared by the API (server) and the pet pages (client).
 * No database imports here.
 */
import { BULOO_RULES } from "@/lib/buloo-rules";

export const PET_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3L", "4L", "5L", "6L", "7L"] as const;
export type PetSize = (typeof PET_SIZES)[number];

/** Sizes offered in the pet form. XXS is not a Buloo size (BULOO_RULES.offerXXS); a pet that has it keeps it. */
export const petSizeChoices = (current?: string) =>
  PET_SIZES.filter((s) => s !== "XXS" || BULOO_RULES.offerXXS || current === "XXS");

/** Tag suggestions from the design (`pet` screen). The pawrent can also type their own. */
export const TAGS = {
  personality: ["👑 Drama queen", "😴 Lazy", "⚡ Zoomies", "🥰 Clingy", "🎾 Ball obsessed", "🛁 Spa lover"],
  loves: ["🤍 Belly rubs", "🍗 Chicken", "🚗 Car rides", "🐶 Other dogs"],
  careful: ["😨 Dryer", "💅 Nail trim", "🐱 Cats", "👶 Kids"],
} as const;

export type PetView = {
  _id: string;
  name: string;
  species: "dog" | "cat";
  slug?: string;
  photo?: { url: string; publicId?: string };
  breed?: string;
  sex?: "girl" | "boy";
  birthDate?: string;
  weightKg?: number;
  size?: PetSize;
  personality: string[];
  loves: string[];
  careful: string[];
  note?: string;
  food: { main?: string; portion?: string; times: string[]; treats?: string };
  walks: string[];
  allergies: string[];
  vaccines: { name: string; due?: string }[];
  meds?: string;
  medsTime?: string;
  vet?: string;
  measurements: { neckCm?: number; chestCm?: number; backCm?: number };
  share?: { views: number; signups: number };
  createdAt?: string;
  /** also saved in Buloo (the shop's system); the Buloo id itself stays on the server */
  bulooLinked?: boolean;
};

/** The only fields that may leave the account (share card, public page). Never health, food or measurements. */
export type PublicPet = Pick<PetView, "name" | "species" | "slug" | "photo" | "breed" | "sex" | "size" | "personality" | "loves"> & {
  birthYear?: number;
  since?: string;
};

export const toPublicPet = (p: PetView): PublicPet => ({
  name: p.name,
  species: p.species,
  slug: p.slug,
  photo: p.photo ? { url: p.photo.url } : undefined,
  breed: p.breed,
  sex: p.sex,
  size: p.size,
  personality: (p.personality || []).slice(0, 4),
  loves: (p.loves || []).slice(0, 4),
  birthYear: p.birthDate ? new Date(p.birthDate).getFullYear() : undefined,
  since: p.createdAt,
});

/** Profile meter ("Profile 85%"): one point per useful field filled in. */
export const profileScore = (p: PetView) => {
  const checks: [boolean, string][] = [
    [!!p.photo?.url, "photo"],
    [!!p.breed, "breed"],
    [!!p.birthDate, "birthday"],
    [!!p.weightKg, "weight"],
    [!!p.size, "size"],
    [(p.personality?.length || 0) + (p.loves?.length || 0) > 0, "personality"],
    [!!p.food?.main, "food"],
    [(p.allergies?.length || 0) > 0 || !!p.vet, "health"],
    [(p.vaccines?.length || 0) > 0, "vaccines"],
    [!!(p.measurements?.chestCm || p.measurements?.neckCm), "sizes"],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), next: checks.find(([ok]) => !ok)?.[1] };
};

/** "3 yrs 2 mo" / "8 mo" / "3 th 2 bln" */
export const ageText = (birth: string | Date | undefined, lang: "en" | "id" = "en", now = new Date()) => {
  if (!birth) return "";
  const b = new Date(birth);
  if (Number.isNaN(b.getTime()) || b > now) return "";
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months -= 1;
  const y = Math.floor(months / 12);
  const m = months % 12;
  const Y = lang === "id" ? "th" : y === 1 ? "yr" : "yrs";
  const M = lang === "id" ? "bln" : "mo";
  if (y && m) return `${y} ${Y} ${m} ${M}`;
  if (y) return `${y} ${Y}`;
  return `${Math.max(m, 0)} ${M}`;
};

/** Days until the next birthday (0 = today). */
export const daysToBirthday = (birth: string | Date | undefined, now = new Date()) => {
  if (!birth) return null;
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
  if (next < today) next = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
  return Math.round((next.getTime() - today.getTime()) / 86400000);
};

/** Days until a date (negative = overdue). */
export const daysUntil = (d: string | Date | undefined, now = new Date()) => {
  if (!d) return null;
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((day.getTime() - today.getTime()) / 86400000);
};

/** "5,5" / "5.5" → 5.5; null when empty or not a weight (0.1–150 kg). Used by the add-pet forms. */
export const parseWeight = (v: string) => {
  const n = Number(String(v).trim().replace(",", "."));
  return v.trim() && Number.isFinite(n) && n >= 0.1 && n <= 150 ? Math.round(n * 10) / 10 : null;
};

// ---- input sanitising (API) ------------------------------------------------

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const num = (v: unknown, min: number, max: number) => {
  if (v === "" || v === null) return null;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : undefined;
};
const list = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x, maxLen)).filter((x): x is string => !!x))].slice(0, maxItems) : undefined;
const date = (v: unknown) => {
  if (v === "" || v === null) return null;
  if (typeof v !== "string") return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Whitelist a PATCH body into a Mongo $set / $unset. Unknown keys are ignored;
 * `null` / "" clears an optional field. Owner, slug, photo and share stats
 * cannot be set here.
 */
export const sanitizePetPatch = (body: any) => {
  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  const put = (key: string, v: unknown) => {
    if (v === undefined) return;
    if (v === null || v === "") unset[key] = "";
    else set[key] = v;
  };
  if (body.name !== undefined) {
    const n = str(body.name, 40);
    if (n) set.name = n;
  }
  if (body.species === "dog" || body.species === "cat") set.species = body.species;
  if (body.breed !== undefined) put("breed", str(body.breed, 60) ?? null);
  if (body.sex !== undefined) put("sex", body.sex === "girl" || body.sex === "boy" ? body.sex : null);
  if (body.birthDate !== undefined) {
    const d = date(body.birthDate);
    put("birthDate", d && d > new Date() ? undefined : d);
  }
  if (body.weightKg !== undefined) put("weightKg", num(body.weightKg, 0.1, 150));
  if (body.size !== undefined) put("size", PET_SIZES.includes(body.size) ? body.size : null);
  for (const k of ["personality", "loves", "careful"] as const) if (body[k] !== undefined) set[k] = list(body[k], 8, 30) ?? [];
  if (body.note !== undefined) put("note", str(body.note, 300) ?? null);

  if (body.food && typeof body.food === "object") {
    if (body.food.main !== undefined) put("food.main", str(body.food.main, 80) ?? null);
    if (body.food.portion !== undefined) put("food.portion", str(body.food.portion, 40) ?? null);
    if (body.food.treats !== undefined) put("food.treats", str(body.food.treats, 80) ?? null);
    if (body.food.times !== undefined) set["food.times"] = (list(body.food.times, 6, 5) ?? []).filter((x) => TIME.test(x)).sort();
  }
  if (body.walks !== undefined) set.walks = (list(body.walks, 4, 5) ?? []).filter((x) => TIME.test(x)).sort();
  if (body.allergies !== undefined) set.allergies = list(body.allergies, 10, 40) ?? [];
  if (body.vaccines !== undefined && Array.isArray(body.vaccines)) {
    set.vaccines = body.vaccines
      .slice(0, 10)
      .map((v: any) => ({ name: str(v?.name, 40), due: date(v?.due) || undefined }))
      .filter((v: any) => v.name);
  }
  if (body.meds !== undefined) put("meds", str(body.meds, 120) ?? null);
  if (body.medsTime !== undefined) put("medsTime", typeof body.medsTime === "string" && TIME.test(body.medsTime) ? body.medsTime : null);
  if (body.vet !== undefined) put("vet", str(body.vet, 80) ?? null);
  if (body.measurements && typeof body.measurements === "object") {
    if (body.measurements.neckCm !== undefined) put("measurements.neckCm", num(body.measurements.neckCm, 1, 200));
    if (body.measurements.chestCm !== undefined) put("measurements.chestCm", num(body.measurements.chestCm, 1, 300));
    if (body.measurements.backCm !== undefined) put("measurements.backCm", num(body.measurements.backCm, 1, 300));
  }
  return { set, unset };
};

/** "Mochi" → "mochi"; letters/digits/dashes only. */
export const slugBase = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24) || "pet";
