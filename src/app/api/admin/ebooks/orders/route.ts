import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import EbookOrder from "@/lib/models/EbookOrder";
import EbookLead from "@/lib/models/EbookLead";
import { findUserByPhone } from "@/lib/auth-otp";
import { normalizePhone } from "@/lib/phone";
import { EBOOK_PRICE, EBOOK_PRODUCT, ORDER_STATUSES, orderCode, type OrderStatus } from "@/lib/ebook";
import { adminName, searchRegex, unauthorized } from "@/lib/ebook-admin";

/** GET ?q=&status=&page= → e-book orders, newest first, with a count per status. */
export async function GET(req: NextRequest) {
  if (!(await adminName())) return unauthorized();
  await dbConnect();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const status = sp.get("status") as OrderStatus | null;
  const page = Math.max(1, parseInt(sp.get("page") || "1") || 1);
  const limit = 25;

  const filter: Record<string, unknown> = {};
  if (status && ORDER_STATUSES.includes(status)) filter.status = status;
  if (q) {
    const rx = searchRegex(q);
    const phone = normalizePhone(q);
    filter.$or = [{ orderId: rx }, { "customer.name": rx }, { "customer.email": rx }, { "customer.whatsapp": phone || rx }];
  }

  const [data, total, counts] = await Promise.all([
    EbookOrder.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    EbookOrder.countDocuments(filter),
    EbookOrder.aggregate([{ $group: { _id: "$status", n: { $sum: 1 }, sum: { $sum: "$total" } } }]),
  ]);
  return NextResponse.json({
    success: true,
    data: data.map(({ download, ...o }) => ({
      ...o,
      download: download ? { expiresAt: download.expiresAt, count: download.count, lastAt: download.lastAt } : null,
    })),
    counts: Object.fromEntries(counts.map((c) => [c._id, { n: c.n, sum: c.sum }])),
    pagination: { page, limit, totalCount: total, totalPages: Math.ceil(total / limit) },
  });
}

/**
 * POST { name, whatsapp, email, total, note } → an order made by staff, e.g.
 * someone who ordered in the WhatsApp chat (pesan-whatsapp.md: when the page
 * showed Rp 199.000 on another device while their offer was still running).
 */
export async function POST(req: NextRequest) {
  const by = await adminName();
  if (!by) return unauthorized();
  const b = await req.json().catch(() => ({}));
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
  const whatsapp = normalizePhone(typeof b.whatsapp === "string" ? b.whatsapp : "");
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 120) : "";
  const total = Number(b.total);
  if (!name || !whatsapp || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json({ success: false, message: "Name, a valid WhatsApp number and email are required" }, { status: 400 });
  }
  if (total !== EBOOK_PRICE.today && total !== EBOOK_PRICE.normal) {
    return NextResponse.json({ success: false, message: "Price must be Rp 49.000 or Rp 199.000" }, { status: 400 });
  }

  await dbConnect();
  const lead = await EbookLead.findOne({ whatsapp }).select("_id userId");
  const user = lead?.userId ? null : await findUserByPhone(whatsapp).catch(() => null);
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
  for (let i = 0; i < 5; i++) {
    try {
      const order = await EbookOrder.create({
        orderId: orderCode(),
        keyHash: null,
        customer: { name, whatsapp, email },
        items: [{ sku: EBOOK_PRODUCT.sku, name: EBOOK_PRODUCT.name, price: total, qty: 1 }],
        total,
        status: "waiting_check",
        history: [{ status: "waiting_check", at: new Date(), by, note: note || "made by staff" }],
        staffNote: note || undefined,
        source: { page: "staff" },
        createdBy: "staff",
        leadId: lead?._id,
        userId: lead?.userId ?? user?._id,
      });
      return NextResponse.json({ success: true, data: order }, { status: 201 });
    } catch (e: any) {
      if (e?.code !== 11000) throw e; // code already taken: try another
    }
  }
  return NextResponse.json({ success: false, message: "Could not make an order code, try again" }, { status: 500 });
}
