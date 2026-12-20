import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMyPet } from "@/lib/data/pets";
import PetProfile from "@/components/pets/pet-profile";

export const metadata: Metadata = { title: "Pet", robots: { index: false } };

/** Pet page (design `pet`): owner only; another pawrent's pet is a 404. */
export default async function PetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(`/login?callbackUrl=/pets/${id}`);
  const pet = await getMyPet(session.user.id, id);
  if (!pet) notFound();
  return <PetProfile initial={pet} />;
}
