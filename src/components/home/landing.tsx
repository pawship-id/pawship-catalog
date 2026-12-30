import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { cldUrl, waLink, WA_RESELLER } from "@/lib/helpers/storefront";
import { BOOKING_WA, FIRST_GROOM_PROMO, SERVICE_CITIES, shortIdr, type ServiceItem } from "@/lib/data/services";
import { STORE_BRANCHES } from "@/lib/data/stores";
import type { MessageKey } from "@/lib/i18n/messages";
import MembershipSheet from "./membership-sheet";
import ResellerApply from "./reseller-apply";
import ServiceAction from "./service-action";

const WRAP = "mx-auto max-w-[1200px] px-4 lg:px-8";
const H2 = "font-display text-[22px] font-extrabold tracking-[-.01em] text-ink lg:text-[26px]";

/**
 * Indonesia hero (landing mockup, 28 Dec 2026): one job, booking a groom.
 * Phone: tall photo, text on top. Tablet / desktop: 12:5 web banner, text left.
 * Booking and questions both open WhatsApp until the in-app booking exists.
 */
export async function HeroID() {
  const t = await getT();
  return (
    <section className="mx-3 mt-1 lg:mx-auto lg:mt-2 lg:max-w-[1200px] lg:px-8">
      <div className="@container relative h-[clamp(486px,125vw,720px)] overflow-hidden rounded-[28px] bg-coral text-white md:aspect-[12/5] md:h-auto">
        <picture>
          <source media="(min-width: 768px)" srcSet="/images/landing/hero-id-web.jpg" />
          <img
            src="/images/landing/hero-id.jpg"
            alt={t("home.id.heroAlt")}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-bottom"
          />
        </picture>
        <div aria-hidden className="absolute inset-x-0 top-0 h-[215px] bg-gradient-to-b from-[#be3e38]/70 from-30% to-[#be3e38]/0 md:hidden" />
        <div className="relative p-[18px] md:absolute md:left-[5cqw] md:top-[6cqw] md:p-0">
          <h1 className="mt-1 text-balance font-display text-[29px] font-extrabold leading-[1.05] tracking-[-.02em] md:mt-0 md:max-w-[46cqw] md:text-[4.7cqw]">
            {t("home.id.title")}
          </h1>
          {FIRST_GROOM_PROMO && <p className="mt-1.5 text-[14.5px] font-bold leading-tight md:mt-[1cqw] md:text-[max(14px,2.2cqw)]">{t("home.id.off")}</p>}
          <div className="mt-2.5 flex items-center gap-3 md:mt-[2cqw] lg:flex-col lg:items-start lg:gap-1">
            <a
              href={waLink(t("home.id.bookWa"), BOOKING_WA)}
              target="_blank"
              rel="noopener"
              className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-white px-4 text-[13.5px] font-extrabold text-coral-dark lg:h-12 lg:px-6 lg:text-base"
            >
              {t("home.id.book")} <ChevronRight className="size-4" strokeWidth={2.4} aria-hidden />
            </a>
            <a
              href={waLink(t("home.id.askWa"), BOOKING_WA)}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center text-[13px] font-bold underline underline-offset-[3px] lg:px-2 lg:text-base"
            >
              {t("home.id.ask")}
            </a>
          </div>
        </div>
        <Link
          href="/login"
          data-fab-avoid
          className="absolute inset-x-[18px] bottom-4 flex min-h-11 items-center justify-center gap-1 rounded-full bg-white px-4 text-[13.5px] font-semibold text-ink shadow-[0_4px_14px_rgba(120,40,36,.16)] md:inset-x-auto md:bottom-[3cqw] md:left-[5cqw]"
        >
          {t("home.id.back")} <b className="font-extrabold text-coral-dark">{t("nav.login")} ›</b>
        </Link>
      </div>
    </section>
  );
}

/** WhatsApp message per service tile (until the in-app booking exists). */
const SERVICE_WA: Record<string, MessageKey> = {
  groom: "home.id.bookWa",
  member: "svc.wa.member",
  hotel: "svc.wa.hotel",
  pickup: "svc.wa.pickup",
};

/**
 * LL-010 (3): services per city; branches named. Grooming opens WhatsApp,
 * Membership compares the plans, hotel and pick-up open the log-in sheet.
 * Phone shows the new mockup copy; tablet / desktop keep "from" prices on the right.
 */
