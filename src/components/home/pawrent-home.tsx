import Link from "next/link";
import SetupCard from "@/components/home/setup-card";
import PetDashboard, { SecHead } from "@/components/home/pet-day-board";
import { loadMyPets } from "@/lib/data/pets";
import NotLinkedCard from "@/components/pets/not-linked-card";
import BulooLinkCard from "@/components/pets/buloo-link-card";
import dbConnect from "@/lib/mongodb";
import { syncMyPets } from "@/lib/buloo";
import { getFitsShelf, getLastOrderItem, getRewards, getUpcomingStays } from "@/lib/data/home";
import { getNextBookings } from "@/lib/data/bookings";
import { getT } from "@/lib/i18n/server";
import type { ProductData } from "@/lib/types/product";

const WRAP = "mx-auto max-w-[1200px] px-4 lg:px-8";

/**
 * Logged-in Indonesia home = the pawrent's dashboard (design `home` in
 * p1-stop-motion-demos.html, review BO P0-1), top to bottom:
 *   Hi + setup (Add to home screen, Turn on reminders) → My pets row →
 *   "<pet>'s day" → Next up → Shop for <pet> → New at Pawship (hotel).
 * The pet chosen in the row drives the day, Next up and Shop for blocks.
 * Membership cards and benefits are read from Buloo (Rewards). Paw points,
 * stamps, streak and grooming bookings slot in here later.
 */
export default async function PawrentHome({
  userId,
  name,
  region,
}: {
  userId: string;
  name?: string | null;
  region: { country: string; currency: string };
}) {
  // LL-046: link if still unlinked + salon pets (rate-limited inside), before the pets are read
  await dbConnect();
  await syncMyPets(userId);
  const [{ pets, linked, unavailable, needsShop }, t, stays, last] = await Promise.all([
    loadMyPets(userId), // never throws: Buloo down + nothing cached → the home shows no pet row
    getT(),
    getUpcomingStays(userId),
    getLastOrderItem(userId),
  ]);
  // not awaited: the card streams in, so a slow Buloo does not hold the page (never rejects)
  const rewards = getRewards(userId, pets.map((p) => p._id));
  const bookings = getNextBookings(userId, pets.map((p) => p._id)); // streamed the same way
  const first = (name || "").trim().split(/\s+/)[0];

  // one "fits" shelf per size the pets wear
  const sizes = [...new Set(pets.map((p) => p.size).filter(Boolean) as string[])];
  const shelves: Record<string, ProductData[]> = Object.fromEntries(
    await Promise.all(sizes.map(async (s) => [s, await getFitsShelf(s, region, 4)] as const)),
  );

  return (
    <section className={`${WRAP} mt-2`}>
      <h1 className="font-display text-[28px] font-extrabold tracking-[-.02em] text-ink lg:text-[34px]">{t("home.hi", { name: first || "pawrent" })}</h1>

      {/* setup: Add to home screen + Turn on reminders */}
      <SetupCard />

      <BulooLinkCard userId={userId} className="mt-3 md:max-w-[560px]" />

      {/* never an empty home without a reason */}
      {!pets.length && !linked && !needsShop && <NotLinkedCard className="mt-3 md:max-w-[560px]" />}
      {!pets.length && unavailable && (
        <p role="status" className="mt-3 rounded-3xl border border-line bg-white p-5 text-center text-sm text-ink-2 md:max-w-[560px]">
          {t("pets.unavailable")}
        </p>
      )}

      <PetDashboard pets={pets} stays={stays} bookings={bookings} last={last} shelves={shelves} rewards={rewards} />

      {/* New at Pawship */}
      <SecHead title={t("home.newAt")} />
      <Link href="/hotel" className="flex items-center gap-3 rounded-[20px] bg-gradient-to-r from-[#CFE3FF] to-[#E4EEFF] p-3 md:max-w-[560px]">
        <span className="grid size-[52px] shrink-0 place-items-center rounded-[14px] bg-white/65 text-[26px]">🏨</span>
        <span className="min-w-0 flex-1">
          <b className="block text-sm text-ink">{t("home.hotel.title")}</b>
          <span className="block text-xs text-ink-3">{t("home.hotel.sub")}</span>
        </span>
        <span className="shrink-0 rounded-full bg-coral px-3.5 py-2 text-xs font-extrabold text-white">{t("home.hotel.cta")}</span>
      </Link>
    </section>
  );
}
