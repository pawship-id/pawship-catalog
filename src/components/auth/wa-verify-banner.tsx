"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import BottomSheet from "@/components/site/bottom-sheet";
import { WaStep } from "@/components/auth/login-flow";
import { useT } from "@/context/LanguageContext";
import { WA_VERIFICATION } from "@/lib/auth-config";

/**
 * LL-051: reminder for customers who skipped WhatsApp verification.
 * Opens the same WhatsApp step as the login page, in a sheet.
 */
export default function WaVerifyBanner({ phone }: { phone: string }) {
  const t = useT();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  if (!WA_VERIFICATION || !session?.user || session.user.phoneVerified || session.user.role === "admin") return null;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[20px] bg-[#DCF8C6] p-3.5">
        <span className="text-xl">💬</span>
        <p className="min-w-0 flex-1 text-sm font-semibold text-ink">{t("profile.waBanner")}</p>
        <button type="button" onClick={() => setOpen(true)} className="h-11 rounded-full bg-[#1F7A4D] px-4 text-[13px] font-extrabold text-white">
          {t("profile.waCta")}
        </button>
      </div>
      <BottomSheet open={open} onClose={() => setOpen(false)} desktop="modal" labelledBy="wa-sheet">
        {open && <WaStep phone={phone} onDone={() => setOpen(false)} onSkip={() => setOpen(false)} />}
      </BottomSheet>
    </>
  );
}
