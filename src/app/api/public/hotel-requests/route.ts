import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import HotelRequest from "@/lib/models/HotelRequest";
import { json, randomDigits, rateLimit } from "@/lib/auth-otp";
import { carePlanFor, hotelProblem, nightsBetween } from "@/lib/hotel";
import { STORE_BRANCHES } from "@/lib/data/stores";
import { dataSource } from "@/lib/buloo-rules";
import { getMyPets } from "@/lib/data/pets";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * POST { petIds, branch: "barat" | "timur", checkIn: "YYYY-MM-DD", checkOut, notes } → a hotel request
 * (status "requested"). The care plan is taken from the pets' profiles on the
 * server, so it is what the owner saved, not what the form sent.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.petIds) ? body.petIds.filter((x: unknown) => typeof x === "string" && Types.ObjectId.isValid(x)) : [];
  const { checkIn, checkOut } = body;
    const branch = STORE_BRANCHES.find((b) => b.key === body.branch)?.key;

  if (typeof checkIn !== "string" || typeof checkOut !== "string" || !DAY.test(checkIn) || !DAY.test(checkOut)) {
    return json({ success: false, code: "bad_dates" }, 400);
  }
    const problem = hotelProblem({ pets: ids.length, branch, checkIn, checkOut });
  if (problem) return json({ success: false, code: problem }, 400);
  const nights = nightsBetween(checkIn, checkOut);

  await dbConnect();
  if (!(await rateLimit(`hotel:${session.user.id}`, 10, 86400))) return json({ success: false, code: "rate_limited" }, 429);
  // BULOO_DATA_SOURCE=buloo: the ids are Buloo pet ids, checked against this customer's pets in Buloo
  const buloo = dataSource() === "buloo";
  let pets: any[];
  try {
    pets = buloo
      ? (await getMyPets(session.user.id)).filter((p) => ids.includes(p._id))
      : await Pet.find({ _id: { $in: ids }, ownerId: session.user.id }).lean();
  } catch {
    return json({ success: false, code: "buloo_unavailable" }, 502);
  }
  if (!pets.length) return json({ success: false, code: "pick_pet" }, 400);

  const ref = `H${randomDigits(6)}`;
  const doc = await HotelRequest.create({
    ref,
    ownerId: session.user.id,
    petIds: buloo ? [] : pets.map((p) => p._id),
    bulooPetIds: buloo ? pets.map((p) => p._id) : undefined,
    petNames: pets.map((p) => p.name),
    branch,
    checkIn: new Date(`${checkIn}T00:00:00Z`),
    checkOut: new Date(`${checkOut}T00:00:00Z`),
    nights,
    carePlan: carePlanFor(pets as any).map((l) => `${l.icon} ${l.text}`),
    notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : undefined,
  });
  return json({ success: true, data: { ref: doc.ref, nights, petNames: doc.petNames } }, 201);
}
