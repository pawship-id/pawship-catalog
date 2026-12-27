// Server-only: pets for the logged-in pawrent and the public pet page.
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { slugBase, toPublicPet, type PetView, type PublicPet } from "@/lib/pets";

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

export async function getMyPets(userId: string): Promise<PetView[]> {
  if (!Types.ObjectId.isValid(userId)) return [];
  await dbConnect();
  const pets = await Pet.find({ ownerId: userId, ...VISIBLE }).select(OWNER_FIELDS).sort({ createdAt: 1 }).lean();
  return pets.map(toView);
}

export async function getMyPet(userId: string, petId: string): Promise<PetView | null> {
  if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(petId)) return null;
  await dbConnect();
  const pet = await Pet.findOne({ _id: petId, ownerId: userId, ...VISIBLE }).select(OWNER_FIELDS).lean();
  return pet ? toView(pet) : null;
}

/** Public mini-profile behind pawship.id/<slug>: name, photo, breed, tags only. */
export async function getPublicPet(slug: string): Promise<(PublicPet & { ownerFirstName?: string }) | null> {
  if (!/^[a-z0-9-]{1,30}$/.test(slug)) return null;
  await dbConnect();
  const pet: any = await Pet.findOne({ slug }).populate({ path: "ownerId", select: "fullName" }).lean();
  if (!pet) return null;
  const first = String(pet.ownerId?.fullName || "").trim().split(/\s+/)[0] || undefined;
  return { ...toPublicPet(serialise({ ...pet, ownerId: undefined })), ownerFirstName: first };
}

/** Give a pet its public slug once ("mochi", "mochi-2", …). */
export async function ensurePetSlug(userId: string, petId: string): Promise<string | null> {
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
