import type { FurType, PetView, PetVisits } from "@/lib/pets";
import { BULOO_RULES } from "@/lib/buloo-rules";

/**
 * Website ↔ Buloo field mapping (LL-046). Pure functions, no database or
 * network, so they can be unit tested (scripts/tests/buloo.test.ts).
 * API: Buloo Integration API v1 (PawCRM-Backend/docs/integrations-v1.md).
 */

export type BulooPetBrief = {
  id: string;
  code: string;
  name: string;
  species: { id: string; name: string } | null;
  photo: BulooPhoto | string | null;
  isActive: boolean;
};

export type BulooPhoto = { url: string; mediumUrl?: string | null; thumbUrl?: string | null; updatedAt?: string | null };

/**
 * Buloo staging hands out photo addresses on its own machine
 * (http://localhost:5000/media/…, MEDIA_PUBLIC_BASE_URL not set there), which
 * no phone can open. The same file is served by the API host, so point there.
 */
export function bulooPhotoUrl(photo?: BulooPhoto | null, apiUrl = process.env.BULOO_API_URL): string | undefined {
  const url = photo?.mediumUrl || photo?.url;
  if (!url) return undefined;
  const local = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/.*)$/i.exec(url);
  if (!local || !apiUrl) return url;
  try {
    return new URL(apiUrl).origin + local[1];
  } catch {
    return url;
  }
}

/** Owner's own fields (PUT …/app-profile replaces the whole object). */
export type BulooAppProfile = {
  personality: string[];
  loves: string[];
  careful: string[];
  food: { main?: string | null; portion?: string | null; times: string[]; treats?: string | null };
  walks: string[];
  medsTime?: string | null;
  note?: string | null;
};

export type BulooAddressDetail = {
  street: string;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
};

export type BulooCustomer = {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string | null;
  address?: string | null;
  addressDetail?: BulooAddressDetail | null;
  location?: { lat: number; lng: number } | null;
  notifications?: { bookingReminder?: boolean; membershipRenewal?: boolean; promo?: boolean };
  updatedAt?: string;
  /** brief on `lookup`; the full pet shape on `GET /customers/:id?include=pets` (active pets only) */
  pets: (BulooPetBrief | BulooPet)[];
};

export type BulooMedical = {
  allergies: { name: string; severity?: "severe" | "mild"; note?: string | null }[];
  conditions: { name: string; foundAt?: string | null; note?: string | null }[];
  medications: { name: string; dose?: string | null; frequency?: string | null; since?: string | null }[];
  vaccinations: { type: string; givenAt?: string | null; nextDueAt?: string | null }[];
  vet: { clinicName?: string | null; phone?: string | null };
};

/** `GET /customers/:id/pets` items and `GET …/pets/:petId` (same shape). */
export type BulooPet = {
  id: string;
  code?: string;
  name: string;
  species: { id: string; name: string } | null;
  isActive: boolean;
  customerId?: string;
  sex: "male" | "female" | "unknown" | null;
  breed: { id: string; name: string } | null;
  birthDate: string | null;
  weightKg: number | null;
  furType?: { id: string; name: string } | null;
  description?: string | null;
  clothingSize: { chestCm: number | null; neckCm: number | null; backCm: number | null; usualSize: string | null } | null;
  medical?: BulooMedical;
  photo?: BulooPhoto | null;
  appProfile?: BulooAppProfile | null;
  shareSlug?: string | null;
  updatedAt?: string;
};

/** `GET /pets/by-share-slug/:slug`: public fields only. */
export type BulooPublicPet = {
  shareSlug: string;
  name: string;
  species: { id: string; name: string } | null;
  breed: { id: string; name: string } | null;
  sex: "male" | "female" | "unknown" | null;
  birthYear: number | null;
  usualSize: string | null;
  photo: BulooPhoto | null;
  appProfile: { personality?: string[]; loves?: string[] } | null;
  ownerFirstName: string | null;
  isActive: boolean;
};

export type PetOptions = {
  species: { id: string; name: string }[];
  breeds: { id: string; name: string; speciesId: string }[];
  sizes: { id: string; name: string }[];
  furTypes: { id: string; name: string }[];
};

