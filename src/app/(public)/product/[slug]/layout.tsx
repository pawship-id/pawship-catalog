import type { Metadata } from "next";
import { getProductMeta } from "@/lib/data/storefront";
import { stripHtml, titleCase } from "@/lib/helpers/storefront";

/** Share image: first product photo, 1200×630 crop via Cloudinary (UI-009). */
const ogImage = (url?: string) => {
  if (!url) return undefined;
  const marker = "/image/upload/";
  const i = url.indexOf(marker);
  if (i === -1 || !url.includes("res.cloudinary.com")) return url;
  return `${url.slice(0, i + marker.length)}f_jpg,q_auto,c_fill,g_auto,w_1200,h_630/${url.slice(i + marker.length)}`;
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProductMeta(slug);
    if (!product) return { title: "Product" };
    const name = titleCase(product.productName);
    const description = stripHtml(product.productDescription).replace(/\s+/g, " ").slice(0, 155) || undefined;
    const image = ogImage(product.productMedia?.find((m) => m.type === "image")?.imageUrl);
    return {
      title: name,
      description,
      alternates: { canonical: `/product/${product.slug}` },
      openGraph: {
        title: `${name} · Pawship`,
        description,
        url: `/product/${product.slug}`,
        images: image ? [{ url: image, width: 1200, height: 630, alt: name }] : undefined,
      },
      twitter: { card: "summary_large_image", title: `${name} · Pawship`, description, images: image ? [image] : undefined },
    };
  } catch {
    return { title: "Product" };
  }
}

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return children;
}
