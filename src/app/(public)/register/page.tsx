import { redirect } from "next/navigation";

/** LL-044: sign-up is part of /login now (WhatsApp number → name + email → code). */
export default function RegisterPage() {
  redirect("/login");
}