/** The website pet fields that are shared with Buloo (top-level keys, as in sanitizePetPatch). */
export const SHARED_PET_FIELDS = ["name", "sex", "birthDate", "weightKg", "breed", "furType", "size", "measurements", "allergies", "severeAllergies", "vet"] as const;

export type WebVaccine = { name: string; given?: Date | string | null; due?: Date | string | null };

/** Minimal website pet shape these helpers read. */
export type WebPet = {
  _id?: unknown;
  name: string;
  species: "dog" | "cat";
  bulooPetId?: string;
  breed?: string;
  sex?: "girl" | "boy";
  birthDate?: Date | string;
  weightKg?: number;
  size?: string;
  furType?: FurType;
  allergies?: string[];
  severeAllergies?: string[];
  vet?: string;
  measurements?: { neckCm?: number; chestCm?: number; backCm?: number };
  vaccines?: WebVaccine[];
  meds?: string;
};

export const norm = (s?: string | null) => (s || "").trim().toLowerCase();

export const sameEmail = (a?: string | null, b?: string | null) => !!a && !!b && norm(a) === norm(b);

/** Buloo species name → website species. Other species (rabbit, bird…) are not shown on the website in V1. */
export const toWebSpecies = (name?: string | null): "dog" | "cat" | null => {
  const n = norm(name);
  if (/anjing|dog/.test(n)) return "dog";
  if (/kucing|cat/.test(n)) return "cat";
  return null;
};

/** Buloo clothing size → website PET_SIZES ("2L" is "XXL" on the website). */
export const toWebSize = (s?: string | null) => (s === "2L" ? "XXL" : s || undefined);

/** Website size → Buloo clothing size. Buloo has no "XXS" and calls "XXL" "2L" (checked on staging 26 Dec 2026). */
export const toBulooSize = (s?: string | null) => (s === "XXL" ? "2L" : s && s !== "XXS" ? s : null);

const toBulooSex = (s?: string) => (s === "girl" ? "female" : s === "boy" ? "male" : "unknown");
export const toWebSex = (s?: string | null) => (s === "female" ? "girl" : s === "male" ? "boy" : undefined);
const ymd = (d?: Date | string) => (d ? new Date(d).toISOString().slice(0, 10) : null);

/** Website keeps address parts; Buloo keeps one line. */
export const addressLine = (a?: { address?: string; district?: string; city?: string; zipCode?: string } | null) =>
  a ? [a.address, a.district, a.city, a.zipCode].map((x) => x?.trim()).filter(Boolean).join(", ") || null : null;

export const findSpecies = (opts: PetOptions, species: "dog" | "cat") => opts.species.find((s) => toWebSpecies(s.name) === species);

export const findBreed = (opts: PetOptions, speciesId: string | undefined, breed?: string) =>
  breed && speciesId ? opts.breeds.find((b) => b.speciesId === speciesId && norm(b.name) === norm(breed)) : undefined;

/** Buloo coat option → website; an option the website does not offer → undefined. */
export const toWebFur = (name?: string | null): FurType | undefined => {
  const n = norm(name);
  if (/panjang|long/.test(n)) return "long";
  if (/pendek|short/.test(n)) return "short";
  return undefined;
};

/** The Buloo option for a coat type: the preferred names first (BULOO_RULES), else any that means the same. */
export const findFurType = (opts: PetOptions, fur?: FurType) => {
  if (!fur) return undefined;
  const list = opts.furTypes || [];
  for (const name of BULOO_RULES.furTypeNames[fur]) {
    const hit = list.find((f) => norm(f.name) === norm(name));
    if (hit) return hit;
  }
  return list.find((f) => toWebFur(f.name) === fur);
};

const clothing = (pet: WebPet) => {
  const m = pet.measurements || {};
  return { chestCm: m.chestCm ?? null, neckCm: m.neckCm ?? null, backCm: m.backCm ?? null, usualSize: toBulooSize(pet.size) };
};

const dropUndefined = <T extends Record<string, unknown>>(o: T) => {
  Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]);
  return o;
};

/** A weight Buloo accepts: > 0 (Buloo cannot store 0 or clear it). */
export const validWeight = (w?: number | null): w is number => typeof w === "number" && Number.isFinite(w) && w > 0;

