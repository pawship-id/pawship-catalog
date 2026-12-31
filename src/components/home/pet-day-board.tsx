"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import PetAvatar from "@/components/pets/pet-avatar";
import ServiceAction from "@/components/home/service-action";
import ProductCard from "@/components/product-card";
import { useLanguage } from "@/context/LanguageContext";
import { BOOKING_WA } from "@/lib/data/services";
import { titleCase, waLink } from "@/lib/helpers/storefront";
import { ageText, daysToBirthday, daysUntil, tagLabel, type PetView } from "@/lib/pets";
import type { LastItem, NextStay } from "@/lib/data/home";
import type { NextBooking, NextBookings } from "@/lib/data/bookings";
import type { ProductData } from "@/lib/types/product";
import { STAMPS_FOR_GIFT, type MemberCard, type PetRewards, type RewardsByPet } from "@/lib/rewards";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

/**
 * The pet part of the logged-in home (design `home`). One chosen pet drives
 * every block below the pets row, as in the design (tap Mochi / Bento):
 *   "<pet>'s day" → Next up (that pet's next booking or stay) → Shop for <pet> (fits its size).
 * The day lists walks, meals and meds by time from the profile; anything
 * earlier than now (Surabaya time) is ticked ✓.
 */

type Tr = ReturnType<typeof useLanguage>["t"];
type Lang = "en" | "id";
type Row = { time?: string; text: string };

