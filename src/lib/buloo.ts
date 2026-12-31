/**
 * Buloo link (LL-046), server only.
 * API: Buloo Integration API v1 (PawCRM-Backend/docs/integrations-v1.md).
 * Guide: PANDUAN-Website-Pawship-Sambung-Buloo.md (26 Dec 2026).
 *
 * Rule K1 (23 Dec 2026): Buloo data may be used for an account ONLY when
 *   (a) the email code was correct AND that email is the Buloo customer's email, or
 *   (b) the WhatsApp number is verified (user.phoneVerifiedAt is set).
 *
 * Nothing here may fail a website request: a slow or broken Buloo means the
 * website keeps working on its own data and tries again later.
 */
import crypto from "crypto";
import { after } from "next/server";
import { unstable_cache } from "next/cache";
import User from "@/lib/models/User";
import Pet from "@/lib/models/Pet";
import { rateLimit } from "@/lib/auth-otp";
import { dataSource } from "@/lib/buloo-rules";
import type { BulooMemberships } from "@/lib/rewards";
import {
  SHARED_PET_FIELDS,
  addressLine,
  decideLookup,
  gapFields,
  petCreateBody,
  petPatchBody,
  planPetLinks,
  sameEmail,
  sharedFieldsFromBuloo,
  toWebSize,
  toWebSpecies,
  type BulooAddressDetail,
  type BulooAppProfile,
  type BulooBooking,
    type BulooCustomer,
  type BulooGrooms,

  type BulooPet,
  type BulooPublicPet,
  type LinkIssue,
  type PetOptions,
  type WebPet,
} from "@/lib/buloo-map";

export { addressLine };
export type { BulooCustomer, BulooPet, BulooPublicPet, LinkIssue };

/** reads without a tighter limit */
const TIMEOUT_MS = 10_000;
/**
 * writes (create / edit / archive / profile): Buloo staging takes ~5 s to create
 * a pet, so 10 s cut saves off and the user saw "Belum bisa menyimpan" (502).
 * A cut write is safe to repeat: POSTs carry an Idempotency-Key.
 */
const WRITE_TIMEOUT_MS = 25_000;
/** reads while a page renders or the user logs in: a slow Buloo must not hold the user for long */
export const UI_TIMEOUT_MS = 6_000;

export class BulooError extends Error {
  status: number;
  code: string;
  requestId?: string;
  /** Buloo answered from its Idempotency-Key store (`Idempotent-Replayed: true`): an earlier answer, not a new check */
  replayed: boolean;
  /** e.g. 409 pet_has_open_booking → [{ bookingId, bookingNumber, scheduledAt }] */
  details?: unknown;

  // written out (no `public` in the constructor) so the unit tests can load this file with plain node
  constructor(status: number, code: string, requestId?: string, replayed = false, details?: unknown) {
    super(`Buloo ${status} ${code}${requestId ? ` (${requestId})` : ""}`);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.replayed = replayed;
    this.details = details;
  }
}

export const bulooEnabled = () => !!process.env.BULOO_API_URL && !!process.env.BULOO_API_KEY;

/**
 * Scripts only (backfill): wait `minGapMs` between requests and, on `429`, wait
 * `Retry-After` and try again. Website requests never wait like this.
 */
