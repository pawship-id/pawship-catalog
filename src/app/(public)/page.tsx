import { Suspense } from "react";
import { getServerSession } from "next-auth";
import Hero from "@/components/home/hero";
import { FreshPicks, ReviewStrip, ShopByType } from "@/components/home/sections";
import {
  BookingEndCard,
  HeroID,
  JoinCard,
  ResellerBanner,
  ResellerEndCard,
  ResellerHero,
  ResellerProgramCard,
  Services,
} from "@/components/home/landing";
import GoogleReviews from "@/components/home/google-reviews";
import PawrentHome from "@/components/home/pawrent-home";
import { HomeSkeleton } from "@/components/site/skeletons";
import { getHomeData } from "@/lib/data/storefront";
import { authOptions } from "@/lib/auth";
import { getRegion, getT } from "@/lib/i18n/server";
import { CURRENCY_LABEL } from "@/lib/region";

// UI-003: products are in the server HTML — no "Loading…", no 5s client wait.
// Rendered per request; the data itself is cached for 5 minutes
// (unstable_cache in lib/data/storefront), so pages stay fast without
// touching the database at build time.
export const dynamic = "force-dynamic";

/**
 * Home, one page with two variants by market (LL-010, LL-030):
 * - Indonesia: hero "Book a groom" (WhatsApp) → Google reviews (phone) →
 *   services → shop by type → new drop → booking card (phone) / log-in card.
 * - International, phone: hero "Ask for reseller prices" → why Pawship → retail
 *   banner → fresh picks → shop by type → closing card. Tablet / desktop and
 *   approved resellers keep the retail-first layout. No services (LL-013).
 */
export default async function Home() {
  const region = await getRegion();
  const [data, t, session] = await Promise.all([getHomeData(region), getT(), getServerSession(authOptions)]);
  const loggedIn = !!session?.user;
  const isReseller = session?.user?.role === "reseller";
  const resellerImage = data.picks.find((p) => p.products.length)?.products[2]?.productMedia?.find((m) => m.type === "image")?.imageUrl;

  if (region.market === "ID") {
    return (
      <>
        {/* logged in: the pawrent dashboard replaces the landing hero (design `home`) */}
        {session?.user?.id ? (
          // the rest of the page does not wait for Buloo
          <Suspense fallback={<HomeSkeleton />}>
            <PawrentHome userId={session.user.id} name={session.user.fullName || session.user.name} region={region} />
          </Suspense>
        ) : (
          <>
            <HeroID />
            <GoogleReviews />
          </>
        )}
        {/* the dashboard has its own booking, "Shop for <pet>" and "New drop · fits <pet>",
            so the landing sections (services, shop by type, new drop) are for visitors only */}
        {!session?.user?.id && (
          <>
            <Services />
            <ShopByType tiles={data.tiles} title={t("home.shop")} />
            <FreshPicks picks={data.picks} total={data.total} title={`${t("home.newDrop")} ✨`} />
            <BookingEndCard />
          </>
        )}
        <JoinCard loggedIn={loggedIn} />
        <div className="pb-10 lg:pb-8" />
      </>
    );
  }

  const classic = (
    <>
      <Hero
        images={data.heroImages}
        text={{
          eyebrow: t("home.intl.eyebrow"),
          eyebrowLong: t("home.intl.eyebrowLong"),
          title: t("home.intl.title"),
          shopNew: t("home.intl.shopNew"),
          sizeGuide: t("home.intl.sizeGuide"),
          shopNow: t("home.intl.shopNow"),
        }}
      />
      <ResellerBanner isReseller={isReseller} />
    </>
  );
  const currency = CURRENCY_LABEL[region.currency];
  const shopByType = <ShopByType tiles={data.tiles} title={t("home.shop")} aside={t("home.intl.pricesIn", { currency })} />;
  const freshPicks = <FreshPicks picks={data.picks} total={data.total} />;

  // an approved reseller has no use for "Ask for reseller prices"
  if (isReseller) {
    return (
      <>
        {classic}
        {shopByType}
        {freshPicks}
        <ReviewStrip />
        <ResellerProgramCard image={resellerImage} />
      </>
    );
  }

  return (
    <>
      <ResellerHero currency={currency} />
      <div className="hidden md:block">{classic}</div>
      {/* phone: new products first; tablet / desktop: types first, as before */}
      <div className="flex flex-col">
        <div className="md:order-2">{freshPicks}</div>
        <div className="md:order-1">{shopByType}</div>
      </div>
      <div className="hidden md:block">
        <ReviewStrip />
        <ResellerProgramCard image={resellerImage} />
      </div>
      <ResellerEndCard />
    </>
  );
}
