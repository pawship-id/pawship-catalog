/**
 * LL-045: WhatsApp verification shared by the API routes and the webhook.
 * The customer sends "PAW-1234" FROM their own WhatsApp to Pawship; the code
 * only counts when the sender number is the account's number.
 */
import crypto from "crypto";
import User from "@/lib/models/User";
import { WaVerification } from "@/lib/models/AuthCode";
import { WA_RETAIL } from "@/lib/helpers/storefront";
import { normalizePhone } from "@/lib/phone";
import { connectBuloo } from "@/lib/buloo";
import { WA_CODE_TTL_MS, authLog } from "@/lib/auth-otp";

/** Pawship number that receives the verification message (O-11). */
export const WA_VERIFY_NUMBER = (process.env.WA_VERIFY_NUMBER || WA_RETAIL).replace(/\D/g, "");

export async function startWaVerification(userId: string, phone: string) {
  const existing = await WaVerification.findOne({ userId, verifiedAt: null, expiresAt: { $gt: new Date() } });
  if (existing) return existing;
  // 4 digits, unique among open codes
  for (let i = 0; i < 5; i++) {
    const code = `PAW-${crypto.randomInt(1000, 10000)}`;
    if (await WaVerification.exists({ code, verifiedAt: null, expiresAt: { $gt: new Date() } })) continue;
    return WaVerification.create({ userId, phone, code, expiresAt: new Date(Date.now() + WA_CODE_TTL_MS) });
  }
  throw new Error("Could not create a WhatsApp code");
}

/**
 * Called for every inbound WhatsApp message. Returns true when it verified an account.
 */
export async function handleInboundWhatsApp(from: string, text: string): Promise<boolean> {
  const match = /PAW-?(\d{4})/i.exec(text || "");
  if (!match) return false;
  const code = `PAW-${match[1]}`;
  const sender = normalizePhone(from.startsWith("+") ? from : `+${from.replace(/\D/g, "")}`);
  const v = await WaVerification.findOne({ code, verifiedAt: null, expiresAt: { $gt: new Date() } });
  if (!v) return false;
  if (!sender || sender !== v.phone) {
    authLog("wa code from a different number", { phone: sender || from, code });
    return false;
  }
  v.verifiedAt = new Date();
  await v.save();

  const user = await User.findById(v.userId).select("fullName email role bulooCustomerId");
  await User.updateOne({ _id: v.userId }, { $set: { phoneVerifiedAt: new Date() } });
  // LL-046 / K1 (b): a verified number may be linked to its Buloo customer
  // (also links accounts that were on hold because the email did not match)
  if (user && !user.bulooCustomerId && user.role === "retail") {
    await connectBuloo({ userId: String(v.userId), name: user.fullName, phone: v.phone, verifiedEmail: null, phoneVerified: true });
  }
  return true;
}
