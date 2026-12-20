import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { cldUrl, waLink, WA_RESELLER } from "@/lib/helpers/storefront";
import { BOOKING_WA, FIRST_GROOM_PROMO, SERVICE_CITIES, shortIdr } from "@/lib/data/services";
import type { MessageKey } from "@/lib/i18n/messages";
import ServiceAction from "./service-action";

const WRAP = "mx-auto max-w-[1200px] px-4 lg:px-8";
const H2 = "font-display text-[22px] font-extrabold tracking-[-.01em] text-ink lg:text-[26px]";

/** LL-010 (1): Indonesia hero — photo, branch chip, title, "Book a groom". */
export async function HeroID({ image }: { image?: string }) {
  const t = await getT();
  return (
    <section className="mx-3 mt-1 lg:mx-auto lg:mt-2 lg:max-w-[1200px] lg:px-8">
      <div className="relative h-[300px] overflow-hidden rounded-[26px] bg-blush md:h-[380px] lg:h-[420px] lg:rounded-[32px]">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cldUrl(image, 1200)} alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-30% to-ink/75" />
        <div className="absolute inset-x-4 bottom-4 z-[2] grid justify-items-start gap-2.5 text-white md:inset-x-8 md:bottom-8 lg:max-w-[560px]">
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-coral-dark">📍 {t("home.id.chip")}</span>
          <h1 className="font-display text-[27px] font-extrabold leading-[1.04] tracking-[-.02em] md:text-[40px] lg:text-[52px]">{t("home.id.title")}</h1>
          <ServiceAction
            waHref={waLink(t("home.id.bookWa"), BOOKING_WA)}
            gateTitle="svc.gate.groom.title"
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-coral px-5 text-sm font-extrabold text-white"
          >
            {t("home.id.book")} <ChevronRight className="size-4" strokeWidth={2.4} />
          </ServiceAction>
        </div>
      </div>
    </section>
  );
}

/** LL-011: new-customer banner. Hidden for logged-in visitors and until O-5 is live. */
export async function PromoBanner({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn || !FIRST_GROOM_PROMO) return null;
  const t = await getT();
  return (
    <div className={`${WRAP} mt-3`}>
      <div className="flex items-center gap-3 rounded-[20px] bg-[#F8DCD9] py-3 pl-3.5 pr-3">
        <span className="text-[22px]">🎁</span>
        <div className="min-w-0 flex-1">
          <b className="block text-[13.5px] leading-snug text-ink">{t("home.promo.title")}</b>
          <span className="block text-xs text-ink-3">{t("home.promo.sub")}</span>
        </div>
        <Link href="/login" className="inline-flex h-11 shrink-0 items-center rounded-full bg-ink px-4 text-[13px] font-extrabold text-white">
          {t("home.promo.cta")}
        </Link>
      </div>
    </div>
  );
}

/** WhatsApp message per service tile (until the in-app booking exists). */
const SERVICE_WA: Record<string, MessageKey> = {
  groom: "home.id.bookWa",
  member: "svc.wa.member",
  hotel: "svc.wa.hotel",
  pickup: "svc.wa.pickup",
};

/** LL-010 (3): services with "from" prices, per city; branches named. Tiles open booking / log-in (review BO P1-1). */
export async function Services() {
  const t = await getT();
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
            {c.services.map((s) => (
              <ServiceAction
                key={s.key}
                waHref={waLink(t(SERVICE_WA[s.key]), BOOKING_WA)}
                appHref={s.key === "hotel" ? "/hotel" : undefined}
                gateTitle={`svc.gate.${s.key}.title` as MessageKey}
                className="flex w-full items-center gap-3 rounded-[20px] border border-line bg-white p-3.5 text-left transition-shadow hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]"
              >
                <span className={`grid size-11 shrink-0 place-items-center rounded-[14px] text-2xl ${s.iconBg}`}>{s.icon}</span>
                <span className="block min-w-0 flex-1">
                  <b className="block text-sm text-ink">{s.name || (s.nameKey ? t(s.nameKey) : "")}</b>
                  <span className="block text-xs text-ink-3">{t(s.subKey)}</span>
                </span>
                {(s.fromIdr || s.priceLabel) && (
                  <b className="shrink-0 text-right text-[13px] text-ink">
                    {s.fromIdr ? `${t("common.from")} ${shortIdr(s.fromIdr)}` : s.priceLabel}
                  </b>
                )}
                <ChevronRight className="size-4 shrink-0 text-ink-3" strokeWidth={2.4} aria-hidden />
              </ServiceAction>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/** LL-010 (6): "Been to Pawship before?" card (logged-out only). */
export async function JoinCard({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn) return null;
  const t = await getT();
  return (
    <section className={`${WRAP} mt-7`}>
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
