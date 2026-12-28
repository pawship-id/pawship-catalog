/**
 * LL-046 (PLAN §3b, kontrak 27 Des 2026 "Customer"): the retail profile when
 * Buloo is the only store (BULOO_DATA_SOURCE=buloo). Server only.
 *  - name + address are read from / written to Buloo (addressDetail);
 *  - users.fullName stays as a display copy (session, header, admin list), Buloo wins;
 *  - email and phone are the website login and are not changed here
 *    (phone: OTP to the new number → changeBulooPhone, not offered while WhatsApp verification is off).
 */
import User from "@/lib/models/User";
import { BulooError, getBulooCustomer, updateBulooCustomer } from "@/lib/buloo";
import { addressDetailFromWeb, webAddressFromBuloo, type WebAddress } from "@/lib/buloo-map";
import { bustCustomer, getCustomerFull } from "@/lib/buloo-data";

export type BulooProfile = { name: string; address: WebAddress | null; unavailable?: boolean };

/** Profile GET. Never throws: when Buloo cannot be read, the website copy of the name is shown and `unavailable` is set. */
export async function readBulooProfile(user: { _id: unknown; fullName: string; bulooCustomerId: string }): Promise<BulooProfile> {
  try {
    const c = await getCustomerFull(user.bulooCustomerId);
    const name = c.name?.trim() || user.fullName;
    if (name !== user.fullName) await User.updateOne({ _id: user._id }, { $set: { fullName: name } });
    return { name, address: webAddressFromBuloo(c.addressDetail) ?? (c.address ? { address: c.address } : null) };
  } catch (e) {
    if (e instanceof BulooError && e.status === 404) {
      // removed in Buloo: unlink; linked again at the next login (K1)
      await User.updateOne({ _id: user._id }, { $unset: { bulooCustomerId: 1 } });
    } else console.warn("[buloo] read profile:", (e as any)?.message || e);
    return { name: user.fullName, address: null, unavailable: true };
  }
}

/** Profile PATCH (name + shipping address) → Buloo first; the website copy of the name only after Buloo saved it. */
export async function updateBulooProfile(
  user: { _id: unknown; fullName: string; bulooCustomerId: string },
  body: { name?: unknown; address?: WebAddress | null },
): Promise<{ status: number; body: Record<string, unknown> }> {
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : undefined;
  try {
    const current = await getBulooCustomer(user.bulooCustomerId); // fresh: keep province / recipient set by staff
    const patch: Parameters<typeof updateBulooCustomer>[1] = {};
    if (name && name !== current.name) patch.name = name;
    if (body.address !== undefined) {
      const detail = addressDetailFromWeb(body.address, current.addressDetail);
      const same = JSON.stringify(detail) === JSON.stringify(current.addressDetail ?? null);
      // an empty street clears the address only when there was one
      if (!same && (detail || current.addressDetail)) patch.addressDetail = detail;
    }
    const saved = Object.keys(patch).length ? await updateBulooCustomer(user.bulooCustomerId, patch) : current;
    const fullName = saved?.name?.trim() || name || user.fullName;
    if (fullName !== user.fullName) await User.updateOne({ _id: user._id }, { $set: { fullName } });
    bustCustomer(user.bulooCustomerId);
    return { status: 200, body: { success: true, message: "Profile updated successfully" } };
  } catch (e) {
    if (e instanceof BulooError && (e.status === 422 || e.status === 400)) {
      return { status: 422, body: { success: false, code: e.code, message: "Please check the name and address and try again." } };
    }
    console.warn("[buloo] update profile:", (e as any)?.message || e);
    return { status: 502, body: { success: false, code: "buloo_unavailable", message: "Couldn't save right now. Your changes are still here, please try again." } };
  }
}
