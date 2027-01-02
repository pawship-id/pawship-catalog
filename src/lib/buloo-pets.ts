/**
 * LL-046 (PLAN §2b, §4 "API pet"): pet writes when Buloo is the only store
 * (BULOO_DATA_SOURCE=buloo). Server only. Every write goes straight to Buloo,
 * then the cached reads are cleared. When Buloo fails the write fails: the
 * user sees "could not save, try again" and keeps the form (PLAN §9 no. 1).
 *
 * Each function returns `{ status, body }` for the API route.
 */
import dbConnect from "@/lib/mongodb";
import PetShareStat from "@/lib/models/PetShareStat";
import { petPatchErrors, sanitizePetPatch, type PetFieldErrors, type PetView } from "@/lib/pets";
import {
  BulooError,
  UI_TIMEOUT_MS,
  archiveBulooPet,
  createBulooPet,
  getBulooMemberships,
  getBulooPet,
  getPetOptions,
  patchBulooPet,
  putBulooAppProfile,
  uploadBulooPetPhoto,
  type BulooPet,
} from "@/lib/buloo";
import {
  APP_PROFILE_FIELDS,
  PET_PATCH_FIELDS,
    appProfileFromWeb,
  applyPetPatch,
  findFurType,
  bulooPhotoUrl,
  hasAppProfile,
  petCreateBody,
  petPatchBody,
  petViewFromBuloo,
  vaccinesWithoutDate,
  type BulooMedical,
  type WebPet,
} from "@/lib/buloo-map";
import { bustPets, getPetForEdit, getPets } from "@/lib/buloo-data";
import { myCustomerId } from "@/lib/data/pets";

type Result = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown>, status = 200): Result => ({ status, body: { success: true, ...body } });
const fail = (status: number, code: string, extra: Record<string, unknown> = {}): Result => ({ status, body: { success: false, code, ...extra } });

const EMPTY_MEDICAL: BulooMedical = { allergies: [], conditions: [], medications: [], vaccinations: [], vet: { clinicName: null, phone: null } };

const PARTS: [RegExp, string][] = [
  [/vaccinations/, "vaccines"],
  [/allergies/, "allergies"],
  [/medications|medsTime/, "meds"],
  [/\bvet\b/, "vet"],
  [/weightKg/, "weight"],
  [/birthDate/, "birthday"],
  [/clothingSize/, "sizes"],
  [/breed/, "breed"],
  [/furType/, "furType"],
  [/food|walks/, "food"],
  [/personality|loves|careful/, "personality"],
];
/** Buloo field path → the `pets.f.*` name the form shows. */
const formPart = (path: string) => PARTS.find(([r]) => r.test(path))?.[1];

/** 422 with the refused form fields, or null when the input is fine. */
export const invalidFields = (input: any, extra: PetFieldErrors = {}): Result | null => {
  const fields = { ...petPatchErrors(input), ...extra };
  return Object.keys(fields).length ? fail(422, "invalid_fields", { fields }) : null;
};

/** Buloo error → API answer. Validation answers keep Buloo's code; outages become 502 buloo_unavailable. */
export function fromBulooError(e: unknown): Result {
  if (e instanceof BulooError) {
    if (e.status === 404) return fail(404, "not_found");
    if (e.status === 413 || e.code === "file_too_large") return fail(400, "too_big");
    if (e.code === "unsupported_media") return fail(400, "bad_type");
    if (e.code === "validation_failed") {
      // say which part of the form Buloo refused (details[].field = "body.medical.vaccinations.0.givenAt")
      const at = Array.isArray(e.details) ? (e.details as any[]).map((d) => String(d?.field || "")) : [];
      return fail(422, "validation_failed", { requestId: e.requestId, parts: [...new Set(at.map(formPart).filter(Boolean))] });
    }
    if (e.status === 409 || e.status === 422 || e.status === 400) return fail(e.status, e.code, { requestId: e.requestId });
  }
  console.warn("[buloo] pet write:", (e as any)?.message || e);
  return fail(502, "buloo_unavailable", e instanceof BulooError && e.requestId ? { requestId: e.requestId } : {});
}

/** The linked customer, or the answer to give when the account is not linked (PLAN §2e). */
async function customerOr(userId: string): Promise<{ customerId: string } | Result> {
  const { customerId, linkIssue } = await myCustomerId(userId);
  if (customerId) return { customerId };
  return fail(409, linkIssue ? "needs_shop" : "not_linked");
}

