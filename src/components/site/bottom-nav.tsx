"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Heart, Home, PawPrint, Plus, ShoppingBag, ShoppingCart, Trophy, User } from "lucide-react";
import LoginGate from "@/components/site/login-gate";
import { useCurrency } from "@/context/CurrencyContext";
import { useCartUI } from "@/context/CartUIContext";
import { useT } from "@/context/LanguageContext";
import { BOOKING_WA } from "@/lib/data/services";
import { waLink } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/** Pages that have their own bottom bar (buy bar, checkout) or no navigation. */
const HIDDEN = [/^\/product\//, /^\/cart/, /^\/buy-now/, /^\/order-success/, /^\/login/, /^\/register/, /^\/forgot-password/, /^\/reset-password/];

type Gate = "pets" | "book" | "ranks" | null;

/**
 * Floating bottom navbar on phones and tablets (review BO 19 Des, P0-2; design
 * `nav` in p1-stop-motion-demos.html). Desktop keeps the header menu.
 * - Indonesia: Home · Pets · Book (raised coral ＋) · Shop · Ranks.
 *   Logged out, Pets / Book / Ranks open the log-in sheet.
 * - International: Home · Shop · Wishlist · Cart · Account (no grooming abroad).
 * Hidden on product, cart and checkout pages: they have their own sticky bar.
 */
export default function BottomNav() {
  const pathname = usePathname() || "/";
  const { market } = useCurrency();
  const { status } = useSession();
  const { count } = useCartUI();
  const t = useT();
  const [gate, setGate] = useState<Gate>(null);

  if (HIDDEN.some((r) => r.test(pathname))) return null;
  const loggedIn = status === "authenticated";
  const isShop = pathname.startsWith("/catalog") || pathname.startsWith("/shop");

  const tab = (href: string, label: string, Icon: typeof Home, active: boolean, badge?: number) => (
    <Link
      key={label}
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("relative flex flex-col items-center gap-[3px] text-[10.5px] font-bold", active ? "text-coral-dark" : "text-ink-3")}
    >
      <Icon className="size-[22px]" strokeWidth={2} aria-hidden />
      {label}
      {!!badge && (
        <span className="absolute -top-1 left-1/2 ml-1.5 grid min-w-[18px] place-items-center rounded-full bg-coral px-1 text-[10px] font-extrabold leading-[18px] text-white">
          {badge}
        </span>
      )}
      {active && <i aria-hidden className="block size-[5px] rounded-full bg-coral" />}
    </Link>
  );

  /** Pets / Ranks: a page when logged in, the log-in sheet when not. */
  const gated = (key: Exclude<Gate, null>, href: string, label: string, Icon: typeof Home) => {
    const active = pathname.startsWith(href);
    if (loggedIn) return tab(href, label, Icon, active);
    return (
      <button key={label} type="button" onClick={() => setGate(key)} className="flex flex-col items-center gap-[3px] text-[10.5px] font-bold text-ink-3">
        <Icon className="size-[22px]" strokeWidth={2} aria-hidden />
        {label}
      </button>
    );
  };

  const bookHref = waLink(t("home.id.bookWa"), BOOKING_WA);
  const book = loggedIn ? (
    // until the in-app booking (/book) exists, a logged-in pawrent books on WhatsApp
    <a key="book" href={bookHref} target="_blank" rel="noopener" aria-label={t("nav.book")} className={BOOK}>
      <Plus className="size-[26px]" strokeWidth={2.6} aria-hidden />
    </a>
  ) : (
    <button key="book" type="button" onClick={() => setGate("book")} aria-label={t("nav.book")} className={BOOK}>
      <Plus className="size-[26px]" strokeWidth={2.6} aria-hidden />
    </button>
  );

  const items =
    market === "ID"
      ? [
          tab("/", t("nav.home"), Home, pathname === "/"),
          gated("pets", "/pets", t("nav.pets"), PawPrint),
          book,
          tab("/catalog", t("nav.shop"), ShoppingBag, isShop),
          gated("ranks", "/ranks", t("nav.ranks"), Trophy),
        ]
      : [
          tab("/", t("nav.home"), Home, pathname === "/"),
          tab("/catalog", t("nav.shop"), ShoppingBag, isShop),
          tab("/wishlist", t("nav.wishlist"), Heart, pathname.startsWith("/wishlist")),
          tab("/cart", t("nav.cart"), ShoppingCart, false, count),
          tab(loggedIn ? "/profile" : "/login", t("nav.account"), User, pathname.startsWith("/profile")),
        ];

  const gateCopy =
    gate === "pets"
      ? { title: t("gate.pets.title"), body: t("gate.pets.body") }
      : gate === "ranks"
        ? { title: t("gate.ranks.title"), body: t("gate.ranks.body") }
        : { title: t("svc.gate.groom.title"), body: t("svc.gate.body") };

  return (
    <>
      {/* room under the footer so the last content is never behind the bar */}
      <div aria-hidden className="h-[96px] lg:hidden" />
      <nav
        data-bottomnav
        aria-label="Main"
        className="fixed inset-x-3.5 bottom-[max(16px,env(safe-area-inset-bottom))] z-40 mx-auto grid h-[66px] max-w-[480px] grid-cols-5 items-center rounded-[33px] bg-white/90 shadow-[0_12px_30px_-10px_rgba(31,26,26,.35),0_0_0_1px_rgba(31,26,26,.04)] backdrop-blur-[14px] lg:hidden"
      >
        {items}
      </nav>
      <LoginGate open={gate !== null} onClose={() => setGate(null)} title={gateCopy.title} body={gateCopy.body}>
        {gate === "book" && (
          <a
            href={bookHref}
            target="_blank"
            rel="noopener"
            onClick={() => setGate(null)}
            className="mt-1 flex min-h-11 items-center justify-center text-sm font-bold text-coral-dark underline underline-offset-4"
          >
            {t("svc.gate.wa")}
          </a>
        )}
      </LoginGate>
    </>
  );
}

const BOOK =
  "relative -top-4 grid size-[58px] place-items-center justify-self-center rounded-full bg-coral text-white shadow-[0_10px_22px_-6px_rgba(217,101,95,.8),0_0_0_5px_var(--color-cream)]";
