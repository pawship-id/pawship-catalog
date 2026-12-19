"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";

/**
 * LL-005: "log in first" sheet, reused for pets (LL-012) and the reseller lock
 * (LL-032). The button returns the visitor to the page they were on.
 */
export default function LoginGate({
  open,
  onClose,
  title,
  body,
  perks,
  cta,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  perks?: string[];
  /** replaces the "Log in / sign up" button, e.g. for a logged-in retail customer */
  cta?: { href: string; label: string; external?: boolean };
  children?: React.ReactNode;
}) {
  const t = useT();
  const pathname = usePathname() || "/";
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      labelledBy="login-gate-title"
      desktop="modal"
      footer={
        <>
          {cta ? (
            <a
              href={cta.href}
              {...(cta.external ? { target: "_blank", rel: "noopener" } : {})}
              className="flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white"
            >
              {cta.label}
            </a>
          ) : (
            <>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                className="flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white"
              >
                {t("gate.cta")}
              </Link>
              <p className="mt-3 text-center text-xs text-ink-3">{t("gate.foot")}</p>
            </>
          )}
        </>
      }
    >
      <p className="mb-3 text-[13px] leading-relaxed text-ink-2">{body}</p>
      {perks && perks.length > 0 && (
        <ul className="mb-2 grid gap-2">
          {perks.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-[13px] leading-snug text-ink">
              <i className="grid size-[22px] shrink-0 place-items-center rounded-full bg-[#BFE6D3] text-[11px] font-extrabold not-italic text-[#2F7A57]">✓</i>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </BottomSheet>
  );
}
