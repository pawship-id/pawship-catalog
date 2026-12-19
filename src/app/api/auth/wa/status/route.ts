import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { json } from "@/lib/auth-otp";

/** LL-045: polled by the login page while waiting for the WhatsApp message. */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
  await dbConnect();
  const user = await User.findById(session.user.id).select("phoneVerifiedAt");
  return json({ success: true, verified: !!user?.phoneVerifiedAt });
}

export const dynamic = "force-dynamic";
