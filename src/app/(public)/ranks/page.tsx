import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Leaderboard", robots: { index: false } };

/**
 * Ranks tab (design `lb`). The boards need the paw-points ledger, which comes
 * with the Buloo link; until then this says so instead of a 404 or fake data.
 */
export default async function RanksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login?callbackUrl=/ranks");
  const t = await getT();
  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pb-12 pt-10 text-center">
      <p className="text-6xl">🏆</p>
      <h1 className="mt-3 font-display text-[28px] font-extrabold text-ink">{t("ranks.title")}</h1>
      <span className="mt-2 inline-flex rounded-full bg-[#FFE3A6] px-3 py-1 text-xs font-extrabold text-[#7a5200]">{t("ranks.soon")}</span>
      <p className="mx-auto mt-3 max-w-[340px] text-sm text-ink-2">{t("ranks.body")}</p>
      <p className="mx-auto mt-4 max-w-[340px] rounded-2xl bg-white p-3 text-xs text-ink-3">{t("ranks.privacy")}</p>
      <Link href="/pets" className="mt-6 flex h-12 items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white">
        {t("pets.title")}
      </Link>
    </div>
  );
}
