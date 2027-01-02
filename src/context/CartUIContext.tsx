"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check } from "lucide-react";
import { useSession } from "next-auth/react";
import { showEarnPoints } from "@/lib/rewards";
import { useCurrency } from "@/context/CurrencyContext";
import { useT } from "@/context/LanguageContext";
import BottomSheet from "@/components/site/bottom-sheet";
import { readLines } from "@/lib/helpers/cart-storage";
import { cldUrl } from "@/lib/helpers/storefront";

/**
 * Guest-friendly add-to-cart feedback (UI-001 + UI-013 motion):
 * the product photo hops into the bag in ~6 discrete frames, the badge pops,
 * then the MiniCartSheet opens. Works without an account.
 */

export type AddedItem = {
  name: string;
  image?: string;
  detail: string; // e.g. "Size M · Qty 1"
  price: string; // formatted line price
};

type CartUI = {
  count: number;
  notifyAdded: (item: AddedItem, from?: HTMLElement | null) => void;
  openMiniCart: () => void;
};

const CartUIContext = createContext<CartUI | null>(null);

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Visible cart icon in the header (phone and desktop headers both render one). */
const findBag = (): HTMLElement | null => {
  const bags = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-icon]"));
  return bags.find((b) => b.offsetParent !== null) || null;
};

const flyToBag = (from: HTMLElement, image: string | undefined, done: () => void) => {
  const bag = findBag();
  if (!bag || !image || prefersReducedMotion()) return done();
  const a = from.getBoundingClientRect();
  const b = bag.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = cldUrl(image, 160, { square: true });
  img.alt = "";
  Object.assign(img.style, {
    position: "fixed",
    zIndex: "80",
    width: "72px",
    height: "72px",
    borderRadius: "12px",
    objectFit: "cover",
    boxShadow: "0 8px 20px rgba(0,0,0,.25)",
    pointerEvents: "none",
    left: "0px",
    top: "0px",
  } as CSSStyleDeclaration);
  document.body.appendChild(img);
  const sx = a.left + a.width / 2 - 36;
  const sy = Math.max(a.top + a.height / 2 - 36, 70);
  const ex = b.left + b.width / 2 - 36;
  const ey = b.top + b.height / 2 - 36;
  const N = 6;
  for (let i = 0; i <= N; i++) {
    setTimeout(() => {
      const t = i / N;
      const x = sx + (ex - sx) * t;
      const y = sy + (ey - sy) * t - Math.sin(t * Math.PI) * 90;
      const s = 1 - 0.65 * t;
      const r = (Math.random() * 2 - 1) * 14;
      img.style.transform = `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`;
      if (i === N) {
        img.remove();
        done();
      }
    }, i * 95);
  }
};

export function CartUIProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<AddedItem | null>(null);
  const { status } = useSession();
  const { market } = useCurrency();
  const t = useT();

  const refresh = useCallback(() => setCount(readLines("cart").length), []);

  useEffect(() => {
    refresh();
    const onStorage = (e: StorageEvent) => e.key === "cartItem" && refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("cartUpdated", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("cartUpdated", refresh);
    };
  }, [refresh]);

  const notifyAdded = useCallback(
    (item: AddedItem, from?: HTMLElement | null) => {
      setAdded(item);
      const finish = () => {
        refresh();
        window.dispatchEvent(new Event("cartBadgePop"));
        setTimeout(() => setOpen(true), prefersReducedMotion() ? 0 : 260);
      };
      if (from) flyToBag(from, item.image, finish);
      else finish();
    },
    [refresh],
  );

  const openMiniCart = useCallback(() => {
    setAdded(null);
    setOpen(true);
  }, []);

  return (
    <CartUIContext.Provider value={{ count, notifyAdded, openMiniCart }}>
      {children}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        labelledBy="mini-cart-title"
        eyebrow={
          added ? (
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#E2F5EA] px-2.5 py-1 text-[13px] font-bold text-[#1F7A4D]">
              <Check className="size-3.5" strokeWidth={2.5} /> {t("co.added")}
            </div>
          ) : null
        }
        title={<>{t("co.cart")} · {count}</>}
        footer={
          <>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center rounded-full bg-sand px-5 text-[15px] font-bold text-ink"
              >
                {t("co.view")}
              </Link>
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center rounded-full bg-coral px-5 text-[15px] font-bold text-white"
              >
                {t("co.checkout")}
              </Link>
            </div>
            {/* design `pd` cart sheet: guests see the login nudge under Checkout (review BO P1-5) */}
            <div className="mt-2.5 grid gap-0.5 text-center text-xs text-ink-3">
              <span>{t("cart.guest")}</span>
              {showEarnPoints(market, status) && (
                <Link href="/login?callbackUrl=/cart" onClick={() => setOpen(false)} className="text-[12.5px] font-extrabold text-coral-dark">
                  {t("cart.earnPoints")}
                </Link>
              )}
            </div>
          </>
        }
      >
        {added ? (
          <div className="flex items-center gap-3 pb-4 pt-2">
            {added.image && (
              <Image
                src={cldUrl(added.image, 160, { square: true })}
                alt=""
                width={64}
                height={64}
                unoptimized
                className="size-16 rounded-xl object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <b className="block text-sm text-ink">{added.name}</b>
              <span className="text-[13px] text-ink-2">{added.detail}</span>
            </div>
            <b className="text-sm text-ink">{added.price}</b>
          </div>
        ) : (
          <p className="pb-4 pt-2 text-sm text-ink-2">
            {count ? t("co.waiting", { n: count }) : t("co.empty")}
          </p>
        )}
      </BottomSheet>
    </CartUIContext.Provider>
  );
}

export const useCartUI = () => {
  const ctx = useContext(CartUIContext);
  if (!ctx) throw new Error("useCartUI must be used within CartUIProvider");
  return ctx;
};