export async function Services() {
  const t = await getT();
  const row = (s: ServiceItem) => {
    const name = s.name || (s.nameKey ? t(s.nameKey) : "");
    return (
      <>
        <span className={`grid size-11 shrink-0 place-items-center rounded-[14px] text-2xl ${s.iconBg}`}>{s.icon}</span>
        <span className="block min-w-0 flex-1">
          <b className="block text-sm text-ink md:hidden">{s.phoneNameKey ? t(s.phoneNameKey) : name}</b>
          <b className="hidden text-sm text-ink md:block">{name}</b>
          <span className="block text-xs text-ink-3 md:hidden">{t(s.phoneSubKey ?? s.subKey)}</span>
          <span className="hidden text-xs text-ink-3 md:block">{t(s.subKey)}</span>
        </span>
        {(s.fromIdr || s.priceLabel) && (
          <b className="hidden shrink-0 text-right text-[13px] text-ink md:block">
            {s.fromIdr ? `${t("common.from")} ${shortIdr(s.fromIdr)}` : s.priceLabel}
          </b>
        )}
        <ChevronRight className="size-4 shrink-0 text-ink-3" strokeWidth={2.4} aria-hidden />
      </>
    );
  };
  const cls =
    "flex w-full items-center gap-3 rounded-[20px] border border-line bg-white p-3.5 text-left transition-shadow hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]";
  return (
    <>
      {SERVICE_CITIES.map((c) => (
        <section key={c.city} className={`${WRAP} mt-7`}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className={H2}>{t("home.services")}</h2>
            <span className="text-xs font-bold text-coral-dark">
              {c.city} · {c.branches.join(" & ")}
            </span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {c.services.map((s: ServiceItem) => {
              const waHref = waLink(t(SERVICE_WA[s.key]), BOOKING_WA);
              if (s.key === "groom")
                return (
                  <a key={s.key} href={waHref} target="_blank" rel="noopener" data-fab-avoid className={cls}>
                    {row(s)}
                  </a>
                );
              if (s.key === "member")
                return (
                  <MembershipSheet key={s.key} waHref={waHref} className={cls}>
                    {row(s)}
                  </MembershipSheet>
                );
              return (
                <ServiceAction
                  key={s.key}
                  waHref={waHref}
                  appHref={s.key === "hotel" ? "/hotel" : undefined}
                  gateTitle={`svc.gate.${s.key}.title` as MessageKey}
                  className={cls}
                >
                  {row(s)}
                </ServiceAction>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

/** Closing card on the phone landing (Indonesia): book + the two branches. */
export async function BookingEndCard() {
  const t = await getT();
  return (
    <section className={`${WRAP} mt-7 md:hidden`}>
      <div className="rounded-3xl bg-blush p-4">
        <h2 className="font-display text-[22px] font-extrabold leading-[1.1] text-ink">{t("home.id.end")}</h2>
        <a
          href={waLink(t("home.id.bookWa"), BOOKING_WA)}
          target="_blank"
          rel="noopener"
          data-fab-avoid
          className="mt-3 flex h-12 items-center justify-center gap-1 rounded-full bg-coral text-[15px] font-extrabold text-white"
        >
          {t("home.id.book")} <ChevronRight className="size-4" strokeWidth={2.4} aria-hidden />
        </a>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {[...STORE_BRANCHES].reverse().map((b) => (
            <a key={b.key} href={b.mapsUrl} target="_blank" rel="noopener" className="rounded-2xl border border-line bg-white p-3 text-[13px] font-bold text-ink">
              📍 {b.name}
              <small className="mt-0.5 block text-xs font-medium text-ink-3">{b.address}</small>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/** LL-010 (6): "Been to Pawship before?" card (logged-out only). On phones the hero has this link. */
export async function JoinCard({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn) return null;
  const t = await getT();
  return (
    <section className={`${WRAP} mt-7 hidden md:block`}>
      {/* desktop: everything centred in the card */}
      <div className="rounded-3xl border border-line bg-white p-4 lg:p-8 lg:text-center">
        <b className="block font-display text-lg font-extrabold text-ink">{t("home.join.title")}</b>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{t("home.join.body")}</p>
        <Link href="/login" className="mt-3 flex h-12 items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white md:max-w-[320px] lg:mx-auto">
          {t("gate.cta")}
        </Link>
      </div>
    </section>
  );
}

/** LL-030 (2): dark reseller banner on the International landing. */
export async function ResellerBanner({ isReseller }: { isReseller: boolean }) {
  if (isReseller) return null;
  const t = await getT();
  return (
    <div className={`${WRAP} mt-3`}>
      <div className="flex items-center gap-3 rounded-[20px] bg-ink py-3 pl-3.5 pr-3 text-white">
        <span className="text-[22px]">🤝</span>
        <div className="min-w-0 flex-1">
          <b className="block text-[13.5px] leading-snug">{t("home.rban.title")}</b>
          <span className="block text-xs text-white/70">{t("home.rban.sub")}</span>
        </div>
        <Link href="/reseller" className="inline-flex h-11 shrink-0 items-center rounded-full bg-coral px-4 text-[13px] font-extrabold text-white">
          {t("home.rban.cta")}
        </Link>
      </div>
    </div>
  );
}

/** LL-033: reseller program card with the four perks. */
export async function ResellerProgramCard({ image }: { image?: string }) {
  const t = await getT();
  const perks = [t("home.res.p1"), t("home.res.p2"), t("home.res.p3"), t("home.res.p4")];
  return (
    <section className={`${WRAP} mt-7 pb-10 lg:pb-8`}>
      <div className="flex gap-4 rounded-3xl border border-line bg-white p-4 lg:p-6">
        <div className="min-w-0 flex-1">
          <b className="block font-display text-lg font-extrabold text-ink">{t("home.res.title")}</b>
          <ul className="mt-3 grid gap-2">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[13px] leading-snug text-ink">
                <i className="grid size-[22px] shrink-0 place-items-center rounded-full bg-[#BFE6D3] text-[11px] font-extrabold not-italic text-[#2F7A57]">✓</i>
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={waLink(t("home.res.wa"), WA_RESELLER)}
              target="_blank"
              rel="noopener"
              className="inline-flex h-12 items-center rounded-full bg-coral px-5 text-[15px] font-extrabold text-white"
            >
              {t("home.res.cta")}
            </a>
            <Link href="/reseller" className="inline-flex h-12 items-center rounded-full border border-line px-5 text-[15px] font-bold text-ink">
              {t("common.seeAll")}
            </Link>
          </div>
        </div>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cldUrl(image, 280, { square: true })} alt="" loading="lazy" className="hidden size-[140px] rounded-2xl object-cover md:block" />
        )}
      </div>
    </section>
  );
}

const CHECK = "grid size-[22px] shrink-0 place-items-center rounded-full bg-[#BFE6D3] text-[11px] font-extrabold not-italic text-[#2F7A57]";
function Perks({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 grid gap-2">
      {items.map((p) => (
        <li key={p} className="flex items-start gap-2.5 text-[13px] leading-snug text-ink">
          <i aria-hidden className={CHECK}>✓</i>
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * International landing on phones (mockup, 28 Dec 2026): the main action is
 * "Ask for reseller prices"; retail shoppers get a small banner. Tablet and
 * desktop keep the previous layout until their design is ready.
 */
export async function ResellerHero({ currency }: { currency: string }) {
  const t = await getT();
  return (
    <div className="md:hidden">
      <section className="mx-3 mt-1">
        <div className="relative h-[492px] overflow-hidden rounded-[28px] bg-blush p-[18px]">
          <h1 className="mt-2.5 text-balance font-display text-[29px] font-extrabold leading-[1.05] tracking-[-.02em] text-ink">{t("home.intl.shopTitle")}</h1>
          <ResellerApply className="relative z-[1] mt-3 inline-flex h-11 items-center gap-1 rounded-full bg-coral px-4 text-[13.5px] font-extrabold text-white">
            {t("home.intl.ask")} <ChevronRight className="size-4" strokeWidth={2.4} aria-hidden />
          </ResellerApply>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/landing/hero-intl.jpg"
            alt={t("home.intl.heroAlt")}
            className="absolute inset-x-0 -bottom-0.5 h-[312px] w-full object-cover object-[50%_40%] mix-blend-multiply [mask-image:linear-gradient(180deg,transparent,#000_9%)]"
          />
        </div>
      </section>
      <section data-fab-avoid className="mx-3 mt-3 rounded-3xl border border-line bg-white p-4">
        <h2 className="font-display text-xl font-extrabold text-ink">{t("home.intl.why")}</h2>
        <Perks items={[t("home.intl.w1"), t("home.intl.w2"), t("home.intl.w3"), t("home.intl.w4")]} />
      </section>
      <div className="mx-3 mt-3 flex items-center gap-3 rounded-[20px] bg-ink py-3 pl-3.5 pr-3 text-white">
        <span className="text-[22px]">🛍️</span>
        <div className="min-w-0 flex-1">
          <b className="block text-[13.5px] leading-snug">{t("home.intl.retail")}</b>
          <span className="block text-xs text-white/70">{t("home.intl.retailSub", { currency })}</span>
        </div>
        <Link href="/catalog" data-fab-avoid className="inline-flex h-11 shrink-0 items-center rounded-full bg-white px-4 text-[13px] font-extrabold text-ink">
          {t("nav.shop")}
        </Link>
      </div>
    </div>
  );
}

/** Closing card of the phone landing (International). */
export async function ResellerEndCard() {
  const t = await getT();
  return (
    <section className={`${WRAP} mt-7 pb-10 md:hidden`}>
      <div className="rounded-3xl border border-line bg-white p-4">
        <h2 className="font-display text-xl font-extrabold text-ink">{t("home.intl.end")}</h2>
        <Perks items={[t("home.res.p2"), t("home.res.p4")]} />
        <ResellerApply className="mt-3.5 flex h-12 w-full items-center justify-center gap-1 rounded-full bg-coral text-[15px] font-extrabold text-white">
          {t("home.intl.ask")} <ChevronRight className="size-4" strokeWidth={2.4} aria-hidden />
        </ResellerApply>
      </div>
    </section>
  );
}
