import type { PetView } from "@/lib/pets";

/**
 * Care plan lines from the pets' profiles (food, allergies, meds): shared by the form and the API.
 * The API stores them in Bahasa: staff read them.
 */
export const carePlanFor = (pets: Pick<PetView, "name" | "food" | "allergies" | "severeAllergies" | "meds">[], lang: "en" | "id" = "id") => {
  const lines: { icon: string; text: string }[] = [];
  for (const p of pets) {
    const meal = [p.food?.main, p.food?.portion, (p.food?.times || []).join(" & ")].filter(Boolean).join(", ");
    if (meal) lines.push({ icon: "🥣", text: `${p.name}: ${meal}` });
    if (p.allergies?.length) {
      const names = p.allergies.map((a) => (p.severeAllergies?.includes(a) ? `${a} (${lang === "id" ? "berat" : "severe"})` : a)).join(", ");
      lines.push({ icon: "⚠️", text: `${p.name}: ${lang === "id" ? "alergi" : "allergic to"} ${names}` });
    }
    if (p.meds) lines.push({ icon: "💧", text: `${p.name}: ${p.meds}` });
  }
  return lines;
};

export const nightsBetween = (checkIn: string, checkOut: string) => {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : 0;
};

/** YYYY-MM-DD in Surabaya, `plusDays` later. The server runs on UTC, where it is still yesterday until 07.00 WIB. */
export const surabayaDay = (plusDays = 0, now = Date.now()) => new Date(now + 7 * 3600_000 + plusDays * 86400_000).toISOString().slice(0, 10);

export const HOTEL_MAX_NIGHTS = 60;
export type HotelProblem = "pick_pet" | "pick_branch" | "bad_dates" | "past_date" | "too_long";

/** What still has to be fixed before a request can be sent; null = ready. The form and the API use the same check. */
export function hotelProblem(r: { pets: number; branch?: string | null; checkIn: string; checkOut: string }, today = surabayaDay()): HotelProblem | null {
  if (!r.pets) return "pick_pet";
  if (!r.branch) return "pick_branch";
  const nights = nightsBetween(r.checkIn, r.checkOut);
  if (!r.checkIn || !r.checkOut) return "bad_dates";
  if (r.checkIn < today) return "past_date";
  if (nights < 1) return "bad_dates";
  if (nights > HOTEL_MAX_NIGHTS) return "too_long";
  return null;
}
