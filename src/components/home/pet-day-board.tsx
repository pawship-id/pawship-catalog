"use client";

import { useEffect, useState } from "react";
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
import type { ProductData } from "@/lib/types/product";
import { STAMPS_FOR_GIFT, TIER_LABEL, type PetRewards, type RewardsByPet } from "@/lib/rewards";
import { cn } from "@/lib/utils";

/**
 * The pet part of the logged-in home (design `home`). One chosen pet drives
 * every block below the pets row, as in the design (tap Mochi / Bento):
 *   "<pet>'s day" → Next up (that pet's next stay) → Shop for <pet> (fits its size).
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
  last,
  shelves,
  rewards,
}: {
  pets: PetView[];
  stays: NextStay[];
  last: LastItem | null;
  /** membership/stamps/streak per pet from Buloo; null until it is linked */
  rewards: RewardsByPet;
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
              <NextUp stay={stay} pet={pet} t={t} lang={lang} />
            </div>
          </div>

          {/* Rewards: the chosen pet's card */}
          <SecHead title={t("home.rw.title")} />
          <RewardsCard pet={pet} data={rewards ? rewards[pet._id] || { quotas: [], stamps: 0, streakMonths: 0 } : null} t={t} lang={lang} />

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

/** "Next up" for the chosen pet: its next hotel stay (grooming bookings join when Buloo is linked), or a nudge to book. */
function NextUp({ stay, pet, t, lang }: { stay: NextStay | null; pet: PetView; t: Tr; lang: Lang }) {
  return (
    // desktop: one card with the title inside, level with "<pet>'s day" next to it
    <div className="lg:mt-3 lg:flex-1 lg:rounded-3xl lg:border lg:border-line lg:bg-white lg:p-4">
      <h2 className="mb-2.5 mt-5 font-display text-lg font-extrabold text-ink lg:mb-3 lg:mt-0">{t("home.next.title")}</h2>
      {stay ? (
        <Link href="/hotel" className="flex items-center gap-3.5 rounded-3xl border border-line bg-white p-4 lg:rounded-none lg:border-0 lg:p-0">
          <span className="w-[58px] shrink-0 rounded-2xl bg-coral py-2 text-center text-white">
            <small className="block text-[10px] font-extrabold uppercase tracking-[.08em] opacity-85">{fmt(stay.checkIn, lang, { weekday: "short" }).replace(".", "")}</small>
            <b className="block font-display text-[26px] leading-none">{fmt(stay.checkIn, lang, { day: "numeric" })}</b>
            <small className="block text-[10px] font-extrabold uppercase tracking-[.08em] opacity-85">{fmt(stay.checkIn, lang, { month: "short" }).replace(".", "")}</small>
          </span>
          <span className="min-w-0 flex-1">
            <b className="line-clamp-2 block text-[15px] leading-snug text-ink">{t("home.next.hotel", { pets: stay.petNames.join(" & ") })}</b>
            <span className="block text-xs text-ink-3">{t("home.next.nights", { n: stay.nights })}</span>
            <span className="block text-xs text-ink-3">#{stay.ref}</span>
          </span>
          <span
            className={
              stay.status === "confirmed"
                ? "shrink-0 rounded-full bg-[#BFE6D3] px-2.5 py-1 text-[11.5px] font-bold text-[#2F7A57]"
                : "shrink-0 rounded-full bg-[#FFE3A6] px-2.5 py-1 text-[11.5px] font-bold text-[#7a5200]"
            }
          >
            {stay.status === "confirmed" ? t("home.next.confirmed") : t("home.next.requested")}
          </span>
        </Link>
      ) : (
        <div className="flex items-center gap-3.5 rounded-3xl border border-dashed border-line bg-white p-4 lg:rounded-none lg:border-0 lg:p-0">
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
      )}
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

/**
 * Rewards card for the chosen pet (design `memCard`): membership quotas,
 * stamps x/10 and groom streak. `data` null = Buloo not linked yet → the same
 * card in a "coming soon" state, never invented numbers.
 */
function RewardsCard({ pet, data, t, lang }: { pet: PetView; data: PetRewards | null; t: Tr; lang: Lang }) {
  const head = (right: React.ReactNode, badge?: React.ReactNode) => (
    <div className="flex items-center gap-3">
      <PetAvatar pet={pet} size={46} className="ring-2 ring-[#F8DCD9]" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {badge}
        <b className="font-display text-lg font-extrabold leading-tight text-ink">{t("home.rw.grooms", { name: pet.name })}</b>
      </div>
      {right}
    </div>
  );

  // not linked yet
  if (!data) {
    return (
      <div className="rounded-3xl border border-line bg-white p-4">
        {head(<span className="shrink-0 rounded-full bg-[#CFE3FF] px-2.5 py-1 text-[11.5px] font-bold text-[#1d4f91]">{t("home.rw.soon")}</span>)}
        <p className="mt-3 text-[13px] leading-snug text-ink-3">{t("home.rw.soonBody")}</p>
        <div className="mt-3 border-t border-dashed border-line pt-3">
          <span className="mb-1.5 block text-[11.5px] font-bold text-ink-3">{t("home.rw.stampCard")}</span>
          <div className="flex gap-1">
            {Array.from({ length: STAMPS_FOR_GIFT }, (_, i) => (
              <Paw key={i} on={false} />
            ))}
          </div>
          <a
            href={waLink(t("home.rw.waAsk", { name: pet.name }), BOOKING_WA)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex h-10 w-full items-center justify-center rounded-full border border-line bg-white text-[13px] font-bold text-ink"
          >
            {t("home.rw.ask")}
          </a>
        </div>
      </div>
    );
  }

  // linked, but this pet has no membership card
  if (!data.tier) {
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

  const tier = TIER_LABEL[data.tier];
  return (
    <div className="rounded-3xl border border-line bg-white p-4">
      {head(
        data.until ? <span className="shrink-0 text-xs font-medium text-ink-3">{t("home.rw.until", { date: fmt(data.until, lang, { day: "numeric", month: "short" }) })}</span> : null,
        <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-ink px-2.5 text-[10px] font-extrabold tracking-[.1em] text-white">
          <span aria-hidden>{tier.icon}</span>
          {tier.name}
        </span>,
      )}
      {data.quotas.length > 0 && (
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {data.quotas.map((q) => (
            <div key={q.name} className="rounded-2xl bg-cream px-3 py-2.5">
              <span className="block text-[11.5px] font-bold text-ink-3">{q.name}</span>
              <div className="my-1.5 flex gap-1">
                {Array.from({ length: q.total }, (_, i) => (
                  <i key={i} className={cn("h-1.5 flex-1 rounded-full", i < q.left ? "bg-coral" : "bg-line")} />
                ))}
              </div>
              <b className="font-display text-[15px] font-extrabold text-ink">{t("home.rw.left", { left: q.left, total: q.total })}</b>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-line pt-3">
        <div className="min-w-0">
          <span className="mb-1.5 block text-[11.5px] font-bold text-ink-3">{t("home.rw.stamps", { n: Math.min(data.stamps, STAMPS_FOR_GIFT) })}</span>
          <div className="flex gap-[3px]">
            {Array.from({ length: STAMPS_FOR_GIFT }, (_, i) => (
              <Paw key={i} on={i < data.stamps} />
            ))}
          </div>
        </div>
        {data.streakMonths > 0 && (
          <span className="shrink-0 rounded-full bg-[#FFE3A6] px-2.5 py-1 text-[11.5px] font-bold text-[#7a5200]">{t("home.rw.streak", { n: data.streakMonths })}</span>
        )}
      </div>
    </div>
  );
}
