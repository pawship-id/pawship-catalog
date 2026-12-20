import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMyPet } from "@/lib/data/pets";
import ShareCard from "@/components/pets/share-card";

export const metadata: Metadata = { title: "Share", robots: { index: false } };

export default async function SharePetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(`/login?callbackUrl=/pets/${id}/share`);
  const pet = await getMyPet(session.user.id, id);
  if (!pet) notFound();
  return <ShareCard pet={pet} />;
}
