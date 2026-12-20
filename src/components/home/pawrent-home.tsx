import Link from "next/link";
import { ChevronRight } from "lucide-react";
import PetAvatar from "@/components/pets/pet-avatar";
import AddToHome from "@/components/home/add-to-home";
import { getMyPets } from "@/lib/data/pets";
import { getLang, getT } from "@/lib/i18n/server";
import { ageText, daysToBirthday, daysUntil, type PetView } from "@/lib/pets";

const WRAP = "mx-auto max-w-[1200px] px-4 lg:px-8";

/**
 * Logged-in Indonesia home, top part (design `home`, review BO P0-1): Hi + My
 * pets row, the first pet's day (meals, meds, vaccine due, birthday), Pawship
 * Hotel and "Shop for <pet>". Next up, membership quotas, stamps and points
 * come from Buloo and are added when it is linked.
 */
export default async function PawrentHome({ userId, name }: { userId: string; name?: string | null }) {
  const [pets, t, lang] = await Promise.all([getMyPets(userId), getT(), getLang()]);
  const first = (name || "").trim().split(/\s+/)[0];
  const main = pets[0];
  const fitPet = pets.find((p) => p.size);

  return (
    <section className={`${WRAP} mt-2`}>
      <h1 className="font-display text-[28px] font-extrabold tracking-[-.02em] text-ink lg:text-[34px]">{t("home.hi", { name: first || "pawrent" })}</h1>

      {/* setup: Add to home screen (reminders come later, they need push) */}
      <AddToHome />

      {/* my pets row */}
      <div className="-mx-1.5 mt-1.5 flex gap-3 overflow-x-auto px-1.5 pb-1 pt-1.5 [scrollbar-width:none]">
        {pets.map((p) => (
          <Link key={p._id} href={`/pets/${p._id}`} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
            <PetAvatar pet={p} size={60} className="ring-[3px] ring-coral ring-offset-2 ring-offset-cream" />
            <span className="w-full truncate text-xs font-bold text-ink">{p.name}</span>
          </Link>
        ))}
        <Link href="/pets" className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
          <span className="grid size-[60px] place-items-center rounded-full border-2 border-dashed border-line bg-white text-2xl text-ink-3">＋</span>
          <span className="text-xs font-bold text-ink-3">{t("pets.addCta").replace("＋ ", "")}</span>
        </Link>
      </div>

      {main && <PetDay pet={main} t={t} lang={lang} />}

      <div className="mt-3 grid gap-2.5 md:grid-cols-2">
        <Link href="/hotel" className="flex items-center gap-3 rounded-[20px] border border-line bg-white p-3.5 hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#CFE3FF] text-2xl">🏨</span>
          <span className="min-w-0 flex-1">
            <b className="block text-sm text-ink">{t("home.hotel.title")}</b>
            <span className="block text-xs text-ink-3">{t("home.hotel.sub")}</span>
          </span>
          <span className="rounded-full bg-ink px-3.5 py-2 text-xs font-extrabold text-white">{t("home.hotel.cta")}</span>
        </Link>
        {main && (
          <Link
            href={fitPet ? `/catalog?size=${encodeURIComponent(fitPet.size!)}` : `/pets/${main._id}`}
            className="flex items-center gap-3 rounded-[20px] border border-line bg-white p-3.5 hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#F9CFCB] text-2xl">👗</span>
            <span className="min-w-0 flex-1">
              <b className="block text-sm text-ink">{t("home.shopFor", { name: (fitPet || main).name })}</b>
              <span className="block text-xs text-ink-3">
                {fitPet ? t("home.shopForSub", { size: fitPet.size!, name: fitPet.name }) : t("home.shopForNoSize", { name: main.name })}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-ink-3" strokeWidth={2.4} aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

/** "Mochi's day": meals and meds from the profile, vaccine due, birthday countdown. */
function PetDay({ pet, t, lang }: { pet: PetView; t: Awaited<ReturnType<typeof getT>>; lang: "en" | "id" }) {
  const rows: { time?: string; text: string }[] = (pet.food?.times || []).map((time) => ({
    time,
    text: [pet.food?.main, pet.food?.portion].filter(Boolean).join(" · ") || t("pets.meal", { portion: pet.food?.portion || "" }),
  }));
  if (!rows.length && pet.food?.main) rows.push({ text: `🥣 ${[pet.food.main, pet.food.portion].filter(Boolean).join(" · ")}` });
  if (pet.meds) rows.push({ text: `💧 ${pet.meds}` });
  const vax = (pet.vaccines || [])
    .map((v) => ({ v, n: daysUntil(v.due) }))
    .filter((x): x is { v: (typeof pet.vaccines)[number]; n: number } => x.n !== null && x.n <= 30)
    .sort((a, b) => a.n - b.n)[0];
  const bday = daysToBirthday(pet.birthDate);
  const line = [pet.breed, ageText(pet.birthDate, lang), pet.weightKg ? `${pet.weightKg} kg` : ""].filter(Boolean).join(" · ");

  return (
    <Link href={`/pets/${pet._id}`} className="mt-3 block rounded-3xl border border-line bg-white p-4 hover:shadow-[0_6px_18px_rgba(60,30,25,.08)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <b className="block font-display text-lg font-extrabold text-ink">{t("pets.day", { name: pet.name })}</b>
          {line && <span className="block text-xs text-ink-3">{line}</span>}
        </div>
        {bday !== null && bday <= 60 && (
          <span className="shrink-0 rounded-full bg-[#FFE3A6] px-2.5 py-1 text-xs font-extrabold text-[#7a5200]">
            {bday === 0 ? t("pets.bdayToday") : t("pets.bday", { n: bday })}
          </span>
        )}
      </div>
      {rows.length > 0 ? (
        <ul className="mt-3 grid gap-1.5">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center gap-3 text-[13px] text-ink">
              {r.time && <span className="w-12 shrink-0 font-bold text-ink-2">{r.time}</span>}
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      ) : !vax ? (
        <p className="mt-2 text-[13px] text-ink-3">{t("pets.dayEmpty", { name: pet.name })}</p>
      ) : null}
      {vax && (
        <p className="mt-3 rounded-2xl bg-[#FCE9E4] px-3 py-2 text-[13px] font-bold text-coral-dark">
          {vax.n < 0 ? t("pets.vaxOver", { v: vax.v.name }) : t("pets.vaxDue", { v: vax.v.name, n: vax.n })}
        </p>
      )}
    </Link>
  );
}
