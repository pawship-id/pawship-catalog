"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft } from "lucide-react";
import PetAvatar from "./pet-avatar";
import { useLanguage } from "@/context/LanguageContext";
import { carePlanFor, hotelProblem, nightsBetween, surabayaDay, type HotelProblem } from "@/lib/hotel";
import { STORE_BRANCHES } from "@/lib/data/stores";
import type { MessageKey } from "@/lib/i18n/messages";
import { BOOKING_WA } from "@/lib/data/services";
import { waLink } from "@/lib/helpers/storefront";
import type { PetView } from "@/lib/pets";
import { cn } from "@/lib/utils";

const PROBLEM: Record<HotelProblem, MessageKey> = {
  pick_pet: "hotel.pickPet",
  pick_branch: "hotel.pickBranch",
  bad_dates: "hotel.badDates",
  past_date: "hotel.pastDate",
  too_long: "hotel.tooLong",
};

const INPUT = "h-12 w-full rounded-2xl border border-line bg-white px-3 text-[15px] outline-none focus:border-coral focus:ring-4 focus:ring-coral/15";

/**
 * Hotel request (design `hotel` → `hotelok`): pick pets, branch, dates, the care plan
 * comes from their profiles, price is confirmed by the team on WhatsApp.
 */
export default function HotelRequestForm({ pets }: { pets: PetView[] }) {
  const { t, lang } = useLanguage();
  const today = surabayaDay();
  const [picked, setPicked] = useState<string[]>(pets.length === 1 ? [pets[0]._id] : []);
  const [branch, setBranch] = useState<string>("");
  const [checkIn, setCheckIn] = useState(surabayaDay(1));
  const [checkOut, setCheckOut] = useState(surabayaDay(4));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ ref: string; petNames: string[] } | null>(null);

  const chosen = pets.filter((p) => picked.includes(p._id));
  const care = useMemo(() => carePlanFor(chosen, lang), [chosen, lang]);
  const nights = nightsBetween(checkIn, checkOut);
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
  const problem = hotelProblem({ pets: picked.length, branch, checkIn, checkOut }, today);
  const dateProblem = problem === "past_date" || problem === "bad_dates" || problem === "too_long";
  const branchName = STORE_BRANCHES.find((b) => b.key === branch)?.name || "";
  const datesText = `${fmt(checkIn)} – ${fmt(checkOut)}`;

  const submit = async () => {
    setError("");
    if (problem) return setError(t(PROBLEM[problem]));
    setBusy(true);
    const res = await fetch("/api/public/hotel-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ petIds: picked, branch, checkIn, checkOut, notes }),
    }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok || !body?.success) return setError(t(PROBLEM[body?.code as HotelProblem] || "pets.err"));
    setDone(body.data);
  };

  if (!pets.length) {
    return (
      <Shell t={t}>
        <p className="rounded-3xl border border-dashed border-line bg-white p-6 text-center text-sm text-ink-2">{t("hotel.noPets")}</p>
        <Link href="/pets" className="mt-4 flex h-12 items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white">
          {t("pets.add")}
        </Link>
      </Shell>
    );
  }

  if (done) {
    const names = done.petNames.join(" & ");
    const wa = waLink(t("hotel.waMsg", { ref: done.ref, pets: names, branch: branchName, dates: datesText }), BOOKING_WA);
    return (
      <div className="mx-auto w-full max-w-[480px] px-4 pb-12 pt-10 text-center">
        <p className="text-6xl">🏨</p>
        <h1 className="mt-3 font-display text-[28px] font-extrabold text-ink">{t("hotel.okTitle")}</h1>
        <p className="mx-auto mt-2 max-w-[320px] text-sm text-ink-2">{t("hotel.okBody", { pets: names, branch: branchName, dates: datesText })}</p>
        <span className="mt-4 inline-flex rounded-full bg-[#FFE3A6] px-4 py-2 text-[13px] font-extrabold text-[#7a5200]">{t("hotel.waiting")}</span>
        <p className="mt-2 text-xs text-ink-3">#{done.ref}</p>
        <a href={wa} target="_blank" rel="noopener" className="mt-6 flex h-12 items-center justify-center rounded-full bg-[#25D366] text-[15px] font-extrabold text-white">
          {t("hotel.waFaster")}
        </a>
        <Link href="/" className="mt-2 flex min-h-11 items-center justify-center text-sm font-bold text-coral-dark">
          {t("nav.home")}
        </Link>
      </div>
    );
  }

  return (
    <Shell t={t}>
      <h2 className="mb-2 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("hotel.who")}</h2>
      <div className="grid gap-2">
        {pets.map((p) => {
          const on = picked.includes(p._id);
          return (
            <button
              key={p._id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => setPicked((x) => (on ? x.filter((i) => i !== p._id) : [...x, p._id]))}
              className={cn("flex items-center gap-3 rounded-[20px] border bg-white p-3 text-left", on ? "border-coral" : "border-line")}
            >
              <PetAvatar pet={p} size={44} />
              <span className="min-w-0 flex-1">
                <b className="block text-[15px] text-ink">{p.name}</b>
                <span className="block text-xs text-ink-3">{[p.breed, p.size].filter(Boolean).join(" · ")}</span>
              </span>
              <span className={cn("grid size-6 place-items-center rounded-full border-2", on ? "border-coral bg-coral text-white" : "border-line")}>
                {on && <Check className="size-4" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>

            <h2 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("hotel.where")}</h2>
      <div role="radiogroup" aria-label={t("hotel.where")} className="grid grid-cols-2 gap-2">
        {STORE_BRANCHES.map((b) => (
          <button
            key={b.key}
            type="button"
            role="radio"
            aria-checked={branch === b.key}
            onClick={() => setBranch(b.key)}
            className={cn("rounded-[20px] border bg-white p-3 text-left", branch === b.key ? "border-coral ring-1 ring-coral" : "border-line")}
          >
            <b className="block text-[15px] text-ink">{b.name}</b>
            <span className="block text-xs text-ink-3">{b.address}</span>
          </button>
        ))}
      </div>

      <h2 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("hotel.dates")}</h2>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-xs font-bold text-ink-2">
          {t("hotel.in")}
          <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={cn(INPUT, "mt-1")} />
        </label>
        <label className="min-w-0 text-xs font-bold text-ink-2">
          {t("hotel.out")}
          <input type="date" min={checkIn > today ? checkIn : today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={cn(INPUT, "mt-1")} />
        </label>
      </div>
      {dateProblem ? (
        <p role="alert" className="mt-1.5 text-[13px] font-semibold text-coral-dark">{t(PROBLEM[problem])}</p>
      ) : (
        nights > 0 && <p className="mt-1.5 text-[13px] font-bold text-ink">{nights === 1 ? t("hotel.night1") : t("hotel.nights", { n: nights })}</p>
      )}

      <h2 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("hotel.care")}</h2>
      <ul className="grid gap-1.5 rounded-3xl border border-line bg-white p-3.5 text-[13px] text-ink">
        {care.length ? care.map((c, i) => (
          <li key={i} className="flex gap-2"><span aria-hidden>{c.icon}</span>{c.text}</li>
        )) : <li className="text-ink-3">{t("hotel.careEmpty")}</li>}
        <li className="flex gap-2 text-ink-2">{t("hotel.carePhotos")}</li>
      </ul>

      <label htmlFor="hotel-notes" className="mb-1.5 mt-5 block text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t("hotel.notes")}</label>
      <textarea id="hotel-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(INPUT, "h-auto py-3")} />

      <div className="mt-5 flex items-center justify-between rounded-2xl bg-cream px-4 py-3 text-sm">
        <span className="text-ink-2">{t("hotel.price")}</span>
        <b className="text-ink">{t("hotel.priceVal")}</b>
      </div>
      {error && <p role="alert" className="mt-3 text-[13px] font-semibold text-coral-dark">{error}</p>}
      {problem && !dateProblem && <p className="mt-3 text-[13px] font-semibold text-ink-2">{t(PROBLEM[problem])}</p>}
      <button type="button" onClick={submit} disabled={busy || !!problem} className="mt-4 h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-60">
        {t(busy ? "common.sending" : "hotel.send")}
      </button>
    </Shell>
  );
}

function Shell({ t, children }: { t: ReturnType<typeof useLanguage>["t"]; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[560px] px-4 pb-10 pt-3">
      <Link href="/" className="-ml-1 inline-flex h-11 items-center gap-1 px-1 text-sm font-bold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" strokeWidth={2.4} aria-hidden />
        {t("nav.home")}
      </Link>
      <h1 className="mb-4 mt-1 font-display text-[28px] font-extrabold tracking-[-.01em] text-ink">{t("hotel.title")}</h1>
      {children}
    </div>
  );
}
