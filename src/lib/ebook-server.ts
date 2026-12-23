/**
 * Server-only helpers for the e-book: offer cookie, private download links,
 * the paid PDF and the "your book is ready" email. Never import from a client
 * component.
 */
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import type { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import sendEmail from "@/lib/helpers/sendEmail";
import {
  EBOOK_PRODUCT,
  LINK_MAX_DOWNLOADS,
  LINK_TTL_MS,
  MESSAGES,
  OFFER_COOKIE,
  OFFER_COOKIE_MAX_AGE,
  hashToken,
  newToken,
  readOffer,
  signOffer,
} from "@/lib/ebook";
import type { IEbookOrder } from "@/lib/models/EbookOrder";

export function setOfferCookie(res: NextResponse, ends: number) {
  res.cookies.set(OFFER_COOKIE, signOffer(ends), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: OFFER_COOKIE_MAX_AGE,
  });
}

export const offerFromRequest = (req: NextRequest) => readOffer(req.cookies.get(OFFER_COOKIE)?.value);

/** Requests from another site are refused (the page and the API share pawship.id). */
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function siteUrl(req?: NextRequest) {
  // server-side values first: NEXT_PUBLIC_* is fixed at build time
  const env = process.env.EBOOK_SITE_URL || process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_BASE_URL;
  if (env) return env.replace(/\/+$/, "");
  return req ? req.nextUrl.origin : "https://pawship.id";
}

/**
 * New private download link for a paid order. Only its hash is stored, so
 * the link is shown once; making a new one turns the old one off.
 */
export function newDownloadLink(order: IEbookOrder, req?: NextRequest) {
  const token = newToken();
  const now = new Date();
  order.download = { tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + LINK_TTL_MS), count: 0, createdAt: now };
  return `${siteUrl(req)}/ebooks/unduh/${token}`;
}

export const downloadAllowed = (order: IEbookOrder, now = Date.now()) =>
  order.status === "paid" && !!order.download && order.download.expiresAt.getTime() > now && order.download.count < LINK_MAX_DOWNLOADS;

export const bookFileConfigured = () => !!(process.env.EBOOK_PANDUAN_CLOUDINARY_ID || process.env.EBOOK_PANDUAN_PDF_PATH);

const FILE_NAME = "Panduan-Pawrent-Pemula-Pawship.pdf";

/**
 * The paid PDF. It is never in /public. Two ways to keep it:
 * - EBOOK_PANDUAN_CLOUDINARY_ID: a private Cloudinary file (scripts/upload-ebook.js);
 *   the buyer is sent to a signed Cloudinary link that works for 10 minutes.
 * - EBOOK_PANDUAN_PDF_PATH: an absolute path on this server, streamed from here.
 */
export async function bookFileResponse(): Promise<Response | null> {
  const id = process.env.EBOOK_PANDUAN_CLOUDINARY_ID;
  if (id) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const resourceType = process.env.EBOOK_PANDUAN_CLOUDINARY_RESOURCE === "image" ? "image" : "raw";
    const url = cloudinary.utils.private_download_url(id, resourceType === "raw" ? "" : "pdf", {
      resource_type: resourceType,
      type: "private",
      attachment: true,
      expires_at: Math.floor(Date.now() / 1000) + 600,
    });
    return new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  }
  const file = process.env.EBOOK_PANDUAN_PDF_PATH;
  if (file && path.isAbsolute(file) && fs.existsSync(file)) {
    const { size } = fs.statSync(file);
    const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
    return new Response(body, {
      headers: {
        "content-type": "application/pdf",
        "content-length": String(size),
        "content-disposition": `attachment; filename="${FILE_NAME}"`,
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex",
      },
    });
  }
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "Your book is ready" email with the private link. Throws when sending fails. */
export async function sendBookEmail(order: IEbookOrder, link: string) {
  const name = order.customer.name;
  const text = MESSAGES.paid(name, link) + `\n\nKode pesanan: ${order.orderId}\nLink berlaku 7 hari. Kalau sudah lewat, balas chat WhatsApp tim Pawship untuk link baru.`;
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#3B2420;max-width:520px">
<p>Pembayaranmu sudah masuk, <b>${esc(name)}</b>! 🐾</p>
<p><a href="${esc(link)}" style="display:inline-block;background:#8B3A2B;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Unduh ${esc(EBOOK_PRODUCT.name)}</a></p>
<p>Mulai dari halaman yang paling kamu butuhkan dulu. Kalau di Surabaya, ada potongan 10% grooming pertama, kodenya <b>PawrentSBY</b>.</p>
<p style="font-size:13px;color:#5A3A33">Kode pesanan: ${esc(order.orderId)}. Link berlaku 7 hari. Kalau sudah lewat, balas chat WhatsApp tim Pawship untuk link baru.</p>
<p style="font-size:13px;color:#5A3A33">Tim Pawship</p></div>`;
  await sendEmail({ email: order.customer.email, subject: "Bukumu siap diunduh: Panduan Pawrent Pemula", message: text, html });
}
