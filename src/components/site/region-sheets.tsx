"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/site/bottom-sheet";
import { useCurrency } from "@/context/CurrencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { CURRENCY_LABEL, INTL_CURRENCIES, countryName, currencyForCountry, type Market } from "@/lib/region";
import type { TCurrency } from "@/lib/types/product";
import type { Lang } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

/** Radio-style option row used by both sheets (demo: `.opt`). */
function Option({
  on,
  onClick,
  icon,
  iconBg,
  title,
  sub,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  sub?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "mb-2.5 flex w-full items-center gap-3.5 rounded-[20px] border bg-white p-3.5 text-left",
        on ? "border-coral shadow-[0_0_0_3px_#F8DCD9]" : "border-line",
      )}
    >
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl text-2xl font-extrabold", iconBg)}>{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] text-ink">{title}</b>
        {sub && <span className="block text-xs font-medium text-ink-3">{sub}</span>}
      </span>
      <span className={cn("relative size-[22px] shrink-0 rounded-full border-2", on ? "border-coral" : "border-line")}>
        {on && <span className="absolute inset-[3px] rounded-full bg-coral" />}
      </span>
    </button>
  );
}

/** LL-020: "Where are you shopping from?" — market + currency. */
export function RegionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { region, setRegion, lockedCurrency } = useCurrency();
  const { t } = useLanguage();
  const router = useRouter();
  const [market, setMarket] = useState<Market>(region.market);
  const [currency, setCurrency] = useState<TCurrency>(region.currency);

  // reset the draft every time the sheet opens
  useEffect(() => {
    if (!open) return;
    setMarket(region.market);
    setCurrency(region.currency);
  }, [open, region.market, region.currency]);

  const pickMarket = (m: Market) => {
    setMarket(m);
    if (m === "ID") setCurrency("IDR");
    else if (currency === "IDR") {
      const detected = currencyForCountry(region.country);
      setCurrency(detected === "IDR" ? "USD" : detected);
    }
  };

  const save = () => {
    setRegion({ market, currency });
    onClose();
    // server-rendered parts (landing variant) follow the new cookie
    router.refresh();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("region.title")}
      labelledBy="region-sheet-title"
      desktop="modal"
      footer={
        <button type="button" onClick={save} className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white">
          {t("common.save")}
        </button>
      }
    >
      <p className="-mt-1 mb-3 text-[13px] text-ink-3">
        📍 {t("region.detected")}: <b className="text-ink">{countryName(region.country)}</b>
      </p>
      <div role="radiogroup" aria-label={t("region.title")}>
        <Option on={market === "ID"} onClick={() => pickMarket("ID")} icon="📍" iconBg="bg-[#F8DCD9]" title="Indonesia" sub={t("region.id.sub")} />
        <Option on={market === "INTL"} onClick={() => pickMarket("INTL")} icon="🌏" iconBg="bg-[#CFE3FF]" title="International" sub={t("region.intl.sub")} />
      </div>
      <div className={cn("overflow-hidden transition-[max-height] duration-300", market === "INTL" ? "max-h-40" : "max-h-0")}>
        <p className="mb-2 mt-1 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("region.currency")}</p>
        <div role="radiogroup" className="flex rounded-2xl border border-line bg-white p-1">
          {INTL_CURRENCIES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={currency === c}
              onClick={() => setCurrency(c)}
              className={cn("h-11 flex-1 rounded-xl text-sm font-bold", currency === c ? "bg-ink text-white" : "text-ink-3")}
            >
              {CURRENCY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>
      {lockedCurrency && (
        <p className="mt-3 rounded-2xl bg-cream px-3 py-2.5 text-[13px] font-semibold text-ink-2">
          🔒 {t("region.resellerLocked", { currency: CURRENCY_LABEL[lockedCurrency] })}
        </p>
      )}
    </BottomSheet>
  );
}

/** LL-021: language sheet. Market and currency stay as they are. */
export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, setLang, t } = useLanguage();
  const router = useRouter();
  const [draft, setDraft] = useState<Lang>(lang);

  useEffect(() => {
    if (open) setDraft(lang);
  }, [open, lang]);

  const save = () => {
    setLang(draft);
    onClose();
    router.refresh();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("lang.title")}
      labelledBy="lang-sheet-title"
      desktop="modal"
      footer={
        <button type="button" onClick={save} className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white">
          {t("common.save")}
        </button>
      }
    >
      <div role="radiogroup" aria-label={t("lang.title")}>
        <Option on={draft === "id"} onClick={() => setDraft("id")} icon={<span className="text-[15px]">ID</span>} iconBg="bg-[#F8DCD9]" title="Bahasa Indonesia" />
        <Option on={draft === "en"} onClick={() => setDraft("en")} icon={<span className="text-[15px]">EN</span>} iconBg="bg-[#CFE3FF]" title="English" />
      </div>
    </BottomSheet>
  );
}
