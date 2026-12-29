"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/context/LanguageContext";
import { waLink } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/** quiet tries after the page opens; then it is up to the pawrent (button, WhatsApp) */
const AUTO_TRIES_MS = [2_000, 20_000, 45_000];

/**
 * The account is not linked to its Buloo customer yet, so the pets cannot be
 * read. Tries by itself, and never leaves the pawrent stuck: "Try again" and
 * WhatsApp (tes staging BO 28 Des 2026).
 */
export default function NotLinkedCard({ className }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);

  const tryNow = useCallback(
    async (quiet: boolean) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      const res = await fetch("/api/public/pets/link", { method: "POST" })
        .then((r) => r.json())
        .catch(() => null);
      running.current = false;
      setBusy(false);
      if (res?.linked || res?.needsShop) router.refresh(); // the pets, or the card that says what the shop must fix
      else if (!quiet) setFailed(true);
    },
    [router],
  );

  useEffect(() => {
    const ids = AUTO_TRIES_MS.map((ms) => setTimeout(() => tryNow(true), ms));
    return () => ids.forEach(clearTimeout);
  }, [tryNow]);

  return (
    <div role="status" className={cn("rounded-3xl border border-dashed border-line bg-white p-6 text-center", className)}>
      <p className="text-4xl" aria-hidden>🐾</p>
      <p className="mt-2 text-sm text-ink-2">{t(failed && !busy ? "pets.link.failed" : "pets.link.body")}</p>
      <button
        type="button"
        onClick={() => tryNow(false)}
        disabled={busy}
        className="mt-4 h-12 rounded-full bg-coral px-6 text-[15px] font-extrabold text-white disabled:opacity-60"
      >
        {t(busy ? "pets.link.busy" : "pets.link.retry")}
      </button>
      <a
        href={waLink(t("pets.link.waText"))}
        target="_blank"
        rel="noopener noreferrer"
        className="mx-auto mt-1 flex min-h-11 w-max items-center text-sm font-bold text-coral-dark underline underline-offset-4"
      >
        {t("buloo.link.cta")}
      </a>
    </div>
  );
}
