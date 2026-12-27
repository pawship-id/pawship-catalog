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
  photo: string | null;
  isActive: boolean;
};

export type BulooCustomer = {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string | null;
  address?: string | null;
  location?: { lat: number; lng: number } | null;
  pets: BulooPetBrief[];
};

export type BulooMedical = {
  allergies: { name: string; severity?: "severe" | "mild"; note?: string | null }[];
  conditions: { name: string; foundAt?: string | null; note?: string | null }[];
  medications: { name: string; dose?: string | null; frequency?: string | null; since?: string | null }[];
  vaccinations: { type: string; givenAt: string; nextDueAt?: string | null }[];
  vet: { clinicName?: string | null; phone?: string | null };
};

/** `GET /customers/:id/pets` items and `GET …/pets/:petId` (same shape). */
export type BulooPet = {
  id: string;
  name: string;
  species: { id: string; name: string } | null;
  isActive: boolean;
  sex: "male" | "female" | "unknown" | null;
  breed: { id: string; name: string } | null;
  birthDate: string | null;
  weightKg: number | null;
  clothingSize: { chestCm: number | null; neckCm: number | null; backCm: number | null; usualSize: string | null } | null;
  medical?: BulooMedical;
  updatedAt?: string;
};

export type PetOptions = {
  species: { id: string; name: string }[];
  breeds: { id: string; name: string; speciesId: string }[];
  sizes: { id: string; name: string }[];
  furTypes: { id: string; name: string }[];
};

/** The website pet fields that are shared with Buloo (top-level keys, as in sanitizePetPatch). */
export const SHARED_PET_FIELDS = ["name", "sex", "birthDate", "weightKg", "breed", "size", "measurements", "allergies", "vet"] as const;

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
  allergies?: string[];
  vet?: string;
  measurements?: { neckCm?: number; chestCm?: number; backCm?: number };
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
const toWebSex = (s?: string | null) => (s === "female" ? "girl" : s === "male" ? "boy" : undefined);
const ymd = (d?: Date | string) => (d ? new Date(d).toISOString().slice(0, 10) : null);

/** Website keeps address parts; Buloo keeps one line. */
export const addressLine = (a?: { address?: string; district?: string; city?: string; zipCode?: string } | null) =>
  a ? [a.address, a.district, a.city, a.zipCode].map((x) => x?.trim()).filter(Boolean).join(", ") || null : null;

export const findSpecies = (opts: PetOptions, species: "dog" | "cat") => opts.species.find((s) => toWebSpecies(s.name) === species);

export const findBreed = (opts: PetOptions, speciesId: string | undefined, breed?: string) =>
  breed && speciesId ? opts.breeds.find((b) => b.speciesId === speciesId && norm(b.name) === norm(breed)) : undefined;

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
    description: pet.breed && !breed ? `Ras (dari website): ${pet.breed}` : undefined,
    clothingSize: hasClothing ? c : undefined,
  };
  if (pet.allergies?.length || pet.vet) {
    body.medical = {
      allergies: (pet.allergies || []).map((name) => ({ name })),
      conditions: [],
      medications: [],
      vaccinations: [],
      vet: { clinicName: pet.vet || null, phone: null },
    };
  }
  return dropUndefined(body);
}

/**
 * Body for `PATCH /customers/:id/pets/:petId` with only the fields in `changed`.
 * `currentMedical` is Buloo's medical file right now: `medical` replaces the whole
 * file, so the parts the website does not own (conditions, medications, vaccinations,
 * allergy severity/notes set by staff) are carried over.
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
  if (has("size") || has("measurements")) body.clothingSize = clothing(pet);
  if ((has("allergies") || has("vet")) && currentMedical) {
    const keep = new Map(currentMedical.allergies.map((a) => [norm(a.name), a]));
    body.medical = {
      ...currentMedical,
      allergies: has("allergies") ? (pet.allergies || []).map((name) => keep.get(norm(name)) ?? { name }) : currentMedical.allergies,
      vet: has("vet") ? { ...currentMedical.vet, clinicName: pet.vet || null } : currentMedical.vet,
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
    "measurements.neckCm": c?.neckCm ?? undefined,
    "measurements.chestCm": c?.chestCm ?? undefined,
    "measurements.backCm": c?.backCm ?? undefined,
    allergies: bp.medical?.allergies?.length ? bp.medical.allergies.map((a) => a.name.slice(0, 40)).slice(0, 10) : undefined,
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
  if (local.weightKg && !bp.weightKg) out.push("weightKg");
  const m = local.measurements || {};
  const localClothing = m.chestCm || m.neckCm || m.backCm || local.size;
  const bulooClothing = c && (c.chestCm || c.neckCm || c.backCm || c.usualSize);
  if (localClothing && !bulooClothing) out.push("measurements");
  if (local.allergies?.length && !bp.medical?.allergies?.length) out.push("allergies");
  if (local.vet && !bp.medical?.vet?.clinicName) out.push("vet");
  return out;
}

export type LinkIssue = "email_mismatch" | "duplicate_phone" | "email_taken";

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
