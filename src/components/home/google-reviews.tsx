"use client";

import { useRef, useState } from "react";
import { useT } from "@/context/LanguageContext";
import { GOOGLE_REVIEWS, type GoogleReviewTile } from "@/lib/data/google-reviews";
import { cn } from "@/lib/utils";

/** One Google tile per branch; the quotes swipe sideways inside the tile (phone only). */
export default function GoogleReviews() {
  return (
    <section className="mx-3 mt-3 grid grid-cols-2 gap-2.5 md:hidden">
      {GOOGLE_REVIEWS.map((r) => (
        <Tile key={r.key} r={r} />
      ))}
    </section>
  );
}

function Tile({ r }: { r: GoogleReviewTile }) {
  const t = useT();
  const strip = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  return (
    <div data-fab-avoid className="relative min-w-0 rounded-[20px] border border-line bg-white px-3 pb-2.5 pt-1">
      <div className="flex items-center justify-between gap-1">
        <b className="font-display text-[19px] font-extrabold leading-none text-ink">{r.name}</b>
        <a
          href={r.mapsUrl}
          target="_blank"
          rel="noopener"
          aria-label={t("home.rev.open", { name: r.name, rating: r.rating, count: r.count })}
          className="flex min-h-11 items-center gap-1 whitespace-nowrap text-[12.5px] font-extrabold text-ink"
        >
          <span className="text-[#c98a00]">★</span> {r.rating}
          <span className="font-medium text-ink-3 underline underline-offset-2">({r.count})</span>
        </a>
      </div>
      <div
        ref={strip}
        tabIndex={0}
        role="group"
        aria-label={t("home.rev.swipe", { name: r.name })}
        onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {r.quotes.map((q) => (
          <figure key={q.who} className="m-0 w-full shrink-0 snap-start">
            <blockquote lang="id" className="min-h-9 text-[13px] font-semibold leading-[18px] text-ink">
              “{q.text}”
            </blockquote>
            <figcaption className="mt-1 text-[11px] font-medium leading-4 text-ink-3">{q.who} · Google</figcaption>
          </figure>
        ))}
      </div>
      <div className="absolute bottom-1.5 right-2 flex">
        {r.quotes.map((q, i) => (
          <button
            key={q.who}
            type="button"
            aria-label={t("home.rev.dot", { n: i + 1, total: r.quotes.length, name: r.name })}
            aria-current={i === active || undefined}
            onClick={() => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" })}
            className="grid h-6 w-[13px] place-items-center"
          >
            <i className={cn("block h-[5px] rounded-full", i === active ? "w-[9px] bg-coral-dark" : "w-[5px] bg-[#dcc9c4]")} />
          </button>
        ))}
      </div>
    </div>
  );
}