const blankView = (name: string, species: "dog" | "cat"): PetView => ({
  _id: "",
  name,
  species,
  personality: [],
  loves: [],
  careful: [],
  food: { times: [] },
  walks: [],
  allergies: [],
  vaccines: [],
  measurements: {},
});

/**
 * A breed Buloo does not know is kept as a line in `description`. Replace that
 * line only, so a description written by staff stays.
 */
function mergeDescription(body: Record<string, unknown>, current?: string | null) {
  if (typeof body.description !== "string" || !current) return;
  const lines = current.split("\n").filter((l) => !/^Ras \(dari website\): /.test(l));
  body.description = [...lines, body.description].filter(Boolean).join("\n");
}

async function shareOf(bp: BulooPet) {
  if (!bp.shareSlug) return undefined;
  await dbConnect();
  const s = await PetShareStat.findOne({ slug: bp.shareSlug }).select("views signups").lean();
  return s ? { views: s.views || 0, signups: s.signups || 0 } : undefined;
}

/** POST /api/public/pets */
export async function bulooAddPet(userId: string, input: any): Promise<Result> {
  const c = await customerOr(userId);
  if ("status" in c) return c;
  const name = String(input.name || "").trim().slice(0, 40);
  const species = input.species === "cat" ? "cat" : input.species === "dog" ? "dog" : null;
  if (!name || !species) return fail(400, "bad_input");
  const bad = invalidFields(input);
  if (bad) return bad;
  try {
    const { set, unset } = sanitizePetPatch({ ...input, name, species });
    const { next } = applyPetPatch(blankView(name, species), set, unset);
    const noDate = vaccinesWithoutDate(next.vaccines, []);
    if (noDate.length) return fail(422, "vaccine_needs_date", { vaccines: noDate });
    // both are reads Buloo answers in 1–2 s each: ask at the same time
    const [pets, options] = await Promise.all([getPets(c.customerId), getPetOptions()]);
    if (pets.length >= 20) return fail(400, "too_many");
    let pet = await createBulooPet(c.customerId, userId, petCreateBody(next as WebPet, options));
    if (hasAppProfile(next)) pet = await putBulooAppProfile(c.customerId, pet.id, appProfileFromWeb(next));
    bustPets(c.customerId);
    return ok({ data: { _id: pet.id, name: pet.name, species } }, 201);
  } catch (e) {
    return fromBulooError(e);
  }
}

/** Changes that rewrite something staff also edit (medical is sent whole, a breed may touch `description`): compare with Buloo's latest. */
const NEEDS_LATEST = ["allergies", "severeAllergies", "vaccines", "meds", "vet", "breed"];

/** PATCH /api/public/pets/:id — pet fields + medical → PATCH; owner's fields → PUT app-profile. */
export async function bulooUpdatePet(userId: string, petId: string, input: any): Promise<Result> {
  const c = await customerOr(userId);
  if ("status" in c) return c;
  try {
    // each Buloo call takes 1–2 s: compare with the cached pet, and read the pet again only when the change needs it
    const cached = await getPetForEdit(c.customerId, petId);
    let current = cached?.pet ?? (await getBulooPet(c.customerId, petId));
    let view = petViewFromBuloo(current);
    if (!view) return fail(404, "not_found");
    // Buloo cannot clear a weight: do not say "Saved" while the old one stays
    const cleared = input.weightKg !== undefined && !String(input.weightKg ?? "").trim() && !!view.weightKg;
    const bad = invalidFields(input, cleared ? { weightKg: "weightEmpty" } : {});
    if (bad) return bad;
    const { set, unset } = sanitizePetPatch(input);
    delete set.species; // dog/cat cannot change (prices and breeds depend on it)
    let { next, changed } = applyPetPatch(view, set, unset);
    if (cached && !cached.fresh && changed.some((k) => NEEDS_LATEST.includes(k))) {
      current = await getBulooPet(c.customerId, petId);
      view = petViewFromBuloo(current);
      if (!view) return fail(404, "not_found");
      ({ next, changed } = applyPetPatch(view, set, unset));
    }
    const petFields = changed.filter((k) => (PET_PATCH_FIELDS as readonly string[]).includes(k));
    const appFields = changed.filter((k) => (APP_PROFILE_FIELDS as readonly string[]).includes(k));
    if (petFields.includes("vaccines")) {
      const noDate = vaccinesWithoutDate(next.vaccines, current.medical?.vaccinations || []);
      if (noDate.length) return fail(422, "vaccine_needs_date", { vaccines: noDate });
    }
    let body: Record<string, unknown> = {};
    if (petFields.length) {
      const opts = petFields.includes("breed") || petFields.includes("furType") ? await getPetOptions() : null;
      // the shop has no such option: say so, never "Saved" for something that was dropped
      if (opts && petFields.includes("furType") && next.furType && !findFurType(opts, next.furType)) return fail(422, "validation_failed", { parts: ["furType"] });
      body = petPatchBody(next as WebPet, petFields, opts, current.medical ?? EMPTY_MEDICAL);
      mergeDescription(body, current.description);
    }
    // Buloo stores the two parts apart, so both are sent at once (each call takes 1–2 s)
    const [patched, profiled] = await Promise.allSettled([
      Object.keys(body).length ? patchBulooPet(c.customerId, petId, body) : null,
      appFields.length ? putBulooAppProfile(c.customerId, petId, appProfileFromWeb(next)) : null,
    ]);
    // one part may be saved while the other failed: the cached pet is old either way
    if (Object.keys(body).length || appFields.length) bustPets(c.customerId, current.shareSlug);
    if (patched.status === "rejected") throw patched.reason;
    if (profiled.status === "rejected") throw profiled.reason;
    // each answer may miss the other part: take the app profile from its own answer
    const latest = patched.value && profiled.value ? { ...patched.value, appProfile: profiled.value.appProfile } : (patched.value ?? profiled.value ?? current);
    return ok({ data: petViewFromBuloo(latest, await shareOf(latest)) });
  } catch (e) {
    return fromBulooError(e);
  }
}

