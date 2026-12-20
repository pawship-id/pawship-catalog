"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Home,
  LogOut,
  Menu,
  PawPrint,
  ReceiptText,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SearchBar from "@/components/search-bar";
import BottomSheet from "@/components/site/bottom-sheet";
import { useCurrency } from "@/context/CurrencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageSheet, RegionSheet } from "@/components/site/region-sheets";
import { CURRENCY_LABEL } from "@/lib/region";
import { useFavorites } from "@/context/FavoritesContext";
import { useCartUI } from "@/context/CartUIContext";
import { showConfirmAlert } from "@/lib/helpers/sweetalert2";
import {
  INFO_LINKS,
  PICK_SHELVES,
  RESELLER_LINKS,
  THEME_SHELVES,
  TYPE_SHELVES,
  shelfHref,
} from "@/lib/etalase";
import { WA_RETAIL, waLink } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/**
 * SiteHeader (UI-002, UI-010, UI-011).
 * Phone/tablet: 56px — logo, search, wishlist, bag + badge, menu (all 44px).
 * Desktop: 72px — logo, nav Shop · Themes · New · Best Sellers · Sale · Reseller,
 * search, currency, icons. Panels: one open at a time, hover + click, Esc and
 * click-outside close, every item is a link.
 */

const ICON = "size-[22px]";
const STROKE = 1.8;

type PanelKey = "shop" | "themes" | "reseller" | null;

/**
 * LL-004: location pill (📍 ID · Rp / 🌏 HK$) and language pill (🌐 EN).
 * Replaces the old currency dropdown; both open a bottom sheet.
 */
