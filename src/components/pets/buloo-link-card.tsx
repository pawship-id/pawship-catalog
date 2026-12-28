import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import User from "@/lib/models/User";
import { getT } from "@/lib/i18n/server";
import { waLink } from "@/lib/helpers/storefront";

/**
 * LL-046 §3e: shown on home and /pets while the Buloo link is on hold
 * (`user.bulooLinkIssue`). The account keeps working; pets added meanwhile
 * are sent to Buloo once the shop fixes the data and the user logs in again.
 */
export default async function BulooLinkCard({ userId, className = "" }: { userId: string; className?: string }) {
  if (!Types.ObjectId.isValid(userId)) return null;
  await dbConnect();
  const user = await User.findById(userId).select("email bulooLinkIssue bulooCustomerId").lean<{ email?: string; bulooLinkIssue?: string; bulooCustomerId?: string }>();
  if (!user?.bulooLinkIssue || user.bulooCustomerId) return null;
  const t = await getT();
  const lead =
    user.bulooLinkIssue === "duplicate_phone"
      ? t("buloo.link.duplicate")
      : user.bulooLinkIssue === "email_taken"
        ? t("buloo.link.emailTaken")
        : user.bulooLinkIssue === "customer_removed"
          ? t("buloo.link.removed")
          : t("buloo.link.emailMismatch", { email: user.email || "" });

  return (
    <div role="status" className={`rounded-[20px] border border-[#F3D9A4] bg-[#FFF7E6] p-4 ${className}`}>
      <b className="block text-sm text-ink">{t("buloo.link.title")}</b>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{lead}</p>
      <a
        href={waLink(t("buloo.link.waText", { email: user.email || "" }))}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-4 text-[13px] font-extrabold text-white"
      >
        {t("buloo.link.cta")}
      </a>
    </div>
  );
}
