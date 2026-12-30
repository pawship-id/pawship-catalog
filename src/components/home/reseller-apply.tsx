"use client";

import { useCallback, useId, useState } from "react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import type { MessageKey } from "@/lib/i18n/messages";
import { waLink, WA_RESELLER } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

const COUNTRIES = ["Hong Kong", "Singapore", "Malaysia", "Taiwan", "Australia"];
const ORDERS: { icon: string; name: MessageKey; sub: MessageKey; qty?: string }[] = [
  { icon: "🎀", name: "home.apply.starter", sub: "home.apply.starterSub", qty: "10–34 pcs" },
  { icon: "🏷️", name: "home.apply.label", sub: "home.apply.labelSub", qty: "35+ pcs" },
  { icon: "💬", name: "home.apply.unsure", sub: "home.apply.unsureSub" },
];
const BTN = "flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-45";

/** "Ask for reseller prices": shop + country → first order → prefilled WhatsApp message. */
export default function ResellerApply({ className, children }: { className?: string; children: React.ReactNode }) {
  const t = useT();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [shop, setShop] = useState("");
  const [country, setCountry] = useState("");
  const [order, setOrder] = useState<number | null>(null);
  const close = useCallback(() => setOpen(false), []);

  const other = t("home.apply.other");
  const picked = order === null ? null : ORDERS[order];
  const message = [
    t("home.apply.wa"),
    shop.trim() && `${t("home.apply.shop")}: ${shop.trim()}`,
    `${t("home.apply.country")}: ${country}`,
    picked && `${t("home.apply.order")}: ${t(picked.name)}${picked.qty ? ` (${picked.qty})` : ""}`,
  ]
    .filter(Boolean)
    .join("\n");

  const footer =
    step === 3 ? (
      <a href={waLink(message, WA_RESELLER)} target="_blank" rel="noopener" onClick={close} className={BTN}>
        {t("home.apply.send")}
      </a>
    ) : (
      <button type="button" disabled={step === 1 ? !country : order === null} onClick={() => setStep(step + 1)} className={BTN}>
        {t("home.apply.next")}
      </button>
    );

  return (
    <>
      <button
        type="button"
        data-fab-avoid
        onClick={() => {
          setStep(1);
          setOpen(true);
        }}
        className={className}
      >
        {children}
      </button>
      <BottomSheet
        open={open}
        onClose={close}
        labelledBy={titleId}
        desktop="modal"
        title={t(step === 1 ? "home.apply.t1" : step === 2 ? "home.apply.t2" : "home.apply.t3")}
        eyebrow={
          <span className="flex min-h-6 items-center gap-2 text-xs font-bold text-ink-3">
            {step > 1 && (
              <button type="button" onClick={() => setStep(step - 1)} className="-my-2 min-h-11 pr-1 text-coral-dark">
                ‹ {t("common.back")}
              </button>
            )}
            {t("home.apply.step", { n: step })}
          </span>
        }
        footer={footer}
      >
        {step === 1 && (
          <>
            <label className="block text-[13px] font-bold text-ink">
              {t("home.apply.shop")}
              <input
                value={shop}
                onChange={(e) => setShop(e.target.value)}
                maxLength={80}
                autoComplete="organization"
                placeholder={t("home.apply.shopPh")}
                className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-white px-4 text-base font-medium text-ink"
              />
            </label>
            <p className="mb-2 mt-4 text-[13px] font-bold text-ink">{t("home.apply.country")}</p>
            <div className="grid grid-cols-3 gap-2">
              {[...COUNTRIES, other].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={country === c}
                  onClick={() => setCountry(c)}
                  className={cn("min-h-11 rounded-2xl border px-1 text-[13px] font-bold", country === c ? "border-ink bg-ink text-white" : "border-line bg-white text-ink")}
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <div className="grid gap-2.5">
            {ORDERS.map((o, i) => (
              <button
                key={o.name}
                type="button"
                aria-pressed={order === i}
                onClick={() => setOrder(i)}
                className={cn("flex w-full items-center gap-3 rounded-[20px] border p-3.5 text-left", order === i ? "border-coral bg-blush" : "border-line bg-white")}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-2xl">{o.icon}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-ink">{t(o.name)}</b>
                  <span className="block text-xs text-ink-3">{t(o.sub)}</span>
                </span>
                {o.qty && <b className="shrink-0 text-[13px] text-ink">{o.qty}</b>}
              </button>
            ))}
          </div>
        )}
        {step === 3 && (
          <>
            <p className="mb-2 text-xs text-ink-3">{t("home.apply.preview")}</p>
            <p className="whitespace-pre-line break-words rounded-2xl bg-[#DCF8C6] p-3.5 text-sm leading-relaxed text-ink">{message}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-3">{t("home.apply.reply")}</p>
          </>
        )}
      </BottomSheet>
    </>
  );
}
