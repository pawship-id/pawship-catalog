/**
 * Server helpers for the WhatsApp-number + email-code login (LL-041 … LL-047).
 * Server only (uses Node crypto and the database).
 */
import crypto from "crypto";
import type { NextRequest } from "next/server";
import User from "@/lib/models/User";
import { RateLimit } from "@/lib/models/AuthCode";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_SECONDS = 45;
export const OTP_MAX_PER_HOUR = 5;
export const LOGIN_TOKEN_TTL_MS = 5 * 60 * 1000;
export const WA_CODE_TTL_MS = 30 * 60 * 1000;

const secret = () => process.env.NEXTAUTH_SECRET || "dev-secret";

/** HMAC so a leaked database row does not reveal the code. */
export const hashSecret = (value: string) => crypto.createHmac("sha256", secret()).update(value).digest("hex");

export const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const randomDigits = (n: number) => Array.from({ length: n }, () => crypto.randomInt(0, 10)).join("");
export const randomToken = () => crypto.randomBytes(32).toString("base64url");

export const isEmail = (v: unknown): v is string => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/**
 * Fixed-window rate limit. Returns true when the call is allowed.
 * Example: rateLimit(`otp-ip:${ip}`, 10, 600) → 10 calls per 10 minutes.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = new Date();
  const doc = await RateLimit.findOneAndUpdate(
    { key, expiresAt: { $gt: now } },
    { $inc: { count: 1 } },
    { new: true },
  );
  if (doc) return doc.count <= limit;
  // window expired or first call: start a new one
  await RateLimit.findOneAndUpdate(
    { key },
    { $set: { count: 1, expiresAt: new Date(now.getTime() + windowSeconds * 1000) } },
    { upsert: true },
  );
  return true;
}

/**
 * Find the active user for a normalised +62… number. Also matches the shapes
 * stored before the phone migration ran (0812…, 62812…, 812…).
 */
export async function findUserByPhone(e164: string) {
  const variants = new Set([e164]);
  if (e164.startsWith("+62")) {
    const rest = e164.slice(3);
    variants.add(`62${rest}`).add(`0${rest}`).add(rest).add(`+62 ${rest}`);
  } else {
    variants.add(e164.slice(1));
  }
  return User.findOne({ phoneNumber: { $in: [...variants] } });
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Log failed / blocked attempts without personal data in plain text. */
export function authLog(event: string, data: Record<string, unknown>) {
  const masked = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, typeof v === "string" && (k === "email" || k === "phone") ? hashSecret(v).slice(0, 10) : v]),
  );
  console.warn(`[auth] ${event}`, masked);
}
