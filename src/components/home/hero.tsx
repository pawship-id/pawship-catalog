import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { FlipPolaroid, PawTrail } from "@/components/site/motion";

/**
 * Home hero (UI-004): blush card, HTML text, one solid coral button,
 * product polaroids that flip like stop motion, "NEW drop!" sticker.
 * Phone 344px · tablet ≤ 420px · desktop 400px inside the page frame.
 */
export type HeroText = { eyebrow: string; eyebrowLong: string; title: string; shopNew: string; sizeGuide: string; shopNow: string };

const HERO_EN: HeroText = {
  eyebrow: "Handmade in Indonesia",
  eyebrowLong: " · shipped worldwide",
  title: "Your Pawfriends Deserve the Best",
  shopNew: "Shop new drop",
  sizeGuide: "Size guide",
  shopNow: "Shop now",
};

/** `text` comes from the server dictionary (LL-003); English by default. */
export default function Hero({ images, text = HERO_EN }: { images: string[]; text?: HeroText }) {
  const pick = (offset: number, n: number) =>
    images.length ? Array.from({ length: Math.min(n, images.length) }, (_, i) => images[(offset + i * 3) % images.length]) : [];
  const a = pick(0, 6);
  const b = pick(1, 5);
  const c = pick(2, 4);

  return (
    <section className="mx-3 mt-1 lg:mx-auto lg:mt-2 lg:max-w-[1200px] lg:px-8">
      <div className="relative h-[344px] overflow-hidden rounded-3xl bg-blush md:h-auto md:min-h-[420px] lg:min-h-[400px] lg:rounded-[32px]">
        <div className="absolute left-5 top-[22px] z-[3] w-[158px] md:relative md:left-auto md:top-auto md:w-[340px] md:py-14 md:pl-10 lg:w-[480px] lg:py-16 lg:pl-14">
          <p className="text-xs font-bold uppercase tracking-[.08em] text-coral-dark">
            {text.eyebrow}<span className="hidden lg:inline">{text.eyebrowLong}</span>
          </p>
          <h1 className="pw-boil mb-4 mt-2 font-display text-[28px] font-extrabold leading-[1.02] tracking-[-.02em] text-ink md:text-[44px] lg:mb-6 lg:mt-3 lg:text-[68px] lg:leading-[.98] lg:tracking-[-.03em]">
            {text.title}
          </h1>
          <div className="hidden gap-2 md:flex">
            <Link href="/shop/new" className="inline-flex h-12 items-center gap-2 rounded-full bg-coral px-[22px] text-[15px] font-bold text-white active:scale-[.97]">
              {text.shopNew} <ChevronRight className="size-[18px]" strokeWidth={2} />
            </Link>
            <Link href="/size-guide" className="inline-flex h-12 items-center rounded-full bg-white/70 px-[22px] text-[15px] font-bold text-ink">
              {text.sizeGuide}
            </Link>
          </div>
        </div>

        {/* phone CTA sits bottom-left like the mockup */}
        <Link
          href="/catalog"
          className="absolute bottom-[22px] left-5 z-[3] inline-flex h-12 items-center gap-2 rounded-full bg-coral px-[22px] text-[15px] font-bold text-white active:scale-[.97] md:hidden"
        >
          {text.shopNow} <ChevronRight className="size-[18px]" strokeWidth={2} />
        </Link>

        {/* phone / tablet polaroids */}
        <FlipPolaroid images={a} width={150} priority className="right-3.5 top-[50px] h-[184px] w-[150px] md:right-16 md:top-12 md:h-[260px] md:w-[210px] lg:hidden" />
        <FlipPolaroid images={b} width={100} speed={560} className="bottom-3 right-2 z-[2] h-[122px] w-[100px] md:bottom-6 md:right-6 md:h-[170px] md:w-[140px] lg:hidden" />

        {/* desktop: three polaroids */}
        <FlipPolaroid images={a} width={250} speed={520} priority className="hidden h-[300px] w-[250px] lg:right-[300px] lg:top-[46px] lg:block" />
        <FlipPolaroid images={b} width={200} speed={610} className="hidden h-[240px] w-[200px] lg:right-[70px] lg:top-[30px] lg:block" />
        <FlipPolaroid images={c} width={170} speed={470} className="z-[2] hidden h-[200px] w-[170px] lg:bottom-[-30px] lg:right-[200px] lg:block" />

        <span className="pw-sticker pw-hop absolute right-[22px] top-4 z-[4] lg:bottom-10 lg:right-10 lg:top-auto">NEW drop!</span>
        <PawTrail className="left-[150px] top-[206px] z-[1] md:left-[340px] md:top-[280px] lg:left-[470px] lg:top-[250px]" />
      </div>
    </section>
  );
}
