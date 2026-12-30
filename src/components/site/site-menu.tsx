"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Search,
  User,
  X,
} from "lucide-react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useCurrency } from "@/context/CurrencyContext";
import { useT } from "@/context/LanguageContext";
import type { MessageKey } from "@/lib/i18n/messages";
import { STORE_BRANCHES } from "@/lib/data/stores";
import { PICK_SHELVES, THEME_SHELVES, TYPE_SHELVES, shelfHref } from "@/lib/etalase";
import { showConfirmAlert } from "@/lib/helpers/sweetalert2";
import { WA_RETAIL, waLink } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/**
 * Phone / tablet menu (Pawship menu baru, 28 Dec 2026).
 * - Indonesia: 6 items. Logged in: My orders, Wishlist, Profile, Stores,
 *   Help, Become a reseller. Logged out: "Log in / sign up" button in place of
 *   My orders, and no Profile. Search and clothing categories live on the
 *   Shop page; Pets is the bottom-bar tab.
 * - International: Search, Shop by type (open), Shop by pick and Shop by
 *   theme (fold), My orders (logged in), Help, Become a reseller (hidden for
 *   approved resellers). Wishlist and Account are in the bottom bar.
 * Profile, Help and Stores open as views inside the sheet, with a back button.
 */

type View = "menu" | "profile" | "help" | "stores";

const ICON = "size-[22px] shrink-0 text-coral-dark";
const STROKE = 2;

