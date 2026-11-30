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
