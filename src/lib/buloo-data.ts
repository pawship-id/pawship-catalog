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
import { getBulooCustomerWithPets, getBulooPublicPet, UI_TIMEOUT_MS, type BulooPet } from "@/lib/buloo";
import type { BulooCustomer, BulooPublicPet } from "@/lib/buloo-map";

export const bulooTags = {
  customer: (customerId: string) => `buloo:customer:${customerId}`,
  pets: (customerId: string) => `buloo:pets:${customerId}`,
  slug: (slug: string) => `buloo:slug:${slug}`,
};

const REVALIDATE_S = 600;

export type BulooCustomerFull = BulooCustomer & { pets: BulooPet[] };

/** Customer + active pets (cached). */
export function getCustomerFull(customerId: string): Promise<BulooCustomerFull> {
  return unstable_cache(() => getBulooCustomerWithPets(customerId, UI_TIMEOUT_MS), ["buloo-customer-full", customerId], {
    tags: [bulooTags.customer(customerId), bulooTags.pets(customerId)],
    revalidate: REVALIDATE_S,
  })();
}

export async function getPets(customerId: string): Promise<BulooPet[]> {
  return (await getCustomerFull(customerId)).pets || [];
}

/** One active pet of this customer, or null (another customer's pet is never in the list). */
export async function getPet(customerId: string, petId: string): Promise<BulooPet | null> {
  return (await getPets(customerId)).find((p) => p.id === petId) ?? null;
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
