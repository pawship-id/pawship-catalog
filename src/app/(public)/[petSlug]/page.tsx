import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublicPet, oldSlugRedirect, RESERVED } from "@/lib/data/pets";
import { getLang, getT } from "@/lib/i18n/server";
import { tagLabel } from "@/lib/pets";
import { FIRST_GROOM_PROMO } from "@/lib/data/services";
import PetAvatar from "@/components/pets/pet-avatar";
import RefBeacon from "@/components/pets/ref-beacon";

type Props = { params: Promise<{ petSlug: string }> };

const load = async (slug: string) => (RESERVED.has(slug) ? null : getPublicPet(slug.toLowerCase()));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { petSlug } = await params;
  const pet = await load(petSlug).catch(() => null);
  if (!pet) return { title: "Pawship" };
  return {
    title: `${pet.name} 🐾`,
    description: "Rp 25.000 off your first groom at Pawship.",
    robots: { index: false },
    openGraph: { title: `${pet.name} on Pawship 🐾`, images: pet.photo?.url ? [{ url: pet.photo.url }] : undefined },
  };
}

/**
 * pawship.id/<pet>: the public mini-profile behind a shared card (design
 * `card`, 03-p1-pawrent-experience "Share my pet"). Shows only public fields
 * (name, photo, breed, tags) and the new-customer offer; the visit and the
 * referral are recorded by RefBeacon.
 */
export default async function PublicPetPage({ params }: Props) {
  const { petSlug } = await params;
  const pet = await load(petSlug).catch(() => null);
  if (!pet) {
    // PLAN §6: a shared link whose pet got another slug in Buloo
    const moved = RESERVED.has(petSlug) ? null : await oldSlugRedirect(petSlug.toLowerCase()).catch(() => null);
    if (moved) permanentRedirect(`/${moved}`);
    notFound();
  }
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const line = [pet.breed, pet.size ? `size ${pet.size}` : ""].filter(Boolean).join(" · ");
  const tags = [...(pet.personality || []), ...(pet.loves || [])].slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pb-12 pt-6 text-center">
      <RefBeacon slug={pet.slug || petSlug} />
      <PetAvatar pet={pet} size={168} className="mx-auto ring-8 ring-white shadow-[0_18px_40px_-18px_rgba(60,30,25,.45)]" />
      <h1 className="mt-4 font-display text-[34px] font-extrabold leading-tight tracking-[-.02em] text-ink">{t("public.meet", { name: pet.name })}</h1>
      {line && <p className="text-sm text-ink-3">{line}</p>}
      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {tags.map((tag) => (
            <span key={tag} className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-line)]">
              {tagLabel(tag, lang)}
            </span>
          ))}
        </div>
      )}

      {FIRST_GROOM_PROMO && (
        <div className="mt-6 rounded-3xl bg-[#F8DCD9] p-5">
          <p className="text-3xl">🎁</p>
          <b className="mt-1 block font-display text-xl font-extrabold text-ink">{t("public.offer")}</b>
          <p className="mt-1 text-[13px] text-ink-2">
            {pet.ownerFirstName ? t("public.offerSub", { owner: pet.ownerFirstName }) : t("public.offerSubAnon")}
          </p>
        </div>
      )}
      <Link href="/login" className="mt-4 flex h-12 items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white">
        {t("public.cta")}
      </Link>
      <Link href="/catalog" className="mt-2 flex min-h-11 items-center justify-center text-sm font-bold text-coral-dark">
        {t("public.shop")} ›
      </Link>
    </div>
  );
}
