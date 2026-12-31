/**
 * Membership per pet for the home "Rewards" card (design `home` → `memCard`).
 * Client-safe types + the mapping from Buloo's answer; the reading is in
 * src/lib/data/home.ts. Read only: cards are sold and changed in Buloo.
 * Stamps and the groom streak do not exist in Buloo yet, so they stay "soon".
 */

/** `GET /customers/:id/pets/:petId/memberships` (integrations-v1.md §3), the fields used here. */
export type BulooBenefit = {
  id: string;
  label: string;
  summary?: string | null;
  /** null = unlimited or a perk */
  quota: number | null;
  /** quota minus used minus reserved, this period */
  remaining: number | null;
  reserved: number | null;
  lifetime?: { remaining: number | null } | null;
  resetsAt?: string | null;
};
export type BulooCard = {
  id: string;
  number?: string | null;
  plan?: { name?: string | null } | null;
  /** null = a plan without a tier (giveaway, influencer) */
  tier?: { code: string; name: string; rank: number } | null;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  pause?: { endDate?: string | null } | null;
  benefits?: BulooBenefit[];
};
export type BulooMemberships = { petId: string; cards: BulooCard[]; customerCards: BulooCard[] };

const STATUSES = ["active", "paused", "awaiting_payment", "scheduled", "expired"] as const;
export type CardStatus = (typeof STATUSES)[number];

export type CardBenefit = {
  id: string;
  label: string;
  summary?: string;
  /** missing = no counter (member discount, perk) */
  quota?: { left: number; total: number; reserved: number; resetsAt?: string };
};

export type MemberCard = {
  id: string;
  number?: string;
  name: string;
  icon: string;
  status: CardStatus;
  start?: string;
  until?: string;
  pausedUntil?: string;
  /** set only when an active card ends within 14 days */
  endsInDays?: number;
  /** held by the owner: valid for all their pets */
  shared: boolean;
  benefits: CardBenefit[];
};

/** "unavailable" = Buloo could not be read; no cards = no membership. */
export type PetRewards = { cards: MemberCard[] } | "unavailable";

/** petId → rewards. A pet that is missing is not linked to Buloo yet. */
export type RewardsByPet = Record<string, PetRewards>;

export const STAMPS_FOR_GIFT = 10;

/** Paw points do not exist yet: promise them nowhere until this is true (BO 30 Dec 2026). */
export const PAW_POINTS_LIVE: boolean = false;
/** "Log in to earn paw points": for guests shopping in Indonesia only; points are not for International or resellers. */
export const showEarnPoints = (market: string, loginStatus: string) => PAW_POINTS_LIVE && market === "ID" && loginStatus === "unauthenticated";

const TIER_ICON: Record<string, string> = { LITE: "🐾", TRAVELLER: "✈️", EXPLORER: "👑", VOYAGER: "🧭", VIP: "💎" };
const EXPIRING_SOON_DAYS = 14; // same window as Buloo
const DAY_MS = 86_400_000;

function toBenefit(b: BulooBenefit): CardBenefit {
  const out: CardBenefit = { id: b.id, label: b.label, summary: b.summary || undefined };
  if (b.quota != null && b.quota > 0) {
    // a monthly quota can also have a cap for the whole card: the lower one counts
    const left = Math.min(b.remaining ?? 0, b.lifetime?.remaining ?? Infinity);
    out.quota = { left: Math.max(0, left), total: b.quota, reserved: b.reserved ?? 0, resetsAt: b.resetsAt || undefined };
  }
  return out;
}

function toCard(c: BulooCard, shared: boolean, now: number): MemberCard | null {
  let status = c.status as CardStatus;
  if (!STATUSES.includes(status)) return null; // cancelled, or a status the website does not know
  const end = c.endDate ? Date.parse(c.endDate) : NaN;
  // Buloo sends no event when a card runs out, so a cached "active" is checked again
  if (status === "active" && end < now) status = "expired";
  const days = Math.ceil((end - now) / DAY_MS);
  return {
    id: c.id,
    number: c.number || undefined,
    name: c.tier?.name || c.plan?.name || "Membership",
    icon: (c.tier && TIER_ICON[c.tier.code.toUpperCase()]) || "💳",
    status,
    start: c.startDate || undefined,
    until: c.endDate || undefined,
    pausedUntil: c.pause?.endDate || undefined,
    endsInDays: status === "active" && days <= EXPIRING_SOON_DAYS ? days : undefined,
    shared,
    benefits: (c.benefits || []).map(toBenefit),
  };
}

/** Running cards first (highest tier first); an expired card only when there is nothing else, the latest one. */
export function cardsFromBuloo(m: BulooMemberships, now = Date.now()): MemberCard[] {
  const rank = new Map([...(m.cards || []), ...(m.customerCards || [])].map((c) => [c.id, c.tier?.rank ?? 0]));
  const all = [...(m.cards || []).map((c) => toCard(c, false, now)), ...(m.customerCards || []).map((c) => toCard(c, true, now))].filter(
    (c): c is MemberCard => !!c,
  );
  const running = all
    .filter((c) => c.status !== "expired")
    .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || rank.get(b.id)! - rank.get(a.id)!);
  if (running.length) return running;
  return all.sort((a, b) => (b.until || "").localeCompare(a.until || "")).slice(0, 1);
}
