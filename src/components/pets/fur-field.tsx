"use client";

import { useT } from "@/context/LanguageContext";
import { FUR_TYPES, type FurType } from "@/lib/pets";
import { cn } from "@/lib/utils";

/** Coat type: short / long. Optional; tapping the chosen one again clears it. */
export default function FurField({ value, onChange, labelClass }: { value: FurType | ""; onChange: (v: FurType | "") => void; labelClass: string }) {
  const t = useT();
  return (
    <div role="group" aria-labelledby="fur-label">
      <span id="fur-label" className={labelClass}>{t("pets.furOpt")}</span>
      <div className="grid grid-cols-2 gap-2">
        {FUR_TYPES.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={value === k}
            onClick={() => onChange(value === k ? "" : k)}
            className={cn("h-11 rounded-2xl border text-sm font-bold", value === k ? "border-coral bg-blush" : "border-line bg-white text-ink-2")}
          >
            {t(`pets.fur.${k}`)}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-ink-3">{t("pets.furHint")}</p>
    </div>
  );
}
