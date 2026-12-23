import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  // UI-002: old category URLs → etalase shelves (301). Anything not listed
  // here is resolved by app/(public)/catalog/[slug] against the database.
  async redirects() {
    return [
      { source: "/catalog/custome", destination: "/shop/costumes", statusCode: 301 },
      { source: "/catalog/costume", destination: "/shop/costumes", statusCode: 301 },
      { source: "/catalog/harness", destination: "/shop/harness", statusCode: 301 },
      { source: "/catalog/basic", destination: "/shop/basics", statusCode: 301 },
      { source: "/our-collections", destination: "/catalog", statusCode: 301 },
    ];
  },
  // E-book landing page: plain HTML in public/ebooks/panduan-pawrent-baru/.
  // The address must keep working for good: it is printed as a QR code in the
  // checklist PDF. Query strings (utm_*) pass through rewrites unchanged.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/ebooks/panduan-pawrent-baru", destination: "/ebooks/panduan-pawrent-baru/index.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      // always the latest page (price, countdown and script)
      { source: "/ebooks/panduan-pawrent-baru", headers: [{ key: "cache-control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/ebooks/panduan-pawrent-baru/index.html", headers: [{ key: "cache-control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/ebooks/panduan-pawrent-baru/img/:file*", headers: [{ key: "cache-control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/ebooks/unduh/:token*", headers: [{ key: "x-robots-tag", value: "noindex" }, { key: "referrer-policy", value: "no-referrer" }] },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.pinimg.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
