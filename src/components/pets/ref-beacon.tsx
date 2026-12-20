"use client";

import { useEffect } from "react";

/** Counts the visit and remembers the referral (cookie set by the API, httpOnly). */
export default function RefBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    fetch("/api/public/pets/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {});
  }, [slug]);
  return null;
}