/**
 * Body for `POST /customers/:id/pets`. Every pet is sent (BO 26 Dec 2026: all
 * pets must be in Buloo); the integration API takes a pet without a weight,
 * so `weightKg` is only in the body when it is > 0.
 */
export function petCreateBody(pet: WebPet, opts: PetOptions): Record<string, unknown> {
  const species = findSpecies(opts, pet.species);
  if (!species) throw new Error("species_not_found");
  const breed = findBreed(opts, species.id, pet.breed);
  const c = clothing(pet);
  const hasClothing = c.chestCm != null || c.neckCm != null || c.backCm != null || !!c.usualSize;
  const body: Record<string, unknown> = {
    name: pet.name,
    species: species.id,
    weightKg: validWeight(pet.weightKg) ? pet.weightKg : undefined,
    sex: pet.sex ? toBulooSex(pet.sex) : undefined,
    birthDate: pet.birthDate ? ymd(pet.birthDate) : undefined,
    breed: breed?.id,
    furType: findFurType(opts, pet.furType)?.id,
    description: pet.breed && !breed ? `Ras (dari website): ${pet.breed}` : undefined,
    clothingSize: hasClothing ? c : undefined,
  };
  if (pet.allergies?.length || pet.vet || pet.vaccines?.some((v) => v.name) || pet.meds?.trim()) {
    body.medical = {
      allergies: allergiesFromWeb(pet, []),
      conditions: [],
      medications: medicationsFromWeb(pet.meds, []),
      vaccinations: vaccinationsFromWeb(pet.vaccines, []),
      vet: { clinicName: pet.vet || null, phone: null },
    };
  }
  return dropUndefined(body);
}

/**
 * Body for `PATCH /customers/:id/pets/:petId` with only the fields in `changed`.
 * `currentMedical` is Buloo's medical file right now: `medical` replaces the whole
 * file, so the parts the website does not own (conditions, medications, vaccinations,
 * allergy notes set by staff) are carried over.
 */
export function petPatchBody(pet: WebPet, changed: string[], opts: PetOptions | null, currentMedical: BulooMedical | null) {
  const has = (k: string) => changed.includes(k);
  const body: Record<string, unknown> = {};
  if (has("name")) body.name = pet.name;
  if (has("sex")) body.sex = toBulooSex(pet.sex);
  if (has("birthDate")) body.birthDate = ymd(pet.birthDate);
  if (has("weightKg") && validWeight(pet.weightKg)) body.weightKg = pet.weightKg; // Buloo cannot clear the weight
  if (has("breed") && opts) {
    const breed = findBreed(opts, findSpecies(opts, pet.species)?.id, pet.breed);
    body.breed = breed?.id ?? null;
    if (pet.breed && !breed) body.description = `Ras (dari website): ${pet.breed}`;
  }
  if (has("furType") && opts) body.furType = findFurType(opts, pet.furType)?.id ?? null;
  if (has("size") || has("measurements")) body.clothingSize = clothing(pet);
  const allergy = has("allergies") || has("severeAllergies");
  if ((allergy || has("vet") || has("vaccines") || has("meds")) && currentMedical) {
    body.medical = {
      ...currentMedical,
      allergies: allergy ? allergiesFromWeb(pet, currentMedical.allergies) : currentMedical.allergies,
      vet: has("vet") ? { ...currentMedical.vet, clinicName: pet.vet || null } : currentMedical.vet,
      vaccinations: has("vaccines") ? vaccinationsFromWeb(pet.vaccines, currentMedical.vaccinations) : currentMedical.vaccinations,
      medications: has("meds") ? medicationsFromWeb(pet.meds, currentMedical.medications) : currentMedical.medications,
    };
  }
  return body;
}

/**
 * Buloo → website for the shared fields. Empty values in Buloo never clear a
 * website value (a pet linked by name may have details only the website knows).
 * Returns a Mongo $set.
 */
