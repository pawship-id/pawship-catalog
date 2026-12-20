import type { PetView } from "@/lib/pets";

/** Care plan lines from the pets' profiles (food, allergies, meds): shared by the form and the API. */
export const carePlanFor = (pets: Pick<PetView, "name" | "food" | "allergies" | "meds">[]) => {
  const lines: { icon: string; text: string }[] = [];
  for (const p of pets) {
    const meal = [p.food?.main, p.food?.portion, (p.food?.times || []).join(" & ")].filter(Boolean).join(", ");
    if (meal) lines.push({ icon: "🥣", text: `${p.name}: ${meal}` });
    if (p.allergies?.length) lines.push({ icon: "⚠️", text: `${p.name}: no ${p.allergies.join(", ")}` });
    if (p.meds) lines.push({ icon: "💧", text: `${p.name}: ${p.meds}` });
  }
  return lines;
};

export const nightsBetween = (checkIn: string, checkOut: string) => {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : 0;
};
