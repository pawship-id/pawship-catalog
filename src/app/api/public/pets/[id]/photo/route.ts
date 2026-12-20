import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { json, rateLimit } from "@/lib/auth-otp";
import { deleteFileFromCloudinary, uploadFileToCloudinary } from "@/lib/helpers/cloudinary";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** Pet photo (multipart field "photo"): owner only, images up to 5 MB, old photo removed. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return json({ success: false, code: "not_found" }, 404);
  await dbConnect();
  if (!(await rateLimit(`pet-photo:${session.user.id}`, 20, 3600))) return json({ success: false, code: "rate_limited" }, 429);
  const pet = await Pet.findOne({ _id: id, ownerId: session.user.id });
  if (!pet) return json({ success: false, code: "not_found" }, 404);

  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return json({ success: false, code: "bad_input" }, 400);
  if (!TYPES.includes(file.type)) return json({ success: false, code: "bad_type" }, 400);
  if (file.size > MAX_BYTES) return json({ success: false, code: "too_big" }, 400);

  const up = await uploadFileToCloudinary(file, "pets");
  const old = pet.photo?.publicId;
  pet.photo = { url: up.secureUrl, publicId: up.publicId };
  await pet.save();
  if (old) await deleteFileFromCloudinary(old).catch(() => {});
  return json({ success: true, data: { photo: { url: up.secureUrl } } });
}