export default function SiteMenu({
  open,
  onClose,
  onSearch,
}: {
  open: boolean;
  onClose: () => void;
  onSearch: () => void;
}) {
  const t = useT();
  const { market } = useCurrency();
  const { data: session, status } = useSession();
  const [view, setView] = useState<View>("menu");

  // every time the menu opens it starts at the top level
  useEffect(() => {
    if (open) setView("menu");
  }, [open]);

  const isAuthed = !!session && status === "authenticated";
  const role = session?.user?.role;
  const isAdmin = isAuthed && role === "admin";
  const isReseller = isAuthed && role === "reseller";
  const intl = market !== "ID";

  const handleSignOut = async () => {
    onClose();
    const result = await showConfirmAlert(t("menu.logoutConfirm"), t("menu.logoutYes"), { title: t("co.sure"), cancel: t("co.cancel") });
    if (result.isConfirmed) {
      localStorage.removeItem("variantRows");
      localStorage.removeItem("cartItem");
      await signOut({ callbackUrl: "/login" });
    }
  };

  const titles: Record<View, string> = {
    menu: t("menu.title"),
    profile: t("menu.profile"),
    help: t("menu.help"),
    stores: t("menu.stores"),
  };

  const header = (
    <div className="sticky top-0 z-10 -mx-4 mb-1.5 flex items-center gap-2.5 bg-white px-4 pb-1 lg:-mx-6 lg:px-6">
      {view !== "menu" && (
        <button
          type="button"
          onClick={() => setView("menu")}
          aria-label={t("menu.back")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-sand text-ink"
        >
          <ChevronLeft className="size-5" strokeWidth={STROKE} />
        </button>
      )}
      <h3 id="menu-title" className="mr-auto font-display text-[22px] font-extrabold text-ink">
        {titles[view]}
      </h3>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("menu.close")}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-sand text-ink"
      >
        <X className="size-5" strokeWidth={STROKE} />
      </button>
    </div>
  );

  const helpRow = (
    <Row onClick={() => setView("help")} icon={<CircleHelp className={ICON} strokeWidth={STROKE} />} sub={t("menu.helpSub")}>
      {t("menu.help")}
    </Row>
  );

  const ordersRow = (
    <Row href="/my-orders" onNavigate={onClose} icon={<Package className={ICON} strokeWidth={STROKE} />}>
      {t("menu.orders")}
    </Row>
  );

  const adminRow = isAdmin && (
    <Row href="/dashboard" onNavigate={onClose} icon={<LayoutDashboard className={ICON} strokeWidth={STROKE} />}>
      {t("menu.cms")}
    </Row>
  );

  let body: ReactNode;

  if (view === "profile") {
    body = (
      <>
        <p className="py-2 text-[13.5px] leading-normal text-ink-2">
          <b className="block text-[15px] text-ink">{session?.user?.fullName}</b>
          {session?.user?.email}
        </p>
        <Row href="/profile" onNavigate={onClose} icon={<User className={ICON} strokeWidth={STROKE} />}>
          {t("menu.editProfile")}
        </Row>
        {adminRow}
        <Row onClick={handleSignOut} icon={<LogOut className={ICON} strokeWidth={STROKE} />} chevron={false}>
          {t("menu.logout")}
        </Row>
      </>
    );
  } else if (view === "help") {
    body = (
      <>
        <Row href="/faq" onNavigate={onClose} icon={<CircleHelp className={ICON} strokeWidth={STROKE} />}>
          {t("menu.faq")}
        </Row>
        <Row href="/payments" onNavigate={onClose} icon={<CreditCard className={ICON} strokeWidth={STROKE} />}>
          {t("menu.payments")}
        </Row>
        <Row href={waLink(t("menu.waMsg"), WA_RETAIL)} external onNavigate={onClose} icon={<MessageCircle className={ICON} strokeWidth={STROKE} />}>
          {t("menu.waChat")}
        </Row>
      </>
    );
  } else if (view === "stores") {
    body = (
      <>
        {STORE_BRANCHES.map((b) => (
          <div key={b.key} className="mt-2.5 rounded-[18px] border border-line p-3.5 text-[13.5px] leading-normal text-ink-2">
            <b className="text-[15px] text-ink">{b.name}</b>
            <br />
            {b.address}
            <br />
            {t("menu.everyDay")} {b.hours}
            <a
              href={b.mapsUrl}
              target="_blank"
              rel="noopener"
              className="mt-1.5 flex min-h-11 items-center gap-1.5 font-bold text-coral-dark"
            >
              <MapPin className="size-4" strokeWidth={STROKE} /> {t("menu.directions")}
            </a>
          </div>
        ))}
        <Row href="/stores" onNavigate={onClose} sub small>
          {t("menu.storesPage")}
        </Row>
      </>
    );
  } else if (intl) {
    body = (
      <>
        <button
          type="button"
          onClick={onSearch}
          className="flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-cream px-3.5 text-sm text-ink-3"
        >
          <Search className="size-5" strokeWidth={STROKE} /> {t("nav.search")}
        </button>

        <p className="mt-3 text-[13px] font-extrabold text-coral-dark">{t("menu.byType")}</p>
        {TYPE_SHELVES.map((s) => (
          <Row key={s.slug} href={shelfHref(s)} onNavigate={onClose} compact>
            {t(`shelf.${s.slug}` as MessageKey)}
          </Row>
        ))}
        <Row href="/catalog" onNavigate={onClose} compact>
          {t("menu.allProducts")}
        </Row>

        <Fold title={t("menu.byPick")}>
          {PICK_SHELVES.map((s) => (
            <Chip key={s.slug} href={shelfHref(s)} onNavigate={onClose}>
              {t(`shelf.${s.slug}` as MessageKey)}
            </Chip>
          ))}
        </Fold>
        <Fold title={t("menu.byTheme")}>
          {THEME_SHELVES.slice(0, 4).map((s) => (
            <Chip key={s.slug} href={shelfHref(s)} onNavigate={onClose}>
              {t(`shelf.${s.slug}` as MessageKey)}
            </Chip>
          ))}
        </Fold>

        <div className="h-2" />
        {isAuthed && ordersRow}
        {helpRow}
        {adminRow}
        {!isReseller && (
          <Link
            href="/reseller"
            onClick={onClose}
            className="mt-3 flex min-h-[58px] items-center gap-3.5 rounded-[18px] bg-blush px-3.5 py-2 text-[15px] font-bold text-ink"
          >
            <span aria-hidden className="text-xl">🤝</span>
            <span>
              {t("menu.reseller")}
              <small className="block text-[12.5px] font-medium text-ink-2">{t("menu.resellerSub")}</small>
            </span>
            <ChevronRight className="ml-auto size-[18px] shrink-0 text-ink-3" strokeWidth={STROKE} />
          </Link>
        )}
      </>
    );
  } else {
    body = (
      <>
        {isAuthed ? (
          ordersRow
        ) : (
          <Link
            href="/login"
            onClick={onClose}
            className="my-1.5 flex min-h-[50px] w-full items-center justify-center rounded-full bg-coral px-5 text-[15px] font-extrabold text-white"
          >
            {t("menu.loginSignup")}
          </Link>
        )}
        <Row href="/wishlist" onNavigate={onClose} icon={<Heart className={ICON} strokeWidth={STROKE} />}>
          {t("nav.wishlist")}
        </Row>
        {isAuthed && (
          <Row onClick={() => setView("profile")} icon={<User className={ICON} strokeWidth={STROKE} />}>
            {t("menu.profile")}
          </Row>
        )}
        <Row onClick={() => setView("stores")} icon={<MapPin className={ICON} strokeWidth={STROKE} />}>
          {t("menu.stores")}
        </Row>
        {helpRow}
        {!isReseller && (
          <Row href="/reseller" onNavigate={onClose} sub small>
            {t("menu.reseller")}
          </Row>
        )}
      </>
    );
  }

  return (
    <BottomSheet open={open} onClose={onClose} desktop="left" labelledBy="menu-title">
      {header}
      {body}
    </BottomSheet>
  );
}

