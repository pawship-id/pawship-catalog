import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMyPets } from "@/lib/data/pets";
import PetsList from "@/components/pets/pets-list";

export const metadata: Metadata = { title: "My pets", robots: { index: false } };

/** Review BO 19 Des (P0-1): the pawrent's pets. Profiles live in Pawship until Buloo is linked. */
export default async function PetsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login?callbackUrl=/pets");
  const pets = await getMyPets(session.user.id);
  return <PetsList pets={pets} />;
}
