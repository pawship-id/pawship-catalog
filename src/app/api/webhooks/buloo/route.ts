import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import BulooEvent from "@/lib/models/BulooEvent";
import PetShareStat from "@/lib/models/PetShareStat";
import { handleBulooWebhook, type WebhookDeps } from "@/lib/buloo-webhook";
import { getBulooCustomer, UI_TIMEOUT_MS } from "@/lib/buloo";
import { normalizePhone } from "@/lib/phone";
import { findUserByPhone } from "@/lib/auth-otp";

export const runtime = "nodejs"; // crypto
export const dynamic = "force-dynamic";

/** An event left unprocessed this long (crashed / timed out) may be claimed again by a retry. */
const STALE_MS = 60_000;

const maskPhone = (p: string) => (p.length > 9 ? `${p.slice(0, 6)}****${p.slice(-3)}` : "****");
const log = (msg: string) => console.warn(`[buloo] webhook: ${msg}`);

const deps: Omit<WebhookDeps, "secret"> = {
  log,
  revalidate: (t) => revalidateTag(t),

  async claimEvent({ eventId, type, occurredAt }) {
    try {
      await BulooEvent.create({ eventId, type, occurredAt, receivedAt: new Date() });
      return "new";
    } catch (e: any) {
      if (e?.code !== 11000) throw e;
    }
    // seen before: handle again only if it failed, or got stuck, without being processed
    const retry = await BulooEvent.findOneAndUpdate(
      {
        eventId,
        processedAt: { $exists: false },
        $or: [{ error: { $exists: true } }, { receivedAt: { $lt: new Date(Date.now() - STALE_MS) } }],
      },
      { $set: { receivedAt: new Date() }, $unset: { error: 1 } },
    );
    return retry ? "new" : "duplicate";
  },
  async markProcessed(eventId) {
    await BulooEvent.updateOne({ eventId }, { $set: { processedAt: new Date() }, $unset: { error: 1 } });
  },
  async markFailed(eventId, error) {
    await BulooEvent.updateOne({ eventId }, { $set: { error }, $unset: { processedAt: 1 } });
  },

  async slugsOfPet(petId) {
    return (await PetShareStat.find({ bulooPetId: petId }).select("slug").lean()).map((s) => s.slug);
  },
  async getCustomer(customerId) {
    return getBulooCustomer(customerId, UI_TIMEOUT_MS);
  },
  async setName(customerId, name) {
    await User.updateMany({ bulooCustomerId: customerId, role: "retail", fullName: { $ne: name } }, { $set: { fullName: name } });
  },
  async setPhone(customerId, phone) {
    const e164 = normalizePhone(phone);
    if (!e164) return log(`customer ${customerId}: phone from Buloo is not readable, not copied`);
    const users = await User.find({ bulooCustomerId: customerId, role: "retail" }).select("_id phoneNumber");
    for (const u of users) {
      if (u.phoneNumber === e164) continue;
      // the number is a login identifier: never give one account another account's number
      const other = await findUserByPhone(e164);
      if (other && String(other._id) !== String(u._id)) {
        log(`customer ${customerId}: new number ${maskPhone(e164)} belongs to another website account, not copied`);
        continue;
      }
      // a number changed by staff is not WhatsApp-verified on the website (rule K1 b)
      await User.updateOne({ _id: u._id }, { $set: { phoneNumber: e164 }, $unset: { phoneVerifiedAt: 1 } });
    }
  },
  async unlinkRemoved(customerId) {
    // the Buloo id is gone (every read would 404): unlink and flag; the account is kept and
    // links again at the next login when rule K1 passes (connectBuloo clears the flag)
    await User.updateMany({ bulooCustomerId: customerId }, { $unset: { bulooCustomerId: 1 }, $set: { bulooLinkIssue: "customer_removed" } });
  },
};

/**
 * LL-046 (PLAN §2c): Buloo → website webhook. Verifies the signature on the raw
 * body, drops repeats, clears the cached Buloo reads. Must answer within 10 s;
 * 500 makes Buloo retry. Logic and tests: src/lib/buloo-webhook.ts.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text(); // the raw body, exactly as signed (never re-stringified)
  const secret = process.env.BULOO_WEBHOOK_SECRET;
  if (secret) await dbConnect();
  const r = await handleBulooWebhook(raw, req.headers.get("x-buloo-signature"), { ...deps, secret });
  return NextResponse.json(r.body, { status: r.status });
}
