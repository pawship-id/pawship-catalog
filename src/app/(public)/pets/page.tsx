import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadMyPets } from "@/lib/data/pets";
import PetsList from "@/components/pets/pets-list";
import BulooLinkCard from "@/components/pets/buloo-link-card";
import dbConnect from "@/lib/mongodb";
import { syncMyPets } from "@/lib/buloo";

export const metadata: Metadata = { title: "My pets", robots: { index: false } };

/** linking a slow Buloo account may take longer than Vercel's default */
export const maxDuration = 30;

/** Review BO 19 Des (P0-1): the pawrent's pets. Website pets + the salon's (Buloo) pets. */
export default async function PetsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login?callbackUrl=/pets");
  // LL-046: link the account if still unlinked, and bring in pets added at the salon (max. every 5 minutes)
  await dbConnect();
  await syncMyPets(session.user.id);
  const { pets, unavailable, linked, needsShop } = await loadMyPets(session.user.id);
  return (
    <>
      <div className="mx-auto w-full max-w-[640px] px-4 pt-4 empty:hidden">
        <BulooLinkCard userId={session.user.id} />
      </div>
      <PetsList pets={pets} unavailable={unavailable} canAdd={linked} needsShop={needsShop} />
    </>
  );
}
