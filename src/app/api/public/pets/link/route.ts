import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import { json } from "@/lib/auth-otp";
import { ensureBulooLinked } from "@/lib/buloo";
import { myCustomerId } from "@/lib/data/pets";

/** a slow Buloo: lookup up to 10 s + create up to 25 s */
export const maxDuration = 45;

/** "Try again" on the "account is being connected" card: link the account to its Buloo customer now. */
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  await dbConnect();
  await ensureBulooLinked(session.user.id, { patient: true });
  const { customerId, linkIssue } = await myCustomerId(session.user.id);
  return json({ success: true, linked: !!customerId, needsShop: !customerId && !!linkIssue });
}
