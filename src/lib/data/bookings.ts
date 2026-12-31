// Server-only: the pawrent's bookings in Buloo for "Next up" on the home.
import Pet from "@/lib/models/Pet";
import { dataSource } from "@/lib/buloo-rules";
import { bulooEnabled } from "@/lib/buloo";
import { getUpcomingBookings } from "@/lib/buloo-data";
import { myCustomerId } from "@/lib/data/pets";

/** A booking in Buloo that is still ahead or running. */
export type NextBooking = { id: string; number?: string; petId: string; scheduledAt: string; service?: string; branch?: string; status: string };
/** "unavailable": Buloo could not be read, which is not the same as "nothing booked". */
export type NextBookings = NextBooking[] | "unavailable";

/** Website pet id → Buloo pet id (the same id in buloo mode). */
export async function bulooPetIds(userId: string, petIds: string[]): Promise<[string, string][]> {
  if (dataSource() === "buloo") return petIds.map((id) => [id, id]);
  const rows = await Pet.find({ _id: { $in: petIds }, ownerId: userId, bulooPetId: { $type: "string" } }).select("bulooPetId").lean();
  return rows.map((p) => [String(p._id), p.bulooPetId as string]);
}

/** The bookings of these pets in Buloo, soonest first ("Next up"). Never throws. */
export async function getNextBookings(userId: string, petIds: string[]): Promise<NextBookings> {
  if (!bulooEnabled() || !petIds.length) return [];
  try {
    const { customerId } = await myCustomerId(userId);
    if (!customerId) return [];
    const [ids, rows] = await Promise.all([bulooPetIds(userId, petIds), getUpcomingBookings(customerId)]);
    const webId = new Map(ids.map(([web, buloo]) => [buloo, web]));
    return rows
      .flatMap((b) => {
        const petId = b.pet && webId.get(b.pet.id);
        if (!petId || !b.scheduledAt) return [];
        return [{ id: b.id, number: b.number || undefined, petId, scheduledAt: b.scheduledAt, service: b.service?.name || undefined, branch: b.branch?.name || undefined, status: b.status }];
      })
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  } catch (e: any) {
    console.warn("[buloo] bookings:", e?.message || e);
    return "unavailable";
  }
}
