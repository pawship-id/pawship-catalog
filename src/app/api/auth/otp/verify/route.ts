import { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { OtpCode } from "@/lib/models/AuthCode";
import Pet from "@/lib/models/Pet";
import { REF_COOKIE } from "@/lib/referral";
import { connectBuloo, retryLinkLater, type ConnectResult } from "@/lib/buloo";
import { normalizePhone } from "@/lib/phone";
import { dataSource } from "@/lib/buloo-rules";
import PetShareStat from "@/lib/models/PetShareStat";
import {
  LOGIN_TOKEN_TTL_MS,
  OTP_MAX_ATTEMPTS,
  authLog,
  clientIp,
  findUserByPhone,
  hashSecret,
  isEmail,
  json,
  randomToken,
  rateLimit,
  safeEqual,
} from "@/lib/auth-otp";

/** the response is quick; the link to Buloo may go on after it (retryLinkLater) */
export const maxDuration = 60;

/**
 * LL-042: check the 6-digit code. On success returns a one-time `loginToken`
 * (5 minutes) that the "email-otp" NextAuth provider exchanges for a session.
 * Sign-up: the account is created here, after the email is proven.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").replace(/\D/g, "");
    if (!isEmail(email) || code.length !== 6) return json({ success: false, code: "bad_code" }, 400);

    await dbConnect();
    const ip = clientIp(req);
    if (!(await rateLimit(`otp-verify-ip:${ip}`, 20, 600))) {
      authLog("otp verify rate limited", { ip });
      return json({ success: false, code: "rate_limited" }, 429);
    }

    const otp = await OtpCode.findOne({ email, verifiedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
    if (!otp) return json({ success: false, code: "expired" }, 400);
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      authLog("otp locked", { email, ip });
      return json({ success: false, code: "too_many_attempts" }, 429);
    }

    if (!safeEqual(otp.codeHash, hashSecret(`${email}:${code}`))) {
      otp.attempts += 1;
      if (otp.attempts >= OTP_MAX_ATTEMPTS) otp.expiresAt = new Date();
      await otp.save();
      authLog("otp wrong code", { email, ip, attempts: otp.attempts });
      return json({ success: false, code: "wrong_code", attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - otp.attempts) }, 400);
    }

    let user = otp.userId ? await User.findById(otp.userId) : null;
    let isNew = false;
    if (otp.purpose === "signup") {
      // someone may have registered the number / email meanwhile
      user = (await findUserByPhone(otp.phone)) || (await User.findOne({ email }));
      if (user) return json({ success: false, code: "already_registered" }, 409);
      user = await User.create({
        fullName: otp.name || email.split("@")[0],
        phoneNumber: otp.phone,
        email,
        role: "retail",
        emailVerifiedAt: new Date(),
      });
      isNew = true;
      // arrived through a shared pet link: credit the sharer (voucher + points are issued in Buloo later)
      const ref = req.cookies.get(REF_COOKIE)?.value;
      if (ref && /^[a-z0-9-]{1,30}$/.test(ref) && dataSource() === "buloo") {
        // the pet lives in Buloo; who shared it is known from pet_share_stats (by slug)
        const stat = await PetShareStat.findOne({ slug: ref }).select("bulooPetId ownerUserId").lean();
        if (stat && String(stat.ownerUserId || "") !== String(user._id)) {
          await User.updateOne(
            { _id: user._id },
            { $set: { referredBy: { bulooPetId: stat.bulooPetId, userId: stat.ownerUserId, at: new Date() } } },
          );
          await PetShareStat.updateOne({ _id: stat._id }, { $inc: { signups: 1 } });
        }
      } else if (ref && /^[a-z0-9-]{1,30}$/.test(ref)) {
        const pet = await Pet.findOne({ slug: ref }).select("_id ownerId").lean();
        if (pet && String(pet.ownerId) !== String(user._id)) {
          await User.updateOne({ _id: user._id }, { $set: { referredBy: { petId: pet._id, userId: pet.ownerId, at: new Date() } } });
          await Pet.updateOne({ _id: pet._id }, { $inc: { "share.signups": 1 } });
        }
      }
    } else {
      if (!user) return json({ success: false, code: "expired" }, 400);
      const set: Record<string, unknown> = { emailVerifiedAt: user.emailVerifiedAt || new Date() };
      // tidy an old-format number. A DIFFERENT number (older account found by its email) is never
      // stored: only the email was proven, and the number decides which Buloo customer is linked.
      const saved = normalizePhone(user.phoneNumber || "");
      if (saved === otp.phone && user.phoneNumber !== otp.phone) set.phoneNumber = otp.phone;
      await User.updateOne({ _id: user._id }, { $set: set });
    }

    // LL-046 / K1 (a): the email code is proven → find-or-create the Buloo customer.
    // Never blocks the login: a slow/broken Buloo returns "pending" and is tried again later.
    let buloo: ConnectResult | null = null;
    if (!user.bulooCustomerId && user.role === "retail") {
      buloo = await connectBuloo({
        userId: String(user._id),
        name: user.fullName,
        phone: isNew ? otp.phone : normalizePhone(user.phoneNumber || "") || "",
        verifiedEmail: email,
        phoneVerified: !!user.phoneVerifiedAt,
        context: "login",
      });
      if (buloo.status === "pending") retryLinkLater(String(user._id));
    }

    const loginToken = randomToken();
    otp.verifiedAt = new Date();
    otp.userId = user._id;
    otp.loginTokenHash = hashSecret(loginToken);
    otp.loginTokenExpiresAt = new Date(Date.now() + LOGIN_TOKEN_TTL_MS);
    await otp.save();

    return json({
      success: true,
      loginToken,
      isNew,
      firstName: String(user.fullName || "").split(" ")[0],
      phoneVerified: !!user.phoneVerifiedAt,
      bulooStatus: user.bulooCustomerId ? "linked" : (buloo?.status ?? "pending"),
    });
  } catch (err) {
    console.error("otp/verify", err);
    return json({ success: false, code: "server_error" }, 500);
  }
}
