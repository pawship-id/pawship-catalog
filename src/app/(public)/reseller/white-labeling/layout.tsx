import type { Metadata } from "next";

export const metadata: Metadata = { title: "White label" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
