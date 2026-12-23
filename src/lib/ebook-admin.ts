/** Shared bits of the e-book admin routes (server only). */
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { isAdmin } from "@/lib/helpers";

/** The admin's name for audit fields, or null when the caller is not an admin. */
export async function adminName(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user || !isAdmin(session.user.role)) return null;
  return session.user.fullName || session.user.email || session.user.id;
}

export const unauthorized = () => NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

/** Text for a case-insensitive "contains" search, with regex characters escaped. */
export const searchRegex = (q: string) => new RegExp(q.trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
