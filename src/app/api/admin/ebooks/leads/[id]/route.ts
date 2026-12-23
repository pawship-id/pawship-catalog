import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import EbookLead from "@/lib/models/EbookLead";
import { adminName, unauthorized } from "@/lib/ebook-admin";

/**
 * PATCH { action } on one checklist lead:
 * - reminded: the price reminder was sent (it goes out once only)
 * - opt_out: they replied STOP; no more promos unless they tick the box again
 * - opt_in_undo: undo an opt_out made by mistake
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await adminName())) return unauthorized();
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  await dbConnect();

  const now = new Date();
  const update =
    b.action === "reminded"
      ? { $set: { reminderSentAt: now } }
      : b.action === "opt_out"
        ? { $set: { optedOutAt: now, marketingConsent: false } }
        : b.action === "opt_in_undo"
          ? { $unset: { optedOutAt: 1 }, $set: { marketingConsent: true } }
          : null;
  if (!update) return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });

  // undo only for someone who really gave consent before
  const filter = b.action === "opt_in_undo" ? { _id: id, consentAt: { $exists: true } } : { _id: id };
  const lead = await EbookLead.findOneAndUpdate(filter, update, { new: true }).lean();
  if (!lead) return NextResponse.json({ success: false, message: "Lead not found" }, { status: 404 });
  return NextResponse.json({ success: true, data: lead });
}
