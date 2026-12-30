"use client";
import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { WA_RESELLER, WA_RETAIL, waLink } from "@/lib/helpers/storefront";

/**
 * WhatsAppButton (UI-011): 48px, retail number, prefilled message.
 * Position comes from CSS (.pw-wa in globals.css): 18px from the bottom,
 * 92px above the sticky buy bar on phone/tablet, hidden while a sheet is open.
 * On product pages the message names the product (read from [data-wa-product]).
 */
export default function FloatingButtonWA() {
  const pathname = usePathname();
  const isReseller = pathname?.startsWith("/reseller");
  const ref = useRef<HTMLButtonElement>(null);

  // Home on phones: step aside while the bubble would cover something tappable
  // (landing mockup, 28 Dec 2026). Elements opt in with data-fab-avoid.
  useEffect(() => {
    if (pathname !== "/") return;
    const phone = window.matchMedia("(max-width: 767px)");
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const right = el.offsetLeft;
      const top = el.offsetTop;
      const bottom = top + el.offsetHeight;
      const away =
        phone.matches &&
        Array.from(document.querySelectorAll("main [data-fab-avoid]")).some((n) => {
          const r = n.getBoundingClientRect();
          return r.width > 0 && r.bottom > top - 8 && r.top < bottom + 8 && r.right > right - 8;
        });
      el.toggleAttribute("data-away", away);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    const button = ref.current;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      button?.removeAttribute("data-away");
    };
  }, [pathname]);

  const open = () => {
    const product = document.querySelector<HTMLElement>("[data-wa-product]")?.dataset.waProduct;
    const text = product
      ? `Hi Pawship, I'm asking about ${product}`
      : isReseller
        ? "Hi Pawship, I'm interested in the reseller program"
        : "Hi Pawship, I'd like to ask about your products";
    window.open(waLink(text, isReseller ? WA_RESELLER : WA_RETAIL), "_blank", "noopener");
  };

  // one pet's page: the bubble sat on top of "Edit"
  if (pathname && /^\/pets\/[^/]+$/.test(pathname)) return null;

  return (
    <button
      ref={ref}
      type="button"
      onClick={open}
      aria-label="Chat on WhatsApp"
      className="pw-wa fixed right-3.5 z-40 grid size-12 place-items-center rounded-full bg-[#25D366] shadow-[0_6px_16px_rgba(0,0,0,.18)] transition duration-200 data-[away]:invisible data-[away]:translate-x-20 data-[away]:opacity-0 lg:right-6"
    >
      <svg viewBox="0 0 24 24" className="size-6 fill-white" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z" />
      </svg>
    </button>
  );
}
