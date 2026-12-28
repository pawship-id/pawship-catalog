import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMyPet, oldPetRedirect } from "@/lib/data/pets";
import PetsUnavailable from "@/components/pets/pets-unavailable";
import PetProfile from "@/components/pets/pet-profile";
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import { refreshMyPet } from "@/lib/buloo";

export const metadata: Metadata = { title: "Pet", robots: { index: false } };

/** Pet page (design `pet`): owner only; another pawrent's pet is a 404. */
export default async function PetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(`/login?callbackUrl=/pets/${id}`);
  if (Types.ObjectId.isValid(id)) {
    await dbConnect();
    await refreshMyPet(session.user.id, id); // LL-046: Buloo's latest values (or send what failed earlier)
  }
  const pet = await getMyPet(session.user.id, id).catch(() => undefined);
  if (pet === undefined) return <PetsUnavailable />; // BULOO_DATA_SOURCE=buloo and Buloo cannot be read
  if (!pet) {
    // PLAN §6: an old link with the website pet id → the Buloo id
    const moved = await oldPetRedirect(session.user.id, id);
    if (moved) permanentRedirect(`/pets/${moved}`);
    notFound();
  }
  return <PetProfile initial={pet} />;
}
