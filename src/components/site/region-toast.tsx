"use client";

import { useEffect, useState } from "react";
import { useCurrency } from "@/context/CurrencyContext";
import { useT } from "@/context/LanguageContext";
import { countryName } from "@/lib/region";
import { CURRENCY_LABEL } from "@/lib/region";
import { cn } from "@/lib/utils";

const AUTO_COOKIE = "pw_region_auto";

/**
 * LL-002: "You are in Indonesia · prices in Rp" — once, on the visit where
 * middleware detected the region (it sets a short-lived `pw_region_auto`
 * cookie). Hidden again after ~2.5s; never shown after a reload.
 */
export default function RegionToast() {
  const { region } = useCurrency();
  const t = useT();
  const [show, setShow] = useState(false);

  useEffect(() => {
    // wait while the country is still a guess; the browser corrects it first
    if (region.source === "f") return;
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${AUTO_COOKIE}=`))) return;
    document.cookie = `${AUTO_COOKIE}=; path=/; max-age=0`;
    setShow(true);
    const id = setTimeout(() => setShow(false), 2600);
    return () => clearTimeout(id);
  }, [region.source]);

  const html =
    region.market === "ID"
      ? t("region.toast.id")
      : t("region.toast.intl", { country: countryName(region.country), currency: CURRENCY_LABEL[region.currency] });

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-x-4 top-[68px] z-[60] mx-auto flex max-w-[420px] items-center gap-2.5 rounded-[18px] bg-ink px-3.5 py-3 text-[13px] font-semibold text-white shadow-lg transition-[transform,visibility] duration-300 ease-[steps(4)]",
        show ? "visible translate-y-0" : "pointer-events-none invisible -translate-y-[calc(100%+80px)]",
      )}
    >
      <span className="text-xl">📍</span>
      {/* text is our own dictionary string (bold tag only) */}
      <span dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
