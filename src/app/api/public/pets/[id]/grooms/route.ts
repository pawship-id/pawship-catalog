import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { json } from "@/lib/auth-otp";
import { getMyPetVisits } from "@/lib/data/pets";
import { BulooError } from "@/lib/buloo";

/** Finished grooming visits of the pawrent's own pet. Read after the page is shown, so a slow Buloo does not hold it up. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  const { id } = await params;
  try {
    return json({ success: true, data: await getMyPetVisits(session.user.id, id) });
  } catch (e: any) {
    if (e instanceof BulooError && e.status === 404) return json({ success: false, code: "not_found" }, 404);
    console.warn("[buloo] grooms:", e?.message || e);
    return json({ success: false, code: "buloo_unavailable" }, 502);
  }
}