export function sharedFieldsFromBuloo(bp: BulooPet): Record<string, unknown> {
  const c = bp.clothingSize;
  const set: Record<string, unknown> = {
    name: bp.name?.trim() ? bp.name.trim().slice(0, 40) : undefined,
    sex: toWebSex(bp.sex),
    breed: bp.breed?.name?.slice(0, 60),
    birthDate: bp.birthDate ? new Date(bp.birthDate) : undefined,
    weightKg: bp.weightKg && bp.weightKg > 0 && bp.weightKg <= 150 ? bp.weightKg : undefined,
    size: toWebSize(c?.usualSize),
    furType: toWebFur(bp.furType?.name),
    "measurements.neckCm": c?.neckCm ?? undefined,
    "measurements.chestCm": c?.chestCm ?? undefined,
    "measurements.backCm": c?.backCm ?? undefined,
    allergies: bp.medical?.allergies?.length ? bp.medical.allergies.map((a) => a.name) : undefined,
    severeAllergies: bp.medical?.allergies?.length ? severeNames(bp.medical) : undefined,
    vet: bp.medical?.vet?.clinicName?.slice(0, 80) || undefined,
  };
  return dropUndefined(set);
}

/** Shared fields the website has filled in but Buloo has empty: sent to Buloo when a pet is first linked by name. */
export function gapFields(local: WebPet, bp: BulooPet): string[] {
  const out: string[] = [];
  const c = bp.clothingSize;
  if (local.sex && (!bp.sex || bp.sex === "unknown")) out.push("sex");
  if (local.breed && !bp.breed) out.push("breed");
  if (local.birthDate && !bp.birthDate) out.push("birthDate");
  if (local.furType && !bp.furType) out.push("furType");
  if (local.weightKg && !bp.weightKg) out.push("weightKg");
  const m = local.measurements || {};
  const localClothing = m.chestCm || m.neckCm || m.backCm || local.size;
  const bulooClothing = c && (c.chestCm || c.neckCm || c.backCm || c.usualSize);
  if (localClothing && !bulooClothing) out.push("measurements");
  if (local.allergies?.length && !bp.medical?.allergies?.length) out.push("allergies");
  if (local.vet && !bp.medical?.vet?.clinicName) out.push("vet");
  return out;
}

/** customer_removed: set by the webhook when the Buloo customer was deleted (linked again at the next login) */
export type LinkIssue = "email_mismatch" | "duplicate_phone" | "email_taken" | "customer_removed";

/** K1 decision on a `lookup` result (before any create). */
export function decideLookup(
  found: { matches: { email: string | null; id: string }[]; warning: string | null },
  proof: { phoneVerified: boolean; verifiedEmail?: string | null },
): { action: "link"; customerId: string } | { action: "needs_shop"; reason: LinkIssue } | { action: "create" } {
  if (found.warning === "duplicate_phone" || found.matches.length > 1) return { action: "needs_shop", reason: "duplicate_phone" };
  if (found.matches.length === 1) {
    const c = found.matches[0];
    return proof.phoneVerified || sameEmail(c.email, proof.verifiedEmail)
      ? { action: "link", customerId: c.id }
      : { action: "needs_shop", reason: "email_mismatch" };
  }
  return { action: "create" };
}

/**
 * Which website pets without `bulooPetId` are the same pet as one already in
 * Buloo (same name, case-insensitive, and same species), and which must be
 * created. A Buloo pet is matched once; archived pets, pets already linked to
 * another website pet and pets the user removed on the website (`hidden`) are
 * never matched. Used by the pet sync and by the backfill script.
 */
export function planPetLinks<L extends { _id: unknown; name: string; species: "dog" | "cat"; bulooPetId?: string | null }>(
  local: L[],
  remote: BulooPet[],
  hidden: Set<string> = new Set(),
): { link: { pet: L; remote: BulooPet }[]; create: L[] } {
  const taken = new Set(local.map((p) => p.bulooPetId).filter(Boolean) as string[]);
  const link: { pet: L; remote: BulooPet }[] = [];
  const create: L[] = [];
  for (const pet of local.filter((p) => !p.bulooPetId)) {
    const match = remote.find(
      (r) => r.isActive && !taken.has(r.id) && !hidden.has(r.id) && norm(r.name) === norm(pet.name) && toWebSpecies(r.species?.name) === pet.species,
    );
    if (match) {
      taken.add(match.id);
      link.push({ pet, remote: match });
    } else create.push(pet);
  }
  return { link, create };
}

