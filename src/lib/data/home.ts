import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import HotelRequest from "@/lib/models/HotelRequest";
import PetIdMap from "@/lib/models/PetIdMap";
import { dataSource } from "@/lib/buloo-rules";
import Order from "@/lib/models/Order";
import { getAllProducts } from "@/lib/data/storefront";
import { enrichProduct } from "@/lib/helpers/product";
import { visibleProducts } from "@/lib/helpers/product-filter";
import type { ProductData } from "@/lib/types/product";
import type { RewardsByPet } from "@/lib/rewards";

/**
 * Data for the logged-in home (design `home`, review BO P0-1) that lives in
 * Pawship. Grooming bookings, membership and points come from Buloo later.
 */

export type NextStay = {
  ref: string;
  petIds: string[];
  petNames: string[];
  checkIn: string;
  nights: number;
  status: "requested" | "confirmed";
};

/** The pawrent's hotel stays still to come, soonest first ("Next up" picks the one for the chosen pet). */
export async function getUpcomingStays(userId: string): Promise<NextStay[]> {
  if (!Types.ObjectId.isValid(userId)) return [];
  await dbConnect();
  const today = new Date(new Date().toISOString().slice(0, 10));
  const rows: any[] = await HotelRequest.find({ ownerId: userId, status: { $ne: "cancelled" }, checkOut: { $gte: today } })
    .sort({ checkIn: 1 })
    .limit(10)
    .select("ref petIds bulooPetIds petNames checkIn checkOut status")
    .lean();
  // BULOO_DATA_SOURCE=buloo: pets have Buloo ids; requests made before the switch carry website ids → pet_id_map
  const moved = new Map<string, string>();
  if (dataSource() === "buloo") {
    const old = rows.filter((r) => !r.bulooPetIds?.length).flatMap((r) => r.petIds || []);
    if (old.length) for (const m of await PetIdMap.find({ mongoId: { $in: old } }).select("mongoId bulooPetId").lean()) moved.set(String(m.mongoId), m.bulooPetId);
  }
  return rows.map((r) => ({
    ref: r.ref,
    petIds: r.bulooPetIds?.length ? r.bulooPetIds : (r.petIds || []).map((id: unknown) => moved.get(String(id)) ?? String(id)),
    petNames: r.petNames || [],
    checkIn: new Date(r.checkIn).toISOString(),
    nights: Math.max(1, Math.round((+new Date(r.checkOut) - +new Date(r.checkIn)) / 86400000)),
    status: r.status === "confirmed" ? "confirmed" : "requested",
  }));
}

export type LastItem = { productId: string; name: string; size?: string; imageUrl?: string; orderedAt: string };

/** The newest item from the pawrent's last order ("Order again"). */
export async function getLastOrderItem(userId: string): Promise<LastItem | null> {
  if (!userId) return null;
  await dbConnect();
  const o: any = await Order.findOne({ userId }).sort({ orderDate: -1 }).select("orderDate orderDetails").lean();
  const d = o?.orderDetails?.[0];
  if (!d?.productId) return null;
  return {
    productId: String(d.productId),
    name: d.productName,
    size: d.variantName && d.variantName !== "Default" ? d.variantName : undefined,
    imageUrl: d.image?.imageUrl,
    orderedAt: new Date(o.orderDate || Date.now()).toISOString(),
  };
}

/** Newest products sold in the pet's size ("New drop · fits Mochi"). */
export async function getFitsShelf(size: string, region: { country: string; currency: string }, limit = 6): Promise<ProductData[]> {
  const want = size.toUpperCase();
  const all = visibleProducts(await getAllProducts(), region.country, region.currency);
  return all
    .filter((p) => (enrichProduct(p, region.currency).availableSizes || []).some((s: string) => s.toUpperCase() === want))
    .sort((a, b) => +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0))
    .slice(0, limit);
}

/**
 * Membership, quota, stamps and streak per pet (Rewards card). They live in
 * Buloo; until it is linked (O-12, see lib/buloo.ts) this returns null and the
 * card shows "coming soon" rather than invented numbers.
 */
export async function getRewards(_userId: string): Promise<RewardsByPet> {
  return null;
}
