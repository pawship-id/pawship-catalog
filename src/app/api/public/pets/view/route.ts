import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Pet from "@/lib/models/Pet";
import { REF_COOKIE } from "@/lib/referral";
import PetShareStat from "@/lib/models/PetShareStat";
import { dataSource } from "@/lib/buloo-rules";
import { getPublicPet } from "@/lib/data/pets";

/**
 * Someone opened a shared pet link (pawship.id/<slug>): count one view per
 * browser per day and remember the referral for 30 days, so a sign-up that
 * follows is credited to the sharer (the friend's Rp 25.000 voucher and the
 * sharer's 100 points are issued in Buloo later, O-12).
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const slug = typeof body.slug === "string" && /^[a-z0-9-]{1,30}$/.test(body.slug) ? body.slug : null;
  if (!slug) return NextResponse.json({ success: false }, { status: 400 });
  const seenKey = `pw_seen_${slug}`;
  const res = NextResponse.json({ success: true });
  await dbConnect();
  const buloo = dataSource() === "buloo";
  // buloo: the pet lives in Buloo (cached read), the counts stay here (pet_share_stats, by slug)
  const exists = buloo ? await getPublicPet(slug).catch(() => null) : await Pet.exists({ slug });
  if (!exists) return NextResponse.json({ success: false }, { status: 404 });
  if (!req.cookies.get(seenKey)) {
    if (buloo) await PetShareStat.updateOne({ slug }, { $inc: { views: 1 }, $setOnInsert: { signups: 0 } }, { upsert: true });
    else await Pet.updateOne({ slug }, { $inc: { "share.views": 1 } });
    res.cookies.set(seenKey, "1", { path: "/", maxAge: 86400, sameSite: "lax", httpOnly: true });
  }
  res.cookies.set(REF_COOKIE, slug, { path: "/", maxAge: 30 * 86400, sameSite: "lax", httpOnly: true });
  return res;
}
