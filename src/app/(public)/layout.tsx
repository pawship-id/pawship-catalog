import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import "../globals.css";
import NavigationHeader from "@/components/navigation-header";
import { Footer } from "@/components/footer";
import { Providers } from "@/components/providers";
import FloatingButtonWA from "@/components/floating-button-wa";
import BuyNowCleanup from "@/components/cart/buy-now-cleanup";

// UI-013: only these two fonts load.
const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "800"],
  display: "swap",
});

const text = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const DESCRIPTION =
  "Handmade dog and cat outfits from Indonesia, shipped worldwide. Your Pawfriends Deserve the Best.";

export const metadata: Metadata = {
  title: {
    default: "Pawship · Handmade Dog & Cat Outfits",
    template: "%s · Pawship",
  },
  description: DESCRIPTION,
  keywords: ["pawship", "pet clothing", "pet fashion", "dog clothes", "cat clothes", "pet costume"],
  authors: [{ name: "Pawship" }],
  creator: "Pawship",
  publisher: "Pawship",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://pawship.id",
    siteName: "Pawship",
    title: "Pawship · Handmade Dog & Cat Outfits",
    description: DESCRIPTION,
    images: [
      {
        url: "https://pawship.id/images/transparent-logo.png",
        width: 2123,
        height: 1756,
        alt: "Pawship",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pawship · Handmade Dog & Cat Outfits",
    description: DESCRIPTION,
    images: ["https://pawship.id/images/transparent-logo.png"],
  },
  metadataBase: new URL("https://pawship.id"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables sit on <html> so the --font-display token (defined on
    // :root by Tailwind's @theme) can resolve them.
    <html lang="en" className={`h-full ${display.variable} ${text.variable}`}>
      <body className="site antialiased flex flex-col min-h-screen overflow-x-clip">
        <Providers>
          <BuyNowCleanup />
          <NavigationHeader />
          <main className="flex-grow">{children}</main>
          <FloatingButtonWA />
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
