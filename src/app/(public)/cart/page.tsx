import type { Metadata } from "next";
import CheckoutView from "@/components/cart/checkout-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return <CheckoutView source="cart" />;
}