// ---- medical: allergies ----------------------------------------------------

const severeNames = (m?: BulooMedical | null) => (m?.allergies || []).filter((a) => a.severity === "severe").map((a) => a.name);

/**
 * Website allergies → Buloo. One already in Buloo keeps its staff note. The
 * severity is the owner's choice; when the website does not know it
 * (`severeAllergies` missing) Buloo's stays, and a new one gets Buloo's default (mild).
 */
export function allergiesFromWeb(pet: Pick<WebPet, "allergies" | "severeAllergies">, current: BulooMedical["allergies"]): BulooMedical["allergies"] {
  const keep = new Map(current.map((a) => [norm(a.name), a]));
  const severe = pet.severeAllergies && new Set(pet.severeAllergies.map(norm));
  return (pet.allergies || []).map((name) => {
    const old = keep.get(norm(name)) ?? { name };
    return severe ? { ...old, severity: severe.has(norm(name)) ? ("severe" as const) : ("mild" as const) } : old;
  });
}

// ---- medical: vaccines + medications ---------------------------------------

/**
 * Website vaccines `{ name, given, due }` → Buloo `vaccinations { type, givenAt, nextDueAt }`.
 * A vaccine that is already in Buloo (same type) keeps its other staff fields,
 * and its `givenAt` when the website sends none. Buloo refuses the WHOLE medical
 * file (422) when one vaccine has no `givenAt`: check vaccinesWithoutDate first.
 */
export function vaccinationsFromWeb(
  vaccines: WebVaccine[] | undefined,
  current: BulooMedical["vaccinations"],
): BulooMedical["vaccinations"] {
  const used = new Set<number>();
  return (vaccines || [])
    .filter((v) => v.name?.trim())
    .map((v) => {
      const due = v.due ? ymd(v.due) : null;
      const pick = (same: (c: BulooMedical["vaccinations"][number]) => boolean) => {
        const i = current.findIndex((c, j) => !used.has(j) && norm(c.type) === norm(v.name) && same(c));
        if (i >= 0) used.add(i);
        return i >= 0 ? current[i] : undefined;
      };
      const keep = pick((c) => (c.nextDueAt ? ymd(c.nextDueAt) : null) === due) ?? pick(() => true);
      return { ...(keep || {}), type: v.name.trim(), givenAt: v.given ? ymd(v.given) : (keep?.givenAt ?? null), nextDueAt: due };
    });
}

/** Website vaccines Buloo would refuse (422): no date given, on the website or in Buloo. */
export function vaccinesWithoutDate(vaccines: WebVaccine[] | undefined, current: BulooMedical["vaccinations"]) {
  return vaccinationsFromWeb(vaccines, current).filter((v) => !v.givenAt).map((v) => v.type);
}

/** Buloo medications → the website's one-line "meds" text. */
export const medsText = (m?: BulooMedical["medications"] | null) => (m || []).map((x) => x.name).filter(Boolean).join(", ") || undefined;

/** The website's "meds" text → Buloo medications (comma separated); a name already in Buloo keeps its dose/frequency. */
export function medicationsFromWeb(meds: string | undefined | null, current: BulooMedical["medications"]): BulooMedical["medications"] {
  const keep = new Map(current.map((m) => [norm(m.name), m]));
  const names = [...new Set((meds || "").split(/[,\n]/).map((x) => x.trim().slice(0, 120)).filter(Boolean))].slice(0, 10);
  return names.map((name) => keep.get(norm(name)) ?? { name, dose: null, frequency: null, since: null });
}

// ---- Buloo pet → website PetView -------------------------------------------

const WEB_BREED = /^Ras \(dari website\): (.+)$/m;

/**
 * A Buloo pet in the shape the pet pages already use (`PetView`), so the
 * components barely change. `_id` is the Buloo pet id. Archived pets and
 * species the website does not show (rabbit, bird…) → null.
 */