/** "HH:MM" now in Asia/Jakarta, read after mount so server and browser HTML match. */
function useNowHm() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const read = () =>
      setNow(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
    read();
    const id = setInterval(read, 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const fmt = (iso: string, lang: Lang, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { timeZone: "Asia/Jakarta", ...o }).format(new Date(iso));

export default function PetDashboard({
  pets,
  stays,
  bookings,
  last,
  shelves,
  rewards,
}: {
  pets: PetView[];
  stays: NextStay[];
  /** grooming (and other) bookings from Buloo; streamed, never rejects */
  bookings: Promise<NextBookings>;
  last: LastItem | null;
  /** membership cards per pet from Buloo; streamed, never rejects */
  rewards: Promise<RewardsByPet>;
  /** products that fit, per pet size ("S" → […]) */
  shelves: Record<string, ProductData[]>;
}) {
  const { t, lang } = useLanguage();
  const [active, setActive] = useState(pets[0]?._id);
  const pet = pets.find((p) => p._id === active) || pets[0];
  const now = useNowHm();
  const stay = pet ? stays.find((s) => s.petIds.includes(pet._id)) || null : null;
  const shelf = pet?.size ? shelves[pet.size] || [] : [];

  return (
    <>
      {/* my pets row */}
      <div className="-mx-1.5 mt-1.5 flex gap-3 overflow-x-auto px-1.5 pb-1 pt-1.5 [scrollbar-width:none]">
        {pets.map((p) => {
          const on = p._id === pet?._id;
          return (
            <button
              key={p._id}
              type="button"
              aria-pressed={on}
              onClick={() => setActive(p._id)}
              className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl text-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
            >
              <PetAvatar pet={p} size={60} className={cn("ring-offset-2 ring-offset-cream transition-shadow", on ? "ring-[3px] ring-coral" : "ring-0")} />
              <span className={cn("w-full truncate text-xs font-bold", on ? "text-ink" : "text-ink-3")}>{p.name}</span>
            </button>
          );
        })}
        <Link href="/pets" className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
          <span className="grid size-[60px] place-items-center rounded-full border-2 border-dashed border-line bg-white text-2xl text-ink-3">＋</span>
          <span className="text-xs font-bold text-ink-3">{t("pets.addCta").replace("＋ ", "")}</span>
        </Link>
      </div>

      {pet && (
        <>
          <div className="lg:grid lg:grid-cols-2 lg:gap-6">
            <div className="lg:flex lg:flex-col">
              <DayCard key={pet._id} pet={pet} now={now} t={t} lang={lang} />
            </div>
            <div className="lg:flex lg:flex-col">
              <NextUp title={t("home.next.title")}>
                <Suspense fallback={<div aria-hidden className="h-[92px] animate-pulse rounded-3xl bg-line/70 motion-reduce:animate-none" />}>
                  <NextUpBody stay={stay} bookings={bookings} pet={pet} t={t} lang={lang} />
                </Suspense>
              </NextUp>
            </div>
          </div>

          {/* Rewards: the chosen pet's card */}
          <SecHead title={t("home.rw.title")} />
          <Suspense fallback={<RewardsSkeleton />}>
            <RewardsCard pet={pet} rewards={rewards} t={t} lang={lang} />
          </Suspense>

          {/* Shop for <pet> */}
          <SecHead title={t("home.shopFor", { name: pet.name })} href={pet.size ? `/catalog?size=${encodeURIComponent(pet.size)}` : "/catalog"} link={t("common.seeAll")} />
          {last && <OrderAgain item={last} t={t} lang={lang} />}
          {pet.size && shelf.length > 0 ? (
            <>
              <p className="mb-2 mt-3 text-[13px] font-bold text-ink-2">{t("home.fitsShelf", { name: pet.name })}</p>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {shelf.map((p, i) => (
                  <div key={p._id} className={i > 1 ? "relative hidden md:block" : "relative"}>
                    <ProductCard product={p} />
                    {/* "fits" tick on the photo's bottom-left (the photo is the card's top square) */}
                    <span className="pointer-events-none absolute inset-x-0 top-0 aspect-square" aria-hidden>
                      <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2 py-[3px] text-[11px] font-extrabold text-[#2F7A57] shadow-sm">
                        ✓ {pet.size}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            !pet.size && (
              <Link href={`/pets/${pet._id}`} className="mt-1 flex items-center gap-3 rounded-[20px] border border-line bg-white p-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#F9CFCB] text-2xl">👗</span>
                <span className="min-w-0 flex-1 text-sm font-bold text-ink">{t("home.shopForNoSize", { name: pet.name })}</span>
                <ChevronRight className="size-4 shrink-0 text-ink-3" strokeWidth={2.4} aria-hidden />
              </Link>
            )
          )}
        </>
      )}
    </>
  );
}

export function SecHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-2.5 mt-5 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-lg font-extrabold text-ink">{title}</h2>
      {href && link && (
        <Link href={href} className="shrink-0 text-xs font-bold text-coral-dark">
          {link}
        </Link>
      )}
    </div>
  );
}

function DayCard({ pet, now, t, lang }: { pet: PetView; now: string | null; t: Tr; lang: Lang }) {
  const meal = [pet.food?.main, pet.food?.portion].filter(Boolean).join(" · ") || t("pets.meal", { portion: "" }).replace(/ · $/, "");
  const walkLabel = (hm: string) => (hm < "12:00" ? t("pets.walkMorning") : hm < "17:00" ? t("pets.walkAfternoon") : t("pets.walkEvening"));

  const rows: Row[] = [
    ...(pet.walks || []).map((time) => ({ time, text: walkLabel(time) })),
    ...(pet.food?.times || []).map((time) => ({ time, text: meal })),
    ...(pet.meds && pet.medsTime ? [{ time: pet.medsTime, text: `💧 ${pet.meds}` }] : []),
  ].sort((a, b) => a.time.localeCompare(b.time));
  // a meal with no times set still shows what they eat; meds without a time go last
  if (!pet.food?.times?.length && pet.food?.main) rows.push({ text: `🥣 ${meal}` });
  if (pet.meds && !pet.medsTime) rows.push({ text: `💧 ${pet.meds}` });

  const vax = (pet.vaccines || [])
    .map((v) => ({ v, n: daysUntil(v.due) }))
    .filter((x): x is { v: (typeof pet.vaccines)[number]; n: number } => x.n !== null && x.n <= 30)
    .sort((a, b) => a.n - b.n)[0];
  const bday = daysToBirthday(pet.birthDate);
  const line = [pet.breed, ageText(pet.birthDate, lang), pet.weightKg ? `${String(pet.weightKg).replace(".", lang === "id" ? "," : ".")} kg` : ""]
    .filter(Boolean)
    .join(" · ");
  const tag = pet.personality?.[0];

  return (
    <div className="mt-3 rounded-3xl border border-line bg-white p-4 lg:flex-1">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/pets/${pet._id}`} className="inline-flex items-center gap-0.5 font-display text-lg font-extrabold text-ink">
            {t("pets.day", { name: pet.name })}
            <ChevronRight className="size-4 text-ink-3" strokeWidth={2.4} aria-hidden />
          </Link>
          {line && <span className="block text-xs text-ink-3">{line}</span>}
        </div>
        {bday !== null && bday <= 60 ? (
          <span className="shrink-0 rounded-full bg-[#F8DCD9] px-2.5 py-1 text-xs font-extrabold text-coral-dark">
            {bday === 0 ? t("pets.bdayToday") : t("pets.bday", { n: bday })}
          </span>
        ) : tag ? (
          <span className="max-w-[45%] shrink-0 truncate rounded-full bg-blush px-2.5 py-1 text-xs font-extrabold text-ink">{tagLabel(tag, lang)}</span>
        ) : null}
      </div>

      {rows.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {rows.map((r, i) => {
            const done = !!(r.time && now && r.time <= now);
            return (
              <li key={i} className="flex items-center gap-2.5 text-[13px]">
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold",
                    done ? "border-[#BFE6D3] bg-[#BFE6D3] text-[#2F7A57]" : "border-line",
                  )}
                  aria-hidden
                >
                  {done ? "✓" : ""}
                </span>
                {r.time && <span className="w-11 shrink-0 text-xs font-extrabold text-ink">{r.time}</span>}
                <span className={cn("min-w-0 flex-1", done ? "text-ink-3" : "text-ink")}>{r.text}</span>
              </li>
            );
          })}
        </ul>
      )}

      {vax && (
        <p className="mt-3 rounded-2xl bg-cream px-3 py-2.5 text-[12.5px] font-semibold text-ink">
          {vax.n < 0 ? t("pets.vaxOver", { v: vax.v.name }) : t("pets.vaxDue", { v: vax.v.name, n: vax.n })}
        </p>
      )}

      {!rows.length && !vax && (
        <Link href={`/pets/${pet._id}`} className="mt-2 block text-[13px] text-ink-3 underline-offset-2 hover:underline">
          {t("pets.dayEmpty", { name: pet.name })}
        </Link>
      )}
    </div>
  );
}

/** "Next up" block: one card with the title inside on desktop, level with "<pet>'s day" next to it. */
function NextUp({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="lg:mt-3 lg:flex-1 lg:rounded-3xl lg:border lg:border-line lg:bg-white lg:p-4">
      <h2 className="mb-2.5 mt-5 font-display text-lg font-extrabold text-ink lg:mb-3 lg:mt-0">{title}</h2>
      {children}
    </div>
  );
}

const NEXT_CARD = "flex items-center gap-3.5 rounded-3xl border border-line bg-white p-4 lg:rounded-none lg:border-0 lg:p-0";
const BOOKING_STATUS: Record<string, MessageKey> = {
  requested: "home.next.requested",
  confirmed: "home.next.confirmed",
  pickup: "home.next.pickup",
  arrived: "home.next.arrived",
  in_progress: "home.next.inProgress",
};

function DateBox({ iso, lang }: { iso: string; lang: Lang }) {
  return (
    <span className="w-[58px] shrink-0 rounded-2xl bg-coral py-2 text-center text-white">
      <small className="block text-[10px] font-extrabold uppercase tracking-[.08em] opacity-85">{fmt(iso, lang, { weekday: "short" }).replace(".", "")}</small>
      <b className="block font-display text-[26px] leading-none">{fmt(iso, lang, { day: "numeric" })}</b>
      <small className="block text-[10px] font-extrabold uppercase tracking-[.08em] opacity-85">{fmt(iso, lang, { month: "short" }).replace(".", "")}</small>
    </span>
  );
}

function StatusPill({ waiting, children }: { waiting: boolean; children: React.ReactNode }) {
  return (
    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold", waiting ? "bg-[#FFE3A6] text-[#7a5200]" : "bg-[#BFE6D3] text-[#2F7A57]")}>{children}</span>
  );
}

function BookingCard({ b, t, lang }: { b: NextBooking; t: Tr; lang: Lang }) {
  const status = BOOKING_STATUS[b.status];
  const time = fmt(b.scheduledAt, lang, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className={NEXT_CARD}>
      <DateBox iso={b.scheduledAt} lang={lang} />
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 block text-[15px] leading-snug text-ink">{b.service || t("home.next.groom")}</b>
        <span className="block text-xs text-ink-3">{[time, b.branch].filter(Boolean).join(" · ")}</span>
        {b.number && <span className="block text-xs text-ink-3">#{b.number}</span>}
      </span>
      {status && <StatusPill waiting={b.status === "requested"}>{t(status)}</StatusPill>}
    </div>
  );
}

/** The chosen pet's next booking (Buloo) or hotel stay (website), whichever comes first; else a nudge to book. */
function NextUpBody({ stay, bookings, pet, t, lang }: { stay: NextStay | null; bookings: Promise<NextBookings>; pet: PetView; t: Tr; lang: Lang }) {
  const all = use(bookings);
  const booking = all === "unavailable" ? undefined : all.find((b) => b.petId === pet._id);
  if (booking && (!stay || booking.scheduledAt <= stay.checkIn)) return <BookingCard b={booking} t={t} lang={lang} />;
  if (stay) {
    return (
      <Link href="/hotel" className={NEXT_CARD}>
        <DateBox iso={stay.checkIn} lang={lang} />
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 block text-[15px] leading-snug text-ink">{t("home.next.hotel", { pets: stay.petNames.join(" & ") })}</b>
          <span className="block text-xs text-ink-3">{t("home.next.nights", { n: stay.nights })}</span>
          <span className="block text-xs text-ink-3">#{stay.ref}</span>
        </span>
        <StatusPill waiting={stay.status !== "confirmed"}>{stay.status === "confirmed" ? t("home.next.confirmed") : t("home.next.requested")}</StatusPill>
      </Link>
    );
  }
  // Buloo could not be read: never "nothing booked", there may be a booking
  if (all === "unavailable") return <p role="status" className={cn(NEXT_CARD, "text-[13px] text-ink-3")}>{t("home.next.err")}</p>;
  return (
    <div className={cn(NEXT_CARD, "border-dashed")}>
      <span className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-blush text-2xl" aria-hidden>
        ✂️
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-sm text-ink">{t("home.next.none")}</b>
        <span className="block text-xs text-ink-3">{t("home.next.noneSub", { name: pet.name })}</span>
      </span>
      <ServiceAction
        waHref={waLink(t("home.next.waGroom", { name: pet.name }), BOOKING_WA)}
        gateTitle="svc.gate.groom.title"
        className="shrink-0 rounded-full bg-coral px-3.5 py-2 text-xs font-extrabold text-white"
      >
        {t("home.next.book")}
      </ServiceAction>
    </div>
  );
}

/** "Order again": the last thing ordered on Pawship (design `reo`; food "running low" comes with food products). */
function OrderAgain({ item, t, lang }: { item: LastItem; t: Tr; lang: Lang }) {
  const date = fmt(item.orderedAt, lang, { day: "numeric", month: "short" });
  return (
    <Link href={`/product/${item.productId}`} className="flex items-center gap-3 rounded-[20px] bg-gradient-to-r from-[#FFE3A6] to-[#FFD2A8] p-2.5 pr-3">
      <span className="relative size-[52px] shrink-0 overflow-hidden rounded-[14px] bg-white/60">
        {item.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="52px" className="object-cover" /> : <span className="grid size-full place-items-center text-2xl">👗</span>}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[13.5px] text-ink">{titleCase(item.name)}</b>
        <span className="block text-xs font-bold text-coral-dark">
          {item.size ? t("home.reorderSub", { size: item.size, date }) : t("home.reorderSubNoSize", { date })}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-coral px-3.5 py-2 text-xs font-extrabold text-white">{t("home.reorder")}</span>
    </Link>
  );
}

const Paw = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className={cn("size-5", on ? "fill-coral stroke-coral" : "fill-none stroke-[#d9ccc8]")} strokeWidth={1.6} aria-hidden>
    <path d="M12 11c-3 0-6 4.5-6 7 0 1.5 1.2 2.5 3 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.8 0 3-1 3-2.5 0-2.5-3-7-6-7z" />
    <circle cx="5.5" cy="10" r="2" />
    <circle cx="9.5" cy="5.5" r="2" />
    <circle cx="14.5" cy="5.5" r="2" />
    <circle cx="18.5" cy="10" r="2" />
  </svg>
);

const PILL = "shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold";

/** While the membership is read from Buloo. */
function RewardsSkeleton() {
  return (
    <div className="rounded-3xl border border-line bg-white p-4" aria-hidden>
      <div className="flex animate-pulse items-center gap-3">
        <span className="size-[46px] rounded-full bg-line" />
        <span className="h-5 w-40 rounded-full bg-line" />
      </div>
      <div className="mt-3.5 h-[76px] animate-pulse rounded-2xl bg-cream" />
    </div>
  );
}

/** Stamps are not in Buloo yet: an empty card marked "soon", never invented numbers. */
function StampsSoon({ t }: { t: Tr }) {
  return (
    <div className="mt-3 border-t border-dashed border-line pt-3">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-[11.5px] font-bold text-ink-3">{t("home.rw.stampCard")}</span>
        <span className={cn(PILL, "bg-[#CFE3FF] text-[#1d4f91]")}>{t("home.rw.soon")}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: STAMPS_FOR_GIFT }, (_, i) => (
          <Paw key={i} on={false} />
        ))}
      </div>
    </div>
  );
}

/** Rewards of the chosen pet: its membership cards and benefits from Buloo (read only). */
function RewardsCard({ pet, rewards, t, lang }: { pet: PetView; rewards: Promise<RewardsByPet>; t: Tr; lang: Lang }) {
  const data = use(rewards)[pet._id] as PetRewards | undefined;
  const head = (right?: React.ReactNode) => (
    <div className="flex items-center gap-3">
      <PetAvatar pet={pet} size={46} className="ring-2 ring-[#F8DCD9]" />
      <b className="min-w-0 flex-1 font-display text-lg font-extrabold leading-tight text-ink">{t("home.rw.grooms", { name: pet.name })}</b>
      {right}
    </div>
  );
  const askButton = (label: string, message: string) => (
    <a
      href={waLink(message, BOOKING_WA)}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 flex h-10 w-full items-center justify-center rounded-full border border-line bg-white text-[13px] font-bold text-ink"
    >
      {label}
    </a>
  );

  // this pet (or the account) is not linked to Buloo yet
  if (!data) {
    return (
      <div className="rounded-3xl border border-line bg-white p-4">
        {head(<span className={cn(PILL, "bg-cream text-ink-3")}>{t("home.rw.notLinked")}</span>)}
        <p className="mt-3 text-[13px] leading-snug text-ink-3">{t("home.rw.notLinkedBody")}</p>
        <StampsSoon t={t} />
        {askButton(t("home.rw.ask"), t("home.rw.waAsk", { name: pet.name }))}
      </div>
    );
  }

  if (data === "unavailable") {
    return (
      <div className="rounded-3xl border border-line bg-white p-4">
        {head()}
        <p role="status" className="mt-3 text-[13px] leading-snug text-ink-3">
          {t("home.rw.unavailable")}
        </p>
      </div>
    );
  }

  // linked, but this pet has no membership card
  if (!data.cards.length) {
    return (
      <div className="flex items-center gap-3 rounded-3xl border border-line bg-white p-4">
        <PetAvatar pet={pet} size={44} />
        <span className="min-w-0 flex-1">
          <b className="block text-[15px] text-ink">{pet.name}</b>
          <span className="block text-xs text-ink-3">{t("home.rw.noMember")}</span>
        </span>
        <a
          href={waLink(t("home.rw.waAsk", { name: pet.name }), BOOKING_WA)}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full bg-coral px-3.5 py-2 text-xs font-extrabold text-white"
        >
          {t("home.rw.lite")}
        </a>
      </div>
    );
  }

  const renew = data.cards.find((c) => c.status === "expired" || c.endsInDays !== undefined);
  return (
    <div className="rounded-3xl border border-line bg-white p-4">
      {head()}
      {data.cards.map((c, i) => (
        <MembershipCard key={c.id} card={c} first={i === 0} t={t} lang={lang} />
      ))}
      <StampsSoon t={t} />
      {renew && askButton(t("home.rw.renew"), t("home.rw.waRenew", { plan: renew.name, name: pet.name }))}
    </div>
  );
}

/** One card: tier, validity, then benefits (counters first, then member discounts and perks). */
function MembershipCard({ card, first, t, lang }: { card: MemberCard; first: boolean; t: Tr; lang: Lang }) {
  const date = (iso: string) => fmt(iso, lang, { day: "numeric", month: "short", year: "numeric" });
  const [text, tone] = ((): [string | null, string] => {
    const grey = "bg-cream text-ink-3";
    const butter = "bg-[#FFE3A6] text-[#7a5200]";
    switch (card.status) {
      case "scheduled":
        return [card.start ? t("home.rw.starts", { date: date(card.start) }) : null, grey];
      case "paused":
        return [card.pausedUntil ? t("home.rw.pausedUntil", { date: date(card.pausedUntil) }) : t("home.rw.paused"), butter];
      case "awaiting_payment":
        return [t("home.rw.awaitingPayment"), butter];
      case "expired":
        return [card.until ? t("home.rw.ended", { date: date(card.until) }) : null, grey];
      default:
        return [card.until ? t("home.rw.until", { date: date(card.until) }) : null, card.endsInDays !== undefined ? butter : grey];
    }
  })();
  // an ended card has nothing left to use: no "1 of 2 left" on it
  const benefits = card.status === "expired" ? [] : card.benefits;
  const counted = benefits.filter((b) => b.quota);
  const open = benefits.filter((b) => !b.quota);
  const usable = card.status === "active";
  return (
    <section className={cn("mt-3.5", !first && "border-t border-dashed border-line pt-3.5")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-ink px-2.5 text-[11px] font-extrabold tracking-[.1em] text-white">
          <span aria-hidden>{card.icon}</span>
          {card.name}
        </span>
        {text && <span className={cn(PILL, tone)}>{text}</span>}
      </div>
      {(card.number || card.shared) && (
        <p className="mt-1.5 text-xs text-ink-3">{[card.number, card.shared && t("home.rw.shared")].filter(Boolean).join(" · ")}</p>
      )}
      <div className={cn(!usable && "opacity-60")}>
        {counted.length > 0 && (
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {counted.map((b) => {
              const q = b.quota!;
              return (
                <li key={b.id} className="rounded-2xl bg-cream px-3 py-2.5">
                  <span className="block text-[12.5px] font-bold text-ink-2">{b.label}</span>
                  <span className="my-2 block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                    <i className="block h-full rounded-full bg-coral" style={{ width: `${Math.min(100, (q.left / q.total) * 100)}%` }} />
                  </span>
                  <b className="block font-display text-[15px] font-extrabold text-ink">{t("home.rw.left", { left: q.left, total: q.total })}</b>
                  {q.reserved > 0 && <span className="block text-xs text-ink-3">{t("home.rw.reserved", { n: q.reserved })}</span>}
                  {/* no refill after the card has ended */}
                  {usable && q.resetsAt && (!card.until || q.resetsAt < card.until) && (
                    <span className="block text-xs text-ink-3">{t("home.rw.resets", { date: date(q.resetsAt) })}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {open.length > 0 && (
          <ul className="mt-3 grid gap-1.5">
            {open.map((b) => (
              <li key={b.id} className="flex gap-2 text-[13px] leading-snug text-ink">
                <span className="font-bold text-[#2F7A57]" aria-hidden>
                  ✓
                </span>
                <span className="min-w-0">
                  {b.label}
                  {b.summary && b.summary !== b.label && <span className="block text-xs text-ink-3">{b.summary}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
