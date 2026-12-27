import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { json } from "@/lib/auth-otp";
import { getMyPets } from "@/lib/data/pets";
import { sanitizePetPatch } from "@/lib/pets";
import { pushMyPetChange, syncMyPets } from "@/lib/buloo";

/** The logged-in pawrent's pets (website + Buloo, synced at most every 5 minutes). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  await dbConnect();
  await syncMyPets(session.user.id);
  return json({ success: true, data: await getMyPets(session.user.id) });
}

/** Add a pet: name + dog/cat, plus any profile field (sign-up "Meet your pet", /pets "＋ Add"). */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim().slice(0, 40);
  const species = body.species === "cat" ? "cat" : body.species === "dog" ? "dog" : null;
  if (!name || !species) return json({ success: false, code: "bad_input" }, 400);
  await dbConnect();
  if ((await Pet.countDocuments({ ownerId: session.user.id })) >= 20) return json({ success: false, code: "too_many" }, 400);
  const { set } = sanitizePetPatch({ ...body, name, species });
  const pet = await Pet.create({ ...set, ownerId: session.user.id, name, species });
  // LL-046: also create it in Buloo when the account is linked (needs a weight). Never fails the request.
  await pushMyPetChange(session.user.id, String(pet._id), "created");
  return json({ success: true, data: { _id: pet._id, name: pet.name, species: pet.species } }, 201);
}
