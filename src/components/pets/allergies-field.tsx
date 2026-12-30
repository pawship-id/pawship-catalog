"use client";

import { Plus, X } from "lucide-react";
import { useT } from "@/context/LanguageContext";
import { MAX_ALLERGIES, type AllergySeverity, type PetView } from "@/lib/pets";
import { cn } from "@/lib/utils";

/** `severity: ""` = not chosen yet: the pawrent must choose, we never guess "mild". */
export type AllergyRow = { name: string; severity: AllergySeverity | "" };

export const allergyRows = (pet: PetView): AllergyRow[] =>
  (pet.allergies || []).map((name) => ({ name, severity: pet.severeAllergies?.includes(name) ? "severe" : "mild" }));

/** What the API gets. "sapi, ayam" typed in one row = two allergies of the same level. */
export const allergyPatch = (rows: AllergyRow[]): AllergyRow[] =>
  rows.flatMap((r) => r.name.split(",").map((n) => ({ name: n.trim(), severity: r.severity }))).filter((r) => r.name);

/** Allergies, each with how bad it is: a severe one is a red warning for the staff at booking. */
export default function AllergiesField({ rows, onChange, inputClass }: { rows: AllergyRow[]; onChange: (rows: AllergyRow[]) => void; inputClass: string }) {
  const t = useT();
  const edit = (i: number, part: Partial<AllergyRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...part } : r)));
  return (
    <div role="group" aria-label={t("pets.allergies")} className="grid gap-2">
      {rows.map((r, i) => (
        <div key={i} className="rounded-2xl border border-line bg-cream p-3">
          <div className="flex items-center gap-1">
            <input aria-label={t("pets.allergyName")} className={inputClass} maxLength={120} placeholder={t("pets.allergyPh")} value={r.name} onChange={(e) => edit(i, { name: e.target.value })} />
            <button type="button" aria-label={t("pets.removeAllergy", { name: r.name })} onClick={() => onChange(rows.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center text-ink-3">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <div role="group" aria-label={t("pets.allergyLevel", { name: r.name })} className="mt-2 grid grid-cols-2 gap-2">
            {(["mild", "severe"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={r.severity === s}
                onClick={() => edit(i, { severity: s })}
                className={cn("h-11 rounded-2xl border text-sm font-bold", r.severity === s ? "border-coral bg-blush text-ink" : "border-line bg-white text-ink-2")}
              >
                {t(s === "mild" ? "pets.allergy.mild" : "pets.allergy.severe")}
              </button>
            ))}
          </div>
        </div>
      ))}
      {rows.length < MAX_ALLERGIES && (
        <button type="button" onClick={() => onChange([...rows, { name: "", severity: "" }])} className="flex h-11 items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-sm font-bold text-coral-dark">
          <Plus className="size-4" aria-hidden /> {t("pets.addAllergy")}
        </button>
      )}
      {rows.length > 0 && <p className="text-xs text-ink-3">{t("pets.allergyHint")}</p>}
    </div>
  );
}
