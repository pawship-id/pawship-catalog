import { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import EbookOrder from "@/lib/models/EbookOrder";
import { clientIp, rateLimit } from "@/lib/auth-otp";
import { EBOOK_WHATSAPP, LINK_MAX_DOWNLOADS, hashToken } from "@/lib/ebook";
import { bookFileResponse } from "@/lib/ebook-server";

/**
 * GET /ebooks/unduh/<token> — a buyer's private download link, made when staff
 * mark the order paid. Works for 7 days and 20 downloads; staff can make a new
 * one from the dashboard (the old one then stops working).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token || "")) return page(404, "Link-nya nggak ketemu", "Cek lagi link dari tim Pawship, atau minta link baru di WhatsApp.");

  await dbConnect();
  if (!(await rateLimit(`ebook-dl-ip:${clientIp(req)}`, 60, 3600))) return page(429, "Coba lagi sebentar lagi", "Terlalu banyak percobaan dari jaringan ini.");

  const now = new Date();
  const order = await EbookOrder.findOneAndUpdate(
    { "download.tokenHash": hashToken(token), status: "paid", "download.expiresAt": { $gt: now }, "download.count": { $lt: LINK_MAX_DOWNLOADS } },
    { $inc: { "download.count": 1 }, $set: { "download.lastAt": now } },
    { new: true },
  );
  if (!order) {
    const known = await EbookOrder.exists({ "download.tokenHash": hashToken(token) });
    return known
      ? page(410, "Link-nya sudah habis masa berlakunya", "Chat tim Pawship di WhatsApp dengan kode pesananmu, nanti kami kirim link baru.")
      : page(404, "Link-nya nggak ketemu", "Cek lagi link dari tim Pawship, atau minta link baru di WhatsApp.");
  }

  const file = await bookFileResponse();
  if (!file) {
    // undo the count: nothing was downloaded
    await EbookOrder.updateOne({ _id: order._id }, { $inc: { "download.count": -1 } });
    console.error("[ebook] paid PDF is not configured (EBOOK_PANDUAN_CLOUDINARY_ID or EBOOK_PANDUAN_PDF_PATH)");
    return page(503, "Bukunya lagi disiapkan", "Maaf, file-nya belum bisa diunduh. Chat tim Pawship di WhatsApp ya, kami bantu.");
  }
  return file;
}

function page(status: number, title: string, text: string) {
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Pawship</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FDEBDD;color:#3B2420;font:16px/1.5 system-ui,sans-serif;padding:24px;box-sizing:border-box}main{max-width:440px;background:#fff;border-radius:24px;padding:28px}h1{font-size:26px;line-height:1.15;margin:0 0 10px}a{display:inline-block;margin-top:18px;background:#8B3A2B;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700}</style></head>
<body><main><h1>${title}</h1><p>${text}</p><a href="https://wa.me/${EBOOK_WHATSAPP}">Chat tim Pawship</a></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
