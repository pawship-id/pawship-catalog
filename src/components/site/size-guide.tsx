"use client";

import { useT } from "@/context/LanguageContext";
import { SIZE_GUIDE_NECK_CM } from "@/lib/data/size-guide";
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
  const t = useT();
  const want = sizes?.map((s) => s.toUpperCase());
  const rows = SIZE_GUIDE_NECK_CM.filter((r) => !want?.length || want.includes(r.size));
  const list = rows.length ? rows : SIZE_GUIDE_NECK_CM;

  return (
    <div>
      <div className="overflow-hidden rounded-[14px] border border-[#EADFDC] bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-[#F5ECEA]">
              <th scope="col" className="px-4 py-2 text-left text-xs font-semibold text-ink-3">{t("cat.size")}</th>
              <th scope="col" className="px-4 py-2 text-right text-xs font-semibold text-ink-3">{t("size.neck")}</th>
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
                  className={cn("border-t border-[#EADFDC]", on && "bg-[#FCE9E4]", onPick && "cursor-pointer hover:bg-[#FBF5F2]")}
                >
                  <td className={cn("px-4 py-2 text-ink", on && "font-bold text-coral-dark")}>{r.size}</td>
                  <td className={cn("px-4 py-2 text-right font-bold text-ink", on && "text-coral-dark")}>{r.neck}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 px-1 text-[13px] font-medium leading-[1.45] text-ink">📏 {t("size.how")}</p>
    </div>
  );
}