function RegionPill({ onClick, className }: { onClick: () => void; className?: string }) {
  const { currency, market } = useCurrency();
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${t("region.pill")}: ${market === "ID" ? "Indonesia" : "International"}, ${currency}`}
      className={cn("flex h-11 shrink-0 items-center", className)}
    >
      <span className="inline-flex h-[34px] items-center gap-1 whitespace-nowrap rounded-full border border-line bg-white px-2.5 text-xs font-extrabold text-ink">
        {market === "ID" ? "📍" : "🌏"}
        {/* review BO P2: "📍 ID · Rp" on phones too, as in the design */}
        {market === "ID" && <span>ID ·</span>}
        {CURRENCY_LABEL[currency]}
      </span>
    </button>
  );
}

function LangPill({ onClick, className }: { onClick: () => void; className?: string }) {
  const { lang, t } = useLanguage();
  return (
    <button type="button" onClick={onClick} aria-label={`${t("lang.pill")}: ${lang.toUpperCase()}`} className={cn("flex h-11 shrink-0 items-center", className)}>
      <span className="inline-flex h-[34px] items-center gap-1 rounded-full border border-line bg-white px-2.5 text-xs font-extrabold text-ink">
        <span className="hidden md:inline">🌐</span>
        {lang.toUpperCase()}
      </span>
    </button>
  );
}

function CountBadge({ value, pop }: { value: number; pop?: boolean }) {
  if (!value) return null;
  return (
    <span
      className={cn(
        "absolute right-1 top-[5px] grid h-[19px] min-w-[19px] place-items-center rounded-[10px] bg-coral px-1 text-xs font-bold leading-none text-white",
        pop && "pw-pop",
      )}
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}

export default function NavigationHeader() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { favorites } = useFavorites();
  const { count } = useCartUI();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const { t, lang } = useLanguage();
  const { market } = useCurrency();
  const [panel, setPanel] = useState<PanelKey>(null);
  const [pop, setPop] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // badge "pop" after add-to-cart (UI-013)
  useEffect(() => {
    const onPop = () => {
      setPop(false);
      requestAnimationFrame(() => setPop(true));
      setTimeout(() => setPop(false), 400);
    };
    window.addEventListener("cartBadgePop", onPop);
    return () => window.removeEventListener("cartBadgePop", onPop);
  }, []);

  // close menus on navigation
  useEffect(() => {
    setPanel(null);
    setMenuOpen(false);
  }, [pathname]);

  // Esc + click outside close the desktop panel (UI-010)
  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setPanel(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [panel]);

  const hoverOpen = useCallback((key: PanelKey) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setPanel(key);
  }, []);
  const hoverClose = useCallback(() => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setPanel(null), 150);
  }, []);

  const handleSignOut = async () => {
    const result = await showConfirmAlert("You will be logged out of your account", "Yes, logout!");
    if (result.isConfirmed) {
      localStorage.removeItem("variantRows");
      localStorage.removeItem("cartItem");
      await signOut({ callbackUrl: "/login" });
    }
  };

  const isAuthed = !!session && status === "authenticated";
  const firstName = session?.user?.fullName?.split(" ")[0];

  const navLink = "relative flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1 text-[15px] font-semibold text-ink hover:text-coral-dark focus-visible:outline-2 focus-visible:outline-coral";
  const isActive = (href: string) => pathname === href || pathname?.startsWith(href + "/");

  const panelTrigger = (key: Exclude<PanelKey, null>, label: string) => (
    <div onMouseEnter={() => hoverOpen(key)} onMouseLeave={hoverClose} className="relative">
      <button
        type="button"
        aria-expanded={panel === key}
        aria-haspopup="true"
        onClick={() => setPanel(panel === key ? null : key)}
        className={cn(navLink, panel === key && "text-coral-dark")}
      >
        {label}
        <ChevronDown className={cn("size-4 transition-transform", panel === key && "rotate-180")} strokeWidth={2} />
      </button>
      {panel === key && (
        <div className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2">
          <div className="min-w-[240px] rounded-3xl bg-white p-3 shadow-[0_16px_40px_rgba(60,30,25,.14)]">
            {key === "shop" && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 p-1">
                <p className="col-span-2 px-3 pb-1 pt-1 text-xs font-bold uppercase tracking-[.08em] text-coral-dark">Shop by type</p>
                {TYPE_SHELVES.map((s) => (
                  <Link key={s.slug} href={shelfHref(s)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-coral">
                    {s.name}
                  </Link>
                ))}
                <p className="col-span-2 px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-[.08em] text-coral-dark">Shop by pick</p>
                {PICK_SHELVES.map((s) => (
                  <Link key={s.slug} href={shelfHref(s)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-coral">
                    {s.name}
                  </Link>
                ))}
                <Link href="/catalog" className="col-span-2 mt-2 rounded-xl px-3 py-2.5 text-sm font-bold text-coral-dark hover:bg-cream">
                  All products →
                </Link>
              </div>
            )}
            {key === "themes" &&
              THEME_SHELVES.slice(0, 4).map((s) => (
                <Link key={s.slug} href={shelfHref(s)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-coral">
                  {s.name}
                </Link>
              ))}
            {key === "reseller" &&
              RESELLER_LINKS.map((s) => (
                <Link key={s.href} href={s.href} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-coral">
                  {s.name}
                </Link>
              ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-50 w-full bg-cream/90 backdrop-blur-[10px]">
      {/* Desktop one-line bar, retail number (UI-011). Removed on phone/tablet. */}
      <div className="hidden h-9 items-center justify-center bg-ink text-[13px] text-white lg:flex">
        Questions about sizes or orders?
        <a href={waLink("Hi Pawship, I'd like to ask about your products", WA_RETAIL)} target="_blank" rel="noopener" className="ml-1.5 font-semibold underline underline-offset-2">
          Chat on WhatsApp
        </a>
      </div>

      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-1 pl-4 pr-2 lg:h-[72px] lg:gap-4 lg:px-8 xl:gap-6">
        <Link href="/" aria-label="Pawship home" className="mr-auto flex shrink-0 items-center lg:mr-0">
          <Image src="/images/transparent-logo-2.png" alt="Pawship" width={120} height={40} priority className="h-[26px] w-auto max-w-none shrink-0 object-contain lg:h-[30px]" />
        </Link>

        {/* Desktop nav */}
        <nav ref={navRef} aria-label="Main" className="hidden shrink-0 items-center gap-3 lg:flex xl:gap-5">
          {panelTrigger("shop", "Shop")}
          {panelTrigger("themes", "Themes")}
          <Link href="/shop/new" className={cn(navLink, isActive("/shop/new") && "text-coral-dark")}>New</Link>
          <Link href="/shop/best-sellers" className={cn(navLink, isActive("/shop/best-sellers") && "text-coral-dark")}>Best Sellers</Link>
          <Link href="/shop/sale" className={cn(navLink, isActive("/shop/sale") && "text-coral-dark")}>Sale</Link>
          {panelTrigger("reseller", "Reseller")}
        </nav>

        <div className="flex min-w-0 items-center gap-1 lg:ml-auto">
          {/* Desktop search pill */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden h-11 w-[220px] min-w-[150px] shrink items-center gap-2 rounded-full bg-white px-4 text-sm text-ink-3 xl:flex"
          >
            <Search className="size-[18px]" strokeWidth={STROKE} /> Search outfits
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="relative hidden size-11 place-items-center rounded-full md:grid xl:hidden"
          >
            <Search className={ICON} strokeWidth={STROKE} />
          </button>

          {/* LL-004: location + language pills (phone shows them instead of search / wishlist, which move into the menu) */}
          <RegionPill onClick={() => setRegionOpen(true)} />
          <LangPill onClick={() => setLangOpen(true)} className="mr-0.5" />

          {!isAuthed && status !== "loading" && !pathname?.startsWith("/login") && (
            <Link href="/login" className="ml-0.5 inline-flex h-[34px] shrink-0 items-center rounded-full bg-ink px-3 text-[13px] font-extrabold text-white lg:hidden">
              {t("nav.login")}
            </Link>
          )}

          <Link href="/wishlist" aria-label="Wishlist" className="relative hidden size-11 place-items-center rounded-full md:grid">
            <Heart className={ICON} strokeWidth={STROKE} />
            <CountBadge value={favorites.size} />
          </Link>

          <Link href="/cart" aria-label={`Cart, ${count} items`} data-cart-icon className="relative grid size-11 place-items-center rounded-full">
            <ShoppingBag className={ICON} strokeWidth={STROKE} />
            <CountBadge value={count} pop={pop} />
          </Link>

          {/* Account (desktop) */}
          <div className="hidden lg:block">
            {isAuthed ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink hover:bg-white">
                  <User className={ICON} strokeWidth={STROKE} />
                  <span className="max-w-[90px] truncate">{firstName}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {session.user.role === "admin" && (
                    <DropdownMenuItem asChild>
                      <Link href="/dashboard"><Home className="size-4" /> CMS Admin</Link>
                    </DropdownMenuItem>
                  )}
                  {market === "ID" && (
                    <DropdownMenuItem asChild>
                      <Link href="/pets"><PawPrint className="size-4" /> {t("pets.title")}</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem asChild>
                    <Link href="/my-orders"><ReceiptText className="size-4" /> My orders</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/profile"><User className="size-4" /> Profile</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={handleSignOut}>
                    <LogOut className="size-4" /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link href="/login" aria-label="Sign in" className="grid size-11 place-items-center rounded-full">
                <User className={ICON} strokeWidth={STROKE} />
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="grid size-11 place-items-center rounded-full lg:hidden"
          >
            <Menu className={ICON} strokeWidth={STROKE} />
          </button>
        </div>
      </div>

      {/* Phone / tablet menu sheet: SHOP BY TYPE first, then picks, themes, info */}
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" desktop="left" labelledBy="menu-title">
        <button
          type="button"
          onClick={() => { setMenuOpen(false); setSearchOpen(true); }}
          className="mb-4 flex h-12 w-full items-center gap-2 rounded-full bg-cream px-4 text-sm text-ink-3 md:hidden"
        >
          <Search className="size-[18px]" strokeWidth={STROKE} /> {t("nav.search")}
        </button>
        <MenuGroup title="Shop by type">
          {TYPE_SHELVES.map((s) => (
            <MenuLink key={s.slug} href={shelfHref(s)}>{s.name}</MenuLink>
          ))}
          <MenuLink href="/catalog">All products</MenuLink>
        </MenuGroup>
        <MenuGroup title="Shop by pick">
          {PICK_SHELVES.map((s) => (
            <MenuLink key={s.slug} href={shelfHref(s)}>{s.name}</MenuLink>
          ))}
        </MenuGroup>
        <MenuGroup title="Shop by theme">
          {THEME_SHELVES.slice(0, 4).map((s) => (
            <MenuLink key={s.slug} href={shelfHref(s)}>{s.name}</MenuLink>
          ))}
        </MenuGroup>
        <MenuGroup title="Info">
          {INFO_LINKS.map((l) => (
            <MenuLink key={l.href} href={l.href}>{l.name}</MenuLink>
          ))}
          {RESELLER_LINKS.map((l) => (
            <MenuLink key={l.href} href={l.href}>Reseller · {l.name}</MenuLink>
          ))}
        </MenuGroup>
        <MenuGroup title="Account">
          {isAuthed ? (
            <>
              {session.user.role === "admin" && <MenuLink href="/dashboard">CMS Admin</MenuLink>}
              {market === "ID" && <MenuLink href="/pets">{t("pets.title")}</MenuLink>}
              <MenuLink href="/my-orders">My orders</MenuLink>
              <MenuLink href="/profile">Profile</MenuLink>
              <button type="button" onClick={handleSignOut} className="flex h-12 w-full items-center justify-between border-b border-line text-left text-[15px] font-semibold text-ink">
                Log out <LogOut className="size-[18px]" strokeWidth={STROKE} />
              </button>
            </>
          ) : (
            <MenuLink href="/login">{t("nav.login")}</MenuLink>
          )}
          <MenuLink href="/wishlist">{t("nav.wishlist")}</MenuLink>
          <button type="button" onClick={() => { setMenuOpen(false); setRegionOpen(true); }} className="flex h-12 w-full items-center justify-between border-b border-line text-left text-[15px] font-semibold text-ink">
            {t("region.pill")} <RegionPillLabel />
          </button>
          <button type="button" onClick={() => { setMenuOpen(false); setLangOpen(true); }} className="flex h-12 w-full items-center justify-between text-left text-[15px] font-semibold text-ink">
            {t("lang.title")} <span className="text-sm font-bold text-ink-3">{lang === "id" ? "Bahasa Indonesia" : "English"}</span>
          </button>
        </MenuGroup>
      </BottomSheet>

      {searchOpen && <SearchBar setIsSearchOpen={setSearchOpen} />}
      <RegionSheet open={regionOpen} onClose={() => setRegionOpen(false)} />
      <LanguageSheet open={langOpen} onClose={() => setLangOpen(false)} />
    </header>
  );
}

function RegionPillLabel() {
  const { currency, market } = useCurrency();
  return <span className="text-sm font-bold text-ink-3">{market === "ID" ? "Indonesia" : "International"} · {CURRENCY_LABEL[currency]}</span>;
}

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-1 text-xs font-bold uppercase tracking-[.08em] text-coral-dark">{title}</p>
      {children}
    </div>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex h-12 items-center justify-between border-b border-line text-[15px] font-semibold text-ink">
      {children}
      <ChevronRight className="size-[18px] text-ink-3" strokeWidth={2} />
    </Link>
  );
}
