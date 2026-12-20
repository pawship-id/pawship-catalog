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

type Ctx = { params: Promise<{ id: string }> };

/** One pet, owner only (anyone else gets 404, never another pawrent's data). */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  const pet = await getMyPet(session.user.id, id);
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
  const { set, unset } = sanitizePetPatch(body);
  const update: Record<string, unknown> = {};
  if (Object.keys(set).length) update.$set = set;
  if (Object.keys(unset).length) update.$unset = unset;
  await dbConnect();
  if (Object.keys(update).length) {
    const res = await Pet.updateOne({ _id: id, ownerId: session.user.id }, update, { runValidators: true });
    if (!res.matchedCount) return json({ success: false, code: "not_found" }, 404);
  }
  return json({ success: true, data: await getMyPet(session.user.id, id) });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return json({ success: false, code: "not_found" }, 404);
  await dbConnect();
  const pet = await Pet.findOneAndDelete({ _id: id, ownerId: session.user.id });
  if (!pet) return json({ success: false, code: "not_found" }, 404);
  if (pet.photo?.publicId) await deleteFileFromCloudinary(pet.photo.publicId).catch(() => {});
  return json({ success: true });
}