const pacing = { minGapMs: 0, retry429: false, last: 0 };
export function configureBuloo(opts: { minGapMs?: number; retry429?: boolean }) {
  Object.assign(pacing, opts);
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One call to Buloo. Returns `{ status, data }`; throws BulooError on 4xx/5xx, timeout or network error. */
export async function bulooFetch<T = any>(
  path: string,
  opts: { method?: "GET" | "POST" | "PATCH" | "PUT"; body?: unknown; idempotencyKey?: string; timeoutMs?: number } = {},
  attempt = 0,
): Promise<{ status: number; data: T; replayed: boolean }> {
  if (!bulooEnabled()) throw new BulooError(0, "not_configured");
  if (pacing.minGapMs) {
    const wait = pacing.last + pacing.minGapMs - Date.now();
    if (wait > 0) await sleep(wait);
    pacing.last = Date.now();
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${process.env.BULOO_API_KEY}`,
    Accept: "application/json",
  };
  // multipart (photo upload): fetch sets the boundary itself
  const multipart = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !multipart) headers["Content-Type"] = "application/json";
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;

  let res: Response;
  try {
    res = await fetch(`${process.env.BULOO_API_URL!.replace(/\/+$/, "")}${path}`, {
      method: opts.method || "GET",
      headers,
      body: multipart ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(opts.timeoutMs ?? (!opts.method || opts.method === "GET" ? TIMEOUT_MS : WRITE_TIMEOUT_MS)),
      cache: "no-store",
    });
  } catch (e: any) {
    throw new BulooError(0, e?.name === "TimeoutError" ? "timeout" : "network");
  }
  const json: any = await res.json().catch(() => ({}));
  if (res.status === 429 && pacing.retry429 && attempt < 5) {
    const seconds = Math.min(Number(res.headers.get("retry-after")) || 10, 120);
    console.warn(`[buloo] 429 rate_limited, waiting ${seconds}s`);
    await sleep(seconds * 1000);
    return bulooFetch<T>(path, opts, attempt + 1);
  }
  if (!res.ok || json?.success === false) {
    const err = new BulooError(
      res.status,
      json?.code || "unknown",
      json?.requestId || res.headers.get("x-request-id") || undefined,
      res.headers.get("idempotent-replayed") === "true",
      json?.details,
    );
    if (json?.details) console.warn("[buloo]", err.message, JSON.stringify(json.details));
    throw err;
  }
  return { status: res.status, data: json.data as T, replayed: res.headers.get("idempotent-replayed") === "true" };
}

const warn = (what: string, e: any) => console.warn(`[buloo] ${what}:`, e?.message || e);

/** Run after the response is sent when inside a request; inline otherwise (scripts). */
function later(fn: () => Promise<unknown>) {
  const run = () => fn().catch((e) => warn("background", e));
  try {
    after(run);
  } catch {
    void run();
  }
}

/** Stable per body, so a retry replays and a changed body does not hit `409 idempotency_key_reused`. */
const bodyKey = (prefix: string, body: unknown) =>
  `${prefix}-${crypto.createHash("sha1").update(JSON.stringify(body)).digest("hex").slice(0, 12)}`;

// ---- options ---------------------------------------------------------------

let optionsCache: { at: number; data: PetOptions } | null = null;

/** Shared by all server instances: a new instance does not have to ask Buloo again (1–2 s). */
const sharedPetOptions = async (): Promise<PetOptions> => {
  const load = async () => (await bulooFetch<PetOptions>("/pet-options")).data;
  try {
    return await unstable_cache(load, ["buloo-pet-options"], { revalidate: 3600 })();
  } catch (e) {
    if (e instanceof BulooError) throw e;
    return load(); // scripts run outside Next: there is no cache
  }
};

/** Buloo's pet option lists (species, breeds…), cached 1 hour. */
export async function getPetOptions(): Promise<PetOptions> {
  if (optionsCache && Date.now() - optionsCache.at < 3600_000) return optionsCache.data;
  const data = await sharedPetOptions();
  optionsCache = { at: Date.now(), data };
  return data;
}

// ---- customer --------------------------------------------------------------

export type ConnectResult =
  | { status: "linked"; customerId: string; created: boolean }
  | { status: "needs_shop"; reason: LinkIssue }
  | { status: "pending"; reason: string; requestId?: string };

/**
 * Find-or-create the Buloo customer for this account and store `bulooCustomerId` (§3a).
 * Call after the email code is proven (login and sign-up), after WhatsApp
 * verification, and now and then while the account is still unlinked.
 */
export async function connectBuloo(opts: {
  userId: string;
  name: string;
  phone: string; // +62…
  /** email whose code was just proven, or the account's verified email */
  verifiedEmail?: string | null;
  phoneVerified: boolean;
  /** "login": short timeouts, pushing website-only pets happens after the response */
  context?: "login" | "page";
  /** false = only link the customer; the caller handles pets (backfill script) */
  syncPets?: boolean;
  /** nobody is waiting on a page render: give a slow Buloo the full read/write time */
  patient?: boolean;
}): Promise<ConnectResult> {
  if (!bulooEnabled()) return { status: "pending", reason: "not_configured" };
  if (!opts.phone || (!opts.phoneVerified && !opts.verifiedEmail)) return { status: "pending", reason: "not_proven" };
  const timeoutMs = opts.patient ? TIMEOUT_MS : UI_TIMEOUT_MS;
  const started = Date.now();
  const via = `${opts.context ?? "page"}${opts.patient ? "/patient" : ""}`;
  const proof = { phoneVerified: opts.phoneVerified, verifiedEmail: opts.verifiedEmail };

  const save = async (customerId: string, created: boolean): Promise<ConnectResult> => {
    // only link an account that is still unlinked (two logins at once must not fight)
    await User.updateOne(
      { _id: opts.userId, bulooCustomerId: { $in: [null, ""] } },
      { $set: { bulooCustomerId: customerId }, $unset: { bulooLinkIssue: 1 } },
    );
    // answers "when was this account connected, and by what?" from the logs
    console.info(`[buloo] linked user ${opts.userId} → customer ${customerId} (${created ? "created" : "found"}, via ${via}, ${Date.now() - started} ms)`);
    if (opts.syncPets === false) return { status: "linked", customerId, created };
    if (dataSource() === "buloo") {
      // no website copy to sync; website-only data of this account is copied once (transition)
      later(async () => (await import("@/lib/buloo-migrate")).ensureMigrated(opts.userId));
      return { status: "linked", customerId, created };
    }
    // the pets list is read now (welcome screen shows them); website-only pets are sent afterwards
    await syncPetsFromBuloo(opts.userId, customerId, { timeoutMs, push: opts.context === "login" ? "later" : "now" }).catch((e) =>
      warn("pet sync", e),
    );
    return { status: "linked", customerId, created };
  };
  const needsShop = async (reason: LinkIssue): Promise<ConnectResult> => {
    await User.updateOne({ _id: opts.userId }, { $set: { bulooLinkIssue: reason } });
    return { status: "needs_shop", reason };
  };

  try {
    const { data: found } = await bulooFetch<{ matches: BulooCustomer[]; warning: string | null }>(
      `/customers/lookup?phone=${encodeURIComponent(opts.phone)}`,
      { timeoutMs },
    );
    const decision = decideLookup(found, proof);
    if (decision.action === "link") return save(decision.customerId, false);
    if (decision.action === "needs_shop") return needsShop(decision.reason);

    // not in Buloo yet: create
    const body = { name: opts.name, phone: opts.phone, email: opts.verifiedEmail || undefined };
    try {
      const { data } = await bulooFetch<{ created: boolean; customer: BulooCustomer }>("/customers", {
        method: "POST",
        idempotencyKey: bodyKey(`pw-cust-${opts.userId}`, body),
        body,
        timeoutMs: opts.patient ? WRITE_TIMEOUT_MS : timeoutMs,
      });
      // created:false = the shop added this number in between: apply K1 again
      if (!data.created && !(opts.phoneVerified || sameEmail(data.customer.email, opts.verifiedEmail))) return needsShop("email_mismatch");
      return save(data.customer.id, data.created);
    } catch (e) {
      if (e instanceof BulooError && e.code === "email_taken") return needsShop("email_taken");
      throw e;
    }
  } catch (e: any) {
    warn(`connect user ${opts.userId} (via ${via}, ${Date.now() - started} ms)`, e);
    return e instanceof BulooError ? { status: "pending", reason: e.code, requestId: e.requestId } : { status: "pending", reason: "error" };
  }
}

/**
 * §3f: retry the link for an unlinked account. A slow Buloo (lookup ~3 s on
 * staging) used to lock the account out for 10 minutes; now a page view may try
 * once a minute. An account that waits for the shop (bulooLinkIssue) still
 * tries once per 10 minutes. `patient`: called by the retry card / after the
 * login response, with its own small limit.
 */
export async function ensureBulooLinked(userId: string, opts: { patient?: boolean } = {}) {
  if (!bulooEnabled()) return;
  const user = await User.findById(userId).select("fullName email phoneNumber role emailVerifiedAt phoneVerifiedAt bulooCustomerId bulooLinkIssue");
  if (!user || user.role !== "retail" || user.bulooCustomerId) return;
  // the shop deleted this customer in Buloo (webhook): link again only at the next login, not on a page view
  if (user.bulooLinkIssue === "customer_removed") return;
  if (!user.emailVerifiedAt && !user.phoneVerifiedAt) return;
  const allowed = opts.patient
    ? await rateLimit(`buloo-connect-now:${userId}`, 5, 60)
    : await rateLimit(`buloo-connect:${userId}`, 1, user.bulooLinkIssue ? 600 : 60);
  if (!allowed) return;
  await connectBuloo({
    userId,
    name: user.fullName,
    phone: user.phoneNumber,
    verifiedEmail: user.emailVerifiedAt ? user.email : null,
    phoneVerified: !!user.phoneVerifiedAt,
    context: "page",
    patient: opts.patient,
  });
}

/** The login could not link in time: try again right after the response, with the full time. */
export const retryLinkLater = (userId: string) => later(() => ensureBulooLinked(userId, { patient: true }));

export async function getBulooCustomer(customerId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<BulooCustomer>(`/customers/${customerId}`, { timeoutMs });
  return data;
}

/** Customer + its ACTIVE pets in the full pet shape, in one request (R1). Uncached: src/lib/buloo-data.ts caches it. */
export async function getBulooCustomerWithPets(customerId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<BulooCustomer & { pets: BulooPet[] }>(`/customers/${customerId}?include=pets`, { timeoutMs });
  return data;
}

/**
 * Website profile → Buloo. `addressDetail` rebuilds Buloo's one-line `address`
 * (send one or the other); `addressDetail: null` clears it; `notifications` may
 * be partial. The phone never goes through PATCH (changeBulooPhone).
 */
export async function updateBulooCustomer(
  customerId: string,
  patch: {
    name?: string;
    email?: string;
    address?: string | null;
    addressDetail?: BulooAddressDetail | null;
    location?: { lat: number; lng: number } | null;
    notifications?: { bookingReminder?: boolean; membershipRenewal?: boolean; promo?: boolean };
  },
) {
  const body = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  if (!Object.keys(body).length) return null;
  const { data } = await bulooFetch<BulooCustomer>(`/customers/${customerId}`, { method: "PATCH", body });
  return data;
}

/**
 * C2: the new WhatsApp number, AFTER the website proved it with an OTP to that
 * number (BULOO_RULES.phoneChangeAfterOtp). Same number → 200; used by another
 * customer → 409 phone_taken; unreadable → 422 invalid_phone. The caller then
 * updates users.phoneNumber. Not offered in the UI while WhatsApp verification
 * is off (NEXT_PUBLIC_WA_VERIFICATION).
 */
export async function changeBulooPhone(customerId: string, userId: string, phone: string) {
  const body = { phone, verifiedBy: "app_otp" };
  // a stored 409 must not answer a retry next day (the other customer may have changed number)
  const key = `${bodyKey(`pw-phone-${userId}`, body)}-${new Date().toISOString().slice(0, 10)}`;
  const { data } = await bulooFetch<BulooCustomer>(`/customers/${customerId}/phone`, { method: "POST", idempotencyKey: key, body });
  return data;
}

/**
 * Profile GET (§5a + §5g): send changes that failed earlier, then read the
 * Buloo customer and take its name. Returns the fresh full name (or undefined).
 */
export async function syncProfileWithBuloo(user: any): Promise<string | undefined> {
  if (!user?.bulooCustomerId || !bulooEnabled()) return;
  try {
    if (user.bulooSyncPending) {
      await updateBulooCustomer(user.bulooCustomerId, {
        name: user.fullName,
        address: addressLine(user.retailProfile?.shippingAddress) ?? undefined,
      });
      await User.updateOne({ _id: user._id }, { $unset: { bulooSyncPending: 1 } });
      return;
    }
    const bc = await getBulooCustomer(user.bulooCustomerId, UI_TIMEOUT_MS);
    const set: Record<string, unknown> = {};
    if (bc.name?.trim() && bc.name !== user.fullName) set.fullName = bc.name.trim();
    // the website keeps a structured address: only fill it when the website has none
    if (bc.address && !user.retailProfile?.shippingAddress?.address) set["retailProfile.shippingAddress.address"] = bc.address;
    // email is the website login and is never taken from Buloo
    if (Object.keys(set).length) await User.updateOne({ _id: user._id }, { $set: set });
    return (set.fullName as string) || undefined;
  } catch (e: any) {
    if (e instanceof BulooError && e.status === 404) {
      // removed/merged in Buloo: unlink; connectBuloo runs again later
      await User.updateOne({ _id: user._id }, { $unset: { bulooCustomerId: 1 } });
    } else warn("profile sync", e);
  }
}

// ---- pets ------------------------------------------------------------------

/**
 * Create this website pet in Buloo and store `bulooPetId`. Every pet is sent,
 * with or without a weight (BO 26 Dec 2026); `weightKg` only when > 0.
 */
export async function pushPetToBuloo(customerId: string, pet: any): Promise<string> {
  if (pet.bulooPetId) return pet.bulooPetId;
  const body = petCreateBody(pet as WebPet, await getPetOptions());
  const create = (key: string) => bulooFetch<{ id: string }>(`/customers/${customerId}/pets`, { method: "POST", idempotencyKey: key, body });

  let id: string;
  try {
    id = (await create(`pw-pet-${pet._id}`)).data.id;
  } catch (e) {
    // Buloo keeps 4xx answers under the key. Two cases need another key:
    //  - idempotency_key_reused: an earlier attempt had other details (it may have created the pet);
    //  - a replayed 4xx (e.g. 422 from before Buloo accepted pets without a weight): nothing was created then.
    const retry =
      e instanceof BulooError &&
      (e.code === "idempotency_key_reused" || (e.replayed && e.status >= 400 && e.status < 500 && e.code !== "idempotency_in_progress"));
    if (!retry) throw e;
    // look before creating again, so a lost answer never becomes a second pet
    const { data: remote } = await bulooFetch<BulooPet[]>(`/customers/${customerId}/pets?includeArchived=true`);
    const linked = new Set((await Pet.find({ ownerId: pet.ownerId, bulooPetId: { $type: "string" } }).select("bulooPetId").lean()).map((p) => p.bulooPetId as string));
    const same = planPetLinks([{ _id: pet._id, name: pet.name, species: pet.species }], remote, linked).link[0]?.remote;
    id = same ? same.id : (await create(`${bodyKey(`pw-pet-${pet._id}`, body)}-${Date.now().toString(36)}`)).data.id;
  }
  await Pet.updateOne({ _id: pet._id, bulooPetId: { $exists: false } }, { $set: { bulooPetId: id }, $unset: { bulooSyncPending: 1 } });
  pet.bulooPetId = id;
  return id;
}

export async function getBulooPet(customerId: string, petId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<BulooPet>(`/customers/${customerId}/pets/${petId}`, { timeoutMs });
  return data;
}

/** Finished grooming visits. Uncached: src/lib/buloo-data.ts caches it. */
export async function getBulooGrooms(customerId: string, petId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<BulooGrooms>(`/customers/${customerId}/pets/${petId}/grooms`, { timeoutMs });
  return data;
}

/** The customer's bookings that are still ahead or running, for all pets. Uncached: src/lib/buloo-data.ts caches it. */
export async function getBulooUpcomingBookings(customerId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<{ items: BulooBooking[] }>(`/customers/${customerId}/bookings?upcoming=true&limit=100`, { timeoutMs });
  return data.items || [];
}

/** Membership cards + benefits of one pet (its own cards and the owner's). Uncached: src/lib/buloo-data.ts caches it. */
export async function getBulooMemberships(customerId: string, petId: string, timeoutMs?: number) {
  const { data } = await bulooFetch<BulooMemberships>(`/customers/${customerId}/pets/${petId}/memberships`, { timeoutMs });
  return data;
}

// ---- pet writes used when Buloo is the only store (BULOO_DATA_SOURCE=buloo) --

/**
 * POST …/pets with a key per body, so a retried submit replays instead of making a second pet.
 * A replay can also be an older pet with the same details that was deleted (archived) since:
 * then the user means a new pet, so it is created again under a fresh key.
 */
export async function createBulooPet(customerId: string, userId: string, body: Record<string, unknown>) {
  const path = `/customers/${customerId}/pets`;
  const first = await bulooFetch<BulooPet>(path, { method: "POST", idempotencyKey: bodyKey(`pw-newpet-${userId}`, body), body });
  if (!first.replayed) return first.data;
  const current = await getBulooPet(customerId, first.data.id).catch((e) => {
    if (e instanceof BulooError && e.status === 404) return null;
    throw e;
  });
  if (current && current.isActive !== false) return current;
  const { data } = await bulooFetch<BulooPet>(path, { method: "POST", idempotencyKey: `pw-newpet-${userId}-${crypto.randomUUID()}`, body });
  return data;
}

export async function patchBulooPet(customerId: string, petId: string, body: Record<string, unknown>) {
  const { data } = await bulooFetch<BulooPet>(`/customers/${customerId}/pets/${petId}`, { method: "PATCH", body });
  return data;
}

/** Replaces the whole appProfile (no Idempotency-Key: PUT). Returns the full pet. */
export async function putBulooAppProfile(customerId: string, petId: string, appProfile: BulooAppProfile) {
  const { data } = await bulooFetch<BulooPet>(`/customers/${customerId}/pets/${petId}/app-profile`, { method: "PUT", body: appProfile });
  return data;
}

/**
 * Photo upload (JPG/PNG/WebP ≤ 8 MB; HEIC → 422 unsupported_media, the browser
 * converts it first). Buloo builds the Idempotency-Key from the path only, so
 * the key carries a hash of the file.
 */
export async function uploadBulooPetPhoto(customerId: string, petId: string, bytes: Uint8Array, type: string, filename: string) {
  const hash = crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 16);
  const form = new FormData();
  form.append("file", new Blob([bytes as BlobPart], { type }), filename);
  const { data } = await bulooFetch<BulooPet>(`/customers/${customerId}/pets/${petId}/photo`, {
    method: "POST",
    idempotencyKey: `pw-petphoto-${petId}-${hash}`,
    body: form,
    timeoutMs: 30_000,
  });
  return data;
}

/** One key per user action: a stored 409 (e.g. open booking) must not answer the next try. */
const actionKey = (what: string, petId: string) => `pw-${what}-${petId}-${crypto.randomUUID()}`;

export async function removeBulooPetPhoto(customerId: string, petId: string) {
  const { data } = await bulooFetch<BulooPet>(`/customers/${customerId}/pets/${petId}/photo/remove`, {
    method: "POST",
    idempotencyKey: actionKey("petphoto-rm", petId),
    body: {},
  });
  return data;
}

/** "Hapus pet" (P3): 409 pet_has_open_booking with details [{ bookingId, bookingNumber, scheduledAt }]. */
export async function archiveBulooPet(customerId: string, petId: string, reason = "removed_in_app") {
  await bulooFetch(`/customers/${customerId}/pets/${petId}/archive`, {
    method: "POST",
    idempotencyKey: actionKey("pet-archive", petId),
    body: { reason: reason.slice(0, 60) },
  });
}

export async function unarchiveBulooPet(customerId: string, petId: string) {
  await bulooFetch(`/customers/${customerId}/pets/${petId}/unarchive`, { method: "POST", idempotencyKey: actionKey("pet-unarchive", petId), body: {} });
}

/**
 * P5: the pet's public slug. A pet that has one always gets it back. `preferred`
 * is checked against the website's reserved words by the caller; when Buloo
 * answers 409 slug_unavailable the call is repeated without it (Buloo then
 * derives one from the name and adds -2, -3…).
 */
export async function requestBulooShareSlug(customerId: string, petId: string, preferred?: string): Promise<string> {
  const call = async (body: { preferred?: string }) =>
    (
      await bulooFetch<{ shareSlug: string }>(`/customers/${customerId}/pets/${petId}/share-slug`, {
        method: "POST",
        idempotencyKey: bodyKey(`pw-pet-slug-${petId}`, body),
        body,
      })
    ).data.shareSlug;
  if (!preferred) return call({});
  try {
    return await call({ preferred });
  } catch (e) {
    if (e instanceof BulooError && (e.code === "slug_unavailable" || e.status === 422)) return call({});
    throw e;
  }
}

/** Public mini-profile behind pawship.id/<slug>; null when missing or archived. */
export async function getBulooPublicPet(slug: string, timeoutMs?: number): Promise<BulooPublicPet | null> {
  try {
    const { data } = await bulooFetch<BulooPublicPet>(`/pets/by-share-slug/${encodeURIComponent(slug)}`, { timeoutMs });
    return data?.isActive === false ? null : data;
  } catch (e) {
    if (e instanceof BulooError && e.status === 404) return null;
    throw e;
  }
}

/** Website pet edit → Buloo (§5d). `changed` = top-level website keys, e.g. ["weightKg", "allergies"]. */
export async function updateBulooPet(customerId: string, pet: any, changed: string[]) {
  if (!pet.bulooPetId) return pushPetToBuloo(customerId, pet); // not in Buloo yet (an earlier send failed)
  const shared = changed.filter((k) => (SHARED_PET_FIELDS as readonly string[]).includes(k));
  if (!shared.length) return pet.bulooPetId;
  const opts = shared.includes("breed") || shared.includes("furType") ? await getPetOptions() : null;
  // medical replaces the whole file: start from Buloo's current one
  const medical = shared.includes("allergies") || shared.includes("severeAllergies") || shared.includes("vet") ? (await getBulooPet(customerId, pet.bulooPetId)).medical ?? null : null;
  const body = petPatchBody(pet as WebPet, shared, opts, medical);
  if (Object.keys(body).length) await bulooFetch(`/customers/${customerId}/pets/${pet.bulooPetId}`, { method: "PATCH", body });
  return pet.bulooPetId;
}

/**
 * §3d + §5c: bring the Buloo pets into the website, link same-name pets,
 * and send website-only pets to Buloo.
 */
export async function syncPetsFromBuloo(
  userId: string,
  customerId: string,
  opts: { timeoutMs?: number; push?: "now" | "later" } = {},
) {
  const { data: remote } = await bulooFetch<BulooPet[]>(`/customers/${customerId}/pets?includeArchived=true`, { timeoutMs: opts.timeoutMs });
  const local = await Pet.find({ ownerId: userId });
  // §5f: pets the user deleted on the website stay hidden
  const owner = await User.findById(userId).select("hiddenBulooPetIds").lean<{ hiddenBulooPetIds?: string[] }>();
  const hidden = new Set(owner?.hiddenBulooPetIds || []);

  for (const bp of remote) {
    const mine = local.find((p) => p.bulooPetId === bp.id);
    if (!mine) continue;
    // archived by staff → hidden on the website (shown again when re-activated); shared fields follow Buloo
    const set: Record<string, unknown> = { bulooArchived: !bp.isActive };
    if (!mine.bulooSyncPending) Object.assign(set, sharedFieldsFromBuloo(bp));
    await Pet.updateOne({ _id: mine._id }, { $set: set });
  }

  // same name + species as a Buloo pet → the same pet: link it (no second pet in Buloo)
  const plan = planPetLinks(local, remote, hidden);
  for (const { pet: sameName, remote: bp } of plan.link) {
    // first link: fill Buloo's empty fields from the website, then take Buloo's values
    const gaps = gapFields(sameName as any, bp);
    sameName.bulooPetId = bp.id;
    await Pet.updateOne({ _id: sameName._id }, { $set: { bulooPetId: bp.id } });
    if (gaps.length) await updateBulooPet(customerId, sameName, gaps).catch((e) => warn("fill pet gaps", e));
    await Pet.updateOne({ _id: sameName._id }, { $set: sharedFieldsFromBuloo(bp) });
  }

  // Buloo pets the website does not have yet → website
  for (const bp of remote) {
    if (!bp.isActive || hidden.has(bp.id) || local.some((p) => p.bulooPetId === bp.id)) continue;
    const species = toWebSpecies(bp.species?.name);
    if (!species) continue; // rabbits, birds…: not on the website in V1
    const c = bp.clothingSize;
    try {
      const created = await Pet.create({
        ownerId: userId,
        bulooPetId: bp.id,
        name: bp.name.trim().slice(0, 40) || "Pet",
        species,
        breed: bp.breed?.name?.slice(0, 60),
        sex: bp.sex === "female" ? "girl" : bp.sex === "male" ? "boy" : undefined,
        birthDate: bp.birthDate ? new Date(bp.birthDate) : undefined,
        weightKg: bp.weightKg && bp.weightKg <= 150 ? bp.weightKg : undefined,
        size: toWebSize(c?.usualSize),
        measurements: { neckCm: c?.neckCm ?? undefined, chestCm: c?.chestCm ?? undefined, backCm: c?.backCm ?? undefined },
        allergies: (bp.medical?.allergies || []).map((a) => a.name),
        severeAllergies: (bp.medical?.allergies || []).filter((a) => a.severity === "severe").map((a) => a.name),
        vet: bp.medical?.vet?.clinicName?.slice(0, 80) || undefined,
      });
      local.push(created);
    } catch (e: any) {
      if (e?.code !== 11000) throw e; // another sync created it at the same time
    }
  }

  // website-only pets → Buloo, with or without a weight (BO 26 Dec 2026: every pet is in Buloo).
  // One that fails is sent again by the next syncMyPets / refreshMyPet.
  const toPush = local.filter((p) => !p.bulooPetId);
  const push = async () => {
    for (const p of toPush) await pushPetToBuloo(customerId, p).catch((e) => warn("push pet", e));
  };
  if (!toPush.length) return;
  if (opts.push === "later") later(push);
  else await push();
}

/** /pets, home and GET /api/public/pets: link if still unlinked, else sync pets at most once per 5 minutes. */
export async function syncMyPets(userId: string) {
  if (!bulooEnabled()) return;
  try {
    const user = await User.findById(userId).select("bulooCustomerId role").lean<{ bulooCustomerId?: string; role?: string }>();
    if (!user || user.role !== "retail") return;
    if (!user.bulooCustomerId) return await ensureBulooLinked(userId);
    if (dataSource() === "buloo") return; // pages read Buloo directly (src/lib/buloo-data.ts)
    if (!(await rateLimit(`buloo-pets:${userId}`, 1, 300))) return;
    await syncPetsFromBuloo(userId, user.bulooCustomerId, { timeoutMs: UI_TIMEOUT_MS });
  } catch (e: any) {
    if (e instanceof BulooError && e.status === 404) await User.updateOne({ _id: userId }, { $unset: { bulooCustomerId: 1 } });
    else warn("sync my pets", e);
  }
}

/**
 * Before one pet is shown or edited (§5c + §5g): send what failed earlier,
 * send it if it never reached Buloo, otherwise read Buloo's latest values.
 */
export async function refreshMyPet(userId: string, petId: string) {
  if (!bulooEnabled() || dataSource() === "buloo") return;
  try {
    const user = await User.findById(userId).select("bulooCustomerId").lean<{ bulooCustomerId?: string }>();
    if (!user?.bulooCustomerId) return;
    const pet = await Pet.findOne({ _id: petId, ownerId: userId });
    if (!pet) return;
    if (!pet.bulooPetId) {
      await pushPetToBuloo(user.bulooCustomerId, pet);
      return;
    }
    if (pet.bulooSyncPending) {
      await updateBulooPet(user.bulooCustomerId, pet, [...SHARED_PET_FIELDS]);
      await Pet.updateOne({ _id: pet._id }, { $unset: { bulooSyncPending: 1 } });
      return;
    }
    try {
      const bp = await getBulooPet(user.bulooCustomerId, pet.bulooPetId, UI_TIMEOUT_MS);
      await Pet.updateOne({ _id: pet._id }, { $set: { ...sharedFieldsFromBuloo(bp), bulooArchived: !bp.isActive } });
    } catch (e) {
      if (e instanceof BulooError && e.status === 404) {
        // no longer this customer's pet in Buloo: unlink, keep the website copy
        await Pet.updateOne({ _id: pet._id }, { $unset: { bulooPetId: 1 } });
      } else throw e;
    }
  } catch (e) {
    warn("refresh pet", e);
  }
}

/** POST/PATCH pet routes: send the change to Buloo; on failure mark it so it is sent later. */
export async function pushMyPetChange(userId: string, petId: string, changed: string[] | "created") {
  if (!bulooEnabled() || dataSource() === "buloo") return;
  const user = await User.findById(userId).select("bulooCustomerId").lean<{ bulooCustomerId?: string }>();
  if (!user?.bulooCustomerId) return; // sent when the account gets linked (syncPetsFromBuloo)
  const pet = await Pet.findOne({ _id: petId, ownerId: userId });
  if (!pet) return;
  try {
    if (changed === "created") await pushPetToBuloo(user.bulooCustomerId, pet);
    else await updateBulooPet(user.bulooCustomerId, pet, changed);
  } catch (e) {
    warn("push pet change", e);
    if (pet.bulooPetId) await Pet.updateOne({ _id: pet._id }, { $set: { bulooSyncPending: true } });
  }
}

export type BackfillPetsResult = {
  /** linked to a pet already in Buloo (same name + species) */
  linked: number;
  /** created in Buloo */
  sent: number;
  /** of `sent`, how many had no weight */
  sentWithoutWeight: number;
  failed: number;
  errors: string[];
};

/**
 * Backfill script (npm run backfill:buloo): every website pet without
 * `bulooPetId` goes to Buloo. ONLY ADDS: a same-name Buloo pet is linked
 * (only `bulooPetId` is written on the website), the rest is created in Buloo
 * (Idempotency-Key pw-pet-<petId>, so a second run makes no copies). Nothing
 * is overwritten on either side; Buloo pets are not copied into the website
 * here (the normal sync does that when the user opens the site).
 * `apply: false` = read only, returns what it would do.
 */
export async function backfillPets(userId: string, customerId: string | null, opts: { apply: boolean }): Promise<BackfillPetsResult> {
  const out: BackfillPetsResult = { linked: 0, sent: 0, sentWithoutWeight: 0, failed: 0, errors: [] };
  const local = await Pet.find({ ownerId: userId, bulooPetId: { $exists: false } });
  if (!local.length) return out;
  // a customer that is not created yet (dry run) has no pets in Buloo
  const remote = customerId ? (await bulooFetch<BulooPet[]>(`/customers/${customerId}/pets?includeArchived=true`)).data : [];
  const owner = await User.findById(userId).select("hiddenBulooPetIds").lean<{ hiddenBulooPetIds?: string[] }>();
  const linkedElsewhere = (await Pet.find({ ownerId: userId, bulooPetId: { $type: "string" } }).select("bulooPetId").lean()).map((p) => p.bulooPetId as string);
  const plan = planPetLinks(local, remote, new Set([...(owner?.hiddenBulooPetIds || []), ...linkedElsewhere]));

  for (const { pet, remote: bp } of plan.link) {
    if (opts.apply) {
      const res = await Pet.updateOne({ _id: pet._id, bulooPetId: { $exists: false } }, { $set: { bulooPetId: bp.id } });
      if (!res.modifiedCount) continue;
    }
    out.linked++;
  }
  for (const pet of plan.create) {
    if (!opts.apply) {
      out.sent++;
      if (!(pet.weightKg && pet.weightKg > 0)) out.sentWithoutWeight++;
      continue;
    }
    try {
      await pushPetToBuloo(customerId!, pet);
      out.sent++;
      if (!(pet.weightKg && pet.weightKg > 0)) out.sentWithoutWeight++;
    } catch (e: any) {
      out.failed++;
      out.errors.push(e instanceof BulooError ? `${e.code}${e.requestId ? ` (${e.requestId})` : ""}` : String(e?.message || e));
    }
  }
  return out;
}
