import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { json } from "@/lib/auth-otp";
import { getMyPet } from "@/lib/data/pets";
import { sanitizePetPatch } from "@/lib/pets";
import { deleteFileFromCloudinary } from "@/lib/helpers/cloudinary";
import User from "@/lib/models/User";
import { pushMyPetChange, refreshMyPet } from "@/lib/buloo";
import { dataSource } from "@/lib/buloo-rules";
import { bulooArchivePet, bulooUpdatePet, invalidFields, membershipBlocksRemoval } from "@/lib/buloo-pets";

/** BULOO_DATA_SOURCE=buloo: saves wait for Buloo (writes may take up to 25 s), so Vercel must not cut the function first */
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string }> };

/** One pet, owner only (anyone else gets 404, never another pawrent's data). */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (Types.ObjectId.isValid(id)) {
    await dbConnect();
    await refreshMyPet(session.user.id, id); // LL-046: Buloo's latest values first
  }
  const pet = await getMyPet(session.user.id, id).catch(() => undefined);
  if (pet === undefined) return json({ success: false, code: "buloo_unavailable" }, 502);
  return pet ? json({ success: true, data: pet }) : json({ success: false, code: "not_found" }, 404);
}

/** Update profile fields (About / Food / Health / Sizes, tags). Whitelisted in sanitizePetPatch. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return json({ success: false, code: "not_found" }, 404);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ success: false, code: "bad_input" }, 400);
  await dbConnect();
  if (dataSource() === "buloo") {
    const r = await bulooUpdatePet(session.user.id, id, body);
    return json(r.body, r.status);
  }
  const bad = invalidFields(body);
  if (bad) return json(bad.body, bad.status);
  const { set, unset } = sanitizePetPatch(body);
  // dog/cat cannot change once the pet is in Buloo (grooming prices and breeds depend on it)
  if (set.species && (await Pet.exists({ _id: id, ownerId: session.user.id, bulooPetId: { $type: "string" } }))) delete set.species;
  const update: Record<string, unknown> = {};
  if (Object.keys(set).length) update.$set = set;
  if (Object.keys(unset).length) update.$unset = unset;
  if (Object.keys(update).length) {
    const res = await Pet.updateOne({ _id: id, ownerId: session.user.id }, update, { runValidators: true });
    if (!res.matchedCount) return json({ success: false, code: "not_found" }, 404);
    // LL-046 §5d: send the shared fields that changed ("measurements.chestCm" counts as "measurements")
    const changed = [...new Set([...Object.keys(set), ...Object.keys(unset)].map((k) => k.split(".")[0]))];
    await pushMyPetChange(session.user.id, id, changed);
  }
  return json({ success: true, data: await getMyPet(session.user.id, id) });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return json({ success: false, code: "not_found" }, 404);
  await dbConnect();
  if (dataSource() === "buloo") {
    // "Hapus pet" = archive in Buloo (history, membership and invoices stay)
    const r = await bulooArchivePet(session.user.id, id);
    return json(r.body, r.status);
  }
  const mine = await Pet.findOne({ _id: id, ownerId: session.user.id }).select("bulooPetId").lean<{ bulooPetId?: string }>();
  const blocked = mine?.bulooPetId ? await membershipBlocksRemoval(session.user.id, mine.bulooPetId) : null;
  if (blocked) return json(blocked.body, blocked.status);
  const pet = await Pet.findOneAndDelete({ _id: id, ownerId: session.user.id });
  if (!pet) return json({ success: false, code: "not_found" }, 404);
  if (pet.photo?.publicId) await deleteFileFromCloudinary(pet.photo.publicId).catch(() => {});
  // LL-046 §5f: Buloo has no delete; the pet stays in the shop. Keep it from coming back with the next sync.
  if (pet.bulooPetId) await User.updateOne({ _id: session.user.id }, { $addToSet: { hiddenBulooPetIds: pet.bulooPetId } });
  return json({ success: true });
}
