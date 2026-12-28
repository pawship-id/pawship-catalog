import Link from "next/link";
import { getT } from "@/lib/i18n/server";

/** LL-046: BULOO_DATA_SOURCE=buloo, Buloo cannot be read and nothing is cached. */
export default async function PetsUnavailable() {
  const t = await getT();
  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-8">
      <div role="status" className="rounded-3xl border border-line bg-white p-6 text-center">
        <p className="text-4xl">🐾</p>
        <p className="mt-2 text-sm text-ink-2">{t("pets.unavailable")}</p>
        <Link href="/pets" className="mt-4 inline-flex h-11 items-center rounded-full bg-coral px-5 text-sm font-extrabold text-white">
          {t("pets.title")}
        </Link>
      </div>
    </div>
  );
}
