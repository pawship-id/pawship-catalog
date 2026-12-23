import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import EbookOrder from "@/lib/models/EbookOrder";
import { adminName, unauthorized } from "@/lib/ebook-admin";
import { bookFileConfigured, newDownloadLink, sendBookEmail } from "@/lib/ebook-server";

const fail = (message: string, status = 400) => NextResponse.json({ success: false, message }, { status });

/**
 * PATCH { action, … } — staff actions on one e-book order:
 * - mark_paid { paymentRef, sendEmail }: only after the money is seen in the bank / QRIS app
 *   (a screenshot is not proof). Makes the private download link (shown once).
 * - new_link { sendEmail }: a new link for a paid order; the old one stops working.
 * - cancel { note }
 * - reopen: back to "proof sent" (e.g. marked paid by mistake); the link stops working.
 * - note { note }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const by = await adminName();
  if (!by) return unauthorized();
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return fail("Order not found", 404);
  const b = await req.json().catch(() => ({}));
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";

  await dbConnect();
  const order = await EbookOrder.findById(id);
  if (!order) return fail("Order not found", 404);
  const now = new Date();
  let link: string | null = null;

  switch (b.action) {
    case "mark_paid": {
      if (order.status === "paid") return fail("This order is already paid");
      if (order.status === "cancelled") return fail("Reopen the order before marking it paid");
      const ref = typeof b.paymentRef === "string" ? b.paymentRef.trim().slice(0, 120) : "";
      if (!ref) return fail("Write the bank / QRIS reference you checked");
      order.status = "paid";
      order.paidAt = now;
      order.paidBy = by;
      order.paymentRef = ref;
      order.history.push({ status: "paid", at: now, by, note: ref });
      link = newDownloadLink(order, req);
      break;
    }
    case "new_link":
      if (order.status !== "paid") return fail("Only paid orders get a download link");
      link = newDownloadLink(order, req);
      order.history.push({ status: "paid", at: now, by, note: "new download link" });
      break;
    case "cancel":
      if (order.status === "paid") return fail("Reopen the paid order first if it really must be cancelled");
      order.status = "cancelled";
      order.history.push({ status: "cancelled", at: now, by, note });
      break;
    case "reopen":
      if (order.status !== "paid" && order.status !== "cancelled") return fail("Order is already open");
      order.status = "waiting_check";
      order.download = undefined;
      order.history.push({ status: "waiting_check", at: now, by, note: note || "reopened" });
      break;
    case "note":
      order.staffNote = note || undefined;
      break;
    default:
      return fail("Unknown action");
  }
  await order.save();

  let emailed = false;
  let emailError: string | null = null;
  if (link && b.sendEmail) {
    try {
      await sendBookEmail(order, link);
      order.emailSentAt = new Date();
      await order.save();
      emailed = true;
    } catch (e: any) {
      emailError = e?.message || "Email failed";
    }
  }

  const { download, ...rest } = order.toObject();
  return NextResponse.json({
    success: true,
    data: { ...rest, download: download ? { expiresAt: download.expiresAt, count: download.count, lastAt: download.lastAt } : null },
    link,
    emailed,
    emailError,
    fileReady: bookFileConfigured(),
  });
}
