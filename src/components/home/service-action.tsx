"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import LoginGate from "@/components/site/login-gate";
import { useT } from "@/context/LanguageContext";
import type { MessageKey } from "@/lib/i18n/messages";

/**
 * Review BO 19 Des (P1-1): Services tiles that need an account (hotel, pick-up).
 * Grooming on the landing opens WhatsApp directly, without this gate.
 * Logged out → the log-in sheet (with a WhatsApp fallback so nobody is
 * blocked from booking). Logged in → WhatsApp, until the in-app booking
 * (/book, Fase 4) exists; then only `waHref` changes to the booking page.
 */
export default function ServiceAction({
  waHref,
  appHref,
  gateTitle,
  className,
  children,
}: {
  waHref: string;
  /** in-app page for logged-in pawrents (e.g. /hotel); WhatsApp otherwise */
  appHref?: string;
  gateTitle: MessageKey;
  className?: string;
  children: React.ReactNode;
}) {
  const { status } = useSession();
  const t = useT();
  const [open, setOpen] = useState(false);

  if (status === "authenticated" && appHref) {
    return (
      <Link href={appHref} data-fab-avoid className={className}>
        {children}
      </Link>
    );
  }
  if (status === "authenticated") {
    return (
      <a href={waHref} target="_blank" rel="noopener" data-fab-avoid className={className}>
        {children}
      </a>
    );
  }

  return (
    <>
      <button type="button" data-fab-avoid onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <LoginGate open={open} onClose={() => setOpen(false)} title={t(gateTitle)} body={t("svc.gate.body")}>
        <a
          href={waHref}
          target="_blank"
          rel="noopener"
          onClick={() => setOpen(false)}
          className="mt-1 flex min-h-11 items-center justify-center text-sm font-bold text-coral-dark underline underline-offset-4"
        >
          {t("svc.gate.wa")}
        </a>
      </LoginGate>
    </>
  );
}
