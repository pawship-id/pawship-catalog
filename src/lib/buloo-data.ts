/**
 * LL-046 (PLAN §2a): reads of Buloo customer + pet data, cached by Next.
 * Server only. Used when BULOO_DATA_SOURCE=buloo.
 *
 * One cache entry per customer: `GET /customers/:id?include=pets` returns the
 * customer and all ACTIVE pets in the full shape, so home, /pets, a pet page,
 * the profile and checkout share it (rate limit 120/min per key).
 * Tags: `buloo:customer:<id>` + `buloo:pets:<id>`; the webhook and the
 * website's own writes clear them (bustCustomer / bustPets). `revalidate: 600`
 * is the fallback when a webhook is missed.
 *
 * Errors are not cached: when Buloo is down and the entry is gone, the read
 * throws and the page shows "cannot load right now".
 */
import { revalidateTag, unstable_cache } from "next/cache";
import { getBulooCustomerWithPets, getBulooGrooms, getBulooMemberships, getBulooPublicPet, getBulooUpcomingBookings, UI_TIMEOUT_MS, type BulooPet } from "@/lib/buloo";
import type { BulooCustomer, BulooPublicPet } from "@/lib/buloo-map";

export const bulooTags = {
  customer: (customerId: string) => `buloo:customer:${customerId}`,
  pets: (customerId: string) => `buloo:pets:${customerId}`,
    grooms: (petId: string) => `buloo:grooms:${petId}`,
  bookings: (customerId: string) => `buloo:bookings:${customerId}`,
  memberships: (customerId: string) => `buloo:memberships:${customerId}`,
  slug: (slug: string) => `buloo:slug:${slug}`,
};

const REVALIDATE_S = 600;

export type BulooCustomerFull = BulooCustomer & { pets: BulooPet[] };

/** unstable_cache puts the text of its callback in the key, so every reader must go through this one. */
const cachedCustomerFull = (customerId: string, load: () => Promise<BulooCustomerFull>): Promise<BulooCustomerFull> =>
  unstable_cache(() => load(), ["buloo-customer-full", customerId], {
    tags: [bulooTags.customer(customerId), bulooTags.pets(customerId)],
    revalidate: REVALIDATE_S,
  })();

/** Customer + active pets (cached). */
export function getCustomerFull(customerId: string): Promise<BulooCustomerFull> {
  return cachedCustomerFull(customerId, () => getBulooCustomerWithPets(customerId, UI_TIMEOUT_MS));
}

export async function getPets(customerId: string): Promise<BulooPet[]> {
  return (await getCustomerFull(customerId)).pets || [];
}

/**
 * The pet to compare an edit with. `fresh` = Buloo was asked just now (nothing
 * was cached); false = the cached copy the page also showed. Null: not in the
 * list or not readable, the caller then reads the pet itself.
 */
export async function getPetForEdit(customerId: string, petId: string): Promise<{ pet: BulooPet; fresh: boolean } | null> {
  let fresh = false;
  const load = async () => {
    const data = await getBulooCustomerWithPets(customerId, UI_TIMEOUT_MS);
    fresh = true; // only after the answer: an expired entry is returned first and renewed in the background
    return data;
  };
  try {
    const pets: BulooPet[] = (await cachedCustomerFull(customerId, load)).pets || [];
    const pet = pets.find((p) => p.id === petId);
    return pet ? { pet, fresh } : null;
  } catch {
    return null;
  }
}

/** One active pet of this customer, or null (another customer's pet is never in the list). */
export async function getPet(customerId: string, petId: string): Promise<BulooPet | null> {
  return (await getPets(customerId)).find((p) => p.id === petId) ?? null;
}

/** Finished grooming visits (cached; the webhook clears it when a booking changes status). */
export const getGrooms = (customerId: string, petId: string) =>
  unstable_cache(() => getBulooGrooms(customerId, petId, UI_TIMEOUT_MS), ["buloo-grooms", customerId, petId], {
    tags: [bulooTags.grooms(petId)],
    revalidate: REVALIDATE_S,
  })();

/**
 * Membership cards + benefits of one pet. The tag is per customer: an owner's
 * card counts for all their pets. Buloo sends no event when a quota is used at
 * the till without a booking, and Next first returns an expired entry, so an
 * old copy is read again here (the old copy is only used when Buloo is down).
 */
export async function getMemberships(customerId: string, petId: string) {
  const load = async () => ({ at: Date.now(), data: await getBulooMemberships(customerId, petId, UI_TIMEOUT_MS) });
  const cached = await unstable_cache(load, ["buloo-memberships", customerId, petId], {
    tags: [bulooTags.memberships(customerId)],
    revalidate: REVALIDATE_S,
  })();
  if (Date.now() - cached.at <= REVALIDATE_S * 1000) return cached.data;
  return load().then((r) => r.data, () => cached.data);
}

/**
 * Bookings ahead. Buloo sends an event for a status change and a new date, but
 * NOT for a new booking, so a copy older than a minute is read again here (the
 * old copy is only used when Buloo is down).
 */
const BOOKINGS_FRESH_S = 60;
export async function getUpcomingBookings(customerId: string) {
  const load = async () => ({ at: Date.now(), data: await getBulooUpcomingBookings(customerId, UI_TIMEOUT_MS) });
  const cached = await unstable_cache(load, ["buloo-bookings", customerId], {
    tags: [bulooTags.bookings(customerId)],
    revalidate: BOOKINGS_FRESH_S,
  })();
  if (Date.now() - cached.at <= BOOKINGS_FRESH_S * 1000) return cached.data;
  return load().then((r) => r.data, () => cached.data);
}

/** pawship.id/<slug> (public, no login). A missing slug is cached as null too; the share route clears it. */
export function getPublicPetBySlug(slug: string): Promise<BulooPublicPet | null> {
  return unstable_cache(() => getBulooPublicPet(slug, UI_TIMEOUT_MS), ["buloo-public-pet", slug], {
    tags: [bulooTags.slug(slug)],
    revalidate: 300,
  })();
}

/** revalidateTag outside a Next request (scripts) throws: ignore there. */
function bust(...tags: string[]) {
  for (const t of tags) {
    try {
      revalidateTag(t);
    } catch {
      /* not in a Next server context */
    }
  }
}

export const bustCustomer = (customerId: string) => bust(bulooTags.customer(customerId));
export const bustPets = (customerId: string, ...slugs: (string | null | undefined)[]) =>
  bust(bulooTags.pets(customerId), ...slugs.filter((s): s is string => !!s).map(bulooTags.slug));
export const bustSlug = (slug: string) => bust(bulooTags.slug(slug));
