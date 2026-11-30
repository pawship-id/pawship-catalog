"use client";

import { SIZE_GUIDE_NECK_CM, SIZE_HOW_TO } from "@/lib/data/size-guide";
import { cn } from "@/lib/utils";

/**
 * SizeGuide (UI-008): real HTML table Size | Neck (cm), the chosen size
 * highlighted, and one short how-to. Pass `sizes` to show only the sizes a
 * product actually has.
 */
export default function SizeGuide({
  selected,
  sizes,
  onPick,
}: {
  selected?: string;
  sizes?: string[];
  /** Tapping a row picks that size (product page sheet). */
  onPick?: (size: string) => void;
}) {
  const want = sizes?.map((s) => s.toUpperCase());
  const rows = SIZE_GUIDE_NECK_CM.filter((r) => !want?.length || want.includes(r.size));
  const list = rows.length ? rows : SIZE_GUIDE_NECK_CM;

  return (
    <div>
      <table className="w-full border-separate border-spacing-y-1.5 text-sm">
        <thead>
          <tr>
            <th scope="col" className="px-3 text-left text-xs font-semibold text-ink-3">Size</th>
            <th scope="col" className="px-3 text-right text-xs font-semibold text-ink-3">Neck (cm)</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const on = selected?.toUpperCase() === r.size;
            return (
              <tr
                key={r.size}
                aria-current={on || undefined}
                onClick={onPick ? () => onPick(r.size) : undefined}
                className={onPick ? "cursor-pointer" : undefined}
              >
                <td className={cn("rounded-l-[10px] px-3 py-2.5 font-semibold", on ? "bg-coral text-white" : "bg-[#FBF5F2] text-ink")}>{r.size}</td>
                <td className={cn("rounded-r-[10px] px-3 py-2.5 text-right font-semibold", on ? "bg-coral text-white" : "bg-[#FBF5F2] text-ink")}>{r.neck}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-2.5 flex items-center gap-3 rounded-[14px] bg-blush p-3 text-[13px] leading-[1.4] text-ink-2">
        <svg viewBox="0 0 40 40" className="size-10 shrink-0" aria-hidden>
          <circle cx="20" cy="20" r="19" fill="#fff" />
          <path d="M10 22c3-6 17-6 20 0" stroke="#D9655F" strokeWidth="2.2" fill="none" strokeDasharray="3 3" className="pw-boil" />
          <circle cx="20" cy="15" r="5" fill="#E9C9B8" />
        </svg>
        {SIZE_HOW_TO}
      </div>
    </div>
  );
}
