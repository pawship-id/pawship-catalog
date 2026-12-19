import { Suspense } from "react";
import type { Metadata } from "next";
import LoginFlow from "@/components/auth/login-flow";

export const metadata: Metadata = { title: "Log in" };

/** LL-044: WhatsApp number → email code → WhatsApp verification. */
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <LoginFlow />
    </Suspense>
  );
}
