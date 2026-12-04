import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { findBranch, reviewLinkFor } from "./branches";
import GoogleReviewView from "./google-review-view";
import "./google-review.css";

const OG_IMAGE =
  "https://res.cloudinary.com/deqpnzfwb/image/upload/f_auto,q_auto,c_fill,g_auto,w_1200,h_630/v1795159063/pawship%20catalog/products/gbhuforejqusjd5lthwd.jpg";

export const metadata: Metadata = {
  title: { absolute: "Review Pawship di Google" },
  description:
    "Pilih cabang Pawship (West · Citraland atau East · Klampis) dan tulis review kamu di Google.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Review Pawship di Google",
    description: "Pilih cabang, kasih bintang, selesai.",
    images: [OG_IMAGE],
  },
};

type SP = Promise<{ cabang?: string | string[] }>;

/**
 * pawship.id/google-review
 * Pick a Pawship branch, then go straight to that branch's Google review form.
 * Direct links for QR codes: /google-review?cabang=west · /google-review?cabang=east
 */
export default async function GoogleReviewPage({ searchParams }: { searchParams: SP }) {
  const { cabang } = await searchParams;
  const q = Array.isArray(cabang) ? cabang[0] : cabang;
  const direct = q ? findBranch(q) : undefined;
  if (direct) redirect(reviewLinkFor(direct));

  return <GoogleReviewView />;
}
