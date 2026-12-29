"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import PetAvatar from "./pet-avatar";
import AddPetSheet from "./add-pet-sheet";
import NotLinkedCard from "./not-linked-card";
import WeightReminder from "./weight-reminder";
import { useLanguage } from "@/context/LanguageContext";
import { ageText, profileScore, type PetView } from "@/lib/pets";

/**
 * /pets: every pet of the pawrent, each opening its own page; ＋ adds one.
 * LL-046 (BULOO_DATA_SOURCE=buloo): `unavailable` = Buloo could not be read;
 * `canAdd` = false while the account is not linked to its Buloo customer.
 */
export default function PetsList({
  pets,
  unavailable = false,
  canAdd = true,
  needsShop = false,
}: {
  pets: PetView[];
  unavailable?: boolean;
  canAdd?: boolean;
  /** BulooLinkCard above already says what to do */
  needsShop?: boolean;
}) {
  const { t, lang } = useLanguage();
  const [adding, setAdding] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-[28px] font-extrabold tracking-[-.01em] text-ink">{t("pets.title")}</h1>
        {canAdd && !unavailable && (
          <button type="button" onClick={() => setAdding(true)} className="h-11 rounded-full bg-coral px-4 text-sm font-extrabold text-white">
            {t("pets.addCta")}
          </button>
        )}
      </div>

      {unavailable ? (
        <div role="status" className="rounded-3xl border border-line bg-white p-6 text-center text-sm text-ink-2">
          {t("pets.unavailable")}
        </div>
      ) : !canAdd && pets.length === 0 ? (
        needsShop ? null : <NotLinkedCard />
      ) : pets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-white p-6 text-center">
          <p className="text-4xl">🐾</p>
          <p className="mt-2 text-sm text-ink-2">{t("pets.empty")}</p>
          <button type="button" onClick={() => setAdding(true)} className="mt-4 h-12 rounded-full bg-coral px-6 text-[15px] font-extrabold text-white">
            {t("pets.add")}
          </button>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {pets.map((p) => {
            const score = profileScore(p);
            const line = [p.breed, ageText(p.birthDate, lang), p.size && `size ${p.size}`].filter(Boolean).join(" · ");
            return (
              <li key={p._id}>
                <Link href={`/pets/${p._id}`} className="flex items-center gap-3 rounded-[22px] border border-line bg-white p-3.5 hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]">
                  <PetAvatar pet={p} size={56} />
                  <span className="min-w-0 flex-1">
                    <b className="block font-display text-lg font-extrabold text-ink">{p.name}</b>
                    {line && <span className="block truncate text-xs text-ink-3">{line}</span>}
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-blush">
                        <i className="block h-full rounded-full bg-coral" style={{ width: `${score.percent}%` }} />
                      </span>
                      <span className="text-[11px] font-bold text-ink-3">{t("pets.profile", { p: score.percent })}</span>
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-3" />
                </Link>
                {!p.weightKg && <WeightReminder name={p.name} href={`/pets/${p._id}?edit=weight`} className="mt-1.5" />}
              </li>
            );
          })}
        </ul>
      )}
      <AddPetSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