export function petViewFromBuloo(bp: BulooPet, share?: { views: number; signups: number }): PetView | null {
  const species = toWebSpecies(bp.species?.name);
  if (!species || !bp.isActive) return null;
  const a = bp.appProfile;
  const c = bp.clothingSize;
  const m = bp.medical;
  return {
    _id: bp.id,
    name: bp.name,
    species,
    slug: bp.shareSlug || undefined,
    photo: bp.photo?.url ? { url: bulooPhotoUrl(bp.photo)! } : undefined,
    breed: bp.breed?.name || WEB_BREED.exec(bp.description || "")?.[1]?.trim() || undefined,
    sex: toWebSex(bp.sex),
    birthDate: bp.birthDate || undefined,
    weightKg: validWeight(bp.weightKg) ? bp.weightKg : undefined,
    size: toWebSize(c?.usualSize) as PetView["size"],
    furType: toWebFur(bp.furType?.name),
    personality: a?.personality || [],
    loves: a?.loves || [],
    careful: a?.careful || [],
    note: a?.note || undefined,
    food: { main: a?.food?.main || undefined, portion: a?.food?.portion || undefined, times: a?.food?.times || [], treats: a?.food?.treats || undefined },
    walks: a?.walks || [],
    allergies: (m?.allergies || []).map((x) => x.name),
    severeAllergies: severeNames(m),
    vaccines: (m?.vaccinations || []).map((v) => ({ name: v.type, given: v.givenAt || undefined, due: v.nextDueAt || undefined })),
    meds: medsText(m?.medications),
    medsTime: a?.medsTime || undefined,
    vet: m?.vet?.clinicName || undefined,
    measurements: { neckCm: c?.neckCm ?? undefined, chestCm: c?.chestCm ?? undefined, backCm: c?.backCm ?? undefined },
    share,
    bulooLinked: true,
  };
}

/** `GET …/pets/:petId/grooms`: finished grooming visits (at most the last 200). */
export type BulooGrooms = {
  count: number;
  lastGroomedAt?: string | null;
  items: { bookingId: string; bookingNumber?: string; date: string; service?: string | null; branch?: { id: string; name: string } | null }[];
};

export function visitsFromBuloo(g: BulooGrooms): PetVisits {
  const items = (g.items || [])
    .filter((x) => x.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((x) => ({ id: x.bookingId, date: x.date, service: x.service || undefined, branch: x.branch?.name || undefined }));
  return { count: g.count ?? items.length, since: items.at(-1)?.date, items: items.slice(0, 20) };
}

/** `GET …/bookings?upcoming=true` items (only what "Next up" shows). */
export type BulooBooking = {
  id: string;
  number?: string | null;
  status: string;
  scheduledAt: string | null;
  branch?: { id: string; name: string | null } | null;
  pet?: { id: string; name: string | null } | null;
  service?: { name?: string | null } | null;
};

/** The website keys that live in Buloo's `appProfile` (the rest are pet fields / `medical`). */
export const APP_PROFILE_FIELDS = ["personality", "loves", "careful", "food", "walks", "medsTime", "note"] as const;
/** Website keys sent with `PATCH …/pets/:id` (incl. `medical`). */
export const PET_PATCH_FIELDS = [...SHARED_PET_FIELDS, "vaccines", "meds"] as const;

type AppSource = Partial<Pick<PetView, "personality" | "loves" | "careful" | "food" | "walks" | "medsTime" | "note">>;

/** Body for `PUT …/app-profile`: always the whole object (fields left out become empty). */
export function appProfileFromWeb(p: AppSource): BulooAppProfile {
  const tags = (v?: string[]) => {
    const seen = new Set<string>();
    return (v || []).map((x) => x.trim().slice(0, 30)).filter((x) => x && !seen.has(norm(x)) && seen.add(norm(x))).slice(0, 8);
  };
  const times = (v: string[] | undefined, max: number) => [...new Set((v || []).filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort().slice(0, max);
  const text = (v: string | undefined | null, max: number) => (v?.trim() ? v.trim().slice(0, max) : null);
  return {
    personality: tags(p.personality),
    loves: tags(p.loves),
    careful: tags(p.careful),
    food: { main: text(p.food?.main, 80), portion: text(p.food?.portion, 40), times: times(p.food?.times, 6), treats: text(p.food?.treats, 80) },
    walks: times(p.walks, 4),
    medsTime: p.medsTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.medsTime) ? p.medsTime : null,
    note: text(p.note, 300),
  };
}

/** True when the owner filled in anything that goes to `appProfile`. */
export const hasAppProfile = (p: AppSource) => {
  const a = appProfileFromWeb(p);
  return !!(a.personality.length || a.loves.length || a.careful.length || a.walks.length || a.food.times.length || a.food.main || a.food.portion || a.food.treats || a.medsTime || a.note);
};

/**
 * Apply a sanitizePetPatch() result (Mongo-style `$set` / `$unset` with dotted
 * keys) to a PetView, and say which top-level keys really changed.
 */
export function applyPetPatch(view: PetView, set: Record<string, unknown>, unset: Record<string, unknown>) {
  const next: any = JSON.parse(JSON.stringify(view));
  const put = (path: string, value: unknown) => {
    const keys = path.split(".");
    let o = next;
    for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    if (value === undefined) delete o[keys[keys.length - 1]];
    else o[keys[keys.length - 1]] = value instanceof Date ? value.toISOString() : value;
  };
  for (const [k, v] of Object.entries(set)) put(k, v);
  for (const k of Object.keys(unset)) put(k, undefined);
  const touched = [...new Set([...Object.keys(set), ...Object.keys(unset)].map((k) => k.split(".")[0]))];
  const same = (k: string) => JSON.stringify(normView((view as any)[k])) === JSON.stringify(normView(next[k]));
  return { next: next as PetView, changed: touched.filter((k) => !same(k)) };
}

/** Compare values the way they are stored (dates as YYYY-MM-DD, empty = missing). */
function normView(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return undefined;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  if (Array.isArray(v)) return v.map(normView);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, normView(x)]).filter(([, x]) => x !== undefined).sort());
  return v;
}

