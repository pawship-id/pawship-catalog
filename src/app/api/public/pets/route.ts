import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { json } from "@/lib/auth-otp";

/** LL-052: the logged-in customer's pets (this app only until Buloo is linked, O-12). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  await dbConnect();
  const pets = await Pet.find({ ownerId: session.user.id }).select("name species").sort({ createdAt: 1 }).lean();
  return json({ success: true, data: pets });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim().slice(0, 40);
  const species = body.species === "cat" ? "cat" : body.species === "dog" ? "dog" : null;
  if (!name || !species) return json({ success: false, code: "bad_input" }, 400);
  await dbConnect();
  if ((await Pet.countDocuments({ ownerId: session.user.id })) >= 20) return json({ success: false, code: "too_many" }, 400);
  const pet = await Pet.create({ ownerId: session.user.id, name, species });
  return json({ success: true, data: { _id: pet._id, name: pet.name, species: pet.species } }, 201);
}
