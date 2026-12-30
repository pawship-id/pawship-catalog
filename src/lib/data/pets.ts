// Server-only: pets for the logged-in pawrent and the public pet page.
// BULOO_DATA_SOURCE=local → website `pets` collection (synced with Buloo);
// BULOO_DATA_SOURCE=buloo → Buloo only (src/lib/buloo-data.ts), same PetView shape,
// `_id` = Buloo pet id (PLAN §2d).
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import User from "@/lib/models/User";
import PetShareStat from "@/lib/models/PetShareStat";
import PetIdMap from "@/lib/models/PetIdMap";
import { slugBase, toPublicPet, type PetView, type PetVisits, type PublicPet } from "@/lib/pets";
import { dataSource } from "@/lib/buloo-rules";
import { bulooPhotoUrl, petViewFromBuloo, visitsFromBuloo, toWebSex, toWebSize, toWebSpecies } from "@/lib/buloo-map";
import { getGrooms, getPets, getPublicPetBySlug, bustPets, bustSlug } from "@/lib/buloo-data";
import { ensureBulooLinked, requestBulooShareSlug } from "@/lib/buloo";

const serialise = (v: unknown): any => JSON.parse(JSON.stringify(v));

/** Fields the owner sees (everything but internal ids and sync flags). */
const OWNER_FIELDS = "-ownerId -__v -bulooArchived -bulooSyncPending";

/** The Buloo id stays on the server; the page only needs to know the pet is linked. */
const toView = (p: any): PetView => {
  const { bulooPetId, ...rest } = serialise(p);
  return { ...rest, bulooLinked: !!bulooPetId };
};

/** Archived by staff in Buloo → hidden on the website (LL-046 §5c). */
const VISIBLE = { bulooArchived: { $ne: true } };

async function localPets(userId: string): Promise<PetView[]> {
  if (!Types.ObjectId.isValid(userId)) return [];
  await dbConnect();
  const pets = await Pet.find({ ownerId: userId, ...VISIBLE }).select(OWNER_FIELDS).sort({ createdAt: 1 }).lean();
  return pets.map(toView);
}

async function localPet(userId: string, petId: string): Promise<PetView | null> {
  if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(petId)) return null;
  await dbConnect();
  const pet = await Pet.findOne({ _id: petId, ownerId: userId, ...VISIBLE }).select(OWNER_FIELDS).lean();
  return pet ? toView(pet) : null;
}

/** Public mini-profile behind pawship.id/<slug>: name, photo, breed, tags only. */
async function localPublicPet(slug: string): Promise<(PublicPet & { ownerFirstName?: string }) | null> {
  await dbConnect();
  const pet: any = await Pet.findOne({ slug }).populate({ path: "ownerId", select: "fullName" }).lean();
  if (!pet) return null;
  const first = String(pet.ownerId?.fullName || "").trim().split(/\s+/)[0] || undefined;
  return { ...toPublicPet(serialise({ ...pet, ownerId: undefined })), ownerFirstName: first };
}

/** Give a pet its public slug once ("mochi", "mochi-2", …). */
async function localPetSlug(userId: string, petId: string): Promise<string | null> {
  await dbConnect();
  const pet = await Pet.findOne({ _id: petId, ownerId: userId });
  if (!pet) return null;
  if (pet.slug) return pet.slug;
  const base = slugBase(pet.name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    if (RESERVED.has(candidate)) continue;
    const res = await Pet.updateOne({ _id: pet._id, slug: { $exists: false } }, { $set: { slug: candidate } }).catch((e) => {
      if (e?.code === 11000) return null; // taken: try the next one
      throw e;
    });
    if (res?.modifiedCount) return candidate;
  }
  const fallback = `${base}-${String(petId).slice(-6)}`;
  await Pet.updateOne({ _id: pet._id }, { $set: { slug: fallback } });
  return fallback;
}

// ---- Buloo as the only store ----------------------------------------------

type Owner = { bulooCustomerId?: string; role?: string; bulooLinkIssue?: string; hiddenBulooPetIds?: string[] };

async function owner(userId: string): Promise<Owner | null> {
  if (!Types.ObjectId.isValid(userId)) return null;
  await dbConnect();
  return User.findById(userId).select("bulooCustomerId role bulooLinkIssue hiddenBulooPetIds").lean<Owner>();
}

