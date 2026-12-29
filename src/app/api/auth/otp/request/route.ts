import { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { OtpCode } from "@/lib/models/AuthCode";
import sendEmail from "@/lib/helpers/sendEmail";
import { maskEmail } from "@/lib/helpers/mask";
import { normalizePhone } from "@/lib/phone";
import {
  OTP_MAX_PER_HOUR,
  OTP_RESEND_SECONDS,
  OTP_TTL_MS,
  authLog,
  clientIp,
  findUserByPhone,
  hashSecret,
  isEmail,
  json,
  randomDigits,
  rateLimit,
} from "@/lib/auth-otp";

/**
 * LL-042 / LL-050: send a 6-digit code to the email.
 * - Registered number: the email must be the account's email (O-1 default).
 * - New number: name + email. When the email already has an account (older
 *   pawship.id accounts saved with another number), the code logs in to THAT
 *   account: whoever reads the email owns it. Its number is not replaced.
 * The account itself is only created after the code is verified.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const phone = normalizePhone(String(body.phone || ""));
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim().slice(0, 80);
    if (!phone) return json({ success: false, code: "bad_phone" }, 400);
    if (!isEmail(email)) return json({ success: false, code: "bad_email" }, 400);

    await dbConnect();
    const ip = clientIp(req);
    if (!(await rateLimit(`otp-ip:${ip}`, 10, 600))) {
      authLog("otp request rate limited (ip)", { ip });
      return json({ success: false, code: "rate_limited" }, 429);
    }

    // cooldown + hourly cap per email
    const last = await OtpCode.findOne({ email }).sort({ createdAt: -1 });
    if (last && Date.now() - (last as any).createdAt.getTime() < OTP_RESEND_SECONDS * 1000) {
      const wait = Math.ceil((OTP_RESEND_SECONDS * 1000 - (Date.now() - (last as any).createdAt.getTime())) / 1000);
      return json({ success: false, code: "cooldown", retryIn: wait }, 429);
    }
    const sentLastHour = await OtpCode.countDocuments({ email, createdAt: { $gt: new Date(Date.now() - 3600_000) } });
    if (sentLastHour >= OTP_MAX_PER_HOUR) {
      authLog("otp request rate limited (email)", { email });
      return json({ success: false, code: "rate_limited" }, 429);
    }

    let user = await findUserByPhone(phone);
    let purpose: "login" | "signup";
    if (user) {
      if (String(user.email).toLowerCase() !== email) {
        authLog("otp email does not match phone", { phone, email, ip });
        return json({ success: false, code: "email_mismatch" }, 400);
      }
      purpose = "login";
    } else {
      if (!name) return json({ success: false, code: "bad_name" }, 400);
      user = await User.findOne({ email });
      purpose = user ? "login" : "signup";
    }

    const code = randomDigits(6);
    await OtpCode.updateMany({ email, verifiedAt: null }, { $set: { expiresAt: new Date() } }); // older codes stop working
    const otp = await OtpCode.create({
      email,
      phone,
      purpose,
      name: purpose === "signup" ? name : undefined,
      userId: user?._id,
      codeHash: hashSecret(`${email}:${code}`),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      ip,
    });

    // the code is not in the subject: sendEmail logs the subject when sending fails
    let sent = false;
    try {
      sent = await sendEmail({
        email,
        subject: "Your Pawship login code · Kode masuk Pawship",
        message: `Your Pawship code is ${code}. It works for 10 minutes. If you did not ask for it, ignore this email.\n\nKode Pawship-mu ${code}. Berlaku 10 menit.`,
        html: otpEmailHtml(code),
      });
    } catch {
      sent = false;
    }
    if (!sent) {
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] DEV ONLY — email not sent, OTP for ${maskEmail(email)}: ${code}`);
      } else {
        // let the customer try again right away instead of waiting for the cooldown
        await OtpCode.deleteOne({ _id: otp._id });
        return json({ success: false, code: "email_failed" }, 502);
      }
    }

    return json({ success: true, purpose, resendIn: OTP_RESEND_SECONDS });
  } catch (err) {
    console.error("otp/request", err);
    return json({ success: false, code: "server_error" }, 500);
  }
}

function otpEmailHtml(code: string) {
  return `<!doctype html><html><body style="margin:0;background:#FFF8F4;font-family:Arial,sans-serif;color:#1F1A1A">
<div style="max-width:440px;margin:0 auto;padding:32px 24px">
  <img src="https://pawship.id/images/transparent-logo-2.png" alt="Pawship" height="28" style="height:28px">
  <h1 style="font-size:22px;margin:24px 0 8px">Your login code</h1>
  <p style="font-size:14px;color:#5B5150;margin:0 0 20px">Enter this code on pawship.id. It works for 10 minutes.<br>Masukkan kode ini di pawship.id. Berlaku 10 menit.</p>
  <div style="font-size:34px;font-weight:800;letter-spacing:10px;background:#fff;border:1px solid #F0E2DD;border-radius:16px;padding:16px;text-align:center">${code}</div>
  <p style="font-size:12px;color:#857A78;margin-top:20px">Didn't ask for this? Ignore this email. · Tidak merasa meminta? Abaikan email ini.</p>
</div></body></html>`;
}
