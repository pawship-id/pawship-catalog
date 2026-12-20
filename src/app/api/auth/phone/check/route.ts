import { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import { normalizePhone } from "@/lib/phone";
import { authLog, clientIp, findUserByPhone, json, rateLimit } from "@/lib/auth-otp";

/**
 * LL-041: is this WhatsApp number registered?
 * Returns only `registered` — never a name, email or pet (LL-047).
 */
export async function POST(req: NextRequest) {
  try {
    const { phone } = await req.json().catch(() => ({}));
    const normalized = normalizePhone(String(phone || ""));
    if (!normalized) return json({ success: false, code: "bad_phone" }, 400);

    await dbConnect();
    const ip = clientIp(req);
    if (!(await rateLimit(`phone-check:${ip}`, 10, 60))) {
      authLog("phone-check rate limited", { ip });
      return json({ success: false, code: "rate_limited" }, 429);
    }

    const user = await findUserByPhone(normalized);
    return json({ success: true, normalized, registered: !!user });
  } catch (err) {
    console.error("phone/check", err);
    return json({ success: false, code: "server_error" }, 500);
  }
}
