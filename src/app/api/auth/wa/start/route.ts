import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { json } from "@/lib/auth-otp";
import { WA_VERIFICATION } from "@/lib/auth-config";
import { WA_VERIFY_NUMBER, startWaVerification } from "@/lib/wa-verify";

/** LL-045: give the logged-in customer a PAW-code and the wa.me link to send it. */
export async function POST() {
  if (!WA_VERIFICATION) return json({ success: false, code: "disabled" }, 404);
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return json({ success: false, code: "unauthorized" }, 401);
    await dbConnect();
    const user = await User.findById(session.user.id);
    if (!user) return json({ success: false, code: "unauthorized" }, 401);
    if (user.phoneVerifiedAt) return json({ success: true, verified: true });

    const v = await startWaVerification(String(user._id), user.phoneNumber);
    return json({ success: true, verified: false, code: v.code, phone: user.phoneNumber, to: WA_VERIFY_NUMBER, expiresAt: v.expiresAt });
  } catch (err) {
    console.error("wa/start", err);
    return json({ success: false, code: "server_error" }, 500);
  }
}
