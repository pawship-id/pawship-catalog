import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadMyPets } from "@/lib/data/pets";
import PetsUnavailable from "@/components/pets/pets-unavailable";
import HotelRequestForm from "@/components/pets/hotel-request";

export const metadata: Metadata = { title: "Pet hotel", robots: { index: false } };

export default async function HotelPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login?callbackUrl=/hotel");
  const { pets, unavailable } = await loadMyPets(session.user.id);
  if (unavailable) return <PetsUnavailable />;
  return <HotelRequestForm pets={pets} />;
}