// ---- address ---------------------------------------------------------------

/** Website country names (checkout list) ↔ ISO-2 codes Buloo stores. */
const COUNTRIES: [string, string][] = [
  ["ID", "Indonesia"], ["SG", "Singapore"], ["MY", "Malaysia"], ["TH", "Thailand"], ["PH", "Philippines"], ["VN", "Vietnam"],
  ["HK", "Hong Kong"], ["CN", "China"], ["JP", "Japan"], ["KR", "South Korea"], ["AU", "Australia"], ["NZ", "New Zealand"],
  ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"],
];

/** "Indonesia" / "id" / "UK" → "ID" / "GB"; empty → "ID" (Buloo's default); unknown → null. */
export const toIso2 = (c?: string | null): string | null => {
  const n = norm(c);
  if (!n) return "ID";
  if (n === "uk") return "GB";
  if (/^[a-z]{2}$/.test(n)) return n.toUpperCase();
  return COUNTRIES.find(([, name]) => norm(name) === n)?.[0] ?? null;
};
export const countryName = (code?: string | null) => (code ? COUNTRIES.find(([c]) => c === code.toUpperCase())?.[1] ?? code : undefined);

export type WebAddress = { address?: string; district?: string; city?: string; zipCode?: string; country?: string };

/**
 * Website shipping address → Buloo `addressDetail`. Fields the website does not
 * have (province, recipient) are kept from `current`. No street → null (Buloo
 * requires it; `null` clears the address).
 */
export function addressDetailFromWeb(a: WebAddress | null | undefined, current?: BulooAddressDetail | null): BulooAddressDetail | null {
  const t = (v: string | undefined | null, max: number) => (v?.trim() ? v.trim().slice(0, max) : null);
  const street = t(a?.address, 255);
  if (!street) return null;
  return {
    street,
    district: t(a?.district, 80),
    city: t(a?.city, 80),
    province: current?.province ?? null,
    postalCode: t(a?.zipCode, 10),
    country: toIso2(a?.country) ?? current?.country ?? "ID",
    recipientName: current?.recipientName ?? null,
    recipientPhone: current?.recipientPhone ?? null,
  };
}

/** Buloo `addressDetail` → the website shipping address shape (profile page, checkout). */
export function webAddressFromBuloo(d?: BulooAddressDetail | null): WebAddress | null {
  if (!d?.street) return null;
  return { address: d.street, district: d.district || "", city: d.city || "", zipCode: d.postalCode || "", country: countryName(d.country) || "" };
}