/** Share counts per slug (website analytics, PetShareStat). */
async function shareStats(slugs: string[]) {
  if (!slugs.length) return new Map<string, { views: number; signups: number }>();
  const rows = await PetShareStat.find({ slug: { $in: slugs } }).select("slug views signups").lean();
  return new Map(rows.map((r) => [r.slug, { views: r.views || 0, signups: r.signups || 0 }]));
}

async function bulooViews(o: Owner, list: Awaited<ReturnType<typeof getPets>>): Promise<PetView[]> {
  // pets removed on the website before the switch stay hidden (hiddenBulooPetIds, until stage 5)
  const hidden = new Set(o.hiddenBulooPetIds || []);
  const visible = list.filter((p) => !hidden.has(p.id));
  const stats = await shareStats(visible.map((p) => p.shareSlug).filter((s): s is string => !!s));
  return visible.map((p) => petViewFromBuloo(p, p.shareSlug ? stats.get(p.shareSlug) : undefined)).filter((p): p is PetView => !!p);
}

export type MyPets = {
  pets: PetView[];
  /** Buloo could not be read (and nothing cached): show "cannot load", not "no pets yet" */
  unavailable: boolean;
  /** false: retail account not linked to a Buloo customer yet (cannot add pets in buloo mode) */
  linked: boolean;
  /** not linked because the shop has to fix the data: BulooLinkCard explains it, waiting does not help */
  needsShop?: boolean;
};

/** The pawrent's pets for a page, never throwing. */
export async function loadMyPets(userId: string): Promise<MyPets> {
  if (dataSource() === "local") return { pets: await localPets(userId), unavailable: false, linked: true };
  const o = await owner(userId);
  if (!o || o.role !== "retail") return { pets: [], unavailable: false, linked: false };
  if (!o.bulooCustomerId) {
    await ensureBulooLinked(userId).catch(() => {}); // rate-limited inside
    const again = await owner(userId);
    if (!again?.bulooCustomerId) return { pets: [], unavailable: false, linked: false, needsShop: !!again?.bulooLinkIssue };
    o.bulooCustomerId = again.bulooCustomerId;
  }
  try {
    const { ensureMigrated } = await import("@/lib/buloo-migrate");
    await ensureMigrated(userId).catch(() => {}); // transition: website-only data of a newly linked account
    return { pets: await bulooViews(o, await getPets(o.bulooCustomerId)), unavailable: false, linked: true };
  } catch (e: any) {
    console.warn("[buloo] load pets:", e?.message || e);
    return { pets: [], unavailable: true, linked: true };
  }
}

/** The pawrent's pets (API, hotel). Throws when Buloo cannot be read. */
export async function getMyPets(userId: string): Promise<PetView[]> {
  if (dataSource() === "local") return localPets(userId);
  const o = await owner(userId);
  if (!o?.bulooCustomerId || o.role !== "retail") return [];
  return bulooViews(o, await getPets(o.bulooCustomerId));
}

/** One pet of the pawrent; `petId` is a Buloo id in buloo mode. Throws when Buloo cannot be read. */
export async function getMyPet(userId: string, petId: string): Promise<PetView | null> {
  if (dataSource() === "local") return localPet(userId, petId);
  if (!/^[a-f0-9]{24}$/i.test(petId)) return null;
  const o = await owner(userId);
  if (!o?.bulooCustomerId || o.role !== "retail") return null;
  const list = await getPets(o.bulooCustomerId);
  const views = await bulooViews(o, list.filter((p) => p.id === petId));
  return views[0] ?? null;
}

/** Empty in local mode and for an account without a Buloo customer. Throws when Buloo cannot be read. */
export async function getMyPetVisits(userId: string, petId: string): Promise<PetVisits> {
  const none = { count: 0, items: [] };
  if (dataSource() === "local" || !/^[a-f0-9]{24}$/i.test(petId)) return none;
  const { customerId } = await myCustomerId(userId);
  if (!customerId) return none;
  return visitsFromBuloo(await getGrooms(customerId, petId)); // Buloo answers 404 for another customer's pet
}

