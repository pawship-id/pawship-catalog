import type { MetadataRoute } from "next";

/**
 * Web app manifest: lets pawrents add Pawship to their home screen and open
 * it like an app (P1 home "Add to home screen", design `a2hs`).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pawship",
    short_name: "Pawship",
    description: "Grooming, hotel and handmade outfits for your pet.",
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFF8F4",
    theme_color: "#FFF8F4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
