"use client";

import Link from "next/link";
import Image from "next/image";
import { Instagram, Mail, MapPin, Phone } from "lucide-react";
import { INFO_LINKS, PICK_SHELVES, RESELLER_LINKS, TYPE_SHELVES, shelfHref } from "@/lib/etalase";
import { useT } from "@/context/LanguageContext";
import type { MessageKey } from "@/lib/i18n/messages";
import { SOCIAL_LINKS, WA_RETAIL, waLink } from "@/lib/helpers/storefront";

/** TikTok has no lucide icon; a plain line glyph in the same 1.8 stroke. */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
      <path d="M14 3c.4 2.6 2.2 4.4 5 4.6" />
    </svg>
  );
}

/**
 * Footer (UI-002, UI-012): the same shelf list as the menus, real links,
 * automatic year, social icons that open the real accounts.
 */
export function Footer() {
  const t = useT();
  const year = new Date().getFullYear();
  const linkCls = "text-sm text-white/75 hover:text-white";
  const headCls = "mb-3 text-xs font-bold uppercase tracking-[.08em] text-butter";

  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-[1200px] px-4 py-12 lg:px-8 lg:py-16">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 space-y-4 md:col-span-1">
            <Image src="/images/transparent-logo.png" alt="Pawship" width={120} height={72} className="h-16 w-auto" />
            <p className="max-w-[260px] text-sm text-white/75">{t("foot.tagline")}</p>
            <div className="flex gap-1">
              <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noopener" aria-label="Pawship on Instagram" className="grid size-11 place-items-center rounded-full hover:bg-white/10">
                <Instagram className="size-[22px]" strokeWidth={1.8} />
              </a>
              <a href={SOCIAL_LINKS.tiktok} target="_blank" rel="noopener" aria-label="Pawship on TikTok" className="grid size-11 place-items-center rounded-full hover:bg-white/10">
                <TikTokIcon className="size-[22px]" />
              </a>
            </div>
          </div>

          <div>
            <h3 className={headCls}>{t("menu.byType")}</h3>
            <ul className="space-y-2">
              {TYPE_SHELVES.map((s) => (
                <li key={s.slug}>
                  <Link href={shelfHref(s)} className={linkCls}>{t(`shelf.${s.slug}` as MessageKey)}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className={headCls}>{t("menu.byPick")}</h3>
            <ul className="space-y-2">
              {PICK_SHELVES.map((s) => (
                <li key={s.slug}>
                  <Link href={shelfHref(s)} className={linkCls}>{t(`shelf.${s.slug}` as MessageKey)}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className={headCls}>{t("foot.info")}</h3>
            <ul className="space-y-2">
              {INFO_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>{t(`foot.${l.href}` as MessageKey)}</Link>
                </li>
              ))}
              {RESELLER_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>Reseller · {t(`foot.${l.href}` as MessageKey)}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-white/15 pt-6 text-sm text-white/70 md:flex-row md:flex-wrap md:items-center md:gap-6">
          <a href="mailto:pawship.id@gmail.com" className="flex items-center gap-2 hover:text-white">
            <Mail className="size-4" strokeWidth={1.8} /> pawship.id@gmail.com
          </a>
          <a href={waLink(t("hdr.waMsg"), WA_RETAIL)} target="_blank" rel="noopener" className="flex items-center gap-2 hover:text-white">
            <Phone className="size-4" strokeWidth={1.8} /> +62 812 3135 1150
          </a>
          <span className="flex items-center gap-2">
            <MapPin className="size-4" strokeWidth={1.8} /> Surabaya, Indonesia
          </span>
          <span className="md:ml-auto">© {year} Pawship. {t("foot.rights")}</span>
        </div>
      </div>
    </footer>
  );
}