/** The Buloo customer id of a linked retail account (buloo mode writes). */
export async function myCustomerId(userId: string): Promise<{ customerId?: string; linkIssue?: string }> {
  const o = await owner(userId);
  if (!o || o.role !== "retail") return {};
  return { customerId: o.bulooCustomerId || undefined, linkIssue: o.bulooLinkIssue };
}

/**
 * PLAN §6: a link to the old website pet id (/pets/<mongoId>) → the Buloo id,
 * from pet_id_map. Only for the owner. Null when not mapped.
 */
export async function oldPetRedirect(userId: string, mongoId: string): Promise<string | null> {
  if (dataSource() === "local" || !Types.ObjectId.isValid(mongoId) || !Types.ObjectId.isValid(userId)) return null;
  await dbConnect();
  const m = await PetIdMap.findOne({ mongoId, ownerUserId: userId }).select("bulooPetId").lean();
  return m?.bulooPetId ?? null;
}

/** PLAN §6: an old pawship.id/<slug> whose pet got another slug in Buloo → the new slug. */
export async function oldSlugRedirect(slug: string): Promise<string | null> {
  if (dataSource() === "local") return null;
  await dbConnect();
  const m = await PetIdMap.findOne({ oldSlug: slug, newSlug: { $type: "string", $ne: slug } }).select("newSlug").lean();
  return m?.newSlug ?? null;
}

/** Public mini-profile behind pawship.id/<slug>: name, photo, breed, tags only. */
export async function getPublicPet(slug: string): Promise<(PublicPet & { ownerFirstName?: string }) | null> {
  if (!/^[a-z0-9-]{1,30}$/.test(slug)) return null;
  if (dataSource() === "local") return localPublicPet(slug);
  const p = await getPublicPetBySlug(slug);
  if (!p) return null;
  const species = toWebSpecies(p.species?.name);
  if (!species) return null;
  return {
    name: p.name,
    species,
    slug: p.shareSlug,
    photo: p.photo?.url ? { url: bulooPhotoUrl(p.photo)! } : undefined,
    breed: p.breed?.name,
    sex: toWebSex(p.sex),
    size: toWebSize(p.usualSize) as PublicPet["size"],
    personality: (p.appProfile?.personality || []).slice(0, 4),
    loves: (p.appProfile?.loves || []).slice(0, 4),
    birthYear: p.birthYear ?? undefined,
    ownerFirstName: p.ownerFirstName || undefined,
  };
}

/** Give a pet its public slug once ("mochi", "mochi-2", …). */
export async function ensurePetSlug(userId: string, petId: string): Promise<string | null> {
  if (dataSource() === "local") return localPetSlug(userId, petId);
  const pet = await getMyPet(userId, petId);
  if (!pet) return null;
  const { customerId } = await myCustomerId(userId);
  if (!customerId) return null;
  if (pet.slug) return pet.slug;
  // reserved words are checked here (Buloo does not know the website's pages)
  let preferred = slugBase(pet.name);
  if (RESERVED.has(preferred)) preferred = `${preferred}-pet`.slice(0, 30);
  let slug = await requestBulooShareSlug(customerId, petId, preferred);
  if (RESERVED.has(slug)) slug = await requestBulooShareSlug(customerId, petId, `${slug}-pet`.slice(0, 30));
  await dbConnect();
  await PetShareStat.updateOne(
    { slug },
    { $set: { bulooPetId: petId, bulooCustomerId: customerId, ownerUserId: userId }, $setOnInsert: { views: 0, signups: 0 } },
    { upsert: true },
  );
  bustPets(customerId);
  bustSlug(slug);
  return slug;
}

/**
 * Top-level paths that are pages, not pets (pawship.id/<pet> shares the root).
 * Keep in sync with src/app/(public)/*.
 */
export const RESERVED = new Set([
  "about-us", "buy-now", "cart", "catalog", "contact-us", "faq", "forgot-password", "google-review", "login",
  "my-orders", "order-success", "payments", "product", "profile", "register", "reseller", "reset-password", "shop",
  "size-guide", "stores", "wishlist", "pets", "hotel", "ranks", "book", "rewards", "membership", "me", "api",
  "dashboard", "admin", "images", "static", "p", "ebooks",
]);
