import Hero from "@/components/home/hero";
import { FreshPicks, ResellerRow, ReviewStrip, ShopByType } from "@/components/home/sections";
import { getHomeData } from "@/lib/data/storefront";

// UI-003: products are in the server HTML — no "Loading…", no 5s client wait.
// Rendered per request; the data itself is cached for 5 minutes
// (unstable_cache in lib/data/storefront), so pages stay fast without
// touching the database at build time.
export const dynamic = "force-dynamic";

/**
 * Home (UI-002, UI-004, UI-005): hero → Shop by type → Fresh picks →
 * review strip → reseller row → footer. About four phone screens.
 */
export default async function Home() {
  const data = await getHomeData();
  const resellerImage = data.picks.find((p) => p.products.length)?.products[2]?.productMedia?.find((m) => m.type === "image")?.imageUrl;

  return (
    <>
      <Hero images={data.heroImages} />
      <ShopByType tiles={data.tiles} />
      <FreshPicks picks={data.picks} total={data.total} />
      <ReviewStrip />
      <ResellerRow image={resellerImage} />
    </>
  );
}
