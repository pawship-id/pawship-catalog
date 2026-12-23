import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import EbookLead from "@/lib/models/EbookLead";
import EbookOrder from "@/lib/models/EbookOrder";
import { clientIp, findUserByPhone, rateLimit } from "@/lib/auth-otp";
import { EBOOK_PRODUCT, hashToken, newOfferEnd, nextClientStatus, parseChecklist, parseOrder, priceFor, sameHash } from "@/lib/ebook";
import { offerFromRequest, sameOrigin, setOfferCookie } from "@/lib/ebook-server";

/**
 * POST /api/public/ebook — the one address the landing page saves to
 * (CONFIG.api). Body is { type: "checklist" | "order", … } as documented in
 * docs/EBOOK_LANDING.md. Any 2xx means saved.
 *
 * Nothing the page says about money is used: price and offer end come from
 * the signed offer cookie and the visitor's checklist record.
 */
const out = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
const MAX_BODY = 8 * 1024;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return out({ success: false, code: "forbidden" }, 403);
  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY) return out({ success: false, code: "bad_request" }, 400);
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return out({ success: false, code: "bad_request" }, 400);
  }

  try {
    await dbConnect();
    if (body?.type === "checklist") return await saveChecklist(req, body);
    if (body?.type === "order") return await saveOrder(req, body);
    return out({ success: false, code: "bad_type" }, 400);
  } catch (e: any) {
    // the page goes on to WhatsApp when an order fails, so keep enough here to find it again
    console.error("[ebook] save failed", { type: body?.type, order_id: body?.order_id, error: e?.message });
    return out({ success: false, code: "server_error" }, 500);
  }
}

async function saveChecklist(req: NextRequest, body: any) {
  const p = parseChecklist(body);
  if (!p.ok) return out({ success: false, code: "invalid", field: p.field }, 400);
  const v = p.value;
  const ip = clientIp(req);
  if (!(await rateLimit(`ebook-lead-ip:${ip}`, 20, 3600)) || !(await rateLimit(`ebook-lead-wa:${v.whatsapp}`, 5, 3600))) {
    return out({ success: false, code: "rate_limited" }, 429);
  }

  const now = new Date();
  const cookieEnds = offerFromRequest(req);
  // normally the page fetched /offer first; if not, start the offer now
  const ends = cookieEnds ?? newOfferEnd(now.getTime());

  const lead = await EbookLead.findOne({ whatsapp: v.whatsapp });
  if (lead) {
    lead.name = v.name;
    lead.city = v.city;
    lead.pet = { species: "dog", age: v.age };
    // keep the earliest offer, so taking the checklist again never extends it
    if (!lead.offerEndsAt || lead.offerEndsAt.getTime() > ends) lead.offerEndsAt = new Date(ends);
    lead.submissions += 1;
    lead.lastSubmittedAt = now;
  }
  const doc = lead ?? new EbookLead({ whatsapp: v.whatsapp, name: v.name, city: v.city, pet: { species: "dog", age: v.age }, offerEndsAt: new Date(ends), source: v.source, lastSubmittedAt: now });
  // promos only with consent; ticking the box again after STOP is a new consent
  doc.marketingConsent = v.consent;
  if (v.consent) {
    doc.consentAt = now;
    doc.optedOutAt = undefined;
  }
  if (!doc.userId) {
    const user = await findUserByPhone(v.whatsapp).catch(() => null);
    if (user) doc.userId = user._id as any;
  }
  await doc.save();

  const res = out({ success: true, data: { offer_ends_at: doc.offerEndsAt?.toISOString() ?? null } }, lead ? 200 : 201);
  if (!cookieEnds) setOfferCookie(res, ends);
  return res;
}

async function saveOrder(req: NextRequest, body: any) {
  const p = parseOrder(body);
  if (!p.ok) return out({ success: false, code: "invalid", field: p.field }, 400);
  const v = p.value;
  if (!(await rateLimit(`ebook-order-ip:${clientIp(req)}`, 40, 3600))) return out({ success: false, code: "rate_limited" }, 429);

  const keyHash = hashToken(v.key);
  const now = new Date();
  const update = async () => {
    const order = await EbookOrder.findOne({ orderId: v.orderId }).select("+keyHash");
    if (!order) return null;
    // the code alone is not enough to change an order
    if (!order.keyHash || !sameHash(order.keyHash, keyHash)) return out({ success: false, code: "conflict" }, 409);
    if (order.status !== "paid" && order.status !== "cancelled") {
      order.customer = { ...order.customer, name: v.name, whatsapp: v.whatsapp, email: v.email, city: v.city ?? order.customer.city };
      const next = nextClientStatus(order.status, v.status);
      if (next !== order.status) {
        order.status = next;
        order.history.push({ status: next, at: now, by: "page" });
      }
      // the price stays what it was when the order was made, even after the offer ends
      await order.save();
    }
    return out({ success: true, data: view(order) });
  };

  const existing = await update();
  if (existing) return existing;

  if (!(await rateLimit(`ebook-order-wa:${v.whatsapp}`, 6, 86400))) return out({ success: false, code: "rate_limited" }, 429);
  const lead = await EbookLead.findOne({ whatsapp: v.whatsapp }).select("_id offerEndsAt userId");
  // One offer per person: when this number took the checklist, its saved (earliest) offer decides, on any
  // device, so clearing cookies never restarts the 24 hours. Otherwise this browser's signed offer cookie.
  const leadEnds = lead?.offerEndsAt?.getTime();
  const { total, offerEndsAt } = priceFor([leadEnds ?? offerFromRequest(req)], now.getTime());
  const user = lead?.userId ? null : await findUserByPhone(v.whatsapp).catch(() => null);
  try {
    const order = await EbookOrder.create({
      orderId: v.orderId,
      keyHash,
      customer: { name: v.name, whatsapp: v.whatsapp, email: v.email, city: v.city },
      items: [{ sku: EBOOK_PRODUCT.sku, name: EBOOK_PRODUCT.name, price: total, qty: 1 }],
      total,
      offerEndsAt: offerEndsAt ? new Date(offerEndsAt) : null,
      status: v.status,
      history: [{ status: v.status, at: now, by: "page" }],
      source: v.source,
      createdBy: "page",
      leadId: lead?._id,
      userId: lead?.userId ?? user?._id,
    });
    return out({ success: true, data: view(order) }, 201);
  } catch (e: any) {
    // the two saves of one order arrived together: the other one made it, so update it
    if (e?.code === 11000) {
      const again = await update();
      if (again) return again;
    }
    throw e;
  }
}

const view = (o: any) => ({
  order_id: o.orderId,
  total: o.total,
  status: o.status,
  offer_ends_at: o.offerEndsAt ? new Date(o.offerEndsAt).toISOString() : null,
});
