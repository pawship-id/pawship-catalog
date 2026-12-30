import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { json } from "@/lib/auth-otp";
import { ensurePetSlug } from "@/lib/data/pets";

/** BULOO_DATA_SOURCE=buloo: saves wait for Buloo (writes may take up to 25 s), so Vercel must not cut the function first */
export const maxDuration = 30;

/** Make (once) and return the pet's public link pawship.id/<slug> for the share card. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return json({ success: false, code: "not_found" }, 404);
  const slug = await ensurePetSlug(session.user.id, id).catch((e) => {
    console.warn("[pets] share slug:", e?.message || e);
    return undefined;
  });
  if (slug === undefined) return json({ success: false, code: "buloo_unavailable" }, 502);
  return slug ? json({ success: true, data: { slug } }) : json({ success: false, code: "not_found" }, 404);
}