/** One menu row: a link, an external link, or a button that opens a view. */
function Row({
  children,
  icon,
  sub,
  href,
  external,
  onClick,
  onNavigate,
  chevron = true,
  compact,
  small,
}: {
  children: ReactNode;
  icon?: ReactNode;
  /** second line under the label, or `true` for the small muted bottom row */
  sub?: ReactNode | true;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  onNavigate?: () => void;
  chevron?: boolean;
  /** category rows in the International menu */
  compact?: boolean;
  /** small muted row without a border ("Become a reseller") */
  small?: boolean;
}) {
  const cls = cn(
    "flex w-full items-center gap-3.5 text-left text-ink",
    small
      ? "mt-1.5 min-h-12 text-sm font-semibold text-ink-2"
      : compact
        ? "min-h-11 border-b border-line text-[14.5px] font-semibold"
        : "min-h-[60px] border-b border-line py-2 text-base font-bold",
  );
  const inner = (
    <>
      {icon}
      <span>
        {children}
        {sub && sub !== true && <small className="mt-px block text-[12.5px] font-medium text-ink-2">{sub}</small>}
      </span>
      {chevron && <ChevronRight className="ml-auto size-[18px] shrink-0 text-ink-3" strokeWidth={STROKE} />}
    </>
  );
  if (href && external) {
    return (
      <a href={href} target="_blank" rel="noopener" onClick={onNavigate} className={cls}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} onClick={onNavigate} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/** Shop by pick / theme in the International menu: closed until tapped. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn(open && "border-b border-line")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn(
          "flex min-h-11 w-full items-center text-left text-[14.5px] font-extrabold text-ink",
          !open && "border-b border-line",
        )}
      >
        {title}
        <ChevronDown
          className={cn("ml-auto size-[18px] text-ink-3 transition-transform", open && "rotate-180")}
          strokeWidth={STROKE}
        />
      </button>
      {open && <div className="flex flex-wrap gap-[7px] pb-3">{children}</div>}
    </div>
  );
}

function Chip({ href, onNavigate, children }: { href: string; onNavigate: () => void; children: ReactNode }) {
  return (
    <Link href={href} onClick={onNavigate} className="inline-flex h-9 items-center rounded-full bg-cream px-3.5 text-[13px] font-semibold text-ink">
      {children}
    </Link>
  );
}
