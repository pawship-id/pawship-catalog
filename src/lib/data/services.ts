/**
 * Services shown on the Indonesia landing (LL-010).
 *
 * O-2 (open): prices and branches live here until BO decides whether they
 * come from the admin or from Buloo. Change them here only, never in a
 * component. Structure is city → branches so another city can be added
 * without a new page.
 */
import type { MessageKey } from "@/lib/i18n/messages";
import { WA_RETAIL } from "@/lib/helpers/storefront";

export type ServiceItem = {
  key: "groom" | "member" | "hotel" | "pickup";
  icon: string;
  iconBg: string;
  /** brand/product names stay in English */
  name?: string;
  nameKey?: MessageKey;
  subKey: MessageKey;
  /** phone landing: own name / line under it (prices sit in the line) */
  phoneNameKey?: MessageKey;
  phoneSubKey?: MessageKey;
  /** "from" price in IDR; omitted = no price shown */
  fromIdr?: number;
  /** price label used as-is (e.g. a tier name) */
  priceLabel?: string;
};

export const SERVICE_CITIES = [
  {
    city: "Surabaya",
    branches: ["Timur", "Barat"],
    services: [
      { key: "groom", icon: "✂️", iconBg: "bg-blush", name: "Grooming", subKey: "home.svc.groom.sub", phoneNameKey: "home.svc.groom.phone", phoneSubKey: "home.svc.groom.phoneSub", fromIdr: 89000 },
      { key: "member", icon: "💳", iconBg: "bg-[#FFE3A6]", name: "Membership", subKey: "home.svc.member.sub", phoneSubKey: "home.svc.member.phoneSub", priceLabel: "LITE Rp 1,2 jt" },
      { key: "hotel", icon: "🏨", iconBg: "bg-[#CFE3FF]", nameKey: "home.svc.hotel", subKey: "home.svc.hotel.sub" },
      { key: "pickup", icon: "🚐", iconBg: "bg-[#BFE6D3]", nameKey: "home.svc.pickup", subKey: "home.svc.pickup.sub" },
    ] satisfies ServiceItem[],
  },
];

/** Membership plans, 6 months, small / medium dog (landing mockup, Dec 2026). */
export const MEMBERSHIP_PLANS: { name: string; icon: string; iconBg: string; price: string; perksKey: MessageKey; popular?: boolean }[] = [
  { name: "VOYAGER", icon: "👑", iconBg: "bg-[#E9DDFB]", price: "Rp 2,85 jt", perksKey: "home.mem.voy" },
  { name: "EXPLORER", icon: "⭐", iconBg: "bg-blush", price: "Rp 2,0 jt", perksKey: "home.mem.exp", popular: true },
  { name: "LITE", icon: "🐾", iconBg: "bg-[#FFE3A6]", price: "Rp 1,2 jt", perksKey: "home.mem.lite" },
];

/**
 * O-3 (open): where "Book a groom" goes. Until there is a booking page it
 * opens WhatsApp on the retail number.
 */
export const BOOKING_WA = WA_RETAIL;

/**
 * "New customers save Rp 25.000" line in the Indonesia hero (logged-out visitors).
 * Shown by default; set NEXT_PUBLIC_FIRST_GROOM_PROMO=0 to hide it.
 * O-5 (open): the voucher itself is issued in Buloo, not here.
 */
export const FIRST_GROOM_PROMO = process.env.NEXT_PUBLIC_FIRST_GROOM_PROMO !== "0";

/** "89rb" / "1,2 jt" style short Rupiah for "from" prices. */
export const shortIdr = (n: number) =>
  n >= 1_000_000 ? `Rp ${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `Rp ${Math.round(n / 1000)}rb`;
