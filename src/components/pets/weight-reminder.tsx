"use client";

import Link from "next/link";
import { Scale } from "lucide-react";
import { useT } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/**
 * Small nudge for a pet without a weight. The pet is already in Buloo
 * (BO 26 Dec 2026), but the salon needs the weight for the grooming size and
 * price. Either a link (pet card on /pets → the edit form) or a button (pet page).
 */
export default function WeightReminder({
  name,
  href,
  onClick,
  className,
}: {
  name: string;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const t = useT();
  const cta = "shrink-0 rounded-full bg-ink px-3 py-1.5 text-xs font-extrabold text-white";
  return (
    <div role="note" className={cn("flex items-center gap-2.5 rounded-2xl bg-[#FFF7E6] px-3 py-2.5", className)}>
      <Scale className="size-4 shrink-0 text-[#B7791F]" aria-hidden />
      <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink">{t("pets.weightMissing", { name })}</p>
      {href ? (
        <Link href={href} className={cta}>
          {t("pets.weightMissingCta")}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cta}>
          {t("pets.weightMissingCta")}
        </button>
      )}
    </div>
  );
}