/** The 409 behind "this pet still has a membership" (same body in both data modes). */
const hasMembership = (cards: { name?: string | null; until?: string | null }[]) =>
  fail(409, "pet_has_active_membership", { memberships: cards.map((c) => ({ name: c.name || "Membership", until: c.until || undefined })) });

/**
 * BULOO_DATA_SOURCE=local: the website removes its own copy and Buloo is not
 * asked, so the same rule is checked here first. Null = may be removed (also
 * when Buloo cannot be read: a slow Buloo never blocks the website's own data).
 */
export async function membershipBlocksRemoval(userId: string, bulooPetId: string): Promise<Result | null> {
  try {
    const { customerId } = await myCustomerId(userId);
    if (!customerId) return null;
    // only the pet's own cards: an owner's card stays valid for the other pets
    const own = (await getBulooMemberships(customerId, bulooPetId, UI_TIMEOUT_MS)).cards || [];
    const running = own.filter((c) => c.status !== "cancelled" && c.status !== "expired");
    return running.length ? hasMembership(running.map((c) => ({ name: c.plan?.name, until: c.endDate }))) : null;
  } catch (e: any) {
    console.warn("[buloo] membership check before removal:", e?.message || e);
    return null;
  }
}

/** DELETE /api/public/pets/:id → archive (P3). Open bookings or a running membership → 409 with the details. */
export async function bulooArchivePet(userId: string, petId: string): Promise<Result> {
  const c = await customerOr(userId);
  if ("status" in c) return c;
  try {
    await archiveBulooPet(c.customerId, petId);
    bustPets(c.customerId);
    return ok({});
  } catch (e) {
    if (e instanceof BulooError && e.code === "pet_has_open_booking") {
      const bookings = Array.isArray(e.details) ? (e.details as any[]).map((b) => ({ number: b.bookingNumber, scheduledAt: b.scheduledAt })) : [];
      return fail(409, "pet_has_open_booking", { bookings });
    }
    if (e instanceof BulooError && e.code === "pet_has_active_membership") {
      return hasMembership(Array.isArray(e.details) ? (e.details as any[]).map((m) => ({ name: m.planName, until: m.endDate })) : []);
    }
    return fromBulooError(e);
  }
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

/** POST /api/public/pets/:id/photo → Buloo (P2). HEIC is converted in the browser first. */
export async function bulooPetPhoto(userId: string, petId: string, file: File): Promise<Result> {
  const c = await customerOr(userId);
  if ("status" in c) return c;
  if (!PHOTO_TYPES.includes(file.type)) return fail(400, "bad_type");
  if (file.size > PHOTO_MAX_BYTES) return fail(400, "too_big");
  try {
    const pet = await uploadBulooPetPhoto(c.customerId, petId, new Uint8Array(await file.arrayBuffer()), file.type, file.name || "photo");
    bustPets(c.customerId, pet.shareSlug);
    const url = bulooPhotoUrl(pet.photo);
    return ok({ data: { photo: url ? { url } : undefined } });
  } catch (e) {
    return fromBulooError(e);
  }
}
