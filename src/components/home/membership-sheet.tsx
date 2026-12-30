"use client";

import { useCallback, useState } from "react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { MEMBERSHIP_PLANS } from "@/lib/data/services";
import { cn } from "@/lib/utils";

/** Services → Membership: compare the three plans, then ask on WhatsApp. */
export default function MembershipSheet({ waHref, className, children }: { waHref: string; className?: string; children: React.ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" data-fab-avoid onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <BottomSheet
        open={open}
        onClose={close}
        title={t("home.mem.title")}
        labelledBy="membership-title"
        desktop="modal"
        footer={
          <a
            href={waHref}
            target="_blank"
            rel="noopener"
            className="flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white"
          >
            {t("home.mem.cta")}
          </a>
        }
      >
        <p className="mb-3 text-[13px] text-ink-3">{t("home.mem.sub")}</p>
        <div className="grid gap-2.5">
          {MEMBERSHIP_PLANS.map((p) => (
            <div key={p.name} className={cn("flex items-center gap-3 rounded-[20px] border bg-white p-3.5", p.popular ? "border-coral" : "border-line")}>
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-[14px] text-2xl", p.iconBg)}>{p.icon}</span>
              <span className="min-w-0 flex-1">
                {p.popular && (
                  <span className="mb-1 inline-block rounded-full bg-butter px-2 py-0.5 text-[11px] font-bold text-ink">{t("home.mem.popular")}</span>
                )}
                <b className="block text-sm text-ink">{p.name}</b>
                <span className="block text-xs text-ink-3">{t(p.perksKey)}</span>
              </span>
              <b className="shrink-0 text-[13px] text-ink">{p.price}</b>
            </div>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
