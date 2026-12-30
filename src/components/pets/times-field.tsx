"use client";

import { Plus, X } from "lucide-react";
import { useT } from "@/context/LanguageContext";

/** A list of times, each picked with the phone's own clock, so "8 pagi" or "8.00" cannot be typed. */
export default function TimesField({
  id,
  label,
  values,
  max,
  suggest,
  onChange,
  inputClass,
}: {
  id: string;
  label: string;
  values: string[];
  max: number;
  /** what "Add time" starts with, by position */
  suggest: string[];
  onChange: (v: string[]) => void;
  inputClass: string;
}) {
  const t = useT();
  return (
    <div role="group" aria-label={label} className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
      {values.map((v, i) => (
        <div key={i} className="flex min-w-0 items-center gap-1">
          <input
            id={i === 0 ? id : undefined}
            type="time"
            aria-label={`${label} ${i + 1}`}
            className={inputClass}
            value={v}
            onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <button type="button" aria-label={t("pets.removeTime")} onClick={() => onChange(values.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center text-ink-3">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
      {values.length < max && (
        <button
          type="button"
          onClick={() => onChange([...values, suggest.find((s) => !values.includes(s)) ?? ""])}
          className="flex h-12 items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-sm font-bold text-coral-dark"
        >
          <Plus className="size-4" aria-hidden /> {t("pets.addTime")}
        </button>
      )}
    </div>
  );
}
