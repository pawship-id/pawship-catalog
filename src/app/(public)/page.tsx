import { Suspense } from "react";
import { getServerSession } from "next-auth";
import Hero from "@/components/home/hero";
import { FreshPicks, ReviewStrip, ShopByType } from "@/components/home/sections";
import { HeroID, JoinCard, PromoBanner, ResellerBanner, ResellerProgramCard, Services } from "@/components/home/landing";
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
 * - Indonesia: hero "Book a groom" → new-customer banner → services →
 *   shop by type → new drop → "Been to Pawship before?".
 * - International: hero → reseller banner → shop by type (prices in HK$…) →
 *   fresh picks → reviews → reseller program. No services (LL-013).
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
          <HeroID image={data.heroImages[0]} />
        )}
        <PromoBanner loggedIn={loggedIn} />
        {/* the dashboard has its own booking, "Shop for <pet>" and "New drop · fits <pet>",
            so the landing sections (services, shop by type, new drop) are for visitors only */}
        {!session?.user?.id && (
          <>
            <Services />
            <ShopByType tiles={data.tiles} title={t("home.shop")} />
            <FreshPicks picks={data.picks} total={data.total} title={`${t("home.newDrop")} ✨`} />
          </>
        )}
        <JoinCard loggedIn={loggedIn} />
        <div className="pb-10 lg:pb-8" />
      </>
    );
  }

  return (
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
      <ShopByType tiles={data.tiles} title={t("home.shop")} aside={t("home.intl.pricesIn", { currency: CURRENCY_LABEL[region.currency] })} />
      <FreshPicks picks={data.picks} total={data.total} />
      <ReviewStrip />
      <ResellerProgramCard image={resellerImage} />
    </>
  );
}
