/**
 * E-book landing page "Panduan Pawrent Pemula" (/ebooks/panduan-pawrent-baru).
 * Pure helpers shared by the public and admin routes: price, the signed
 * 24-hour offer cookie, payload checks and order status rules. No database
 * here, so it can be unit-tested (scripts/tests/ebook.test.ts).
 *
 * Owner decisions (handoff, Dec 2026):
 * - Rp 49.000 for 24 hours from the first visit, then the page REALLY charges
 *   Rp 199.000. The countdown is never restarted for the same visitor.
 * - The price is decided here on the server; the page's numbers are ignored.
 * - The store QRIS is shared with other sales, so every order has a PB-XXXXX
 *   code and is marked paid by staff only, after checking the money arrived.
 */
import crypto from "crypto";
import { normalizePhone } from "@/lib/phone";

export * from "@/lib/ebook-shared";
import { EBOOK_PAGE, EBOOK_PRICE, OFFER_MS, PET_AGES, ORDER_ID, type ClientStatus, type OrderStatus } from "@/lib/ebook-shared";
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const secret = () => {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("NEXTAUTH_SECRET is not set");
  return `ebook-offer:${s || "dev-secret"}`;
};
const sign = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");

// ---- Offer cookie ----

/** Cookie value "<endsMs>.<hmac>". */
export function signOffer(endsMs: number) {
  const v = String(Math.round(endsMs));
  return `${v}.${sign(v)}`;
}

/** End time from a cookie value, or null when it is missing or was changed. */
export function readOffer(value: string | undefined | null): number | null {
  if (!value) return null;
  const [v, mac] = value.split(".");
  if (!v || !mac || !/^\d{10,16}$/.test(v)) return null;
  const want = sign(v);
  if (want.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(mac))) return null;
  return Number(v);
}

/**
 * End time for a first-time visitor. The page may pass the end time it kept
 * in localStorage (`seen`): it is used only when it is EARLIER than a fresh
 * 24 hours, so clearing cookies never restarts the countdown and a visitor can
 * only shorten their own offer, never lengthen it.
 */
export function newOfferEnd(now: number, seen?: unknown): number {
  const fresh = now + OFFER_MS;
  const s = Number(seen);
  if (Number.isFinite(s) && s > now - 400 * 864e5 && s < fresh) return Math.round(s);
  return fresh;
}

export const offerActive = (endsMs: number | null | undefined, now = Date.now()) => !!endsMs && now < endsMs;

/** Price for one visitor: Rp 49.000 while one of their offers runs, otherwise Rp 199.000. */
export function priceFor(offerEnds: (number | null | undefined)[], now = Date.now()) {
  const ends = offerEnds.filter((e): e is number => offerActive(e, now)).sort((a, b) => b - a)[0] ?? null;
  return { total: ends ? EBOOK_PRICE.today : EBOOK_PRICE.normal, offerEndsAt: ends };
}

// ---- Codes and secrets ----

export function orderCode() {
  return "PB-" + Array.from(crypto.randomBytes(5), (n) => CODE_CHARS[n % CODE_CHARS.length]).join("");
}
export const hashToken = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("base64url");
export function sameHash(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ---- Status ----

const RANK: Record<OrderStatus, number> = { waiting_payment: 0, waiting_check: 1, waiting_confirmation: 1, paid: 2, cancelled: 2 };

/**
 * Status after the page sends an order again. The page may only move an
 * order forward between its own steps; "paid" and "cancelled" are set by
 * staff and never change from the page.
 */
export function nextClientStatus(current: OrderStatus, sent: ClientStatus): OrderStatus {
  if (current === "paid" || current === "cancelled") return current;
  return RANK[sent] >= RANK[current] ? sent : current;
}

// ---- Payload checks ----

type Ok<T> = { ok: true; value: T };
type Bad = { ok: false; field: string };
const bad = (field: string): Bad => ({ ok: false, field });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "").slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type Source = { page: string; utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_content?: string };
export function cleanSource(v: unknown): Source {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out: Source = { page: EBOOK_PAGE };
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const) {
    const t = text(o[k], 100);
    if (t) out[k] = t;
  }
  return out;
}

export type ChecklistInput = { name: string; whatsapp: string; city: string; age: (typeof PET_AGES)[number]; consent: boolean; source: Source };
export function parseChecklist(body: any): Ok<ChecklistInput> | Bad {
  const c = body?.customer ?? {};
  const name = text(c.name, 80);
  if (name.length < 1) return bad("name");
  const whatsapp = normalizePhone(typeof c.whatsapp === "string" ? c.whatsapp : "");
  if (!whatsapp) return bad("whatsapp");
  const city = text(c.city, 60);
  if (!city) return bad("city");
  const age = body?.pet?.age;
  if (!PET_AGES.includes(age)) return bad("age");
  return { ok: true, value: { name, whatsapp, city, age, consent: body?.marketing_consent === true, source: cleanSource(body?.source) } };
}

export type OrderInput = {
  orderId: string;
  key: string;
  name: string;
  whatsapp: string;
  email: string;
  city?: string;
  status: ClientStatus;
  source: Source;
};
export function parseOrder(body: any): Ok<OrderInput> | Bad {
  const orderId = typeof body?.order_id === "string" ? body.order_id.trim().toUpperCase() : "";
  if (!ORDER_ID.test(orderId)) return bad("order_id");
  // per-order secret made by the page, so nobody who only knows the code can change the order
  const key = typeof body?.order_key === "string" ? body.order_key : "";
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(key)) return bad("order_key");
  const c = body?.customer ?? {};
  const name = text(c.name, 80);
  if (!name) return bad("name");
  const whatsapp = normalizePhone(typeof c.whatsapp === "string" ? c.whatsapp : "");
  if (!whatsapp) return bad("whatsapp");
  const email = text(c.email, 120).toLowerCase();
  if (!EMAIL.test(email)) return bad("email");
  const status = body?.status;
  if (!["waiting_payment", "waiting_check", "waiting_confirmation"].includes(status)) return bad("status");
  const city = text(c.city, 60) || undefined;
  return { ok: true, value: { orderId, key, name, whatsapp, email, city, status, source: cleanSource(body?.source) } };
}
