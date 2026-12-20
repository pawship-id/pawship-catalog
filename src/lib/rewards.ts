/**
 * Rewards per pet (design `home` → `memCard`, 03-p1 "Pet card = grooms").
 * Client-safe types; the data comes from Buloo (membership per pet, grooming
 * quota, stamps, streak). Until Buloo is linked (O-12) there is none, and the
 * homescreen shows the "coming soon" card instead of made-up numbers.
 */

export type Tier = "lite" | "trav" | "exp" | "voy" | "vip";

export const TIER_LABEL: Record<Tier, { icon: string; name: string }> = {
  lite: { icon: "🐾", name: "LITE" },
  trav: { icon: "✈️", name: "TRAVELLER" },
  exp: { icon: "👑", name: "EXPLORER" },
  voy: { icon: "🧭", name: "VOYAGER" },
  vip: { icon: "💎", name: "VIP" },
};

export type PetRewards = {
  /** the pet's membership card; none = "No membership yet" */
  tier?: Tier;
  /** card valid until (ISO date) */
  until?: string;
  /** grooming quota left this period, e.g. Basic 2 of 3 */
  quotas: { name: string; left: number; total: number }[];
  /** stamps on the card (10 = free add-on) */
  stamps: number;
  /** groomed every month in a row */
  streakMonths: number;
};

/** petId → rewards; null = Buloo not linked yet. */
export type RewardsByPet = Record<string, PetRewards> | null;

export const STAMPS_FOR_GIFT = 10;
