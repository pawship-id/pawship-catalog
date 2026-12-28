import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMyPet, oldPetRedirect } from "@/lib/data/pets";
import PetsUnavailable from "@/components/pets/pets-unavailable";
import ShareCard from "@/components/pets/share-card";

export const metadata: Metadata = { title: "Share", robots: { index: false } };

export default async function SharePetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(`/login?callbackUrl=/pets/${id}/share`);
  const pet = await getMyPet(session.user.id, id).catch(() => undefined);
  if (pet === undefined) return <PetsUnavailable />;
  if (!pet) {
    const moved = await oldPetRedirect(session.user.id, id);
    if (moved) permanentRedirect(`/pets/${moved}/share`);
    notFound();
  }
  return <ShareCard pet={pet} />;
}
