import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import EbookLead from "@/lib/models/EbookLead";
import EbookOrder from "@/lib/models/EbookOrder";
import { normalizePhone } from "@/lib/phone";
import { adminName, searchRegex, unauthorized } from "@/lib/ebook-admin";

const REMIND_BEFORE_MS = 4 * 3600e3;

/**
 * GET ?q=&view=all|reminders|consent&page= → checklist leads, newest first.
 * view=reminders: the people to remind about the price now (pesan-whatsapp.md
 * message 1): ticked consent, did not reply STOP, offer ends within the next
 * 4 hours, no order yet, not reminded before. Each lead says whether that
 * number has an order.
 */
export async function GET(req: NextRequest) {
  if (!(await adminName())) return unauthorized();
  await dbConnect();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const view = sp.get("view") || "all";
  const page = Math.max(1, parseInt(sp.get("page") || "1") || 1);
  const limit = 50;
  const now = new Date();

  const filter: Record<string, unknown> = {};
  if (view === "consent" || view === "reminders") {
    filter.marketingConsent = true;
    filter.optedOutAt = { $exists: false };
  }
  if (view === "reminders") {
    filter.reminderSentAt = { $exists: false };
    filter.offerEndsAt = { $gt: now, $lte: new Date(now.getTime() + REMIND_BEFORE_MS) };
  }
  if (q) {
    const rx = searchRegex(q);
    filter.$or = [{ name: rx }, { city: rx }, { whatsapp: normalizePhone(q) || rx }];
  }

  let leads = await EbookLead.find(filter)
    .sort(view === "reminders" ? { offerEndsAt: 1 } : { createdAt: -1 })
    .skip(view === "reminders" ? 0 : (page - 1) * limit)
    .limit(view === "reminders" ? 500 : limit)
    .lean();
  const ordered = new Set(
    (await EbookOrder.find({ "customer.whatsapp": { $in: leads.map((l) => l.whatsapp) }, status: { $ne: "cancelled" } }).distinct("customer.whatsapp")) as string[],
  );
  if (view === "reminders") leads = leads.filter((l) => !ordered.has(l.whatsapp));
  const total = view === "reminders" ? leads.length : await EbookLead.countDocuments(filter);

  const [all, consent] = await Promise.all([EbookLead.countDocuments(), EbookLead.countDocuments({ marketingConsent: true, optedOutAt: { $exists: false } })]);
  return NextResponse.json({
    success: true,
    data: leads.map((l) => ({ ...l, hasOrder: ordered.has(l.whatsapp) })),
    counts: { all, consent },
    pagination: { page, limit, totalCount: total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}
